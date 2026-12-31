import { describe, expect, it, vi, type Mock } from "vitest";
import { createCancelable } from "../timing/cancelable";
import {
  createStopGate,
  disposeLive,
  holdSynth,
  playSynth,
  releaseSynth,
} from "./sound";

// The audible side, in a real browser: tests/e2e/tool-page/sandbox.spec.ts, "keeps sounds that end early".
describe("disposeLive", () => {
  it("frees a finished node when playing live", () => {
    const node = { context: { isOffline: false }, dispose: vi.fn() };
    disposeLive(node);
    expect(node.dispose).toHaveBeenCalledOnce();
  });

  it("keeps it in an offline render, whose audio isn't made yet", () => {
    const node = { context: { isOffline: true }, dispose: vi.fn() };
    disposeLive(node);
    expect(node.dispose).not.toHaveBeenCalled();
  });
});

describe("a synth's notes and Stop", () => {
  it("a held note isn't ended by the same pitch played meanwhile", () => {
    const voices: {
      midi: number;
      released: boolean;
      voice: { triggerRelease: Mock<(at: number) => void> };
    }[] = [];
    // As PolySynth: a release ends the first note of its pitch that isn't released.
    const synth = {
      _activeVoices: voices,
      triggerAttack: (midi: number) =>
        voices.push({
          midi,
          released: false,
          voice: { triggerRelease: vi.fn() },
        }),
      triggerRelease: (midi: number, at: number) => {
        const one = voices.find((v) => v.midi === midi && !v.released);
        one?.voice.triggerRelease(at);
        if (one) one.released = true;
      },
    };
    const release = holdSynth(synth as never, 60, 0, 1);
    synth.triggerAttack(60);
    synth.triggerRelease(60, 2);
    expect(voices.map((v) => v.released)).toEqual([false, true]);
    release(3);
    release(4);
    expect(voices[0]!.voice.triggerRelease.mock.calls).toEqual([[3]]);
  });

  it("leaves the next run's note of the same pitch to its own end", () => {
    let now = 0;
    let nextId = 0;
    const timers = new Map<number, { at: number; go: () => void }>();
    const queued = createCancelable({
      now: () => now,
      setTimeout: (go, seconds) => {
        timers.set(++nextId, { at: now + seconds, go });
        return nextId;
      },
      clearTimeout: (id) => void timers.delete(id),
    });
    const until = (time: number) => {
      now = time;
      for (const [id, timer] of [...timers])
        if (timer.at <= now && timers.delete(id)) timer.go();
    };
    // As Tone's PolySynth: an end goes to the first note of that pitch not marked as ended.
    const active: { note: number; run: number; released: boolean }[] = [];
    const ended: [number, number][] = [];
    let run = 1;
    const synth = {
      _activeVoices: active,
      triggerAttack: (note: number) =>
        active.push({ note, run, released: false }),
      triggerRelease: (note: number, at: number) => {
        const voice = active.find((v) => v.note === note && !v.released);
        if (!voice) return;
        voice.released = true;
        ended.push([voice.run, at]);
      },
      releaseAll: () => {},
    };
    playSynth(queued, synth as never, 440, 4, 0, 1);
    until(1);
    queued.cancel();
    releaseSynth(synth as never);
    run = 2;
    playSynth(queued, synth as never, 440, 4, 1.2, 1);
    until(4.5);
    expect(ended).toEqual([]);
    until(5.3);
    expect(ended).toEqual([[2, 5.2]]);
  });
});

/** A gain parameter with just enough automation to say what is heard at any time. */
function param() {
  let events: { kind: "set" | "ramp"; value: number; time: number }[] = [];
  const at = (time: number) => {
    let value = 1;
    let from = 0;
    for (const event of events) {
      if (event.time <= time) {
        value = event.value;
        from = event.time;
      } else {
        if (event.kind === "ramp")
          value +=
            ((event.value - value) * (time - from)) / (event.time - from);
        break;
      }
    }
    return value;
  };
  const add = (kind: "set" | "ramp") => (value: number, time: number) => {
    const last = events.at(-1);
    if (last) expect(time).toBeGreaterThanOrEqual(last.time);
    events.push({ kind, value, time });
  };
  return {
    at,
    getValueAtTime: at,
    setValueAtTime: add("set"),
    linearRampToValueAtTime: add("ramp"),
    cancelScheduledValues: (time: number) => {
      events = events.filter((event) => event.time < time);
    },
  };
}

