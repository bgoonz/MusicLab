import { describe, expect, it, vi } from "vitest";
import { mount } from "../testing/mini-react";
import { bestOffset, clockOffset, readMessage } from "./useSharedMetronome";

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

describe("what the other side sends", () => {
  const start = { t: "start", bpm: 80, beats: 4, at: 1_798_000_000_000 };
  const read = (message: unknown) => readMessage(JSON.stringify(message));

  it("takes the messages the app sends", () => {
    for (const message of [
      start,
      { ...start, bpm: 30 },
      { ...start, bpm: 260, at: start.at + 0.5 },
      { t: "stop" },
      { t: "ping", a: start.at },
      { t: "pong", a: start.at, b: start.at + 20 },
    ])
      expect(read(message)).toEqual(message);
  });

  it("drops a start that would keep the tab counting for ever", () => {
    for (const bad of [
      { bpm: -60 },
      { bpm: 0 },
      { bpm: 1e9 },
      { bpm: "80" },
      { bpm: null },
      { beats: 0 },
      { beats: 2.5 },
      { beats: 1e9 },
      { at: -1 },
      { at: 1e300 },
      { at: null },
    ])
      expect(read({ ...start, ...bad })).toBeNull();
    // JSON reads this as Infinity.
    expect(
      readMessage('{"t":"start","bpm":80,"beats":4,"at":1e999}'),
    ).toBeNull();
  });

  it("drops a clock answer that isn't a time, and anything it doesn't know", () => {
    expect(read({ t: "pong", a: start.at, b: 1e300 })).toBeNull();
    expect(read({ t: "pong", a: start.at })).toBeNull();
    for (const other of [null, 5, "start", [], { t: "mic", on: true }])
      expect(read(other)).toBeNull();
    expect(readMessage("not json")).toBeNull();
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
