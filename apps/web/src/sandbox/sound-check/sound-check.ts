import type { CalibrationResult } from "@practice-lab/sdk/calibration";
import { outputTimeToWallClock } from "@practice-lab/sdk/output-time";
import { t } from "../../i18n";
import { loadLatency, saveLatency } from "../../services/sound/latency";
import {
  currentOutput,
  loadOutputOffset,
  rebaseOutputOffsets,
  refreshOutput,
  saveOutputOffset,
  type OutputDevice,
} from "../../services/sound/output-device";
import { isHeadphoneMic } from "../../services/sound/phone-mic";
import { InputBroker, type InputFrame } from "../input";
import { chirp, findProbes, LONGEST_DELAY, median, probeTimes } from "./probe";

/**
 * The automatic sound check: how late this device plays and hears, measured without the musician timing
 * anything (Bryan, 19 December 2026: "it shouldn't rely on a human at all", and it runs at the very start).
 *
 * The app plays a few chirps and finds them in what the microphone hears (probe.ts). On speakers that is all.
 * With headphones the chirps often leak enough to be heard; when they don't, the musician holds one side
 * against the microphone and the check goes on by itself until it hears them. When nothing is ever heard, no
 * number is made up: the tool runs on the figures the browser or the phone reports, and the app says so.
 *
 * What is kept, for every tool on this device:
 * - on a speaker, the microphone's own delay (services/sound/latency.ts);
 * - on headphones, how late that output plays (services/sound/output-device.ts), which corrects taps too.
 */

export type SoundCheckState =
  /** Playing chirps and listening. `hold`: nothing was heard, so one side goes to the microphone. */
  | { kind: "checking"; stage: "first" | "hold"; round: number }
  /** Heard. `hold`: they have headphones in their hand, so the tool waits a moment. */
  | { kind: "done"; stage: "first" | "hold" };

/** What the last check saw, for the details under a failed one (Bryan screenshots them). */
export interface SoundCheckDetails {
  output: string;
  sharedMicrophone: boolean;
  contextState: string;
  sampleRate: number;
  baseLatency?: number;
  outputLatency?: number;
  /** The microphone track's settings (echo cancellation and friends, as the device applied them). */
  track: Record<string, unknown> | null;
  rounds: number;
  /** The last round: chirps heard of those played, how far they stood out, and the loudest sample. */
  heard?: number;
  played?: number;
  clarity?: number;
  peak?: number;
  error?: string;
}

let lastDetails: SoundCheckDetails | null = null;
/** What the last check on this page saw, or null before one. */
export const lastSoundCheckDetails = () => lastDetails;

/** Rounds with the headphones held to the microphone before giving up (about 3 seconds each). */
const HOLD_ROUNDS = 7;
/** A delay above this, beyond what the device reports, is Bluetooth: no speaker or cable is that late. */
const BLUETOOTH_MS = 90;
const CHIRPS = 5;

// ---------- whether to check ----------

/** Tools whose results depend on when a sound was heard (attacks, timing matches). */
export const judgesTiming = (html: string) =>
  /\b(onOnset|score\.match|mic\.calibrate|mic\.latency)\b/.test(html);

/** Tools that judge taps against the click: how late the speakers or headphones play matters, microphone or not. */
export const judgesTaps = (html: string) =>
  /\b(inputTime|lab-timing|lab\.timing)\b/.test(html);

const SKIPPED_KEY = "practice-lab:sound-check-skipped";
const SKIP_DAYS = 7;

/** Outputs whose check was skipped or heard nothing, and when: asked again after a week. */
function skipped(): Record<string, number> {
  try {
    const raw = JSON.parse(localStorage.getItem(SKIPPED_KEY) ?? "{}") as unknown;
    return raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, number>)
      : {};
  } catch {
    return {};
  }
}

export function skipSoundCheck(key = currentOutput().key) {
  const recent = Object.entries(skipped()).filter(
    ([, at]) => Date.now() - at < SKIP_DAYS * 86_400_000,
  );
  try {
    localStorage.setItem(
      SKIPPED_KEY,
      JSON.stringify({ ...Object.fromEntries(recent), [key]: Date.now() }),
    );
  } catch {
    /* asked again next time */
  }
}

const isSkipped = (key: string) =>
  Date.now() - (skipped()[key] ?? 0) < SKIP_DAYS * 86_400_000;

const onHeadphones = (output: OutputDevice) =>
  output.kind === "wired" || output.kind === "bluetooth";

/** Speakers or headphones came or went and this browser can't say which are in use now. */
let unsure = false;
export function outputMayHaveChanged() {
  unsure = true;
}

