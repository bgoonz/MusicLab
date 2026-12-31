import { afterEach, describe, expect, it, vi } from "vitest";
import { clockShift, outputTimeToWallClock } from "./output-time";

describe("outputTimeToWallClock", () => {
  it("uses the context's output timestamp when it has one", () => {
    const context = {
      currentTime: 10,
      outputLatency: 0.5,
      getOutputTimestamp: () => ({ contextTime: 8, performanceTime: 1_000 }),
    } as unknown as AudioContext;
    expect(outputTimeToWallClock(context, 9)).toBe(
      performance.timeOrigin + 1_000 + 1_000,
    );
  });

  it("ignores a timestamp whose performance time is still zero", () => {
    const context = {
      currentTime: 4,
      outputLatency: 0.01,
      getOutputTimestamp: () => ({ contextTime: 4, performanceTime: 0 }),
    } as unknown as AudioContext;
    const before = performance.now();
    const heard = outputTimeToWallClock(context, 4);
    const after = performance.now();
    const extra = 10;
    expect(heard).toBeGreaterThanOrEqual(
      performance.timeOrigin + before + extra,
    );
    expect(heard).toBeLessThanOrEqual(performance.timeOrigin + after + extra);
  });

  it("falls back to currentTime and outputLatency", () => {
    const context = {
      currentTime: 5,
      outputLatency: 0.03,
    } as unknown as AudioContext;
    const before = performance.now();
    const heard = outputTimeToWallClock(context, 5.5);
    const after = performance.now();
    const extra = (0.5 + 0.03) * 1000;
    expect(heard).toBeGreaterThanOrEqual(
      performance.timeOrigin + before + extra,
    );
    expect(heard).toBeLessThanOrEqual(performance.timeOrigin + after + extra);
  });
});

describe("clockShift", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    clockShift();
  });

  /** A page whose own clock, `performance.now()`, missed `slept` ms. */
  function page() {
    const real = performance.timeOrigin + performance.now();
    const time = { passed: 0, slept: 0 };
    vi.spyOn(performance, "now").mockImplementation(
      () => real - performance.timeOrigin + time.passed - time.slept,
    );
    vi.spyOn(Date, "now").mockImplementation(() =>
      Math.floor(real + time.passed),
    );
    return time;
  }

  it("is 0 while the two clocks agree, however they wander within a second", () => {
    const time = page();
    for (const apart of [0, 3, -4, 60, -90, 150, 900]) {
      time.passed += 1_000;
      time.slept = apart;
      expect(clockShift()).toBe(0);
    }
  });

  it("makes up for a sleep, then stays the same to the hair", () => {
    const time = page();
    time.passed = 130_000;
    time.slept = 120_000;
    const shift = clockShift();
    expect(Math.abs(shift - 120_000)).toBeLessThan(2);
    for (const more of [0.4, 17.3, 5_000.7]) {
      time.passed += more;
      expect(clockShift()).toBe(shift);
    }
    // A second sleep.
    time.slept += 5_000;
    expect(Math.abs(clockShift() - 125_000)).toBeLessThan(2);
  });
});
