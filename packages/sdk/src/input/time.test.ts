import { afterEach, describe, expect, it, vi } from "vitest";

const context: {
  currentTime: number;
  outputLatency?: number;
  _nativeContext?: object;
} = { currentTime: 100, outputLatency: 0.02 };
vi.mock("tone", () => ({ getContext: () => ({ rawContext: context }) }));
const {
  audioTimeToWallClock,
  clockTimeToWallClock,
  wallClockToAudioTime,
  wallClockToClockTime,
} = await import("./time");
const { clockShift } = await import("./output-time");

afterEach(() => {
  vi.restoreAllMocks();
  clockShift();
});

describe("times between the app and a tool", () => {
  it("mean the same moment when this frame slept and the app's page didn't", () => {
    const own = performance.timeOrigin + performance.now();
    vi.spyOn(performance, "now").mockReturnValue(own - performance.timeOrigin);
    expect(wallClockToAudioTime(own)).toBeCloseTo(99.98);
    // The app's page says it is a minute later than this frame's clock does, and so does Date.now().
    vi.spyOn(Date, "now").mockReturnValue(own + 60_000);
    expect(wallClockToAudioTime(own + 60_000)).toBeCloseTo(99.98);
    expect(audioTimeToWallClock(99.98)).toBeCloseTo(own + 60_000, 0);
  });

  it("take the output delay off that only the browser's own context, behind Tone's, reports", () => {
    const own = performance.timeOrigin + performance.now();
    vi.spyOn(performance, "now").mockReturnValue(own - performance.timeOrigin);
    const { outputLatency } = context;
    delete context.outputLatency;
    context._nativeContext = { currentTime: 100, outputLatency: 0.2 };
    expect(wallClockToAudioTime(own)).toBeCloseTo(99.8);
    expect(audioTimeToWallClock(99.8)).toBeCloseTo(own, 0);
    context._nativeContext = {
      currentTime: 100,
      getOutputTimestamp: () => ({
        contextTime: 99.7,
        performanceTime: performance.now(),
      }),
    };
    expect(wallClockToAudioTime(own)).toBeCloseTo(99.7);
    expect(audioTimeToWallClock(99.7)).toBeCloseTo(own, 0);
    // What the app plays has its own delay: the clock's time alone.
    expect(clockTimeToWallClock(101)).toBeCloseTo(own + 1000, 0);
    expect(wallClockToClockTime(own + 1000)).toBeCloseTo(101);
    delete context._nativeContext;
    context.outputLatency = outputLatency;
  });
});
