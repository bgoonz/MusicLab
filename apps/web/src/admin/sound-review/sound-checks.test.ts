import { describe, expect, it } from "vitest";
import { SOFT_CLIP_KNEE } from "../../../../../packages/sdk/src/sound/sound";
import {
  clippingOf,
  HOT_LEVEL,
  integratedLoudness,
  longestGap,
  measureClip,
  toneShape,
} from "./sound-checks";

const RATE = 44_100;

function signal(seconds: number, at: (t: number) => number) {
  return Float32Array.from({ length: Math.round(seconds * RATE) }, (_, i) =>
    at(i / RATE),
  );
}
const sine = (hz: number, amplitude: number, t: number) =>
  amplitude * Math.sin(2 * Math.PI * hz * t);

describe("loudness", () => {
  // BS.1770's reference: a full-scale 997 Hz sine in one channel reads −3.01 LUFS, in both 0.
  const full = signal(3, (t) => sine(997, 1, t));

  it("matches the standard's reference levels", () => {
    expect(integratedLoudness([full], RATE)).toBeCloseTo(-3.01, 1);
    expect(integratedLoudness([full, full], RATE)).toBeCloseTo(0, 1);
    const quiet = full.map((v) => v * 0.1);
    expect(integratedLoudness([quiet], RATE)).toBeCloseTo(-23.01, 1);
  });

  it("leaves silence out, and says nothing about pure silence", () => {
    const halfSilent = signal(8, (t) => (t < 4 ? sine(997, 0.1, t) : 0));
    expect(integratedLoudness([halfSilent], RATE)).toBeCloseTo(-23, 0);
    expect(integratedLoudness([signal(2, () => 0)], RATE)).toBeNull();
  });
});

describe("clipping", () => {
  it("is the level the app starts rounding peaks off at", () => {
    expect(HOT_LEVEL).toBe(SOFT_CLIP_KNEE);
  });

  it("passes a clean signal", () => {
    const clean = signal(1, (t) => sine(220, 0.5, t));
    expect(clippingOf([clean])).toMatchObject({ hot: 0, flat: 0 });
    expect(clippingOf([clean]).peak).toBeCloseTo(0.5, 2);
  });

  it("counts hot samples short of flat tops", () => {
    const hot = clippingOf([signal(1, (t) => sine(220, 0.9, t))]);
    expect(hot.hot).toBeGreaterThan(0.2);
    expect(hot.flat).toBe(0);
  });

  it("finds flattened tops", () => {
    const clipped = signal(1, (t) =>
      Math.max(-1, Math.min(1, sine(220, 1.4, t))),
    );
    const found = clippingOf([clipped]);
    expect(found.peak).toBe(1);
    expect(found.flat).toBeGreaterThan(100);
  });

  it("finds the longest silence in the middle, not at either end", () => {
    const holed = signal(6, (t) =>
      (t > 0.5 && t < 1) || (t > 3 && t < 4) ? sine(220, 0.3, t) : 0,
    );
    expect(longestGap([holed], RATE)).toBeCloseTo(2, 1);
    expect(longestGap([signal(2, (t) => sine(220, 0.3, t))], RATE)).toBe(0);
    // Sound in either channel counts.
    expect(longestGap([holed, signal(6, (t) => sine(220, 0.3, t))], RATE)).toBe(
      0,
    );
  });

  it("measures a clip whole", () => {
    const tone = signal(2, (t) => sine(440, 0.25, t));
    const measured = measureClip([tone, tone], RATE);
    expect(measured.seconds).toBe(2);
    expect(measured.lufs).not.toBeNull();
    expect(measured.peak).toBeCloseTo(0.25, 2);
  });
});

describe("tone shape", () => {
  const C3 = 48;
  const f0 = 130.81;
  const harmonic = (k: number, amplitude: number, t: number) =>
    sine(f0 * k, amplitude, t);

  it("reads a frozen pure tone as all fundamental and no movement", () => {
    const found = toneShape(
      signal(3, (t) => harmonic(1, 0.3, t)),
      RATE,
      C3,
    )!;
    expect(found.share).toBeGreaterThan(0.98);
    expect(found.movement).toBeLessThan(0.3);
  });

  it("sees harmonics that move against each other", () => {
    const found = toneShape(
      signal(
        3,
        (t) =>
          harmonic(1, 0.3, t) +
          harmonic(2, 0.2 * (1 + 0.8 * Math.sin(2 * Math.PI * 1.5 * t)), t),
      ),
      RATE,
      C3,
    )!;
    expect(found.share).toBeGreaterThan(0.5);
    expect(found.movement).toBeGreaterThan(1.2);
  });

  it("gives a rich tone a small fundamental share", () => {
    const found = toneShape(
      signal(3, (t) => {
        let v = 0;
        for (let k = 1; k <= 8; k++) v += harmonic(k, 0.08, t);
        return v;
      }),
      RATE,
      C3,
    )!;
    expect(found.share).toBeLessThan(0.2);
  });

  it("says nothing about silence or a note too short to judge", () => {
    expect(
      toneShape(
        signal(3, () => 0),
        RATE,
        C3,
      ),
    ).toBeNull();
    expect(
      toneShape(
        signal(0.5, (t) => harmonic(1, 0.3, t)),
        RATE,
        C3,
      ),
    ).toBeNull();
  });
});
