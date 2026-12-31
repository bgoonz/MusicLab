import { describe, expect, it, vi } from "vitest";
import { mount } from "../testing/mini-react";
import { bestOffset, clockOffset } from "./useSharedMetronome";

vi.mock("react", async () => (await import("../testing/mini-react")).hooks);
vi.mock("./audio", () => ({
  liveAudio: () => ({
    context: { currentTime: 0 },
    clickBus: { gain: { setTargetAtTime: () => {} } },
  }),
  resumeLiveAudio: () => {},
}));
vi.mock("./click-track", () => ({
  ClickTrack: class {
    startsAt = 0;
    schedule() {}
    takeBack() {}
  },
}));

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

describe("the shared click", () => {
  it("stops here too when the other person leaves, though the channel fires no close", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("document", { visibilityState: "visible" });
    const { useSharedMetronome } = await import("./useSharedMetronome");
    const listeners = new Map<string, (event: unknown) => void>();
    const joined = {
      readyState: "open",
      send: () => {},
      addEventListener: (name: string, on: (event: unknown) => void) =>
        listeners.set(name, on),
      removeEventListener: () => {},
    } as unknown as RTCDataChannel;
    let channel: RTCDataChannel | null = joined;
    const page = mount(() => useSharedMetronome(channel, "host"));
    listeners.get("message")!({
      data: JSON.stringify({ t: "start", bpm: 60, beats: 4, at: Date.now() }),
    });
    page.render();
    expect(page.result.running).toBe(true);
    channel = null;
    page.render();
    page.render();
    expect(page.result.running).toBe(false);
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });
});
