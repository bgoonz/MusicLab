import { describe, expect, it } from "vitest";
import type { TranscribedNote } from "@practice-lab/protocol";
import { findRhythm } from "./rhythm";
import { barTicks } from "../types";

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

  it("ends short notes on the beat's own grid: sixteenths in 6/8, thirds in a triplet", () => {
    // Dotted quarter = 80, so an eighth is 0.25 s. A staccato note on the beat, then a quarter or more of nothing.
    const eighth = 0.25;
    for (const held of [0.13, 0.15, 0.18, 0.2, 0.25]) {
      const notes = Array.from({ length: 8 }, (_, bar) =>
        [0, 3, 4, 5].map((e, i) => ({
          midi: 60 + i,
          time: 1 + (bar * 6 + e) * eighth,
          duration: i ? eighth * 0.9 : held,
          velocity: i ? 0.6 : 0.9,
        })),
      ).flat();
      const beats = Array.from({ length: 49 }, (_, i) => 1 + i * eighth);
      const r = findRhythm(notes, {
        grid: { beats, downbeats: beats.filter((_, i) => i % 6 === 0) },
      })!;
      expect(r.meter).toEqual({ beats: 6, beatType: 8 });
      for (const n of r.notes) expect(n.length % 3).toBe(0);
    }
    // Triplets at 60: the middle one is the last of its beat, let go early, with a rest after it.
    for (const held of [0.25, 0.28, 0.35, 0.6]) {
      const notes = Array.from({ length: 8 }, (_, bar) =>
        [
          [0, 0.3],
          [1 / 3, held],
          [2, 0.3],
          [2 + 1 / 3, 0.3],
          [2 + 2 / 3, 0.3],
          [3, 0.9],
        ].map(([at, duration], i) => ({
          midi: 60 + i,
          time: 1 + bar * 4 + at!,
          duration: duration!,
          velocity: i ? 0.6 : 0.9,
        })),
      ).flat();
      const beats = Array.from({ length: 33 }, (_, i) => 1 + i);
      const r = findRhythm(notes, {
        grid: { beats, downbeats: beats.filter((_, i) => i % 4 === 0) },
      })!;
      const second = r.notes.filter((n) => n.start % 48 === 4);
      expect(second).toHaveLength(8);
      for (const n of second) expect(n.length).toBe(held > 0.5 ? 8 : 4);
    }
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

describe("findRhythm with a few tapped beats (grid.loose, carry)", () => {
  const first = 0.4;
  /** Seeded uniform number in [-1, 1). */
  const seeded = (seed: number) => {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 - 1;
    };
  };
  /** The time of beat `i`. */
  const at = (i: number, bpm: number) => first + (i * 60) / bpm;
  /** Notes from onsets given as beats (fractions allowed): each lasts to the next one. */
  const onsets = (
    beats: number[],
    bpm: number,
    midi = (i: number) => 67 + (i % 5),
  ) =>
    beats.map((b, i) => ({
      midi: midi(i),
      time: at(b, bpm),
      duration: ((beats[i + 1] ?? b + 1) - b) * (60 / bpm) * 0.9,
      velocity: 0.6,
    })) satisfies TranscribedNote[];
  /** 48 beats of each kind of line. */
  const lines = {
    "plain eighths": () => Array.from({ length: 96 }, (_, i) => i / 2),
    // Every bar of four: a note on the beat, then offbeat eighths.
    syncopated: () =>
      Array.from({ length: 12 }, (_, bar) =>
        [0, 0.5, 1.5, 2.5, 3.5].map((x) => bar * 4 + x),
      ).flat(),
    swung: () => Array.from({ length: 48 }, (_, i) => [i, i + 0.64]).flat(),
  };
  /** Beats 12 to 27 as a person taps them: each off by up to 40 ms. */
  const tapped = (bpm: number, seed: number) => {
    const r = seeded(seed);
    return Array.from({ length: 16 }, (_, i) => at(12 + i, bpm) + r() * 0.04);
  };

  for (const [name, make] of Object.entries(lines))
    for (const bpm of [70, 100, 140])
      it(`carries ${bpm} bpm ${name} from a tapped stretch (beats 12-27 of 48) to every beat`, () => {
        const notes = onsets(make(), bpm);
        const r = findRhythm(notes, {
          grid: { beats: tapped(bpm, bpm), loose: 0.045 },
        })!;
        expect(r).not.toBeNull();
        expect(Math.abs(r.tempo - bpm)).toBeLessThanOrEqual(2);
        const worst = Math.max(
          ...Array.from({ length: 48 }, (_, i) =>
            Math.min(...r.beats.map((t) => Math.abs(t - at(i, bpm)))),
          ),
        );
        expect(worst).toBeLessThanOrEqual(0.05);
      });

  it("keeps the given beats exactly with loose 0 and moves them at most 45 ms with loose 0.045", () => {
    const bpm = 100;
    // Notes 30 ms behind the beat and given beats 30 ms ahead of the notes' own pulse.
    const notes = onsets(lines["plain eighths"](), bpm).map((n) => ({
      ...n,
      time: n.time + 0.03,
    }));
    const given = tapped(bpm, 3);
    const moved = (loose: number) => {
      const r = findRhythm(notes, { grid: { beats: given, loose } })!;
      return given.map((g) => Math.min(...r.beats.map((t) => Math.abs(t - g))));
    };
    moved(0).forEach((d) => expect(d).toBeLessThan(0.001));
    const loose = moved(0.045);
    loose.forEach((d) => expect(d).toBeLessThanOrEqual(0.045 + 0.001));
  });

  for (const [per, meter, bar] of [
    [4, { beats: 4, beatType: 4 }, [0, 0.5, 1, 1.5, 2, 3]],
    [3, { beats: 3, beatType: 4 }, [0, 1, 1.5, 2, 2.5]],
  ] as const)
    it(`puts a bar line on one downbeat alone, in ${per}/4, outside the tapped stretch too`, () => {
      const bpm = 100;
      const bars = 48 / per;
      const notes = onsets(
        Array.from({ length: bars }, (_, k) =>
          bar.map((x) => k * per + x),
        ).flat(),
        bpm,
        // The first note of a bar is low: a bar line is also where the bass is.
        (i) => (i % bar.length === 0 ? 48 : 67 + (i % 5)),
      );
      // Beats 12 to 27 tapped; the one downbeat is the bar line at beat 15 (3/4) or 16 (4/4).
      const down = 16 - (16 % per);
      const r = findRhythm(notes, {
        grid: {
          beats: tapped(bpm, 9),
          loose: 0.045,
          downbeats: [at(down, bpm) + 0.02],
        },
      })!;
      expect(r.meter).toEqual(meter);
      // Bar lines before, inside and after the tapped stretch.
      const perBar = per * 12;
      for (let k = 1; k < bars - 1; k++) {
        const wanted = at(k * per, bpm);
        expect(Math.abs(r.timeOf(k * perBar) - wanted)).toBeLessThan(0.05);
      }
    });

  // One marked bar says where a bar starts and nothing else: not another tempo, not another meter.
  for (const [name, per, bar, meter] of [
    ["4/4", 4, [0, 0.5, 1, 1.5, 2, 3, 3.5], { beats: 4, beatType: 4 }],
    ["3/4", 3, [0, 1, 1.5, 2, 2.5], { beats: 3, beatType: 4 }],
    ["6/8", 2, [0, 1 / 3, 2 / 3, 1, 5 / 3], { beats: 6, beatType: 8 }],
  ] as const)
    for (const bpm of [96, 72])
      it(`one bar marked anywhere keeps the tapped tempo and the meter: ${name} at ${bpm} beats a minute`, () => {
        const notes = onsets(
          Array.from({ length: 48 / per }, (_, k) =>
            bar.map((x) => k * per + x),
          ).flat(),
          bpm,
          (i) => (i % bar.length === 0 ? 48 : 67 + (i % 5)),
        );
        const beats = tapped(bpm, 5);
        const plain = findRhythm(notes, { grid: { beats, loose: 0.045 } })!;
        expect(plain.meter).toEqual(meter);
        // On every beat of two bars, and between the beats: the bar line goes to the nearest one.
        for (let place = 14; place < 14 + per * 2; place += 0.4) {
          const r = findRhythm(notes, {
            grid: { beats, loose: 0.045, downbeats: [at(place, bpm)] },
          })!;
          expect([place, r.tempo, r.meter]).toEqual([
            place,
            plain.tempo,
            meter,
          ]);
          const lines = Array.from({ length: 60 }, (_, k) =>
            r.timeOf(k * barTicks(meter)),
          );
          const near = Math.min(
            ...lines.map((t) => Math.abs(t - at(Math.round(place), bpm))),
          );
          expect(near, `a bar line by beat ${place}`).toBeLessThan(0.05);
        }
      });

  it("a meter the musician chose still wins over the one read before the mark", () => {
    const bpm = 96;
    const notes = onsets(lines["plain eighths"](), bpm);
    const r = findRhythm(notes, {
      meter: { beats: 3, beatType: 4 },
      grid: { beats: tapped(bpm, 5), loose: 0.045, downbeats: [at(17, bpm)] },
    })!;
    expect(r.meter).toEqual({ beats: 3, beatType: 4 });
    expect(Math.abs(r.tempo - bpm)).toBeLessThanOrEqual(2);
  });

  it("bars marked three beats apart still make a song read in four one in three", () => {
    const bpm = 96;
    const notes = onsets(
      Array.from({ length: 12 }, (_, k) =>
        [0, 0.5, 1, 1.5, 2, 3, 3.5].map((x) => k * 4 + x),
      ).flat(),
      bpm,
      (i) => (i % 7 === 0 ? 48 : 67 + (i % 5)),
    );
    const r = findRhythm(notes, {
      grid: {
        beats: tapped(bpm, 5),
        loose: 0.045,
        downbeats: [13, 16, 19, 22].map((b) => at(b, bpm)),
      },
    })!;
    expect(r.meter).toEqual({ beats: 3, beatType: 4 });
  });

  it("lets the downbeat decide the bar line even when the notes would put it a beat away", () => {
    const bpm = 100;
    const bar = [0, 0.5, 1, 1.5, 2, 3];
    const notes = onsets(
      Array.from({ length: 12 }, (_, k) => bar.map((x) => k * 4 + x)).flat(),
      bpm,
    );
    // The notes' own bar lines are on beats 0, 4, 8...; the one tapped downbeat says beat 17.
    const r = findRhythm(notes, {
      grid: { beats: tapped(bpm, 4), loose: 0.045, downbeats: [at(17, bpm)] },
    })!;
    const perBar = r.meter.beats * 12;
    const lines = Array.from({ length: 30 }, (_, k) => r.timeOf(k * perBar));
    // The meter stays the one the notes give without the mark.
    expect(r.meter).toEqual(
      findRhythm(notes, { grid: { beats: tapped(bpm, 4), loose: 0.045 } })!
        .meter,
    );
    expect(lines.some((t) => Math.abs(t - at(17, bpm)) < 0.05)).toBe(true);
    expect(lines.some((t) => Math.abs(t - at(16, bpm)) < 0.05)).toBe(false);
  });

  describe("a swung song", () => {
    const bpm = 90;
    // Per beat the onsets as fractions of it: a swung pair, a triplet, sixteenths.
    const pair = [0, 2 / 3];
    const triplet = [0, 1 / 3, 2 / 3];
    const sixteenths = [0, 1 / 4, 1 / 2, 3 / 4];
    const plan = Array.from({ length: 41 }, (_, i) =>
      i % 8 === 5 ? triplet : i % 8 === 7 ? sixteenths : pair,
    );
    const beats = plan.flatMap((p, i) => p.map((x) => i + x));
    const notes = onsets(beats, bpm);
    const r = findRhythm(notes, {
      grid: { beats: Array.from({ length: 42 }, (_, i) => at(i, bpm)) },
    })!;
    /** The written starts of each beat, relative to the beat's own start, and their lengths. */
    const byBeat = plan.map((p, i) => {
      const start = r.notes.find(
        (n) => n.index === beats.findIndex((b) => b === i),
      )!;
      const inside = p.map(
        (_, k) => r.notes.find((n) => n.index === beats.indexOf(i) + k)!,
      );
      return {
        starts: inside.map((n) => n.start - start.start),
        lengths: inside.map((n) => n.length),
      };
    });
    it("is read as swing", () => {
      expect(r.swing).toBe(true);
    });
    it("writes a beat with onsets at 0, 1/3, 2/3 as 0, 4, 8 ticks and a swung pair as 0, 6", () => {
      plan.forEach((p, i) => {
        if (p === triplet) expect(byBeat[i]!.starts).toEqual([0, 4, 8]);
        if (p === pair) expect(byBeat[i]!.starts).toEqual([0, 6]);
      });
    });
    it("writes the notes of a sixteenth beat as sixteenths, not triplet lengths", () => {
      plan.forEach((p, i) => {
        if (p === sixteenths) {
          expect(byBeat[i]!.starts).toEqual([0, 3, 6, 9]);
          expect(byBeat[i]!.lengths).toEqual([3, 3, 3, 3]);
        }
      });
    });
  });
});

describe("findRhythm with the beats and bar lines a tracker heard (heard)", () => {
  const bpm = 100;
  const at = (b: number, tempo = bpm) => 0.4 + (b * 60) / tempo;
  const count = (n: number, tempo = bpm) =>
    Array.from({ length: n }, (_, i) => at(i, tempo));
  const each = (beats: number[], n: number, from = 0) =>
    beats.filter((_, i) => i >= from && (i - from) % n === 0);
  /** Bars of four that read as starting on the first note. */
  const four = play(
    Array.from({ length: 12 }, () => [1, 0.5, 0.5, 1, 1]).flat(),
    bpm,
  );
  const line = (r: NonNullable<ReturnType<typeof findRhythm>>, bar: number) =>
    r.timeOf(bar * barTicks(r.meter));
  const plain = findRhythm(four)!;
  const beats = count(48);

  it("moves the bar line to the tracker's where the beats are the same, and nothing else", () => {
    expect(line(plain, 0)).toBeCloseTo(at(0), 1);
    for (const from of [0, 1, 2, 3]) {
      const r = findRhythm(four, {
        heard: { beats, downbeats: each(beats, 4, from) },
      })!;
      expect(r.meter).toEqual(plain.meter);
      expect(r.tempo).toBe(plain.tempo);
      expect(r.beats).toEqual(plain.beats);
      const off = (line(r, 1) - at(from)) / (60 / bpm) / 4;
      expect(Math.abs(off - Math.round(off))).toBeLessThan(0.02);
    }
  });

  it("writes three to the bar where the tracker counts three, unless the musician chose the meter", () => {
    const heard = { beats, downbeats: each(beats, 3) };
    expect(findRhythm(four, { heard })!.meter).toEqual({
      beats: 3,
      beatType: 4,
    });
    const meter = { beats: 4, beatType: 4 } as const;
    expect(findRhythm(four, { heard, meter })!.meter).toEqual(meter);
  });

  it("keeps the page's own reading where the beats differ, or the bar lines wander", () => {
    const twice = count(96, bpm * 2);
    const half = count(24, bpm / 2);
    const between = beats.map((t) => t + 0.3);
    for (const heard of [
      { beats: twice, downbeats: each(twice, 4, 2) },
      { beats: half, downbeats: each(half, 4, 1) },
      { beats: between, downbeats: each(between, 4, 2) },
      { beats, downbeats: [2, 5, 11, 12, 18, 23, 25, 32].map((b) => at(b)) },
      { beats, downbeats: [] },
      { beats: [], downbeats: [] },
    ]) {
      const r = findRhythm(four, { heard })!;
      expect(r.meter).toEqual(plain.meter);
      expect(line(r, 0)).toBe(line(plain, 0));
    }
  });

  it("counts the musician's own move from there, and leaves known beats alone", () => {
    const heard = { beats, downbeats: each(beats, 4, 2) };
    const told = findRhythm(four, { heard })!;
    const moved = findRhythm(four, { heard, shift: 1 })!;
    const by = (line(moved, 1) - line(told, 1)) / (60 / bpm);
    expect(((Math.round(by) % 4) + 4) % 4).toBe(1);
    const grid = { beats, downbeats: each(beats, 4, 1) };
    expect(line(findRhythm(four, { grid, heard })!, 0)).toBe(
      line(findRhythm(four, { grid })!, 0),
    );
  });
});
