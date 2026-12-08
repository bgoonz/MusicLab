import { describe, expect, it } from "vitest";
import { isScoredResult } from "./keep-score";

describe("keep your score", () => {
  it("counts answers, reps and measurements as a score, but not a summary alone", () => {
    expect(isScoredResult({ attempts: 5, correct: 4 })).toBe(true);
    expect(isScoredResult({ reps: 3 })).toBe(true);
    expect(isScoredResult({ measurements: { "top BPM": 112 } })).toBe(true);
    expect(isScoredResult({ summary: "Ready" })).toBe(false);
    expect(isScoredResult({ attempts: 0, reps: 0, measurements: {} })).toBe(
      false,
    );
  });
});
