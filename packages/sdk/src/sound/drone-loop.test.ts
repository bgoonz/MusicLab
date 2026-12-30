import { describe, expect, it } from "vitest";
import { loopPlan, sampleFor } from "./drone-loop";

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
