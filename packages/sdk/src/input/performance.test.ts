import { describe, expect, it } from "vitest";
import { scorePerformance } from "./performance";

describe("performance matching", () => {
  const expected = [
    { time: 0, bar: 0, label: "1" },
    { time: 0.5, bar: 0, label: "2" },
    { time: 1, bar: 1, label: "1" },
    { time: 1.5, bar: 1, label: "2" },
  ];

  it("labels each event on time, early, late or missed", () => {
    const result = scorePerformance(expected, [0.01, 0.44, 1.08, 3]);
    expect(result.events.map((e) => e.verdict)).toEqual(["on time", "early", "late", "missed"]);
    expect(result.events[1]!.error).toBeCloseTo(-0.06);
    expect(result.events[3]!.played).toBeNull();
    expect(result.extra).toEqual([3]);
    expect(result.summary).toMatchObject({ events: 4, hits: 3, onTime: 1, early: 1, late: 1, missed: 1, extra: 1, accuracy: 0.25 });
  });

  it("summarizes each bar", () => {
    const result = scorePerformance(expected, [0, 0.5, 1.1]);
    expect(result.bars).toEqual([
      { bar: 0, events: 2, onTime: 2, early: 0, late: 0, missed: 0, meanError: 0 },
      expect.objectContaining({ bar: 1, events: 2, late: 1, missed: 1 }),
    ]);
    expect(result.bars[1]!.meanError).toBeCloseTo(0.1);
  });

  it("takes latency off the played times", () => {
    const late = scorePerformance([0, 1], [0.12, 1.12]);
    expect(late.summary.late).toBe(2);
    const corrected = scorePerformance([0, 1], [0.12, 1.12], { latency: 0.12 });
    expect(corrected.summary.onTime).toBe(2);
    expect(corrected.summary.meanError).toBeCloseTo(0);
  });

  it("uses the window and on-time tolerance it is given", () => {
    expect(scorePerformance([0], [0.2]).summary.missed).toBe(1);
    expect(scorePerformance([0], [0.2], { window: 0.25 }).summary.late).toBe(1);
    expect(scorePerformance([0], [0.04], { onTime: 0.05 }).summary.onTime).toBe(1);
  });

  it("reports how steady the playing was", () => {
    const steady = scorePerformance([0, 1, 2, 3], [0.05, 1.05, 2.05, 3.05]);
    expect(steady.summary.meanError).toBeCloseTo(0.05);
    expect(steady.summary.spread).toBeCloseTo(0);
    const shaky = scorePerformance([0, 1, 2, 3], [-0.05, 1.05, 1.95, 3.05]);
    expect(shaky.summary.meanError).toBeCloseTo(0);
    expect(shaky.summary.spread).toBeCloseTo(0.05);
  });

  it("accepts bare times and played objects, and handles repeated times and nothing played", () => {
    const result = scorePerformance([0, 0, 1], [{ time: 0.01 }, { time: -0.01 }]);
    expect(result.summary.hits).toBe(2);
    expect(result.summary.missed).toBe(1);
    const nothing = scorePerformance([0, 1], []);
    expect(nothing.summary).toMatchObject({ missed: 2, meanError: null, spread: null, accuracy: 0 });
    expect(scorePerformance([], []).summary.events).toBe(0);
  });
});
