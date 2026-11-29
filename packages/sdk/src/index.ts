import { LIMITS, SDK_VERSION, jsonByteLength, type StorageMethod, type ToolManifest } from "@practice-lab/protocol";
import { createClock } from "./clock";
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

/** What the SDK needs from whoever embeds it (the sandbox bootstrap). */
export interface LabHost {
  manifest: ToolManifest;
  request(method: StorageMethod, params?: unknown): Promise<unknown>;
}

function createLab(host: LabHost) {
  const sound = createSound();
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
