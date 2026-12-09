import { describe, expect, it } from "vitest";
import {
  createTrace,
  range,
  stability,
  vibrato,
  type TracePoint,
} from "./trace";

/** `seconds` of readings at 40 a second, pitch from `at(time)`. */
const sample = (
  seconds: number,
  at: (t: number) => number,
  start = 0,
): TracePoint[] =>
  Array.from({ length: Math.round(seconds * 40) }, (_, i) => ({
    time: start + i / 40,
    pitch: at(i / 40),
  }));

describe("pitch trace helpers", () => {
  it("measures a steady note and its offset", () => {
    const result = stability(sample(2, () => 69.1))!;
    expect(result).toMatchObject({
      note: 69,
      offsetCents: 10,
      deviationCents: 0,
      spreadCents: 0,
    });
    expect(result.seconds).toBeCloseTo(1.975);
    expect(stability(sample(0.05, () => 69))).toBeNull();
  });

  it("shows a wobbly note as less steady", () => {
    const steady = stability(sample(2, (t) => 69 + 0.02 * Math.sin(t * 30)))!;
    const wobbly = stability(sample(2, (t) => 69 + 0.3 * Math.sin(t * 30)))!;
    expect(wobbly.deviationCents).toBeGreaterThan(steady.deviationCents * 5);
  });

  it("finds vibrato rate and extent", () => {
    const result = vibrato(
      sample(2, (t) => 67 + 0.5 * Math.sin(2 * Math.PI * 6 * t)),
    )!;
    expect(result.rateHz).toBeGreaterThan(5.5);
    expect(result.rateHz).toBeLessThan(6.5);
    expect(result.extentCents).toBeGreaterThan(35);
    expect(result.extentCents).toBeLessThan(55);
  });

  it("reports no vibrato for a straight tone or a short one", () => {
    expect(vibrato(sample(2, () => 67))).toBeNull();
    expect(
      vibrato(sample(0.3, (t) => 67 + 0.5 * Math.sin(2 * Math.PI * 6 * t))),
    ).toBeNull();
  });

  it("finds the lowest and highest held notes, ignoring passing ones", () => {
    const points = [
      ...sample(0.5, () => 60),
      ...sample(0.1, () => 55, 0.5), // too short to count
      ...sample(0.5, () => 67.2, 0.6),
      ...sample(0.5, () => 64, 1.1),
    ];
    expect(range(points)).toEqual({ low: 60, high: 67 });
    expect(range(sample(0.1, () => 60))).toBeNull();
  });

  it("keeps only the last seconds in the rolling buffer", () => {
    const trace = createTrace(1);
    for (const point of sample(3, () => 60)) trace.add(point);
    const kept = trace.points();
    expect(kept[0]!.time).toBeGreaterThanOrEqual(kept.at(-1)!.time - 1);
    expect(trace.points(0.5).length).toBeLessThan(kept.length);
    trace.clear();
    expect(trace.points()).toEqual([]);
  });
});
