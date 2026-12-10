import { describe, expect, it } from "vitest";
import { SOFT_CLIP_CEILING, SOFT_CLIP_KNEE, softClip } from "./sound";

// Bryan, 10 December: Improv Jam's band summed past full scale and the speakers clipped it hard.
describe("the master soft clipper", () => {
  it("leaves everything up to the knee untouched", () => {
    for (const x of [0, 0.1, -0.3, 0.5, -0.79, SOFT_CLIP_KNEE])
      expect(softClip(x)).toBe(x);
  });

  it("rounds louder sound off below full scale, however loud, keeping its sign and order", () => {
    let last = SOFT_CLIP_KNEE;
    for (const x of [0.85, 0.9, 1, 1.37, 2, 4, 8]) {
      const y = softClip(x);
      expect(y).toBeGreaterThanOrEqual(last);
      expect(y).toBeLessThanOrEqual(SOFT_CLIP_CEILING);
      expect(y).toBeLessThan(1);
      expect(softClip(-x)).toBe(-y);
      last = y;
    }
    // 1.37, the jam's loudest moment, comes out just under full scale.
    expect(softClip(1.37)).toBeGreaterThan(0.98);
  });

  it("bends without a corner at the knee (no new harmonics from a kink)", () => {
    const h = 1e-6;
    const slope = (softClip(SOFT_CLIP_KNEE + h) - softClip(SOFT_CLIP_KNEE)) / h;
    expect(slope).toBeCloseTo(1, 4);
  });
});
