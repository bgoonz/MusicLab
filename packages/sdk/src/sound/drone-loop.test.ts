import { describe, expect, it } from "vitest";
import { fadeCopy, loopPlan, sampleFor } from "./drone-loop";

/** A gain that says its level at any time. */
function param() {
  const points: { value: number; time: number }[] = [];
  const add = (value: number, time: number) => {
    expect(time).toBeGreaterThanOrEqual(points.at(-1)?.time ?? 0);
    points.push({ value, time });
  };
  return {
    setValueAtTime: add,
    linearRampToValueAtTime: add,
    at(time: number) {
      const next = points.findIndex((point) => point.time > time);
      if (next === 0) return 0;
      if (next < 0) return points.at(-1)!.value;
      const [a, b] = [points[next - 1]!, points[next]!];
      return (
        a.value + ((b.value - a.value) * (time - a.time)) / (b.time - a.time)
      );
    },
  };
}

describe("instrument drone loop", () => {
  it("loops a rendered sustaining sample's steady middle, overlapping copies so it never runs out", () => {
    const plan = loopPlan(4.8);
    expect(plan.from).toBeCloseTo(0.6);
    expect(plan.from + plan.length).toBeCloseTo(3.8);
    expect(plan.overlap).toBeCloseTo(0.5);
    expect(plan.every).toBeCloseTo(plan.length - plan.overlap);
    // Each copy starts before the one before has faded out.
    expect(plan.every).toBeLessThan(plan.length);
  });

  it("still loops a short sample, from its middle", () => {
    const plan = loopPlan(1);
    expect(plan.from).toBeGreaterThan(0);
    expect(plan.from + plan.length).toBeLessThanOrEqual(1);
    expect(plan.every).toBeGreaterThan(0);
  });

  // Copies cut at set times are out of step with each other, so their powers add, not their levels.
  it("keeps the same power all the way round, joins included, at any length and pitch", () => {
    for (const duration of [4.8, 4.2, 1])
      for (const rate of [1, 0.84, 1.19]) {
        const plan = loopPlan(duration);
        const every = plan.every / rate;
        const copies = [0, 1, 2].map((i) => {
          const gain = param();
          fadeCopy(gain, plan, i * every, rate);
          return gain;
        });
        // Every 5 ms from the end of the first fade-in to the start of the last copy's fade-out.
        const from = plan.overlap / rate;
        for (let t = from; t < 3 * every; t += 0.005) {
          const power = copies.reduce((sum, c) => sum + c.at(t) ** 2, 0);
          expect(Math.abs(10 * Math.log10(power))).toBeLessThan(0.05);
        }
        // Silent by the end of its length: nothing of the release tail is heard.
        expect(copies[0]!.at(plan.length / rate)).toBeCloseTo(0);
      }
  });

  it("re-pitches the nearest sample to the exact frequency asked for", () => {
    const notes = [36, 39, 42, 45, 48, 51, 54, 57, 60];
    // A pure fifth above A3 (220 Hz) is 330 Hz, 2 cents above E4.
    const fifth = sampleFor(notes, 330);
    // E4 is 64; the nearest rendered note is the top one, C4.
    expect(fifth.note).toBe(60);
    const played = 440 * 2 ** ((fifth.note - 69) / 12) * fifth.rate;
    expect(played).toBeCloseTo(330, 6);
    // An exact sample plays at rate 1.
    expect(sampleFor(notes, 220).note).toBe(57);
    expect(sampleFor(notes, 220).rate).toBeCloseTo(1, 9);
  });
});
