import { describe, expect, it, vi } from "vitest";
import type { InputEvent } from "@practice-lab/protocol";
import { createToolTuning, type TuningOptions } from "../theory/tuning";

// The audio clock needs Web Audio; the times don't matter here.
vi.mock("./time", () => ({ wallClockToAudioTime: (at: number) => at / 1000 }));
const { createMic } = await import("./mic");

function micWith(tuning?: () => TuningOptions | null) {
  let send: (event: InputEvent) => void = () => {};
  const mic = createMic(
    {
      permissions: ["microphone"],
      request: async () => undefined,
      onInput: (listener) => {
        send = listener;
      },
    },
    tuning,
  );
  const readings: unknown[] = [];
  mic.onPitch((reading) => readings.push(reading));
  return {
    mic,
    readings,
    hear: (hz: number) => send({ kind: "pitch", hz, clarity: 0.9, at: 1000 }),
  };
}

describe("lab.mic readings and lab.tuning", () => {
  it("stays A4 = 440, equal temperament, without name or written, when no tuning is set", () => {
    const { mic, hear } = micWith();
    hear(442);
    expect(mic.pitch).toEqual({
      hz: 442,
      midi: 69,
      note: "A4",
      cents: 8,
      clarity: 0.9,
      time: 1,
    });
    const unset = micWith(() => null);
    unset.hear(442);
    expect(unset.mic.pitch).not.toHaveProperty("name");
  });

  it("follows the tool's reference, temperament, transpose and names once set", () => {
    const tuning = createToolTuning();
    const { mic, readings, hear } = micWith(() => tuning.current);
    tuning.set({ reference: 442 });
    hear(442);
    expect(mic.pitch).toMatchObject({
      midi: 69,
      note: "A4",
      cents: 0,
      name: "A4",
      written: 69,
    });

    tuning.set({ transpose: "Bb", names: "solfege" });
    hear(440 * 2 ** (-2 / 12)); // a sounding G4 is a written A4 on a B♭ instrument
    expect(mic.pitch).toMatchObject({
      midi: 67,
      note: "G4",
      cents: 0,
      name: "La4",
      written: 69,
    });

    tuning.set({ temperament: "just", key: "C" });
    hear(440 * 2 ** (-5 / 12)); // an equal-tempered E4 is 14 cents sharp of a just E in C
    expect(mic.pitch).toMatchObject({ midi: 64, cents: 14 });

    tuning.set(null);
    hear(442);
    expect(mic.pitch).toEqual({
      hz: 442,
      midi: 69,
      note: "A4",
      cents: 8,
      clarity: 0.9,
      time: 1,
    });
    expect(readings).toHaveLength(4);
  });
});

describe("lab.tuning.set", () => {
  it("checks settings, keeps a frozen copy and clears with null", () => {
    const tuning = createToolTuning();
    expect(tuning.current).toBeNull();
    expect(() => tuning.set({ reference: 300 })).toThrow(/400 to 499/);
    expect(tuning.current).toBeNull();
    const offsets = [0, 0, 0, 0, -14, 0, 0, 2, 0, 0, 0, 0];
    tuning.set({ temperament: offsets, key: "D" });
    offsets[0] = 40;
    expect(tuning.current).toEqual({
      temperament: [0, 0, 0, 0, -14, 0, 0, 2, 0, 0, 0, 0],
      key: "D",
    });
    expect(Object.isFrozen(tuning.current)).toBe(true);
    tuning.set(undefined);
    expect(tuning.current).toBeNull();
  });
});

