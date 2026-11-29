import { LIMITS, SDK_VERSION, jsonByteLength, type InputEvent, type RequestMethod, type ToolManifest } from "@practice-lab/protocol";
import { createClock } from "./clock";
import { centsFrom, describePitch, scoreTiming } from "./input/analysis";
import { createMic } from "./input/mic";
import { createMidi } from "./input/midi";
import { notation } from "./notation";
import { random } from "./random";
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

/** What the SDK needs from whoever embeds it (the sandbox bootstrap). */
export interface LabHost {
  manifest: ToolManifest;
  request(method: RequestMethod, params?: unknown): Promise<unknown>;
  /** Register for musical input events the host forwards (microphone and MIDI). */
  onInput(listener: (event: InputEvent) => void): void;
}

function createLab(host: LabHost) {
  const sound = createSound();
  const input = { permissions: host.manifest.permissions, request: host.request, onInput: host.onInput };
  const clock = createClock(sound);
  return {
    version: SDK_VERSION,
    /** The running tool's manifest. */
    tool: Object.freeze({ ...host.manifest }),
    clock,
    sound,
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
      /** Cents between a frequency and a target MIDI note (positive = sharp). */
      cents: centsFrom,
      /** Note name, MIDI number and cents for a frequency. */
      pitch: describePitch,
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
