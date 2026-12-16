/** The latency bench's scoring (tests/bench/clock/latency.ts), on made-up data with planted faults. */
import { describe, expect, it } from "vitest";
import {
  dispatchJitter,
  driftAllowance,
  scoreTaps,
  scoreVisualSync,
  seededJitterMs,
  tapVerdict,
  visualSyncVerdict,
  type Flash,
} from "./clock/latency";

const BEAT = 0.75; // 80 BPM
const beatsFor = (seconds: number, start = 5) =>
  Array.from(
    { length: Math.floor(seconds / BEAT) },
    (_, i) => start + i * BEAT,
  );

/** A beat light as a browser fires it: on the first 60 Hz frame at or after (target − 8 ms). */
function flashes(
  beats: number[],
  offset: number,
  { lead = 0, driftMsPerMinute = 0, framePhase = 0.0037 } = {},
): Flash[] {
  const frame = 1 / 60;
  return beats.map((beatTime) => {
    const due =
      beatTime + offset - lead + ((driftMsPerMinute / 1000) * beatTime) / 60;
    const anticipated = due - 0.008;
    const k = Math.ceil((anticipated - framePhase) / frame);
    return { beatTime, firedAt: framePhase + k * frame };
  });
}

describe("latency bench: taps", () => {
  it("scores clean taps near zero and catches a planted 150 ms bias", () => {
    const beats = beatsFor(60);
    const clean = beats.map((t, i) => t + seededJitterMs(7, i, 3) / 1000);
    const good = scoreTaps(beats, clean, { windowMs: 375 });
    expect(good.matched).toBe(beats.length);
    expect(Math.abs(good.medianMs)).toBeLessThan(1.5);
    expect(good.p95AbsMs).toBeLessThanOrEqual(3);
    expect(tapVerdict(good).pass).toBe(true);

    const biased = clean.map((t) => t + 0.15);
    const bad = scoreTaps(beats, biased, { windowMs: 375 });
    expect(bad.matched).toBe(beats.length);
    expect(bad.medianMs).toBeGreaterThan(147);
    expect(bad.medianMs).toBeLessThan(153);
    const verdict = tapVerdict(bad);
    expect(verdict.pass).toBe(false);
    expect(verdict.failures.join()).toMatch(/median \|tap error\|/);
  });

  it("leaves a beat unmatched when its tap is outside the window, and fails when too few match", () => {
    const beats = beatsFor(12);
    const late = beats.map((t) => t + 0.25);
    const score = scoreTaps(beats, late, { windowMs: 200 });
    expect(score.matched).toBe(0);
    expect(tapVerdict(score).failures.join()).toMatch(/matched/);
    // Each tap pairs with one beat only.
    expect(scoreTaps([1, 1.01], [1.005], { windowMs: 50 }).matched).toBe(1);
  });
});

describe("latency bench: beat lights", () => {
  const beats = beatsFor(600);

  it("passes lights that land on the heard click within a frame, with no drift", () => {
    const score = scoreVisualSync(flashes(beats, 0.2), 0.2);
    expect(score.count).toBe(beats.length);
    expect(score.medianAbsMs).toBeLessThan(10);
    expect(score.maxAbsMs).toBeLessThanOrEqual(9);
    expect(Math.abs(score.driftMsPerMinute)).toBeLessThan(0.5);
    expect(visualSyncVerdict(score).pass).toBe(true);
    // A short run too.
    const short = scoreVisualSync(flashes(beatsFor(12), 0.03), 0.03);
    expect(visualSyncVerdict(short)).toEqual({ pass: true, failures: [] });
  });

  it("fails lights that are not delayed for the output (a constant 180 ms lead)", () => {
    // The output is 180 ms late, but the lights fire on the scheduled beat.
    const score = scoreVisualSync(flashes(beats, 0), 0.18);
    expect(score.medianMs).toBeLessThan(-170);
    const verdict = visualSyncVerdict(score);
    expect(verdict.pass).toBe(false);
    expect(verdict.failures.join()).toMatch(/median \|visual error\|/);
  });

  it("fails a planted drift of 5 ms per minute", () => {
    const score = scoreVisualSync(
      flashes(beats, 0.15, { driftMsPerMinute: 5 }),
      0.15,
    );
    expect(score.driftMsPerMinute).toBeGreaterThan(4.5);
    expect(score.driftMsPerMinute).toBeLessThan(5.5);
    // Over ten minutes the slope is known to a fraction of a ms per minute.
    expect(driftAllowance(score)).toBeLessThan(3);
    const verdict = visualSyncVerdict(score);
    expect(verdict.pass).toBe(false);
    expect(verdict.failures.join()).toMatch(/drift/);
  });

  it("allows a short run's uncertain slope, shrinking as the run gets longer", () => {
    const short = scoreVisualSync(flashes(beatsFor(12), 0.15), 0.15);
    const long = scoreVisualSync(flashes(beatsFor(60), 0.15), 0.15);
    expect(driftAllowance(short)).toBeGreaterThan(driftAllowance(long));
    expect(driftAllowance(long)).toBeGreaterThanOrEqual(2);
  });
});

describe("latency bench: the simulated listener", () => {
  it("scatters taps the same way every run, within the spread", () => {
    const a = Array.from({ length: 200 }, (_, i) =>
      seededJitterMs(1303, i, 15),
    );
    const b = Array.from({ length: 200 }, (_, i) =>
      seededJitterMs(1303, i, 15),
    );
    expect(a).toEqual(b);
    expect(Math.max(...a.map(Math.abs))).toBeLessThanOrEqual(15);
    expect(Math.min(...a)).toBeLessThan(-12);
    expect(Math.max(...a)).toBeGreaterThan(12);
  });

  it("reports how late its own taps went out", () => {
    const j = dispatchJitter([
      { target: 1, dispatched: 1.001 },
      { target: 2, dispatched: 2.003 },
      { target: 3, dispatched: 3.002 },
    ]);
    expect(j.count).toBe(3);
    expect(j.medianMs).toBeCloseTo(2, 6);
    expect(j.maxMs).toBeCloseTo(3, 6);
  });
});
