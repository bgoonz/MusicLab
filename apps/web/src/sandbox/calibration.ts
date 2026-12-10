import {
  analyzeCalibration,
  calibrationSchedule,
  type CalibrationResult,
} from "@practice-lab/sdk/calibration";
import { saveLatency } from "../services/latency";
import { InputBroker } from "./input";

export type { CalibrationResult };

/** Clicks per measurement. */
export const CALIBRATION_CLICKS = 8;

const wallClock = () => performance.timeOrigin + performance.now();
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Wall-clock ms at which audio scheduled for `time` on this context comes out of the speakers. */
function heardAt(context: AudioContext, time: number) {
  const stamp = context.getOutputTimestamp?.();
  if (
    stamp?.contextTime !== undefined &&
    stamp.performanceTime !== undefined &&
    stamp.performanceTime > 0
  ) {
    return (
      performance.timeOrigin +
      stamp.performanceTime +
      (time - stamp.contextTime) * 1000
    );
  }
  return (
    wallClock() +
    (time - context.currentTime + (context.outputLatency || 0)) * 1000
  );
}

/** Peak level of a calibration click (0–1). */
export const CLICK_PEAK = 1;
/** How long a calibration click lasts, in seconds. */
export const CLICK_SECONDS = 0.09;

/**
 * A short, loud, bright click that onset detection picks out easily, even from a phone's own speaker
 * a few centimetres from its microphone: a square wave and a triangle an octave and a fifth above,
 * full level for an instant and gone in 90 ms.
 */
export function click(context: BaseAudioContext, time: number) {
  const gain = context.createGain();
  gain.gain.setValueAtTime(0, time);
  gain.gain.linearRampToValueAtTime(CLICK_PEAK, time + 0.001);
  gain.gain.setValueAtTime(CLICK_PEAK, time + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.001, time + CLICK_SECONDS);
  gain.connect(context.destination);
  for (const [type, frequency, level] of [
    ["square", 1_000, 0.35],
    ["triangle", 3_000, 0.65],
  ] as const) {
    const oscillator = context.createOscillator();
    const mix = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    mix.gain.value = level;
    oscillator.connect(mix).connect(gain);
    oscillator.start(time);
    oscillator.stop(time + CLICK_SECONDS + 0.01);
  }
}

/** What the last measurement saw, for the details under a failed measurement (Bryan screenshots them). */
export interface CalibrationDetails {
  /** Whether it used the tool's own open microphone (else it opened one). */
  sharedMicrophone: boolean;
  contextState: string;
  sampleRate: number;
  baseLatency?: number;
  outputLatency?: number;
  /** The microphone track's settings (echo cancellation and friends, as the device applied them). */
  track: Record<string, unknown> | null;
  attacks: number;
  loudestAttack: number;
  heard?: number;
  clicks?: number;
  error?: string;
}

let lastDetails: CalibrationDetails | null = null;

/** What the last measurement on this page saw, or null before one. */
export function lastCalibrationDetails() {
  return lastDetails;
}

let running: {
  promise: Promise<CalibrationResult>;
  stop: AbortController;
} | null = null;

/**
 * Measure this device's microphone latency: play clicks through the speakers at known times and
 * listen for them, using the same listening code tools use, so the result is exactly the delay
 * tools' microphone times still need corrected. Saves a good result for this device.
 * Throws (with a readable message) when the microphone can't be opened or `signal` aborts it.
 */
export function measureLatency(
  options: {
    onProgress?: (played: number, total: number) => void;
    signal?: AbortSignal;
    /** The tool's own microphone, reused when it is already listening for attacks. */
    broker?: InputBroker | null;
  } = {},
): Promise<CalibrationResult> {
  if (!running) {
    const stop = new AbortController();
    running = {
      stop,
      promise: run(stop.signal, options.onProgress, options.broker).finally(
        () => {
          running = null;
        },
      ),
    };
  }
  const current = running;
  options.signal?.addEventListener("abort", () => current.stop.abort(), {
    once: true,
  });
  if (options.signal?.aborted) current.stop.abort();
  return current.promise;
}

async function run(
  signal: AbortSignal,
  onProgress?: (played: number, total: number) => void,
  shared?: InputBroker | null,
): Promise<CalibrationResult> {
  const onsets: { at: number; level: number }[] = [];
  // The tool's microphone when it is already listening for attacks: a second capture on an iPhone
  // can silence the first, and every extra audio context reconfigures the shared audio session.
  const reuse = shared?.hearsOnsets ? shared : null;
  const broker =
    reuse ??
    new InputBroker(
      () => {},
      () => {},
    );
  const stopListening = broker.listen((event) => {
    if (event.kind === "onset")
      onsets.push({ at: event.at, level: event.level });
  });
  lastDetails = null;
  try {
    if (!reuse) await broker.start("microphone");
    const microphone = broker.microphone;
    if (!microphone) throw new Error("Couldn't open the microphone.");
    // The microphone's own context: already running, and on the same clock as the attacks.
    const { context, track } = microphone;
    const details = (): CalibrationDetails => ({
      sharedMicrophone: !!reuse,
      contextState: context.state,
      sampleRate: context.sampleRate,
      ...(context.baseLatency !== undefined
        ? { baseLatency: context.baseLatency }
        : {}),
      ...(context.outputLatency !== undefined
        ? { outputLatency: context.outputLatency }
        : {}),
      track: trackSettings(track),
      attacks: onsets.length,
      loudestAttack: Math.max(0, ...onsets.map((onset) => onset.level)),
    });
    try {
      if (context.state !== "running") await context.resume();
      // Let the microphone settle so its start-up isn't heard as a click.
      await sleep(500);
      onsets.length = 0;
      const times = calibrationSchedule(
        context.currentTime + 0.3,
        CALIBRATION_CLICKS,
      );
      for (const time of times) click(context, time);
      for (let i = 0; i < times.length; i++) {
        await sleep(Math.max(0, (times[i]! - context.currentTime) * 1000));
        if (signal.aborted) throw new Error("Measuring was stopped.");
        onProgress?.(i + 1, times.length);
      }
      await sleep(600); // the last click's echo
      if (signal.aborted) throw new Error("Measuring was stopped.");
      const result = analyzeCalibration(
        times.map((time) => heardAt(context, time) / 1000),
        onsets.map((onset) => onset.at / 1000),
      );
      lastDetails = {
        ...details(),
        heard: result.heard,
        clicks: result.clicks,
      };
      if (result.ok)
        saveLatency({
          latencyMs: result.latencyMs,
          source: "measured",
          spreadMs: result.spreadMs,
        });
      return result;
    } catch (error) {
      lastDetails = { ...details(), error: (error as Error).message };
      throw error;
    }
  } finally {
    stopListening();
    if (!reuse) broker.dispose();
  }
}

function trackSettings(track: MediaStreamTrack | null) {
  try {
    return track
      ? ({ ...track.getSettings() } as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}
