import { describe, expect, it, vi } from "vitest";
import {
  envelope,
  heardLoudness,
  hitsWithLoudness,
  loudAt,
  sourcesOf,
  withLoudness,
} from "./part-loudness";

const RATE = 22_050;
/** Seconds of sound, each second at its own level (a square wave: its RMS is its level). */
const sound = (...levels: number[]) => {
  const out = new Float32Array(levels.length * RATE);
  levels.forEach((level, s) => {
    for (let i = 0; i < RATE; i++) out[s * RATE + i] = i % 2 ? level : -level;
  });
  return out;
};
const note = (time: number, midi = 60, duration = 0.5) => ({
  midi,
  time,
  duration,
  velocity: 0.8,
});

describe("how loud each written note was in its own part (30 December 2026)", () => {
  it("measures a stretch, and nothing outside the sound", () => {
    const part = envelope(sound(0.5, 0.1), RATE);
    expect(loudAt(part, 0.2, 0.5)).toBeCloseTo(0.5, 2);
    expect(loudAt(part, 1.2, 1.5)).toBeCloseTo(0.1, 2);
    expect(loudAt(part, 5, 6)).toBe(0);
  });

  it("a note is as loud as its part is as it starts, and its velocity stays: the page is written from that", () => {
    const part = envelope(sound(0.5, 0.1), RATE);
    const [loud, soft] = withLoudness([note(0.2), note(1.2)], [part], 0.5);
    expect(loud!.loudness).toBeCloseTo(1, 1);
    expect(soft!.loudness).toBeCloseTo(0.2, 1);
    expect([loud!.velocity, soft!.velocity]).toEqual([0.8, 0.8]);
  });

  it("four notes together share the chord's sound: half as loud each", () => {
    const part = envelope(sound(0.5), RATE);
    const chord = withLoudness(
      [48, 52, 55, 60].map((m) => note(0.2, m)),
      [part],
      0.5,
    );
    for (const n of chord) expect(n.loudness).toBeCloseTo(0.5, 1);
  });

  it("where its own part is silent, the rest is read (an electric piano the separation left there)", () => {
    const own = envelope(sound(0.001, 0.4), RATE);
    const rest = envelope(sound(0.2, 0.9), RATE);
    const [left, there] = withLoudness([note(0.2), note(1.2)], [own, rest], 1);
    expect(left!.loudness).toBeCloseTo(0.2, 1);
    expect(there!.loudness).toBeCloseTo(0.4, 1);
  });

  it("a hit is as loud as the kit as it is struck", () => {
    const kit = envelope(sound(0.6, 0.3), RATE);
    const hits = hitsWithLoudness([{ time: 0.5 }, { time: 1.5 }], kit, 0.6);
    expect(hits[0]!.loudness).toBeCloseTo(1, 1);
    expect(hits[1]!.loudness).toBeCloseTo(0.5, 1);
  });

  it("knows where each instrument is", () => {
    expect(sourcesOf("distorted_electric_guitar")[0]).toBe("guitar");
    expect(sourcesOf("organ")[0]).toBe("piano");
    expect(sourcesOf("electric_bass")).toEqual(["bass"]);
    expect(sourcesOf("contrabass")).toEqual(["bass"]);
    expect(sourcesOf("voice")).toEqual(["vocals"]);
    expect(sourcesOf("flutes")).toEqual(["rest"]);
  });

  it("reads each part once, and a song with only the four parts from `other`", async () => {
    const files: Record<string, Float32Array> = {
      other: sound(0.3),
      bass: sound(0.6),
      drums: sound(0.6),
    };
    const read = vi.fn(async (source: string) => {
      if (!files[source]) throw new Error("no part");
      return files[source];
    });
    const heard = {
      parts: [
        { instrument: "electric_piano", notes: [note(0.2)] },
        { instrument: "electric_bass", notes: [note(0.2, 40)] },
      ],
      drums: [{ drum: "kick" as const, time: 0.5, strength: 1 }],
    };
    const got = await heardLoudness(heard, read, RATE, 0.6);
    await heardLoudness(heard, read, RATE, 0.6);
    expect(got.parts[0]!.notes[0]!.loudness).toBeCloseTo(0.5, 1);
    expect(got.parts[1]!.notes[0]!.loudness).toBeCloseTo(1, 1);
    expect(got.drums[0]!.loudness).toBeCloseTo(1, 1);
    expect(read.mock.calls.filter(([s]) => s === "bass")).toHaveLength(1);
  });

  it("parts that can't be read leave the notes as they were", async () => {
    const heard = {
      parts: [{ instrument: "voice", notes: [note(0.2)] }],
      drums: [],
    };
    const got = await heardLoudness(
      heard,
      () => Promise.reject(new Error("gone")),
      RATE,
      0.5,
    );
    expect(got.parts).toEqual(heard.parts);
  });
});
