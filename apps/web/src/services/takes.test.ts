import { describe, expect, it } from "vitest";
import {
  clampLoop,
  fileKey,
  formatTime,
  refTimeFor,
  takeCovers,
  takeTimeFor,
  waveformPeaks,
} from "./takes";

describe("take alignment", () => {
  const take = { refStart: 10, rate: 0.5, duration: 8 };
  it("maps reference time to take time and back at the practice speed", () => {
    expect(takeTimeFor(12, take)).toBe(4);
    expect(refTimeFor(4, take)).toBe(12);
  });
  it("knows which reference positions a take covers", () => {
    expect(takeCovers(9, take)).toBe(false);
    expect(takeCovers(14, take)).toBe(true);
    expect(takeCovers(14.5, take)).toBe(false);
  });
});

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

describe("helpers", () => {
  it("keys files by name, size and date, and formats times", () => {
    expect(fileKey({ name: "song.mp3", size: 10, lastModified: 5 })).toBe(
      "song.mp3::10::5",
    );
    expect(formatTime(75.25)).toBe("1:15.3");
    // Rounding up to the next minute carries over instead of showing ":60".
    expect([formatTime(59.96), formatTime(119.97)]).toEqual([
      "1:00.0",
      "2:00.0",
    ]);
  });
});