describe("the music bus after Stop", () => {
  it("opens for the earliest sound, whichever is asked for first", () => {
    const gain = param();
    const gate = createStopGate(() => {});
    gate.close(gain, 10);
    // An offbeat chord queued first, then the downbeat's bass, then a key pressed now.
    gate.open(gain, 11, 12.4);
    expect(gain.at(12.3)).toBe(0);
    gate.open(gain, 11, 12);
    expect(gain.at(11.9)).toBe(0);
    expect(gain.at(12)).toBe(1);
    gate.open(gain, 11.2, 11.2);
    expect(gain.at(11.22)).toBe(1);
    // Open now: a later sound changes nothing.
    gate.open(gain, 11.3, 12);
    expect(gain.at(11.4)).toBe(1);
  });

  it("opens by itself after 2.5 s, however late the first sound is", () => {
    const gain = param();
    const gate = createStopGate(() => {});
    gate.close(gain, 10);
    gate.open(gain, 10.1, 14);
    expect(gain.at(12)).toBe(0);
    expect(gain.at(13)).toBe(1);
  });

  it("finishes the fade when play is pressed just after Stop, instead of bringing the old sound back", () => {
    const gain = param();
    const gate = createStopGate(() => {});
    gate.close(gain, 10);
    gate.open(gain, 10.01, 10.2);
    expect(gain.at(10.02)).toBeLessThan(0.5);
    expect(gain.at(10.05)).toBe(0);
    expect(gain.at(10.2)).toBe(1);
  });

  // Chromium 159 drops a planned change when the sound ends before it is due (the audible side, in real browsers:
  // tests/e2e/tool-page/play-after-stop.spec.ts).
  it("is kept awake until it has opened, again from each Stop", () => {
    const awake = vi.fn();
    const gate = createStopGate(awake);
    gate.close(param(), 10);
    gate.close(param(), 11);
    expect(awake.mock.calls.map(([until]) => until)).toEqual([
      expect.closeTo(12.6),
      expect.closeTo(13.6),
    ]);
  });

  it("is set open by the first sound handed over after its time, once, and never before", () => {
    const gain = param();
    const gate = createStopGate(() => {});
    const set = vi.spyOn(gain, "setValueAtTime");
    gate.settle(gain, 9);
    expect(set).not.toHaveBeenCalled();
    gate.close(gain, 10);
    set.mockClear();
    gate.settle(gain, 11);
    expect(set).not.toHaveBeenCalled();
    gate.settle(gain, 13);
    gate.settle(gain, 14);
    expect(set.mock.calls).toEqual([[1, 13]]);
    // Opened early by a sound: the next one checks.
    gate.close(gain, 20);
    gate.open(gain, 20.5, 20.6);
    set.mockClear();
    gate.settle(gain, 20.5);
    gate.settle(gain, 21);
    expect(set.mock.calls).toEqual([[1, 21]]);
  });

  it("stays closed after two Stops in a row, and after a Stop while it opens", () => {
    const gain = param();
    const gate = createStopGate(() => {});
    gate.close(gain, 10);
    gate.close(gain, 10.01);
    expect(gain.at(10.05)).toBe(0);
    expect(gain.at(12.4)).toBe(0);
    gate.open(gain, 11, 11.1);
    gate.close(gain, 11.095);
    expect(gain.at(11.13)).toBe(0);
    gate.settle(gain, 11.2);
    expect(gain.at(13)).toBe(0);
    expect(gain.at(13.7)).toBe(1);
  });
});
