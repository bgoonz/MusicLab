import { describe, expect, it } from "vitest";
import type { TranscribedNote } from "@practice-lab/protocol";
import { findRhythm } from "./rhythm";

/** Notes from lengths in quarters (negative is a rest), played with a seeded wobble. */
function play(
  lengths: number[],
  bpm: number,
  options: { jitter?: number; legato?: number; low?: number[] } = {},
) {
  let seed = 7;
  const random = () =>
    ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const notes: TranscribedNote[] = [];
  let at = 0;
  lengths.forEach((length, i) => {
    const beat = 60 / bpm;
    if (length > 0)
      notes.push({
        midi: options.low?.includes(i) ? 48 : 67 + (i % 5),
        time: 0.4 + at * beat + random() * (options.jitter ?? 0),
        duration: length * beat * (options.legato ?? 0.9),
        velocity: 0.6,
      });
    at += Math.abs(length);
  });
  return notes;
}
const written = (notes: TranscribedNote[]) => {
  const r = findRhythm(notes)!;
  return { ...r, lengths: r.notes.map((n) => n.length / 12) };
};

describe("findRhythm", () => {
  it("writes a plain tune in four as it was played", () => {
    const line = [1, 1, 0.5, 0.5, 1, 1, 1, 2, 1, 1, 0.5, 0.5, 1, 1, 1, 2];
    const r = written(play(line, 100, { jitter: 0.015 }));
    expect(r.meter).toEqual({ beats: 4, beatType: 4 });
    expect(Math.abs(r.tempo - 100)).toBeLessThanOrEqual(2);
    expect(r.lengths).toEqual(line);
    expect(r.notes[0]!.start).toBe(0);
  });
  it("hears three in a bar", () => {
    const line = [2, 1, 2, 1, 1, 1, 1, 3, 2, 1, 2, 1, 1, 1, 1, 3];
    const r = written(play(line, 110, { jitter: 0.012 }));
    expect(r.meter).toEqual({ beats: 3, beatType: 4 });
    expect(r.lengths).toEqual(line);
  });
  it("hears six eighths", () => {
    const line = [
      1, 0.5, 1, 0.5, 0.5, 0.5, 0.5, 1.5, 1, 0.5, 1, 0.5, 0.5, 0.5, 0.5, 1.5,
    ].concat([1, 0.5, 1, 0.5, 0.5, 0.5, 0.5, 1.5]);
    const r = written(play(line, 120, { jitter: 0.01 }));
    expect(r.meter).toEqual({ beats: 6, beatType: 8 });
    expect(r.lengths).toEqual(line);
  });
  it("keeps triplets beside eighths and sixteenths", () => {
    const t = 1 / 3;
    const line = [
      1,
      1,
      t,
      t,
      t,
      1,
      0.5,
      0.5,
      1,
      0.25,
      0.25,
      0.25,
      0.25,
      1,
      1,
      1,
      t,
      t,
      t,
      1,
      0.5,
      0.5,
      1,
      2,
    ];
    const r = written(play(line, 84, { jitter: 0.01 }));
    r.lengths.forEach((length, i) => expect(length).toBeCloseTo(line[i]!, 5));
  });
  it("takes the bar line and the pulse from a drum kit", () => {
    // Eight bars of plain eighths on one note: nothing in them says where a bar starts.
    const line = Array.from({ length: 64 }, () => 0.5);
    const notes = play(line, 120);
    const kit = (first: number) => {
      const drums: { time: number; drum: string }[] = [];
      for (let beat = 0; beat < 32; beat++) {
        const time = 0.4 + beat * 0.5;
        const place = (((beat - first) % 4) + 4) % 4;
        if (place === 0) drums.push({ time, drum: "kick" });
        if (place === 1 || place === 3) drums.push({ time, drum: "snare" });
        drums.push({ time, drum: "hat" }, { time: time + 0.25, drum: "hat" });
      }
      return drums;
    };
    // The bar lines are where the kick is: on the first note, a beat after it, a beat before it. (Two
    // beats after it, the kit and "a tune opens on the bar line" pull against each other.)
    for (const first of [0, 1, 3]) {
      const r = findRhythm(notes, { drums: kit(first) })!;
      expect(r.meter).toEqual({ beats: 4, beatType: 4 });
      expect(Math.abs(r.tempo - 120)).toBeLessThanOrEqual(2);
      const fromKick = (r.timeOf(0) - (0.4 + first * 0.5)) / 2;
      expect(Math.abs(fromKick - Math.round(fromKick))).toBeLessThan(0.02);
    }
    // A snare on every second beat says how fast the beat is: sixteenths at 60 are eighths at 120.
    const slow = findRhythm(notes, { tempo: 60 })!;
    expect(slow.tempo).toBe(60);
    const fast = findRhythm(notes, { beats: slow.beats, drums: kit(0) })!;
    expect(Math.abs(fast.tempo - 120)).toBeLessThanOrEqual(2);
  });

  it("keeps real silences and fills small ones", () => {
    const line = [1, -1, 1, 1, 1, -1, 2, 1, 1, 1, 1, 4];
    const r = written(play(line, 96, { jitter: 0.01, legato: 0.8 }));
    expect(r.lengths).toEqual(line.filter((l) => l > 0));
  });
});
