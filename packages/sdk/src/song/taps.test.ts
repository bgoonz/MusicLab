import { describe, expect, it } from "vitest";
import { beatsFromTaps } from "./taps";

/** A seeded uniform number in [-1, 1). */
function seeded(seed = 11) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 - 1;
  };
}
const steady = (count: number, bpm: number, first = 1) =>
  Array.from({ length: count }, (_, i) => first + (i * 60) / bpm);
/** Distance of each true beat from the nearest beat that was read. */
const errors = (truth: number[], read: number[]) =>
  truth.map((t) => Math.min(...read.map((b) => Math.abs(b - t))));
const mean = (xs: number[]) => xs.reduce((s, v) => s + v, 0) / xs.length;

describe("beatsFromTaps", () => {
  it("takes the jitter out of steady taps: within 20 ms on average, never more than 45 ms", () => {
    for (const [bpm, seed] of [
      [70, 1],
      [100, 2],
      [140, 3],
      [100, 4],
    ] as const) {
      const truth = steady(24, bpm);
      const r = seeded(seed);
      const taps = truth.map((t) => t + r() * 0.04);
      const out = beatsFromTaps(taps)!;
      expect(out).not.toBeNull();
      expect(out.beats).toHaveLength(24);
      const e = errors(truth, out.beats);
      expect(mean(e)).toBeLessThan(0.02);
      expect(Math.max(...e)).toBeLessThan(0.045);
      expect(Math.abs(out.period - 60 / bpm)).toBeLessThan(0.02);
    }
  });

  it("fills a missed tap", () => {
    const truth = steady(20, 100);
    const r = seeded(5);
    const taps = truth.map((t) => t + r() * 0.04).filter((_, i) => i !== 9);
    const out = beatsFromTaps(taps)!;
    expect(out.beats).toHaveLength(20);
    const e = errors(truth, out.beats);
    expect(Math.max(...e)).toBeLessThan(0.045);
    expect(mean(e)).toBeLessThan(0.02);
  });

  it("fills two missed in a row", () => {
    const truth = steady(20, 100);
    const r = seeded(6);
    const taps = truth
      .map((t) => t + r() * 0.04)
      .filter((_, i) => i !== 9 && i !== 10);
    const out = beatsFromTaps(taps)!;
    expect(out.beats).toHaveLength(20);
    const e = errors(truth, out.beats);
    expect(Math.max(...e)).toBeLessThan(0.045);
  });

  it("follows a tempo that slows by 8% over 24 taps", () => {
    // Each gap grows a little: the last one is 8% longer than the first.
    const gaps = Array.from(
      { length: 23 },
      (_, i) => 0.6 * (1 + (0.08 * i) / 22),
    );
    const truth = [1];
    for (const g of gaps) truth.push(truth.at(-1)! + g);
    const r = seeded(7);
    const out = beatsFromTaps(truth.map((t) => t + r() * 0.03))!;
    expect(out.beats).toHaveLength(24);
    expect(Math.abs(out.beats.at(-1)! - truth.at(-1)!)).toBeLessThan(0.03);
    expect(Math.abs(out.beats[0]! - truth[0]!)).toBeLessThan(0.03);
    // The beats slow down too: the last gap is longer than the first.
    const gap = (i: number) => out.beats[i + 1]! - out.beats[i]!;
    expect(gap(21)).toBeGreaterThan(gap(0));
  });

  it("gives null for fewer than four taps", () => {
    expect(beatsFromTaps([])).toBeNull();
    expect(beatsFromTaps([1])).toBeNull();
    expect(beatsFromTaps([1, 1.5, 2])).toBeNull();
    expect(beatsFromTaps([1, 1.5, 2, 2.5])).not.toBeNull();
  });

  it("drops a double tap 50 ms apart (a bounce)", () => {
    const truth = steady(16, 100);
    const taps = truth.flatMap((t, i) => (i % 4 === 2 ? [t, t + 0.05] : [t]));
    const out = beatsFromTaps(taps)!;
    expect(out.beats).toHaveLength(16);
    expect(Math.abs(out.period - 0.6)).toBeLessThan(0.02);
    expect(Math.max(...errors(truth, out.beats))).toBeLessThan(0.045);
  });

  it("gives null or sane beats for wildly uneven taps", () => {
    const r = seeded(8);
    // Gaps anywhere from 0.15 to 1.5 s.
    const taps = [1];
    for (let i = 0; i < 12; i++)
      taps.push(taps.at(-1)! + 0.15 + (r() + 1) * 0.675);
    const out = beatsFromTaps(taps);
    if (out) {
      expect(out.beats.length).toBeGreaterThanOrEqual(4);
      expect(out.period).toBeGreaterThan(0.15);
      for (let i = 1; i < out.beats.length; i++) {
        expect(Number.isFinite(out.beats[i]!)).toBe(true);
        // Beats stay in order and at least 0.1 s apart.
        expect(out.beats[i]! - out.beats[i - 1]!).toBeGreaterThanOrEqual(0.1);
      }
    }
  });

  it("sorts unsorted taps and ignores non-finite ones", () => {
    const truth = steady(16, 100);
    const clean = beatsFromTaps(truth)!;
    const shuffled = [...truth].reverse();
    shuffled.splice(3, 0, Number.NaN, Number.POSITIVE_INFINITY);
    shuffled.push(Number.NEGATIVE_INFINITY);
    const out = beatsFromTaps(shuffled)!;
    expect(out).not.toBeNull();
    expect(out.beats).toHaveLength(clean.beats.length);
    out.beats.forEach((b, i) => expect(b).toBeCloseTo(clean.beats[i]!, 6));
    expect(beatsFromTaps([Number.NaN, 1, 2, 3])).toBeNull();
  });
});