/** Whether these speakers or headphones have been checked on this device. */
export function soundChecked(output = currentOutput()) {
  if (unsure && !output.identified) return false;
  return onHeadphones(output)
    ? loadOutputOffset(output.key) !== null
    : loadLatency() !== null;
}

/** Whether a tool that judges timing by ear should check the sound before it starts. */
export const needsSoundCheck = (output = currentOutput()) =>
  !soundChecked(output) && !isSkipped(output.key);

// ---------- the check ----------

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const stopped = () => {
      clearTimeout(timer);
      reject(new Error("The sound check was stopped."));
    };
    if (signal.aborted) return stopped();
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", stopped);
      resolve();
    }, ms);
    signal.addEventListener("abort", stopped, { once: true });
  });

/** Plays the chirps on the microphone's own context: already running, and on the same clock. */
function play(context: AudioContext, times: readonly number[], level: number) {
  const samples = chirp(context.sampleRate).sin;
  const buffer = context.createBuffer(1, samples.length, context.sampleRate);
  buffer.getChannelData(0).set(samples);
  const gain = context.createGain();
  gain.gain.value = level;
  gain.connect(context.destination);
  const sources = times.map((time) => {
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(gain);
    source.start(time);
    return source;
  });
  return () => {
    for (const source of sources) {
      try {
        source.stop();
      } catch {
        /* already over */
      }
      source.disconnect();
    }
    gain.disconnect();
  };
}

/**
 * One round: play, listen, and work out how much later the microphone heard the chirps than its times
 * (corrected for what the browser reports) say it should, in ms. That is exactly what tools' microphone
 * times still need taken off, since both sides use the conversions tools use.
 */
async function round(broker: InputBroker, level: number, signal: AbortSignal) {
  const { microphone } = broker;
  if (!microphone) throw new Error(t("The microphone was disconnected."));
  const { context } = microphone;
  const rate = context.sampleRate;
  const start = context.currentTime + 0.25;
  const times = probeTimes(start, CHIRPS);
  const until = times[times.length - 1]! + LONGEST_DELAY + 0.1;
  const recording = new Float32Array(Math.ceil((until - start + 0.1) * rate));
  // The conversions drift with the browser's own coarse clock readings, so each is the median of many.
  const heardOffsets: number[] = [];
  const playedOffsets: number[] = [];
  const reported: number[] = [];
  const stopListening = broker.listenFrames((frame: InputFrame) => {
    const from = Math.round((frame.endsAt - start) * rate) - frame.samples.length;
    const skip = Math.max(0, -from);
    const room = recording.length - Math.max(0, from);
    if (skip < frame.samples.length && room > 0)
      recording.set(
        frame.samples.subarray(skip, Math.min(frame.samples.length, skip + room)),
        Math.max(0, from),
      );
    heardOffsets.push(frame.wallClockAt - frame.endsAt * 1000);
    const now = context.currentTime;
    const out = outputTimeToWallClock(context, now);
    playedOffsets.push(out - now * 1000);
    reported.push(out - (performance.timeOrigin + performance.now()));
  });
  const stopPlaying = play(context, times, level);
  try {
    await sleep((until - context.currentTime + 0.15) * 1000, signal);
  } finally {
    stopPlaying();
    stopListening();
  }
  const heard = findProbes(recording, start, times, rate);
  let peak = 0;
  for (const value of recording) peak = Math.max(peak, Math.abs(value));
  return {
    ...heard,
    peak,
    latencyMs:
      heard.delay === null || !heardOffsets.length
        ? null
        : heard.delay * 1000 + median(heardOffsets) - median(playedOffsets),
    reportedMs: Math.max(0, median(reported)),
  };
}

/** How loud to play each first round: gently when it may be going straight into someone's ears. */
const LEVELS = { speaker: [0.5, 0.9], unknown: [0.25, 0.6], headphones: [0.15] };

/**
 * Keep a good measurement where it belongs, and answer the microphone's own part of it (what
 * `lab.mic.latency` is). Where the browser can't say what the sound comes out of, the delay itself tells.
 */
