import { afterEach, describe, expect, it, vi } from "vitest";

const context = { currentTime: 100, outputLatency: 0.02 };
vi.mock("tone", () => ({ getContext: () => ({ rawContext: context }) }));
const { audioTimeToWallClock, wallClockToAudioTime } = await import("./time");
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
});
