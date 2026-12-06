import { describe, expect, it } from "vitest";
import { createPitchFollower, formatCents, holdNote } from "./tuner-follow";

describe("pitch follower", () => {
  it("settles on a steady note and ignores a single wild frame", () => {
    const follower = createPitchFollower();
    for (let t = 0; t <= 400; t += 25) follower.push(440, t);
    follower.push(880, 425);
    const held = follower.push(440, 450)!;
    expect(Math.abs(1200 * Math.log2(held.fresh / 440))).toBeLessThan(1);
    expect(Math.abs(1200 * Math.log2(held.hz / 440))).toBeLessThan(1);
  });

  it("eases toward a small change instead of jumping there", () => {
    const follower = createPitchFollower();
    for (let t = 0; t <= 400; t += 25) follower.push(440, t);
    const target = 440 * 2 ** (10 / 1200);
    let early = 0;
    let late = 0;
    for (let t = 425; t <= 1600; t += 25) {
      const reading = follower.push(target, t)!;
      if (t === 525) early = reading.hz;
      late = reading.hz;
    }
    const off = (hz: number) => Math.abs(1200 * Math.log2(hz / target));
    // A tenth of a second in, most of the 10 cents is still ahead of the needle.
    expect(off(early)).toBeGreaterThan(4);
    expect(off(late)).toBeLessThan(0.5);
  });

  it("starts clean after a silence, and snap() catches a new note", () => {
    const follower = createPitchFollower();
    follower.push(440, 0);
    const again = follower.push(493.88, 500)!;
    expect(again.hz).toBeCloseTo(493.88, 1);
    follower.push(440, 1000);
    follower.push(660, 1025);
    follower.push(660, 1050);
    // Two frames of the new note move the median; snap puts the needle there
    // instead of gliding across from the old one.
    follower.snap();
    expect(follower.hz).toBeCloseTo(660, 0);
  });
});

describe("holdNote", () => {
  it("keeps the current note until the pitch is past the boundary", () => {
    expect(holdNote(48, 69, 70)).toBe(69);
    expect(holdNote(60, 69, 70)).toBe(70);
    expect(holdNote(0, null, 70)).toBe(70);
  });
});

describe("formatCents", () => {
  it("shows whole cents with a minus sign", () => {
    expect(formatCents(0)).toBe("0¢");
    expect(formatCents(-0.4)).toBe("0¢");
    expect(formatCents(1.44)).toBe("+1¢");
    expect(formatCents(-2.6)).toBe("−3¢");
  });
});
