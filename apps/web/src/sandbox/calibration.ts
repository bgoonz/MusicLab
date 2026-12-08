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

/** A short, bright click that onset detection picks out easily. */
function click(context: AudioContext, time: number) {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = "triangle";
  oscillator.frequency.value = 1_200;
  gain.gain.setValueAtTime(0, time);
  gain.gain.linearRampToValueAtTime(0.9, time + 0.001);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.07);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(time);
  oscillator.stop(time + 0.08);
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
  } = {},
): Promise<CalibrationResult> {
  if (!running) {
    const stop = new AbortController();
    running = {
      stop,
      promise: run(stop.signal, options.onProgress).finally(() => {
        running = null;
      }),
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
): Promise<CalibrationResult> {
  const onsets: number[] = [];
  const broker = new InputBroker(
    (event) => {
      if (event.kind === "onset") onsets.push(event.at);
    },
    () => {},
  );
  await broker.start("microphone");
  const context = new AudioContext({ latencyHint: "interactive" });
  try {
    await context.resume();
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
      onsets.map((at) => at / 1000),
    );
    if (result.ok)
      saveLatency({
        latencyMs: result.latencyMs,
        source: "measured",
        spreadMs: result.spreadMs,
      });
    return result;
  } finally {
    broker.dispose();
    void context.close();
  }
}
