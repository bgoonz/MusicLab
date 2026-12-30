import { describe, expect, it } from "vitest";
import {
  MAKEUP_MAX,
  MAKEUP_TARGET,
  applyGain,
  gainDb,
  makeupGain,
  peakOf,
} from "./makeup-gain";

describe("make-up gain", () => {
  it("brings the loudest sample to -6 dBFS, by at most +30 dB, and never turns anything down", () => {
    expect(gainDb(MAKEUP_MAX)).toBe(30);
    expect(20 * Math.log10(MAKEUP_TARGET)).toBeCloseTo(-6, 6);
    expect(makeupGain(0.05)).toBeCloseTo(MAKEUP_TARGET / 0.05, 9);
    expect(makeupGain(0.0001)).toBe(MAKEUP_MAX);
    expect(makeupGain(0.9)).toBe(1);
    expect(makeupGain(MAKEUP_TARGET)).toBe(1);
  });

  it("leaves silence and nonsense alone", () => {
    for (const peak of [0, -1, Number.NaN, Number.POSITIVE_INFINITY])
      expect(makeupGain(peak)).toBe(1);
  });

  it("allows for a rounded stored peak, so the true peak still can't pass the target", () => {
    // Stored peaks are rounded to 0.001: 0.004 may be up to 0.0045.
    const gain = makeupGain(0.004, 0.0005);
    expect(0.0045 * gain).toBeLessThanOrEqual(MAKEUP_TARGET + 1e-12);
  });

  it("never clips: any recording, boosted, peaks at or under the target", () => {
    let seed = 7;
    const random = () =>
      ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
    for (const level of [0.0003, 0.002, 0.01, 0.05, 0.2, 0.49, 0.7, 1]) {
      const data = Float32Array.from({ length: 4_800 }, () => random() * level);
      const before = data.slice();
      const peak = applyGain(data, makeupGain(peakOf(data)));
      expect(peak).toBeLessThanOrEqual(
        Math.max(MAKEUP_TARGET, peakOf(before)) + 1e-6,
      );
      expect(peak).toBeLessThanOrEqual(1);
      // One gain for every sample: the shape is untouched.
      const ratio = data[100]! / before[100]!;
      for (let i = 0; i < data.length; i += 97)
        if (Math.abs(before[i]!) > 1e-4)
          expect(data[i]! / before[i]!).toBeCloseTo(ratio, 3);
    }
  });
});
