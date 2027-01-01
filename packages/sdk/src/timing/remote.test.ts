import { describe, expect, it } from "vitest";
import {
  connectRemote,
  readsAsStop,
  SILENCE_SECONDS,
  silentWav,
  SOUND_TAIL_MS,
} from "./remote";
import { printed } from "../ui/keys/keys-overlay";

/** A browser tab with a tool: the clock, the media session, the silent loop and the Start/Stop button. */
function browser(
  options: {
    button?: "none" | "play" | "stop";
    looper?: { status: string; length: number };
    refuse?: boolean;
  } = {},
) {
  let time = 0;
  const timers: { at: number; callback: () => void }[] = [];
  const log: string[] = [];
  const handlers = new Map<string, (() => void) | null>();
  const clockListeners = new Map<string, (() => void)[]>();
  const clock = {
    running: false,
    start() {
      this.running = true;
      for (const listener of clockListeners.get("start") ?? []) listener();
    },
    stop() {
      this.running = false;
      log.push("clock.stop");
      for (const listener of clockListeners.get("stop") ?? []) listener();
    },
    on(event: "start" | "stop", listener: () => void) {
      clockListeners.set(event, [
        ...(clockListeners.get(event) ?? []),
        listener,
      ]);
    },
  };
  const session = {
    metadata: null as unknown,
    playbackState: "none",
    setActionHandler(action: string, handler: (() => void) | null) {
      handlers.set(action, handler);
    },
  };
  let label = options.button === "stop" ? "Stop" : "Play";
  const button =
    options.button === "none"
      ? null
      : ({
          getAttribute: (name: string) =>
            name === "aria-label" ? label : null,
          closest: () => null,
          get textContent() {
            return label;
          },
          click() {
            log.push(`click ${label}`);
            if (label === "Play") {
              label = "Stop";
              clock.start();
            } else {
              label = "Play";
              clock.stop();
            }
          },
        } as unknown as HTMLButtonElement);
  const looperListeners: ((state: { status: string }) => void)[] = [];
  const looper = options.looper
    ? {
        state: options.looper,
        async play() {
          log.push("looper.play");
        },
        async stop() {
          log.push("looper.stop");
        },
        onChange(listener: (state: { status: string }) => void) {
          looperListeners.push(listener);
        },
      }
    : undefined;
  const retries: (() => void)[] = [];
  const remote = connectRemote({
    title: "Standard Metronome",
    clock,
    sound: { stopAll: () => log.push("stopAll") },
    looper,
    startStop: () => button,
    mediaSession: () => session,
    metadata: (init) => ({ ...init }),
    silence: () => ({
      play() {
        log.push("silence.play");
        return options.refuse ? Promise.reject(new Error("no")) : undefined;
      },
      pause: () => log.push("silence.pause"),
    }),
    onNextPress: (retry) => retries.push(retry),
    now: () => time,
    setTimeout: (callback, ms) => void timers.push({ at: time + ms, callback }),
  });
  return {
    remote,
    clock,
    session,
    handlers,
    log,
    retries,
    looper,
    looperChanged: () =>
      looperListeners.forEach((listener) => listener(looper!.state)),
    press: (action: string) => handlers.get(action)?.(),
    wait(ms: number) {
      time += ms;
      for (const timer of timers.filter((t) => t.at <= time)) {
        timers.splice(timers.indexOf(timer), 1);
        timer.callback();
      }
    },
  };
}

