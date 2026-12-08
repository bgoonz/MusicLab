import { describe, expect, it } from "vitest";
import { bestOffset, clockOffset } from "./useSharedMetronome";

describe("clock sync", () => {
  it("estimates the remote clock offset from one ping", () => {
    // Sent at 1000, remote stamped 5050, received at 1100: the midpoint 1050 maps to 5050.
    expect(clockOffset(1000, 5050, 1100)).toBe(4000);
  });
  it("prefers the samples with the shortest round trips", () => {
    expect(
      bestOffset([
        { offset: 100, rtt: 20 },
        { offset: 102, rtt: 22 },
        { offset: 400, rtt: 300 },
        { offset: 101, rtt: 21 },
      ]),
    ).toBe(101);
    expect(bestOffset([])).toBe(0);
  });
});

describe("tempo changes", () => {
  it("land on the next beat of the running pattern", async () => {
    const { nextBeatAt } = await import("./useSharedMetronome");
    expect(nextBeatAt(1000, 500, 1600)).toBe(2000);
    expect(nextBeatAt(1000, 500, 2000)).toBe(2000);
    expect(nextBeatAt(1000, 500, 900)).toBe(1000);
  });
});
