/**
 * The tools that play sound while the microphone listens (docs/investigations/
 * ios-mic-audio-inventory-2026-12-10.md, and Wait-Mode Play-Along since it listens by default). On TestFlight 1.0 (2) Gap Click Ramp played no count-in in
 * microphone mode and calibration heard 2 of 8 clicks: every tap in the tool set the iPhone's shared
 * audio session to "playback", which turns the app page's microphone off, and nothing resumed the
 * tool's sound after the microphone opened.
 *
 * For each tool this runs what happens on the phone against a stand-in audio session and context:
 * a tap starts sound, the tool opens the microphone its own way (lab.mic.start, or the app's looper
 * or takes, which tell the tool through the "capture" event), the musician taps again while it
 * listens, then it stops. The session must be play-and-record the whole time anything listens, and
 * the tool's sound must be running again after every change.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { InputEvent, RequestMethod } from "../packages/protocol/src/index";
import { parseToolFile } from "../packages/protocol/src/index";
import {
  connectAudioSession,
  createAudioSession,
  type ContextLike,
} from "../packages/sdk/src/audio-session";
import { createMic } from "../packages/sdk/src/input/mic";

/** Inventory order; Play It as Written is sight-reading-listen. */
const AT_RISK = [
  ["gap-click-ramp", "Gap Click Ramp"],
  ["rhythm-reading", "Rhythm Reading"],
  ["polyrhythm-trainer", "Polyrhythm Trainer"],
  ["trade-fours", "Trade Fours"],
  ["sight-reading-listen", "Play It as Written"],
  ["sight-reading-placement", "Sight-Reading Placement Test"],
  ["intonation-drone", "Intonation Drone"],
  ["vibrato-range-coach", "Vibrato and Range Coach"],
  ["vocal-warm-ups", "Vocal Warm-Ups"],
  ["sing-back", "Sing-Back"],
  ["looper", "Looper Pedal"],
  ["chord-change-minute", "Chord-Change Minute"],
  ["chromatic-tuner", "Chromatic Tuner"],
  ["fretboard-finder", "Fretboard Finder"],
  ["note-reader", "Note Reader"],
  ["wait-mode-play-along", "Wait-Mode Play-Along"],
] as const;

const read = (id: string) =>
  readFileSync(join(import.meta.dirname, `${id}.html`), "utf8");

class FakeContext implements ContextLike {
  state = "suspended";
  #listeners: (() => void)[] = [];
  addEventListener(_type: "statechange", listener: () => void) {
    this.#listeners.push(listener);
  }
  set(state: string) {
    this.state = state;
    for (const listener of this.#listeners) listener();
  }
  resume() {
    this.set("running");
    return Promise.resolve();
  }
}

/**
 * A phone: one audio session shared by the app page and the tool, which (like iOS) interrupts the
 * tool's context whenever its type changes, and turns the app's microphone deaf while it's playback.
 */
function phone() {
  const context = new FakeContext();
  let type = "auto";
  const deafWhileListening: string[] = [];
  let appListening = false;
  const session = {
    get type() {
      return type;
    },
    set type(value: string) {
      type = value;
      if (appListening && value === "playback") deafWhileListening.push(value);
      if (context.state === "running") context.set("interrupted");
    },
  };
  const timers: (() => void)[] = [];
  const audio = createAudioSession({
    session: () => session,
    context: () => context,
    setTimeout: (callback) => void timers.push(callback),
  });
  const listeners = new Set<(event: InputEvent) => void>();
  const send = (event: InputEvent) => {
    for (const listener of listeners) listener(event);
  };
  /** The app page: opening a microphone sets play-and-record and tells the tool (services/audio-session.ts). */
  const app = {
    open() {
      appListening = true;
      type = "play-and-record";
      send({ kind: "capture", on: true });
    },
    close() {
      appListening = false;
      type = "playback";
      send({ kind: "capture", on: false });
    },
  };
  const host = {
    permissions: ["microphone", "record", "midi"],
    onInput: (listener: (event: InputEvent) => void) =>
      void listeners.add(listener),
    async request(method: RequestMethod) {
      if (method === "input.start") app.open();
      if (method === "input.stop") {
        app.close();
        send({ kind: "stopped", source: "microphone" });
      }
      return null;
    },
  };
  const mic = createMic(host);
  connectAudioSession(audio, { onInput: host.onInput, mic });
  /** A tap in the tool: the SDK's unlock (session first, then Tone.start). */
  const tap = () => {
    audio.apply();
    if (context.state !== "running") void context.resume();
    audio.unlocked();
  };
  const settle = () => {
    for (const timer of timers.splice(0)) timer();
  };
  return {
    audio,
    context,
    mic,
    app,
    tap,
    settle,
    get type() {
      return type;
    },
    deafWhileListening,
  };
}

describe("tools that play while the microphone listens (iPhone audio session)", () => {
  for (const [id, title] of AT_RISK) {
    describe(title, () => {
      const source = read(id);
      const { manifest } = parseToolFile(source);
      const usesMic = /\blab\.mic\.start\b/.test(source);
      const usesAppRecorder = /\blab\.(looper|takes)\b/.test(source);

      it("listens through a path the app tells the tool about", () => {
        expect(manifest.title.toLowerCase()).toContain(
          title.split(" ")[0]!.toLowerCase(),
        );
        expect(usesMic || usesAppRecorder).toBe(true);
        if (usesMic) expect(manifest.permissions).toContain("microphone");
        if (usesAppRecorder) expect(manifest.permissions).toContain("record");
      });

      it("keeps the microphone hearing and the sound playing through start, taps and stop", async () => {
        const device = phone();
        device.tap(); // Start, or the count-in
        expect(device.type).toBe("playback");
        expect(device.context.state).toBe("running");

        if (usesMic) await device.mic.start();
        else device.app.open(); // the app's looper or takes open the microphone
        expect(device.type).toBe("play-and-record");
        device.settle();
        expect(device.context.state).toBe("running");

        // Taps while listening (claps on the screen, Stop, a setting) must not make it deaf.
        device.tap();
        device.tap();
        expect(device.type).toBe("play-and-record");
        expect(device.deafWhileListening).toEqual([]);
        expect(device.context.state).toBe("running");

        // iOS changes the sample rate a moment after capture starts and suspends the context.
        device.context.set("suspended");
        expect(device.context.state).toBe("running");

        if (usesMic) await device.mic.stop();
        else device.app.close();
        device.settle();
        expect(device.type).toBe("playback");
        expect(device.context.state).toBe("running");
      });

      it("stays play-and-record while calibration or the tuner popup listens over it", async () => {
        const device = phone();
        device.tap();
        device.app.open(); // calibration's clicks, or the tuner popup
        device.tap();
        expect(device.type).toBe("play-and-record");
        expect(device.deafWhileListening).toEqual([]);
        device.app.close();
        device.tap();
        expect(device.type).toBe("playback");
      });
    });
  }

  it("covers every template that can listen", () => {
    const listed = new Set<string>(AT_RISK.map(([id]) => id));
    const listening = readdirSync(import.meta.dirname)
      .filter((file) => file.endsWith(".html"))
      .map((file) => parseToolFile(read(file.replace(/\.html$/, ""))).manifest)
      .filter(
        (manifest) =>
          manifest.permissions.includes("microphone") ||
          manifest.permissions.includes("record"),
      )
      .map((manifest) => manifest.id);
    expect(listening.filter((id) => !listed.has(id))).toEqual([]);
  });
});