describe("headset and lock-screen buttons in a browser (pass 3 H2)", () => {
  it("names the tool and handles Play, Pause and Stop", () => {
    const tab = browser();
    expect(tab.session.metadata).toEqual({
      title: "Standard Metronome",
      artist: "Practice Lab",
    });
    expect([...tab.handlers.keys()]).toEqual(["play", "pause", "stop"]);
    expect(tab.remote.active).toBe(true);
  });

  it("Play presses the tool's Start, and the lock screen then shows it playing", () => {
    const tab = browser();
    tab.press("play");
    expect(tab.log).toEqual(["click Play", "silence.play"]);
    expect(tab.session.playbackState).toBe("playing");
    expect(tab.remote.playing).toBe(true);
  });

  it("Pause presses the tool's Stop, and the silent loop pauses with it", () => {
    const tab = browser();
    tab.press("play");
    tab.press("pause");
    expect(tab.log).toEqual([
      "click Play",
      "silence.play",
      "click Stop",
      "clock.stop",
      "silence.pause",
    ]);
    expect(tab.session.playbackState).toBe("paused");
  });

  it("Pause never starts anything: a button that reads Play is left alone, and the music stops", () => {
    const tab = browser();
    tab.remote.sounded();
    tab.press("pause");
    expect(tab.log).not.toContain("click Play");
    expect(tab.log).toContain("stopAll");
    expect(tab.session.playbackState).toBe("paused");
  });

  it("a note counts as playing for a few seconds, then the tool is paused again", () => {
    const tab = browser();
    tab.remote.sounded();
    expect(tab.session.playbackState).toBe("playing");
    tab.wait(SOUND_TAIL_MS + 100);
    expect(tab.session.playbackState).toBe("paused");
    expect(tab.log).toEqual(["silence.play", "silence.pause"]);
  });

  it("a drone plays until it stops, and stopAll ends them all", () => {
    const tab = browser({ button: "none" });
    const first = tab.remote.droneStarted();
    tab.remote.droneStarted();
    tab.wait(SOUND_TAIL_MS * 3);
    expect(tab.remote.playing).toBe(true);
    first();
    first();
    expect(tab.remote.playing).toBe(true);
    tab.remote.stoppedAll();
    expect(tab.remote.playing).toBe(false);
    expect(tab.session.playbackState).toBe("paused");
  });

  it("a tool's own Play and Pause replace the built-in ones, until removed", () => {
    const tab = browser();
    const remove = tab.remote.handle({
      play: () => tab.log.push("own play"),
      pause: () => tab.log.push("own pause"),
    });
    tab.press("play");
    tab.press("stop");
    expect(tab.log).toEqual(["own play", "own pause"]);
    remove();
    tab.press("play");
    expect(tab.log).toContain("click Play");
  });

  it("with no Start/Stop button, a stopped Looper plays and a playing one stops", () => {
    const tab = browser({
      button: "none",
      looper: { status: "stopped", length: 4 },
    });
    tab.press("play");
    expect(tab.log).toEqual(["looper.play"]);
    tab.looper!.state.status = "playing";
    tab.looperChanged();
    expect(tab.session.playbackState).toBe("playing");
    tab.press("pause");
    expect(tab.log).toContain("looper.stop");
  });

  it("a silent loop the browser refused without a press starts on the next press", () => {
    const tab = browser({ refuse: true });
    tab.press("play");
    return Promise.resolve().then(() => {
      expect(tab.retries).toHaveLength(1);
      tab.retries[0]!();
      expect(tab.log.filter((line) => line === "silence.play")).toHaveLength(2);
    });
  });

  it("does nothing, and throws nothing, where there is no media session", () => {
    const clock = { running: false, stop() {}, on() {} };
    const remote = connectRemote({
      title: "Tool",
      clock,
      sound: { stopAll() {} },
      mediaSession: () => undefined,
      silence: () => null,
    });
    expect(remote.active).toBe(false);
    remote.sounded();
    expect(remote.playing).toBe(true);
  });

  it("reads Stop, Pause, aria-pressed and a playing <lab-play-button> as Stop", () => {
    const element = (label: string, pressed?: string, playing?: boolean) =>
      ({
        getAttribute: (name: string) =>
          name === "aria-pressed" ? (pressed ?? null) : null,
        closest: () => (playing === undefined ? null : { playing }),
        textContent: label,
      }) as unknown as Element;
    expect(readsAsStop(element("Stop listening"))).toBe(true);
    expect(readsAsStop(element("Pause"))).toBe(true);
    expect(readsAsStop(element("Play"))).toBe(false);
    expect(readsAsStop(element("Mute", "true"))).toBe(true);
    expect(readsAsStop(element("Start drone", undefined, true))).toBe(true);
    expect(readsAsStop(element("Stop drone", undefined, false))).toBe(false);
  });
});

describe("the silent loop", () => {
  it("is a 10-second 8-bit WAV of silence", () => {
    const wav = silentWav();
    const text = (at: number) => String.fromCharCode(...wav.slice(at, at + 4));
    expect(text(0)).toBe("RIFF");
    expect(text(8)).toBe("WAVE");
    expect(text(36)).toBe("data");
    const view = new DataView(wav.buffer);
    expect(view.getUint32(40, true)).toBe(SILENCE_SECONDS * 8000);
    expect(wav.length).toBe(44 + SILENCE_SECONDS * 8000);
    expect(wav.slice(44).every((sample) => sample === 128)).toBe(true);
  });
});

describe("keys in the ? list", () => {
  it("prints keys as they are on the keyboard", () => {
    expect(printed(" ")).toBe("Space");
    expect(printed("space")).toBe("Space");
    expect(printed("Escape")).toBe("Esc");
    expect(printed("t")).toBe("T");
    expect(printed("Shift+T")).toBe("Shift+T");
  });
});
