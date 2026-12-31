import { describe, expect, it } from "vitest";
import { layerPeaks } from "../../sandbox/looper/looper";
import { trimPeaks } from "../../sandbox/recording/takes";
import { bucketPeaks, roundPeak } from "./peaks";
import { waveformPeaks } from "./takes";

// Outputs pinned from the three loops before they were folded into bucketPeaks (5 December 2026).
const ten = Float32Array.from([
  0.1, -0.9, 0.3, 0.4, -0.5, 0.6, 0.123456, -0.7, 0.8, 1.5,
]);
const f = (n: number) => Math.fround(n);

describe("one peak function", () => {
  it("whole-sample buckets for files the person opened (waveformPeaks): no rounding, the tail left out", () => {
    expect(waveformPeaks([ten], 4)).toEqual([0.9, 0.4, 0.6, 0.7].map(f));
    expect(waveformPeaks([ten], 3)).toEqual([0.9, 0.6, 0.8].map(f));
    expect(waveformPeaks([ten], 20)).toEqual(Array.from(ten, Math.abs));
    expect(
      waveformPeaks(
        [ten, Float32Array.from([0.95, 0, 0, 0, 0, 0, 0, 0, 0, 0])],
        2,
      ),
    ).toEqual([f(0.95), 1.5]);
    expect(waveformPeaks([], 4)).toEqual([]);
    expect(waveformPeaks([ten], 0)).toEqual([]);
  });

  it("fractional buckets, clipped and rounded, for looper layers (layerPeaks)", () => {
    expect(layerPeaks(ten, 4)).toEqual([0.9, 0.5, 0.6, 1]);
    expect(layerPeaks(ten, 3)).toEqual([0.9, 0.6, 1]);
    expect(layerPeaks(ten, 20)).toEqual([
      0.1, 0.9, 0.3, 0.4, 0.5, 0.6, 0.123, 0.7, 0.8, 1,
    ]);
    expect(layerPeaks(new Float32Array(), 4)).toEqual([]);
  });

  it("the same rule for takes once the count-in is cut off (trimPeaks)", () => {
    expect(trimPeaks([0.1, 0.2, 0.33333, 1.4, -0.2], 1, 4)).toEqual([
      0.2, 0.333, 1, 0,
    ]);
    const long = trimPeaks(
      Array.from({ length: 450 }, (_, i) => (i % 7) / 7),
      50,
      400,
    );
    expect(long).toHaveLength(200);
    expect(long.slice(0, 12)).toEqual([
      0.286, 0.571, 0.857, 0.143, 0.429, 0.714, 0.857, 0.286, 0.571, 0.857,
      0.143, 0.429,
    ]);
  });

  it("states the two rules directly", () => {
    expect(bucketPeaks([ten], 4, { edges: "whole" })).toEqual(
      waveformPeaks([ten], 4),
    );
    expect(bucketPeaks([ten], 4, { edges: "fractional", round: true })).toEqual(
      layerPeaks(ten, 4),
    );
    expect(roundPeak(-0.2)).toBe(0);
    expect(roundPeak(0.12345)).toBe(0.123);
    expect(roundPeak(7)).toBe(1);
  });
});
