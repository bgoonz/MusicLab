import { describe, expect, it } from "vitest";
import { outputTimeToWallClock } from "./output-time";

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
