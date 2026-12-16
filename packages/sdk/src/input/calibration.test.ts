import { describe, expect, it } from "vitest";
import {
  analyzeCalibration,
  analyzeTapCalibration,
  clampOutputOffsetMs,
  OUTPUT_OFFSET_MAX_MS,
  OUTPUT_OFFSET_MIN_MS,
  strictnessScale,
  tapSchedule,
  TAP_CLICKS,
  TAP_INTERVAL,
  TAP_LEAD_IN,
} from "./calibration";

/** A small seeded generator (mulberry32), so the jitter is the same on every run. */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const { scored } = tapSchedule(10);
/** Taps at every scored click plus `offsetMs`, each moved by `jitter()` seconds. */
const tapsAt = (offsetMs: number, jitter: () => number = () => 0) =>
  scored.map((click) => click + offsetMs / 1000 + jitter());

const OFFSETS = [-30, 0, 25, 120, 180, 250, 350];

describe("analyzeTapCalibration", () => {
  it.each(OFFSETS)(
    "recovers %i ms from perfectly steady taps within 2 ms",
    (offset) => {
      const result = analyzeTapCalibration(scored, tapsAt(offset));
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(Math.abs(result.latencyMs - offset)).toBeLessThanOrEqual(2);
      expect(result.heard).toBe(TAP_CLICKS);
      expect(result.clicks).toBe(TAP_CLICKS);
    },
  );

  it.each(OFFSETS)(
    "recovers %i ms within 8 ms with ±20 ms of jitter",
    (offset) => {
      const random = seeded(offset + 1000);
      const result = analyzeTapCalibration(
        scored,
        tapsAt(offset, () => (random() * 2 - 1) * 0.02),
      );
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(Math.abs(result.latencyMs - offset)).toBeLessThanOrEqual(8);
    },
  );

  it("ignores a missed tap and a double tap", () => {
    const taps = tapsAt(180);
    taps.splice(3, 1); // missed the fourth scored click
    taps.push(scored[5]! + 0.18 + 0.04); // a second tap 40 ms after the sixth
    const result = analyzeTapCalibration(
      scored,
      taps.sort((a, b) => a - b),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.latencyMs).toBe(180);
    expect(result.heard).toBe(TAP_CLICKS - 1);
  });

  it("fails with 'not enough taps' from three taps", () => {
    const result = analyzeTapCalibration(scored, tapsAt(100).slice(0, 3));
    expect(result).toMatchObject({ ok: false, reason: "not-heard", heard: 3 });
    if (result.ok) return;
    expect(result.message).toMatch(/^Not enough taps to measure\./);
  });

  it("fails as inconsistent when the taps are wildly uneven", () => {
    const wild = [0, 0.3, 0.05, 0.25, -0.1, 0.4, 0.1, 0.2];
    const result = analyzeTapCalibration(
      scored,
      scored.map((click, i) => click + wild[i]!),
    );
    expect(result).toMatchObject({ ok: false, reason: "inconsistent" });
    if (result.ok) return;
    expect(result.message).toMatch(/too uneven/);
  });
});

describe("output timing helpers", () => {
  it("clampOutputOffsetMs rounds, keeps to the range and rejects what isn't a number", () => {
    expect(clampOutputOffsetMs(180.4)).toBe(180);
    expect(clampOutputOffsetMs(-30)).toBe(-30);
    expect(clampOutputOffsetMs(-400)).toBe(OUTPUT_OFFSET_MIN_MS);
    expect(clampOutputOffsetMs(9000)).toBe(OUTPUT_OFFSET_MAX_MS);
    expect(clampOutputOffsetMs(Number.NaN)).toBeNull();
    expect(clampOutputOffsetMs(Infinity)).toBeNull();
    expect(clampOutputOffsetMs("120")).toBeNull();
    expect(clampOutputOffsetMs(undefined)).toBeNull();
  });

  it("strictnessScale widens, keeps or narrows the window, and is 1 for anything else", () => {
    expect(strictnessScale("lenient")).toBe(1.5);
    expect(strictnessScale("moderate")).toBe(1);
    expect(strictnessScale("strict")).toBe(0.6);
    expect(strictnessScale("hard")).toBe(1);
    expect(strictnessScale(undefined)).toBe(1);
  });

  it("tapSchedule plays 4 + 8 evenly spaced clicks and scores the last 8", () => {
    const { all, scored: counted } = tapSchedule(2);
    expect(all).toHaveLength(TAP_LEAD_IN + TAP_CLICKS);
    expect(all[0]).toBe(2);
    for (let i = 1; i < all.length; i++)
      expect(all[i]! - all[i - 1]!).toBeCloseTo(TAP_INTERVAL);
    expect(counted).toEqual(all.slice(TAP_LEAD_IN));
  });
});

describe("analyzeCalibration (the microphone's) is unchanged by default", () => {
  const clicks = [1, 1.62, 2.43, 3, 3.93, 4.62, 5.39, 5.99];
  it("measures the delay and keeps the microphone's wording when it fails", () => {
    const ok = analyzeCalibration(
      clicks,
      clicks.map((t) => t + 0.042),
    );
    expect(ok).toMatchObject({ ok: true, latencyMs: 42, heard: 8 });
    const deaf = analyzeCalibration(clicks, [1.04]);
    expect(deaf).toMatchObject({ ok: false, reason: "not-heard" });
    if (!deaf.ok)
      expect(deaf.message).toBe(
        "The microphone didn't hear the clicks. Turn the speakers up (headphones won't work: the microphone has to hear the speakers) and try again.",
      );
    const unsteady = analyzeCalibration(
      clicks,
      clicks.map(
        (t, i) => t + [0.01, 0.2, 0.05, 0.3, 0.0, 0.15, 0.25, 0.1][i]!,
      ),
    );
    expect(unsteady).toMatchObject({ ok: false, reason: "inconsistent" });
    if (!unsteady.ok)
      expect(unsteady.message).toBe(
        "The clicks were hard to pick out. Try again in a quieter room, with the speakers a little louder and nothing else playing.",
      );
  });
});