describe("lab.mic.stop and lab.midi.stop", () => {
  const hostWith = (permissions: string[], start: () => Promise<unknown>) => {
    const sent: [string, unknown][] = [];
    return {
      sent,
      host: {
        permissions,
        request: (method: string, params?: unknown) => {
          sent.push([method, params]);
          return method === "input.start"
            ? start()
            : Promise.resolve(undefined);
        },
        onInput: () => {},
      },
    };
  };

  it("always asks the app to stop the mic, even after a start that timed out", async () => {
    const { host, sent } = hostWith(["microphone"], () =>
      Promise.reject(new Error("input.start timed out")),
    );
    const mic = createMic(host);
    await expect(mic.start()).rejects.toThrow("timed out");
    expect(mic.active).toBe(false);
    await mic.stop();
    expect(sent).toContainEqual(["input.stop", { source: "microphone" }]);
  });

  it("always asks the app to stop MIDI, and a start that finishes after stop() doesn't turn it back on", async () => {
    const { createMidi } = await import("./midi");
    let finishStart = () => {};
    const { host, sent } = hostWith(
      ["midi"],
      () =>
        new Promise<void>((resolve) => {
          finishStart = resolve;
        }),
    );
    const midi = createMidi(host);
    const starting = midi.start();
    await midi.stop();
    expect(sent).toContainEqual(["input.stop", { source: "midi" }]);
    finishStart();
    await starting;
    expect(midi.active).toBe(false);
    await midi.stop();
    expect(sent.filter(([method]) => method === "input.stop")).toHaveLength(2);
  });

  it("does nothing without the permission (there's nothing to stop)", async () => {
    const { host, sent } = hostWith([], () => Promise.resolve());
    await createMic(host).stop();
    const { createMidi } = await import("./midi");
    await createMidi(host).stop();
    expect(sent).toEqual([]);
  });
});

describe("lab.mic times with measured headphones (lab.timing)", () => {
  function micWithOutput(outputUnreported: () => number) {
    let send: (event: InputEvent) => void = () => {};
    const mic = createMic({
      permissions: ["microphone"],
      request: async () => undefined,
      onInput: (listener) => {
        send = listener;
      },
      inputLatencyMs: 10,
      outputUnreported,
    });
    const onsets: number[] = [];
    mic.onOnset((onset) => onsets.push(onset.time));
    return { mic, onsets, send: (event: InputEvent) => send(event) };
  }

  it("takes the unreported output delay off onset and pitch times, on top of the mic's own latency", () => {
    const { mic, onsets, send } = micWithOutput(() => 0.17);
    send({ kind: "onset", level: 0.5, at: 2000 });
    send({ kind: "pitch", hz: 440, clarity: 0.9, at: 3000 });
    expect(onsets[0]).toBeCloseTo(2 - 0.01 - 0.17);
    expect(mic.pitch?.time).toBeCloseTo(3 - 0.01 - 0.17);
  });

  it("takes the unreported output delay off MIDI times too (no microphone latency)", async () => {
    const { createMidi } = await import("./midi");
    let send: (event: InputEvent) => void = () => {};
    let unreported = () => 0.17;
    const midi = createMidi({
      permissions: ["midi"],
      request: async () => undefined,
      onInput: (listener) => {
        send = listener;
      },
      inputLatencyMs: 10,
      outputUnreported: () => unreported(),
    });
    const times: number[] = [];
    midi.onNote((note) => times.push(note.time));
    const note = {
      kind: "midi",
      type: "note-on",
      midi: 60,
      velocity: 0.8,
      channel: 1,
      input: "Keys",
      at: 2000,
    } as const;
    send(note);
    expect(times[0]).toBeCloseTo(2 - 0.17);
    unreported = () => {
      throw new Error("no timing");
    };
    send(note);
    expect(times[1]).toBeCloseTo(2);
  });

  it("keeps working on its own latency when the timing figure throws or isn't a number", () => {
    const throwing = micWithOutput(() => {
      throw new Error("no timing");
    });
    throwing.send({ kind: "onset", level: 0.5, at: 2000 });
    throwing.send({ kind: "pitch", hz: 440, clarity: 0.9, at: 3000 });
    expect(throwing.onsets[0]).toBeCloseTo(1.99);
    expect(throwing.mic.pitch?.time).toBeCloseTo(2.99);
    const odd = micWithOutput(() => Number.NaN);
    odd.send({ kind: "onset", level: 0.5, at: 2000 });
    expect(odd.onsets[0]).toBeCloseTo(1.99);
  });
});
