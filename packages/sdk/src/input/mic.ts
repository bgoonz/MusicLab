import type { InputEvent, RequestMethod } from "@practice-lab/protocol";
import { tune, type TuningOptions } from "../theory/tuning";
import { describePitch, type Onset, type PitchReading } from "./analysis";
import { clampLatencyMs, type CalibrationResult } from "./calibration";
import { wallClockToAudioTime } from "./time";

export interface TimedPitch extends PitchReading {
  /** Audio-clock time of the reading, on the same timeline as clock callbacks. */
  time: number;
  /** Only when the tool set lab.tuning: the note as the player reads it (written pitch, named as asked). */
  name?: string;
  /** Only when the tool set lab.tuning: the written MIDI note. */
  written?: number;
}

/** What the input clients need from the sandbox bootstrap. */
export interface InputHost {
  permissions: readonly string[];
  request(method: RequestMethod, params?: unknown): Promise<unknown>;
  onInput(listener: (event: InputEvent) => void): void;
  /** This device's measured microphone latency in ms, from the app. */
  inputLatencyMs?: number | null;
  /**
   * Seconds of output delay the browser didn't report, once headphones are measured (lab.timing).
   * The microphone's own measurement needs speakers, so it can't hold this part.
   */
  outputUnreported?: () => number;
}

/** The part of the output delay the browser doesn't report (lab.timing), in seconds: 0 when it can't be told. */
export function unreportedDelay(host: InputHost): number {
  try {
    const extra = host.outputUnreported?.() ?? 0;
    return Number.isFinite(extra) ? extra : 0;
  } catch {
    return 0; // input keeps working on the browser's own figure
  }
}

function isCalibrationResult(value: unknown): value is CalibrationResult {
  const v = value as Partial<Record<string, unknown>> | null;
  return (
    !!v &&
    typeof v === "object" &&
    typeof v.ok === "boolean" &&
    typeof v.heard === "number" &&
    typeof v.clicks === "number" &&
    (v.ok ? typeof v.latencyMs === "number" : typeof v.message === "string")
  );
}

/**
 * Microphone input. The app listens on the tool's behalf (a sandboxed tool can't open the
 * microphone itself) and sends only musical events: pitch, attacks and level. Tools never get
 * raw audio, so they can't record anyone.
 */
