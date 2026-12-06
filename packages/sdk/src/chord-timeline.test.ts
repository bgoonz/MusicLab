import { describe, expect, it } from "vitest";
import { chordTimeline } from "./chord-timeline";

const held = (midi: number[], time: number, duration: number, velocity = 0.7) =>
  midi.map((m, i) => ({ midi: m, time: time + i * 0.03, duration, velocity }));

describe("chordTimeline", () => {
  it("names sustained major and minor triads and merges a held chord into one item", () => {
    const chart = chordTimeline([...held([48, 55, 60, 64], 0, 1.9), ...held([45, 52, 57, 60], 2, 1.9)]);
    expect(chart.map((item) => item.text)).toEqual(["C", "Am"]);
    expect(chart[0]!.time).toBe(0);
    expect(chart[1]!.time).toBeCloseTo(2, 1);
  });

  it("leaves a single melody line and quiet notes blank", () => {
    expect(chordTimeline([60, 62, 64, 65].map((midi, i) => ({ midi, time: i * 0.5, duration: 0.45, velocity: 0.8 })))).toEqual([]);
    expect(chordTimeline(held([48, 52, 55], 0, 2, 0.05))).toEqual([]);
  });
});
