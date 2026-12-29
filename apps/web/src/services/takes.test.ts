import { describe, expect, it } from "vitest";
import { clampLoop, formatTime, waveformPeaks } from "./takes";

describe("waveformPeaks", () => {
  it("takes the loudest sample per bucket across channels", () => {
    const left = new Float32Array([0.1, -0.5, 0.2, 0.3]);
    const right = new Float32Array([0.25, 0.125, -0.75, 0]);
    expect(waveformPeaks([left, right], 2)).toEqual([0.5, 0.75]);
    expect(waveformPeaks([], 4)).toEqual([]);
  });
});

describe("clampLoop", () => {
  it("orders the ends, keeps them in the file and makes them at least a quarter second apart", () => {
    expect(clampLoop(5, 3, 10)).toEqual({ start: 3, end: 5 });
    expect(clampLoop(-1, 20, 10)).toEqual({ start: 0, end: 10 });
    expect(clampLoop(9.9, 9.95, 10)).toEqual({ start: 9.75, end: 10 });
  });
});

describe("formatTime", () => {
  it("formats times", () => {
    expect(formatTime(75.25)).toBe("1:15.3");
    // Rounding up to the next minute carries over instead of showing ":60".
    expect([formatTime(59.96), formatTime(119.97)]).toEqual([
      "1:00.0",
      "2:00.0",
    ]);
  });
});
