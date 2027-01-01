import { describe, expect, it } from "vitest";
import {
  centsOff,
  historyStrokes,
  historySummary,
  parseTargets,
  pitchRange,
  strokes,
} from "./trace-layout";

const at = (time: number, pitch: number) => ({ time, pitch });

describe("pitch trace layout", () => {
  it("reads target notes and skips what isn't one", () => {
    expect(parseTargets("A4 C5, nonsense")).toEqual([69, 72]);
    expect(parseTargets(null)).toEqual([]);
  });

  it("fits the range around the targets and what was heard, at least seven semitones", () => {
    expect(pitchRange([], [], null, null)).toEqual({ low: 60, high: 72 });
    const steady = pitchRange([at(0, 69.1), at(0.1, 69.2)], [], null, null);
    expect(steady.high - steady.low).toBeGreaterThanOrEqual(7);
    expect(steady.low).toBeLessThan(69);
    expect(steady.high).toBeGreaterThan(70);
    // A wide song stretches it; a target outside what was sung is still shown.
    const wide = pitchRange([at(0, 57), at(1, 76)], [81], null, null);
    expect(wide).toEqual({ low: 55, high: 83 });
    // from/to win when given.
    expect(pitchRange([at(0, 40)], [69], 55, 79)).toEqual({
      low: 55,
      high: 79,
    });
  });

  it("splits the line where the singer stopped", () => {
    const parts = strokes([
      at(0, 60),
      at(0.1, 60),
      at(0.2, 60),
      at(1, 62),
      at(1.1, 62),
    ]);
    expect(parts.map((p) => p.length)).toEqual([3, 2]);
  });

  it("measures cents from the nearest target, or the nearest note", () => {
    expect(centsOff(69.12, [69, 72])).toEqual({ note: 69, cents: 12 });
    expect(centsOff(71.7, [69, 72])).toEqual({ note: 72, cents: -30 });
    expect(centsOff(64.4, [])).toEqual({ note: 64, cents: 40 });
  });
});

describe("tuner history strip", () => {
  const point = (time: number, cents: number, note = "A4") => ({
    time,
    cents,
    note,
  });

  it("puts the newest reading at the right edge and ±50 cents at the edges", () => {
    // 4 seconds across 400 px, 100 px tall: 0 cents is the middle.
    expect(
      historyStrokes(
        [point(9, 0), point(9.1, 50), point(9.2, -80)],
        10,
        4,
        400,
        100,
      ),
    ).toEqual(["300.0,50.0 310.0,0.0 320.0,100.0"]);
  });

  it("drops what's older than the window and breaks at gaps and note changes", () => {
    const strokes = historyStrokes(
      [
        point(1, 0),
        point(8, 0),
        point(8.1, 5),
        point(9, 5),
        point(9.1, 0, "B4"),
      ],
      10,
      4,
      400,
      100,
    );
    expect(strokes).toHaveLength(3);
    expect(strokes[0]!.split(" ")).toHaveLength(2);
  });

  it("sums up the last seconds for screen readers", () => {
    expect(historySummary([], 10, 4, 10)).toBe(
      "Pitch history, last 4 seconds: nothing heard",
    );
    const steady = [point(7, 2), point(8, 4), point(9, 3), point(9.5, 3)];
    expect(historySummary(steady, 10, 4, 10)).toBe(
      "Pitch history, last 4 seconds: in tune 100% of the time, on average 3 cents sharp, wavering 1 cent",
    );
    const flat = [point(7, -20), point(8, -30), point(9, -5), point(9.5, -25)];
    expect(historySummary(flat, 10, 4, 10)).toMatch(
      /in tune 25% of the time, on average 20 cents flat/,
    );
  });
});
