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

describe("findRhythm with known beats (grid)", () => {
  /** `count` beats from `first`, `bpm` apart. */
  const beatsAt = (count: number, bpm: number, first = 0.4) =>
    Array.from({ length: count }, (_, i) => first + (i * 60) / bpm);
  const late = (notes: TranscribedNote[], by: number) =>
    notes.map((n) => ({ ...n, time: n.time + by }));
  /** Eighths and quarters, many bars of four. */
  const bars = (n: number) =>
    Array.from({ length: n }, () => [1, 0.5, 0.5, 1, 1]).flat();
  /** The second each bar line falls on, from the written time map. */
  const barLines = (
    r: NonNullable<ReturnType<typeof findRhythm>>,
    n: number,
  ) => {
    const per = r.meter.beats * (r.meter.beatType === 8 ? 6 : 12);
    return Array.from({ length: n }, (_, k) => r.timeOf(k * per));
  };

  it("writes the grid's tempo, not half or double, and keeps the given beats where they are", () => {
    for (const bpm of [70, 140]) {
      const beats = beatsAt(33, bpm);
      // Notes every half beat, every one 30 ms late: moving the beats onto them would show.
      const notes = late(play(Array(60).fill(0.5), bpm), 0.03);
      const r = findRhythm(notes, { grid: { beats } })!;
      expect(Math.abs(r.tempo - bpm)).toBeLessThanOrEqual(0.5);
      // Every given beat is a beat of the rhythm, to the millisecond; only the ends were added to.
      for (const b of beats)
        expect(r.beats.some((t) => Math.abs(t - b) < 0.001)).toBe(true);
      const inside = r.beats.filter(
        (t) => t >= beats[0]! - 1e-6 && t <= beats.at(-1)! + 1e-6,
      );
      expect(inside).toHaveLength(beats.length);
    }
  });

  it("takes the bar lines from the downbeats, in four and in three", () => {
    for (const [per, meter] of [
      [4, { beats: 4, beatType: 4 }],
      [3, { beats: 3, beatType: 4 }],
    ] as const) {
      const bpm = 100;
      const beats = beatsAt(per * 12 + 1, bpm);
      const downbeats = beats.filter((_, i) => i % per === 0);
      const line = Array.from({ length: 12 }, () =>
        per === 4 ? [1, 0.5, 0.5, 1, 1] : [1, 0.5, 0.5, 1],
      ).flat();
      const r = findRhythm(play(line, bpm), { grid: { beats, downbeats } })!;
      expect(r.meter).toEqual(meter);
      expect(r.pickup).toBe(0);
      barLines(r, 10).forEach((t, k) =>
        expect(t).toBeCloseTo(downbeats[k]!, 2),
      );
    }
  });

  it("starts with a pickup of one beat when the first note is a beat before the first downbeat", () => {
    const bpm = 100;
    const beats = beatsAt(49, bpm);
    // Downbeats on beats 1, 5, 9 ...: the first note is on beat 0.
    const downbeats = beats.filter((_, i) => i % 4 === 1);
    const line = [1, ...bars(11)];
    const r = findRhythm(play(line, bpm), { grid: { beats, downbeats } })!;
    expect(r.meter).toEqual({ beats: 4, beatType: 4 });
    expect(r.pickup).toBe(12);
    barLines(r, 8).forEach((t, k) => expect(t).toBeCloseTo(downbeats[k]!, 2));
  });

  it("reads six beats to a downbeat as 6/8 with two beats a bar", () => {
    const eighth = 0.25;
    const beats = Array.from({ length: 6 * 8 + 1 }, (_, i) => 0.4 + i * eighth);
    const downbeats = beats.filter((_, i) => i % 6 === 0);
    // Dotted quarter, then three eighths and a dotted quarter, in eighths of a quarter-note beat of 0.5 s.
    const line = Array.from({ length: 8 }, () => [
      1.5, 0.5, 0.5, 0.5, 1.5, 1,
    ]).flat();
    const r = findRhythm(play(line, 120), { grid: { beats, downbeats } })!;
    expect(r.meter).toEqual({ beats: 6, beatType: 8 });
    expect(r.pickup).toBe(0);
    // Two beats a bar: the written beats are every third of the eighths.
    expect(Math.abs(r.tempo - 120)).toBeLessThanOrEqual(1);
    barLines(r, 6).forEach((t, k) => expect(t).toBeCloseTo(downbeats[k]!, 2));
  });

  it("falls back to the free search, without throwing, for fewer than three beats or beats that are no use", () => {
    const line = [1, 1, 0.5, 0.5, 1, 1, 1, 2, 1, 1, 0.5, 0.5, 1, 1, 1, 2];
    const notes = play(line, 100, { jitter: 0.01 });
    const free = findRhythm(notes)!;
    const bad: number[][] = [
      [],
      [0.4],
      [0.4, 1],
      [0.4, Number.NaN, Number.POSITIVE_INFINITY],
      [0.4, 0.4, 0.4, 0.4, 0.4],
      [0.4, 0.41, 0.42, 0.43],
    ];
    for (const beats of bad) {
      const r = findRhythm(notes, { grid: { beats } })!;
      expect(r).not.toBeNull();
      expect(r.tempo).toBe(free.tempo);
      expect(r.meter).toEqual(free.meter);
      expect(r.notes.map((n) => n.length)).toEqual(
        free.notes.map((n) => n.length),
      );
    }
  });

  it("keeps the majority's bar lines when one downbeat of eight is a beat off", () => {
    const bpm = 100;
    const beats = beatsAt(33, bpm);
    const downbeats = beats.filter((_, i) => i % 4 === 0);
    const stray = downbeats.map((t, i) => (i === 3 ? t + 60 / bpm : t));
    const line = bars(8);
    const r = findRhythm(play(line, bpm), {
      grid: { beats, downbeats: stray },
    })!;
    expect(r.meter).toEqual({ beats: 4, beatType: 4 });
    barLines(r, 6).forEach((t, k) => expect(t).toBeCloseTo(downbeats[k]!, 2));
  });
});
