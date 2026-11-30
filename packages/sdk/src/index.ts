import {
  LIMITS,
  SDK_VERSION,
  SessionResultSchema,
  jsonByteLength,
  resolveSettings,
  type InputEvent,
  type RequestMethod,
  type SessionResult,
  type SettingValue,
  type ToolManifest,
} from "@practice-lab/protocol";
import { createClock } from "./clock";
import { centsFrom, describePitch, scoreTiming } from "./input/analysis";
import { createMic } from "./input/mic";
import { createMidi } from "./input/midi";
import { scorePerformance } from "./input/performance";
import { notation } from "./notation";
import { random } from "./random";
import * as Tone from "tone";
import { createParts } from "./parts";
import { createPatterns } from "./patterns";
import { createSound } from "./sound";
import { createTheory } from "./theory";
import { defineComponents } from "./ui/components";
import { installStyles } from "./ui/styles";

export type { BeatInfo, BeatCallback, Clock } from "./clock";
export type { Meter, Position } from "./position";
export type { Drum, Instrument, Pitch, Sound, SynthInstrument } from "./sound";
export { SAMPLED_INSTRUMENTS, DRUM_KIT } from "./sound-catalog";
export { positionAt } from "./position";
export type { Mic, TimedPitch } from "./input/mic";
export type { Midi, TimedMidiNote } from "./input/midi";
export type { Onset, PitchReading, TimingResult } from "./input/analysis";
export type { BarSummary, ExpectedEvent, PerformanceEvent, PerformanceOptions, PerformanceResult, Verdict } from "./input/performance";
export type { SeededRandom } from "./random";
export type { Parts, PartState, PartChange } from "./parts";
export type { GuitarShape, GuitarShapeOptions, VoicingOptions, VoicingStyle, VoiceLeadOptions } from "./voicings";
export type { Pattern, PatternHit, PatternKind, PatternStep, Patterns, PlayOptions, GridOptions } from "./patterns";

/** What the SDK needs from whoever embeds it (the sandbox bootstrap). */
export interface LabHost {
  manifest: ToolManifest;
  request(method: RequestMethod, params?: unknown): Promise<unknown>;
  /** Register for musical input events the host forwards (microphone and MIDI). */
  onInput(listener: (event: InputEvent) => void): void;
  /** Preset values for the tool's declared settings, when the host opened it with some. */
  settings?: Record<string, unknown> | null;
  /** Starting values from the musician's preferences, used when there is no preset. */
  defaults?: Record<string, unknown> | null;
  /** Send a session result to the host. */
  report?(result: SessionResult): void;
  /** Items to bring back, when the host asks for review. */
  review?: readonly string[] | null;
}

function createLab(host: LabHost) {
  // Parts need the clock's next downbeat and the clock needs sound, so the bar source is late-bound.
  let clock: ReturnType<typeof createClock> | null = null;
  const parts = createParts({ now: () => Tone.now(), nextBar: () => (clock?.running ? Tone.getTransport().nextSubdivision("1m") : null) });
  const sound = createSound(parts);
  const input = { permissions: host.manifest.permissions, request: host.request, onInput: host.onInput };
  clock = createClock(sound);
  const fields = host.manifest.settings ?? [];
  const values = Object.freeze(resolveSettings(fields, host.settings ?? host.defaults));
  return {
    version: SDK_VERSION,
    /** The running tool's manifest. */
    tool: Object.freeze({ ...host.manifest }),
    clock,
    sound,
    /**
     * Backing parts: give sounds a part ({ part: "bass" }) and set each part's volume, mute and
     * solo, e.g. lab.parts.set("drums", { mute: true }, { at: "bar" }). <lab-mixer> shows them.
     */
    parts,
    /**
     * Drum grooves, comping rhythms and bass lines on a step grid: lab.patterns.drums.rock,
     * lab.patterns.grid({ kick: "X...x...", snare: "..X...X." }), and play(pattern, { part }).
     */
    patterns: createPatterns(clock, sound),
    theory: createTheory(),
    random,
    notation,
    /** Microphone input: pitch and note attacks. Needs "microphone" in the manifest permissions. */
    mic: createMic(input),
    /** MIDI keyboard input. Needs "midi" in the manifest permissions. */
    midi: createMidi(input),
    /** Scoring helpers for what the player did. */
    score: {
      /** Match played times to expected ones within `window` seconds (default 0.1). */
      timing: scoreTiming,
      /**
       * Early/late/on-time/missed for every expected event, extras, a per-bar summary and
       * steadiness. Options: { window, onTime, latency } in seconds.
       */
      performance: scorePerformance,
      /** Cents between a frequency and a target MIDI note (positive = sharp). */
      cents: centsFrom,
      /** Note name, MIDI number and cents for a frequency. */
      pitch: describePitch,
    },

    /**
     * The tool's declared settings (manifest "settings"): the values a routine opened it with, or
     * else the defaults (adjusted by the musician's preferences, like their usual tempo). When
     * `preset` is true, start from these instead of preferences saved with lab.save.
     */
    settings: Object.freeze({
      values,
      preset: Boolean(host.settings && fields.length > 0),
      get(key: string): SettingValue | undefined {
        return values[key];
      },
    }),

    /**
     * Items the player missed recently that a routine asks this tool to bring back, in the same
     * words the tool reported them in lab.result({ missed }). Empty when there's nothing to review.
     * Tools that support it set "review": true in the manifest and ask these items more often.
     */
    review: Object.freeze([...(host.manifest.review ? host.review ?? [] : [])]),

    /**
     * Report how this session is going, for the practice recap and history. Call it whenever the
     * tally changes; each report replaces the previous one. All fields are optional:
     * { summary, attempts, correct, reps, measurements: { name: number }, missed: [ "item" ] }.
     */
    result(result: SessionResult): void {
      const parsed = SessionResultSchema.safeParse(result);
      if (!parsed.success) {
        throw new TypeError(`lab.result: ${parsed.error.issues.map((i) => `${i.path.join(".") || "result"}: ${i.message}`).join("; ")}`);
      }
      host.report?.(parsed.data);
    },

    /** Save JSON-serializable progress or settings for this tool (≤ 100 KB). Replaces what was saved. */
    async save(data: unknown): Promise<void> {
      const size = jsonByteLength(data);
      if (size === Infinity) throw new TypeError("lab.save: data must be JSON-serializable");
      if (size > LIMITS.stateBytes) throw new RangeError(`lab.save: data is ${size} bytes; the limit is ${LIMITS.stateBytes}`);
      await host.request("storage.save", data);
    },

    /** Load what this tool last saved, or null. */
    async load<T = unknown>(): Promise<T | null> {
      return ((await host.request("storage.load")) ?? null) as T | null;
    },
  };
}

export type Lab = ReturnType<typeof createLab>;

declare global {
  interface Window {
    lab: Lab;
  }
}

/** Create `window.lab`, the base styles and the lab-* components. Call once, before tool code runs. */
export function installLab(host: LabHost): Lab {
  const lab = createLab(host);
  Object.defineProperty(window, "lab", { value: Object.freeze(lab), writable: false, configurable: false });
  installStyles();
  defineComponents(lab);

  // Browsers only start audio after a user gesture; resume on the first one.
  const unlock = () => { void lab.sound.unlock(); };
  document.addEventListener("pointerdown", unlock, { capture: true });
  document.addEventListener("keydown", unlock, { capture: true });
  return lab;
}
