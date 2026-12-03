import { describe, expect, it } from "vitest";
import { centsOff, parseTargets, pitchRange, strokes } from "./trace-layout";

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
    expect(pitchRange([at(0, 40)], [69], 55, 79)).toEqual({ low: 55, high: 79 });
  });

  it("splits the line where the singer stopped", () => {
    const parts = strokes([at(0, 60), at(0.1, 60), at(0.2, 60), at(1, 62), at(1.1, 62)]);
    expect(parts.map((p) => p.length)).toEqual([3, 2]);
  });

  it("measures cents from the nearest target, or the nearest note", () => {
    expect(centsOff(69.12, [69, 72])).toEqual({ note: 69, cents: 12 });
    expect(centsOff(71.7, [69, 72])).toEqual({ note: 72, cents: -30 });
    expect(centsOff(64.4, [])).toEqual({ note: 64, cents: 40 });
  });
});