function keep(
  latencyMs: number,
  reportedMs: number,
  stage: "first" | "hold",
  heard: { spread: number; heard: number },
  /** The microphone isn't the headphones' own. */
  phoneMic: boolean,
) {
  const output = currentOutput();
  const microphone = loadLatency()?.latencyMs ?? 0;
  const late = latencyMs - microphone > BLUETOOTH_MS;
  const spreadMs = Math.round(heard.spread * 10_000) / 10;
  unsure = false;
  if (
    onHeadphones(output) ||
    (output.kind === "unknown" && (stage === "hold" || late))
  ) {
    saveOutputOffset({
      offsetMs: reportedMs + latencyMs - microphone,
      totalMs: reportedMs + latencyMs,
      ...(phoneMic ? { phoneMic } : {}),
      spreadMs,
      taps: heard.heard,
      kind: onHeadphones(output) ? output.kind : late ? "bluetooth" : "wired",
    });
    return microphone;
  }
  const saved = saveLatency({ latencyMs, source: "measured", spreadMs });
  // The speaker counts as checked for taps and beat lights too (lab.timing.measured, <lab-timing>), or a
  // tool keeps saying "not checked" and asking again after a good check. A round trip can't tell the
  // speaker's unreported delay from the microphone's, and the microphone's latency now holds both, so what
  // reaches the ear is taken to be what the browser reports. `totalMs` marks it as the sound check's.
  saveOutputOffset({
    offsetMs: reportedMs,
    totalMs: reportedMs + saved.latencyMs,
    spreadMs,
    taps: heard.heard,
    kind: "speaker",
  });
  rebaseOutputOffsets(saved.latencyMs);
  return saved.latencyMs;
}

const notHeard = () =>
  t("The microphone couldn't hear the test sound, so nothing was measured.");

/**
 * Run the check. `broker` is the tool's own microphone, reused when it is open: a second capture on an
 * iPhone can silence the first. Throws when the microphone can't be opened or `signal` stops it.
 */
export async function runSoundCheck(options: {
  signal: AbortSignal;
  broker?: InputBroker | null;
  onState?: (state: SoundCheckState) => void;
  /** Resolves when the musician is ready after holding the headphones to the microphone. */
  ready?: () => Promise<void>;
}): Promise<CalibrationResult> {
  const { signal, onState } = options;
  const reuse = options.broker?.hearsOnsets ? options.broker : null;
  const broker =
    reuse ??
    new InputBroker(
      () => {},
      () => {},
    );
  lastDetails = null;
  try {
    if (!reuse) await broker.start("microphone");
    const microphone = broker.microphone;
    if (!microphone) throw new Error("Couldn't open the microphone.");
    const { context, track } = microphone;
    if (context.state !== "running") await context.resume();
    // With the microphone allowed, most browsers now say what the sound comes out of.
    const output = await refreshOutput();
    const details: SoundCheckDetails = {
      output: output.kind,
      sharedMicrophone: !!reuse,
      contextState: context.state,
      sampleRate: context.sampleRate,
      ...(context.baseLatency !== undefined && { baseLatency: context.baseLatency }),
      ...(context.outputLatency !== undefined && { outputLatency: context.outputLatency }),
      track: trackSettings(track),
      rounds: 0,
    };
    lastDetails = details;
    try {
      onState?.({ kind: "checking", stage: "first", round: 0 });
      await sleep(250, signal); // the microphone's start-up settles
      const first =
        LEVELS[
          onHeadphones(output)
            ? "headphones"
            : output.kind === "speaker"
              ? "speaker"
              : "unknown"
        ];
      const plan = [
        ...first.map((level) => ({ level, stage: "first" as const })),
        // Held to the microphone it needs little; louder later, for a speaker that was turned down.
        ...Array.from({ length: HOLD_ROUNDS }, (_, i) => ({
          level: output.kind === "speaker" ? 0.9 : Math.min(0.6, 0.25 + i * 0.07),
          stage: "hold" as const,
        })),
      ];
      for (const [index, { level, stage }] of plan.entries()) {
        onState?.({ kind: "checking", stage, round: index });
        const result = await round(broker, level, signal);
        details.rounds = index + 1;
        details.heard = result.heard;
        details.played = result.played;
        details.clarity = Math.round(result.clarity * 10) / 10;
        details.peak = Math.round(result.peak * 1000) / 1000;
        if (result.latencyMs === null) continue;
        const latencyMs = keep(
          result.latencyMs,
          result.reportedMs,
          stage,
          result,
          !!track?.label && !isHeadphoneMic(track.label),
        );
        onState?.({ kind: "done", stage });
        if (stage === "hold") await options.ready?.();
        else await sleep(500, signal).catch(() => undefined);
        return {
          ok: true,
          latencyMs,
          spreadMs: Math.round(result.spread * 10_000) / 10,
          heard: result.heard,
          clicks: result.played,
        };
      }
      skipSoundCheck(output.key);
      return {
        ok: false,
        reason: "not-heard",
        message: notHeard(),
        heard: details.heard ?? 0,
        clicks: CHIRPS,
      };
    } catch (error) {
      details.error = (error as Error).message;
      throw error;
    }
  } finally {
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
