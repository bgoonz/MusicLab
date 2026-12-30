import { describe, expect, it } from "vitest";
import {
  connectAudioSession,
  createAudioSession,
  RESUME_RETRIES_MS,
  type ContextLike,
} from "./audio-session";

/**
 * A stand-in for an iPhone's audio context: setting the session type, like opening the microphone,
 * can interrupt it, and only resume() brings it back.
 */
class FakeContext implements ContextLike {
  state = "suspended";
  resumes = 0;
  #listeners: (() => void)[] = [];
  addEventListener(_type: "statechange", listener: () => void) {
    this.#listeners.push(listener);
  }
  set(state: string) {
    this.state = state;
    for (const listener of this.#listeners) listener();
  }
  resume() {
    this.resumes += 1;
    this.set("running");
    return Promise.resolve();
  }
}

/** A session whose type change interrupts the context, as iOS does when it reconfigures. */
function fakePage() {
  const context = new FakeContext();
  const changes: string[] = [];
  let type = "auto";
  const session = {
    get type() {
      return type;
    },
    set type(value: string) {
      type = value;
      changes.push(value);
      if (context.state === "running") context.set("interrupted");
    },
  };
  const timers: (() => void)[] = [];
  const audio = createAudioSession({
    session: () => session,
    context: () => context,
    setTimeout: (callback) => void timers.push(callback),
  });
  const flush = () => {
    for (const timer of timers.splice(0)) timer();
  };
  return { audio, session, context, changes, flush };
}

describe("the tool's audio session", () => {
  it("asks for playback on a tap, so the metronome plays through the silent switch", () => {
    const { audio, session } = fakePage();
    audio.unlocked();
    expect(session.type).toBe("playback");
  });

  it("never asks for playback while the app has a microphone open (the 1.0 (2) calibration bug)", () => {
    const { audio, session, changes } = fakePage();
    audio.unlocked();
    audio.setAppCapturing(true);
    expect(session.type).toBe("play-and-record");
    // Every tap in the tool runs unlock again: it must not switch the session back.
    audio.apply();
    audio.unlocked();
    expect(session.type).toBe("play-and-record");
    expect(changes).toEqual(["playback", "play-and-record"]);
  });

  it("asks for play-and-record while its own lab.mic listens, and playback after", () => {
    const { audio, session } = fakePage();
    audio.unlocked();
    audio.setMicActive(true);
    expect(session.type).toBe("play-and-record");
    expect(audio.capturing).toBe(true);
    audio.setMicActive(false);
    expect(session.type).toBe("playback");
  });

  it("stays play-and-record until both the app and the tool have stopped listening", () => {
    const { audio, session } = fakePage();
    audio.setMicActive(true);
    audio.setAppCapturing(true);
    audio.setMicActive(false);
    expect(session.type).toBe("play-and-record");
    audio.setAppCapturing(false);
    expect(session.type).toBe("playback");
  });

  it("resumes the context the microphone interrupted, at once and again a moment later", () => {
    const { audio, context, flush } = fakePage();
    audio.unlocked();
    void context.resume(); // the tap's Tone.start()
    audio.setAppCapturing(true);
    // The type change interrupted it; the statechange handler resumed it straight away.
    expect(context.state).toBe("running");
    context.set("suspended"); // iOS changed the sample rate a moment later
    expect(context.state).toBe("running");
    const before = context.resumes;
    context.state = "suspended"; // silently, with no statechange
    flush();
    expect(context.state).toBe("running");
    expect(context.resumes).toBeGreaterThan(before);
    expect(RESUME_RETRIES_MS.length).toBeGreaterThan(1);
  });

  it("doesn't start sound before a tap (browsers would refuse, and tools shouldn't play unasked)", () => {
    const { audio, context, flush } = fakePage();
    audio.setAppCapturing(true);
    flush();
    expect(context.resumes).toBe(0);
    expect(context.state).toBe("suspended");
  });

  it("resumes after a call or the lock screen interrupted it", () => {
    const { audio, context } = fakePage();
    audio.unlocked();
    void context.resume();
    context.set("interrupted");
    expect(context.state).toBe("running");
  });

  it("leaves a suspend the musician asked for (the lock screen's Pause) as it is", () => {
    const { audio, context } = fakePage();
    audio.unlocked();
    context.set("running");
    let paused = true;
    audio.onSuspended(() => paused);
    context.set("suspended");
    expect(context.state).toBe("suspended");
    expect(context.resumes).toBe(0);
    paused = false;
    context.set("suspended");
    expect(context.state).toBe("running");
    audio.onSuspended(() => true);
    context.set("interrupted");
    expect(context.state).toBe("running");
  });

  it("resumes on request once sound has started", () => {
    const { audio, context } = fakePage();
    audio.resume();
    expect(context.resumes).toBe(0);
    audio.unlocked();
    audio.resume();
    expect(context.state).toBe("running");
  });

  it("leaves a closed context alone", () => {
    const { audio, context, flush } = fakePage();
    audio.unlocked();
    context.state = "closed";
    audio.setAppCapturing(true);
    flush();
    expect(context.resumes).toBe(0);
  });

  it("does nothing to the session where there's none (every browser but Safari)", () => {
    const audio = createAudioSession({ session: () => undefined });
    expect(() => {
      audio.unlocked();
      audio.setAppCapturing(true);
    }).not.toThrow();
    expect(audio.type).toBe("play-and-record");
  });

  it("never throws when setting the type throws", () => {
    const audio = createAudioSession({
      session: () => ({
        get type() {
          return "auto";
        },
        set type(_value: string) {
          throw new Error("not allowed");
        },
      }),
    });
    expect(() => audio.unlocked()).not.toThrow();
  });

  it("follows the app's capture event and lab.mic (as createLab connects them)", () => {
    const { audio, session } = fakePage();
    const inputs: ((event: { kind: string; on?: boolean }) => void)[] = [];
    const mics: ((active: boolean) => void)[] = [];
    connectAudioSession(audio, {
      onInput: (listener) => void inputs.push(listener),
      mic: { onChange: (listener) => void mics.push(listener) },
    });
    audio.unlocked();
    for (const listener of inputs) listener({ kind: "capture", on: true });
    expect(session.type).toBe("play-and-record");
    for (const listener of inputs) listener({ kind: "level" });
    expect(session.type).toBe("play-and-record");
    for (const listener of inputs) listener({ kind: "capture", on: false });
    expect(session.type).toBe("playback");
    for (const listener of mics) listener(true);
    expect(session.type).toBe("play-and-record");
  });
});
