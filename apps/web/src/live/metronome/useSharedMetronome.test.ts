import { describe, expect, it, vi } from "vitest";
import { mount } from "../../testing/mini-react";
import { bestOffset, clockOffset, readMessage } from "./useSharedMetronome";

vi.mock("react", async () => (await import("../../testing/mini-react")).hooks);
vi.mock("../mic-and-camera/audio", () => ({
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
      { ...start, place: 3 },
      { t: "stop" },
      { t: "ping", a: start.at },
      { t: "pong", a: start.at, b: start.at + 20 },
    ])
      expect(read(message)).toEqual(message);
  });

  it("leaves out a place that isn't in the bar", () => {
    for (const place of [0, 4, -1, 1.5, "2", null])
      expect(read({ ...start, place })).toEqual(start);
  });

  it("takes the number of a press, and a page that sends none", () => {
    expect(read({ ...start, n: 3 })).toEqual({ ...start, n: 3 });
    expect(read({ t: "stop", n: 4 })).toEqual({ t: "stop", n: 4 });
    for (const n of [0, -1, 1.5, 1e300, "3", null])
      expect(read({ t: "stop", n })).toEqual({ t: "stop" });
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
  it("ends the same on both sides when their presses cross", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("document", { visibilityState: "visible" });
    const { useSharedMetronome } = await import("./useSharedMetronome");
    for (const role of ["host", "guest"] as const) {
      const sent: { t: string; n?: number }[] = [];
      let hear = (_: { data: string }) => {};
      const channel = {
        readyState: "open",
        send: (data: string) => sent.push(JSON.parse(data)),
        addEventListener: (name: string, on: typeof hear) => {
          if (name === "message") hear = on;
        },
        removeEventListener: () => {},
      } as unknown as RTCDataChannel;
      const page = mount(() => useSharedMetronome(channel, role));
      const other = (message: object) => {
        hear({
          data: JSON.stringify({ at: Date.now(), beats: 4, ...message }),
        });
        page.render();
      };
      const presses = () => sent.filter(({ t }) => t !== "ping");
      // Both press Start, each before the other's arrives: the host's 80 for both.
      page.result.start(role === "host" ? 80 : 120, 4);
      expect(presses().at(-1)).toMatchObject({ t: "start", n: 1 });
      other({ t: "start", bpm: role === "host" ? 120 : 80, n: 1 });
      expect(page.result).toMatchObject({ running: true, bpm: 80 });
      // The guest's Start crosses the host's Stop: silent for both.
      if (role === "host") page.result.stop();
      else page.result.start(100, 4);
      other(
        role === "host" ? { t: "start", bpm: 100, n: 2 } : { t: "stop", n: 2 },
      );
      expect(page.result.running).toBe(false);
      // The next press counts, and so does one from a page that sends no number.
      other({ t: "start", bpm: 90, n: 3 });
      expect(page.result).toMatchObject({ running: true, bpm: 90 });
      other({ t: "stop" });
      expect(page.result.running).toBe(false);
      page.result.start(70, 4);
      expect(presses().at(-1)).toMatchObject({ t: "start", n: 4 });
    }
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("a new tempo goes on in the bar it came in, on both sides", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("document", { visibilityState: "visible" });
    const { useSharedMetronome } = await import("./useSharedMetronome");
    const sent: { t: string; place?: number }[] = [];
    const channel = {
      readyState: "open",
      send: (data: string) => sent.push(JSON.parse(data)),
      addEventListener: () => {},
      removeEventListener: () => {},
    } as unknown as RTCDataChannel;
    const page = mount(() => useSharedMetronome(channel, "host"));
    page.result.start(60, 4);
    expect(sent.at(-1)).not.toHaveProperty("place");
    // Another tempo before the first click has fallen: still beat one.
    vi.advanceTimersByTime(100);
    page.result.start(60, 4);
    expect(sent.at(-1)).not.toHaveProperty("place");
    // Just before the third beat: 800 ms of lead, two seconds and a bit.
    vi.advanceTimersByTime(700 + 1700);
    page.result.start(120, 4);
    expect(sent.at(-1)).toMatchObject({ bpm: 120, place: 2 });
    // Three beats of the new tempo on, the bar has come round.
    vi.advanceTimersByTime(300 + 1200);
    page.result.start(100, 4);
    expect(sent.at(-1)).toMatchObject({ bpm: 100, place: 1 });
    // Another number of beats begins its own bar.
    page.result.start(100, 3);
    expect(sent.at(-1)).not.toHaveProperty("place");
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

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
