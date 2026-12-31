import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { beatsFromTaps } from "../../../../../packages/sdk/src/song/rhythm/taps";

/** Song Studio's tap helpers are plain functions in the template; the block between the markers is run here. */
const html = readFileSync(
  new URL("../../../../../templates/song-studio.html", import.meta.url),
  "utf8",
);
const block = html.slice(
  html.indexOf("// <tap-helpers>"),
  html.indexOf("// </tap-helpers>"),
);
interface Helpers {
  cleanTaps(list: unknown): number[];
  tapRuns(taps: number[]): number[][];
  mergeTapRun(old: number[], run: number[]): number[];
  rescaleBeats(beats: number[], scale: number, one: number | null): number[];
  readTapRuns(
    taps: number[],
    read: typeof beatsFromTaps,
    scale?: number,
    one?: number | null,
  ): { beats: number[]; used: number; rest: number[]; dropped: number };
  positionClock(keep?: number): {
    see(time: number, at: number, speed?: number): boolean;
    at(at: number): number | null;
    reset(): void;
  };
}
const h = new Function(
  `${block}\nreturn { cleanTaps, tapRuns, mergeTapRun, rescaleBeats, readTapRuns, positionClock };`,
)() as Helpers;

const every = (from: number, count: number, step: number) =>
  Array.from({ length: count }, (_, i) => from + i * step);

describe("the taps a song keeps", () => {
  it("are finite, not before the start, sorted and at most 2000", () => {
    expect(h.cleanTaps([3, "x", NaN, -1, 1, Infinity, 2])).toEqual([1, 2, 3]);
    expect(h.cleanTaps("nope")).toEqual([]);
    expect(h.cleanTaps(every(0, 2500, 0.5))).toHaveLength(2000);
  });

  it("split into runs where more than two and a half seconds pass", () => {
    const runs = h.tapRuns([...every(1, 6, 0.5), ...every(20, 5, 0.5)]);
    expect(runs.map((r) => r.length)).toEqual([6, 5]);
    // A missed beat (a one second gap) is not a new run.
    expect(h.tapRuns([1, 1.5, 2.5, 3]).length).toBe(1);
  });
});

describe("a new run over old taps", () => {
  const old = every(10, 12, 0.5); // 10 .. 15.5
  it("replaces them where it overlaps, and keeps the rest", () => {
    const run = every(12, 6, 0.5); // 12 .. 14.5
    const merged = h.mergeTapRun(old, run);
    expect(merged.filter((t) => t < 11.7)).toEqual([10, 10.5, 11, 11.5]);
    expect(merged.filter((t) => t > 14.8)).toEqual([15, 15.5]);
    expect(merged.filter((t) => t >= 11.7 && t <= 14.8)).toEqual(run);
    expect(merged).toEqual([...merged].sort((a, b) => a - b));
  });
  it("adds up with a stretch elsewhere in the song", () => {
    const run = every(40, 6, 0.5);
    expect(h.mergeTapRun(old, run)).toEqual([...old, ...run]);
  });
  it("keeps at most 2000, the latest", () => {
    const many = every(0, 2000, 1);
    const merged = h.mergeTapRun(many, every(3000, 6, 0.5));
    expect(merged).toHaveLength(2000);
    expect(merged.at(-1)).toBe(3002.5);
  });
});

describe("half and double tempo of tapped beats", () => {
  const beats = every(10, 9, 0.5);
  it("half keeps every second beat, the parity of the one nearest the marked bar", () => {
    expect(h.rescaleBeats(beats, 0.5, null)).toEqual([10, 11, 12, 13, 14]);
    expect(h.rescaleBeats(beats, 0.5, 10.6)).toEqual([10.5, 11.5, 12.5, 13.5]);
    expect(h.rescaleBeats(beats, 0.25, null)).toEqual([10, 12, 14]);
  });
  it("double adds the midpoints", () => {
    const doubled = h.rescaleBeats([10, 10.5, 11], 2, null);
    expect(doubled).toEqual([10, 10.25, 10.5, 10.75, 11]);
  });
  it("one is left alone", () => {
    expect(h.rescaleBeats(beats, 1, 11)).toBe(beats);
  });
});

describe("the beats of every run", () => {
  const first = every(10, 10, 0.5);
  const second = every(30, 10, 0.55);
  it("are read run by run and joined in time order", () => {
    const read = h.readTapRuns([...first, ...second], beatsFromTaps);
    expect(read.used).toBe(20);
    expect(read.dropped).toBe(0);
    expect(read.beats[0]).toBeCloseTo(10, 1);
    expect(read.beats.at(-1)).toBeCloseTo(34.95, 1);
    expect(read.beats).toEqual([...read.beats].sort((a, b) => a - b));
    // Between the runs there are no beats: the song's notes carry them on.
    expect(read.beats.some((b) => b > 15 && b < 29.9)).toBe(false);
  });
  it("drop a run too uneven to read and keep the others", () => {
    // Four steady taps, then five beats gone.
    const wild = [60, 60.5, 61, 61.5, 63.9];
    const read = h.readTapRuns([...first, ...wild], beatsFromTaps);
    expect(read.dropped).toBe(wild.length);
    expect(read.rest).toEqual(first);
    expect(read.used).toBe(first.length);
  });
  it("leave a run of fewer than four taps kept and unused", () => {
    const read = h.readTapRuns([...first, 50, 50.5], beatsFromTaps);
    expect(read.rest).toEqual([...first, 50, 50.5]);
    expect(read.used).toBe(first.length);
    expect(read.dropped).toBe(0);
  });
  it("thin each run on its own for half tempo", () => {
    const read = h.readTapRuns([...first, ...second], beatsFromTaps, 0.5);
    const whole = h.readTapRuns([...first, ...second], beatsFromTaps);
    expect(read.beats.length).toBeLessThan(whole.beats.length * 0.6);
    expect(read.beats.length).toBeGreaterThan(whole.beats.length * 0.4);
  });
});

describe("where the song is between the player's answers", () => {
  // The player answers about every 100 ms; the page's clock and the song's agree but for 3 ms answers.
  it("is the last answer plus the time since, at the song's speed", () => {
    const clock = h.positionClock();
    for (let i = 0; i < 10; i++)
      clock.see(5 + i * 0.1, 1000 + i * 100 + (i % 3));
    expect(clock.at(2000)).toBeCloseTo(5 + 1.0 - 0.0, 1);
    const slow = h.positionClock();
    for (let i = 0; i < 10; i++) slow.see(5 + i * 0.05, 1000 + i * 100, 0.5);
    expect(slow.at(2000)).toBeCloseTo(5.5, 2);
  });
  it("is not thrown by one answer that came late", () => {
    const clock = h.positionClock();
    for (let i = 0; i < 9; i++) clock.see(5 + i * 0.1, 1000 + i * 100);
    // The next answer was held up 60 ms.
    clock.see(5.9, 1960);
    expect(Math.abs(clock.at(2000)! - 6.0)).toBeLessThan(0.01);
  });
  it("says a jump of the song when the position leaves the line, and starts again", () => {
    const clock = h.positionClock();
    expect(clock.see(5, 1000)).toBe(false);
    expect(clock.see(5.1, 1100)).toBe(false);
    expect(clock.see(20, 1200)).toBe(true);
    expect(clock.at(1300)).toBeCloseTo(20.1, 3);
  });
  it("knows nothing before the first answer or after a reset", () => {
    const clock = h.positionClock();
    expect(clock.at(1000)).toBeNull();
    clock.see(1, 1000);
    clock.reset();
    expect(clock.at(1000)).toBeNull();
  });
});