export function createMic(
  host: InputHost,
  tuning: () => TuningOptions | null = () => null,
) {
  let active = false;
  let generation = 0;
  const chordListeners = new Set<(midi: readonly number[]) => void>();
  let level = 0;
  let latest: TimedPitch | null = null;
  let latency = clampLatencyMs(host.inputLatencyMs ?? 0) / 1000;
  /** What to take off a microphone time: its own latency, and with headphones the unreported output delay. */
  const correction = () => latency + unreportedDelay(host);
  const pitchListeners = new Set<(reading: TimedPitch) => void>();
  const onsetListeners = new Set<(onset: Onset) => void>();
  const stateListeners = new Set<(active: boolean) => void>();

  const setActive = (next: boolean) => {
    if (active === next) return;
    active = next;
    if (!next) {
      latest = null;
      level = 0;
    }
    for (const listener of stateListeners) listener(next);
  };

  host.onInput((event) => {
    switch (event.kind) {
      case "chord-pitches":
        for (const listener of chordListeners) listener(event.midi);
        break;
      case "pitch": {
        // With lab.tuning set, note, midi and cents follow its reference and temperament, plus name and written.
        const options = tuning();
        const described = options
          ? tune(event.hz, event.clarity, options)
          : describePitch(event.hz, event.clarity);
        latest = {
          ...described,
          time: wallClockToAudioTime(event.at) - correction(),
        };
        for (const listener of pitchListeners) listener(latest);
        break;
      }
      case "silence":
        latest = null;
        break;
      case "onset": {
        const onset: Onset = {
          time: wallClockToAudioTime(event.at) - correction(),
          level: event.level,
        };
        // From an app older than 10 December 2026 there's no brightness.
        if (typeof event.bright === "number") onset.bright = event.bright;
        for (const listener of onsetListeners) listener(onset);
        break;
      }
      case "level":
        level = event.value;
        break;
      case "stopped":
        if (event.source === "microphone") setActive(false);
        break;
      case "latency":
        // Measured again from the app's calibration bar: correct from now on.
        latency = clampLatencyMs(event.ms) / 1000;
        break;
    }
  });

  return {
    /**
     * Start listening. Call it from a click; the browser asks the user the first time. Needs
     * "microphone" in the manifest's permissions.
     */
    async start(options: { chords?: boolean } = {}) {
      if (!host.permissions.includes("microphone")) {
        throw new Error(
          'This tool needs "microphone" in its manifest permissions to use lab.mic.',
        );
      }
      if (active) return;
      const requested = generation;
      await host.request("input.start", {
        source: "microphone",
        ...(options.chords ? { chords: true } : {}),
      });
      // Not if stop() was called meanwhile.
      if (requested === generation) setActive(true);
    },

    /**
     * Stop listening. Always asks the app, even when `active` is false: a start that timed out while
     * the browser's prompt was open can still have opened the microphone.
     */
    async stop() {
      if (!host.permissions.includes("microphone")) return;
      generation++;
      await host.request("input.stop", { source: "microphone" });
      setActive(false);
    },

    get active() {
      return active;
    },

    /** Input loudness right now, 0–1 (for meters). */
    get level() {
      return level;
    },

    /** The latest clear pitch, or null while it's silent or unpitched. */
    get pitch(): TimedPitch | null {
      return latest;
    },

    /**
     * Seconds subtracted from mic times to correct for this device's latency. Starts at the value
     * the app's sound check found; 0 until it has run.
     */
    get latency() {
      return latency;
    },
    set latency(seconds: number) {
      latency = Number.isFinite(seconds)
        ? Math.max(-0.5, Math.min(0.5, seconds))
        : 0;
    },

    /**
     * Run the app's sound check now: it plays a few chirps and finds them in what the microphone hears (about
     * 4 seconds; headphones may have to be held to the microphone). You rarely need it: the app runs it by
     * itself the first time a tool that judges timing starts listening on these speakers or headphones.
     * Call it from a press, with the clock stopped. A good result is saved for every tool on this device and
     * applied right away. Resolves { ok: true, latencyMs, spreadMs, heard, clicks } or
     * { ok: false, reason, message, ... } when the microphone never heard it. Throws if the microphone is
     * blocked or the musician skips it.
     */
    async calibrate(): Promise<CalibrationResult> {
      if (!host.permissions.includes("microphone")) {
        throw new Error(
          'This tool needs "microphone" in its manifest permissions to use lab.mic.calibrate.',
        );
      }
      const result = await host.request("latency.calibrate");
      if (!isCalibrationResult(result))
        throw new Error("Measuring latency failed.");
      if (result.ok) latency = clampLatencyMs(result.latencyMs) / 1000;
      return result;
    },

    /** In chord mode, the simultaneous MIDI pitches (empty during silence). */
    onChordPitches(listener: (midi: readonly number[]) => void) {
      chordListeners.add(listener);
      return () => {
        chordListeners.delete(listener);
      };
    },

    /** Called ~40 times a second with each clear pitch. Returns an unsubscribe function. */
    onPitch(listener: (reading: TimedPitch) => void) {
      pitchListeners.add(listener);
      return () => {
        pitchListeners.delete(listener);
      };
    },

    /** Called on every attack (a clap, pluck, tongued or struck note). Returns an unsubscribe function. */
    onOnset(listener: (onset: Onset) => void) {
      onsetListeners.add(listener);
      return () => {
        onsetListeners.delete(listener);
      };
    },

    /** Called with true/false when listening starts or stops. Returns an unsubscribe function. */
    onChange(listener: (active: boolean) => void) {
      stateListeners.add(listener);
      return () => {
        stateListeners.delete(listener);
      };
    },
  };
}

export type Mic = ReturnType<typeof createMic>;
