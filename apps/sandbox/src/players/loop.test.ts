// The practice controls under a site's player, without a browser: a fake page, player and clock.
import type { VideoPlayback, VideoPlayerControl } from "@practice-lab/protocol";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Driver } from "./loop";

const app = vi.hoisted(() => ({
  command: (() => {}) as (control: unknown) => void,
  state: null as unknown,
}));
vi.mock("./bridge", () => ({
  connectBridge(onCommand: (control: unknown) => void) {
    app.command = onCommand;
    return { send: (next: VideoPlayback) => void (app.state = next) };
  },
}));
const command = (control: VideoPlayerControl) => app.command(control);

beforeEach(() => {
  vi.useFakeTimers();
  const elements = new Map<string, unknown>();
  vi.stubGlobal("__APP_ORIGINS__", ["https://app.example"]);
  vi.stubGlobal("document", {
    getElementById(id: string) {
      if (!elements.has(id)) {
        const element = {
          value: "",
          checked: false,
          addEventListener() {},
          replaceChildren() {},
          get valueAsNumber(): number {
            return Number(element.value);
          },
        };
        elements.set(id, element);
      }
      return elements.get(id);
    },
  });
  vi.stubGlobal("window", {
    addEventListener() {},
    setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms),
    setInterval: (fn: () => void, ms: number) => setInterval(fn, ms),
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function player(
  gap: number,
  slow = false,
  before: VideoPlayerControl[] = [],
) {
  const { createLoopPlayer } = await import("./loop");
  const controls = createLoopPlayer("youtube", {
    source: { provider: "youtube", id: "abcdefghijk" },
    start: 10,
    end: 20,
    loop: true,
    gap,
  });
  let time = 10;
  const calls: string[] = [];
  const driver: Driver = {
    play: () => {
      calls.push("play");
      controls.playingChanged(true);
    },
    pause: () => controls.playingChanged(false),
    seek: (seconds) => {
      calls.push(`seek ${seconds}`);
      time = seconds;
    },
    time: () => time,
    duration: () => 100,
    rates: () => [1],
    rate: () => 1,
    setRate() {},
  };
  if (slow)
    controls.status(
      "YouTube took too long to respond. Try reopening it.",
      true,
    );
  before.forEach(command);
  const early = app.state;
  controls.attach(driver);
  return {
    controls,
    early,
    calls,
    at(seconds: number) {
      time = seconds;
    },
  };
}

it("still repeats the passage after a pause during the gap", async () => {
  const video = await player(2);
  command({ action: "play" });
  vi.advanceTimersByTime(2_000);
  video.at(20.1);
  vi.advanceTimersByTime(100);
  expect(app.state).toMatchObject({ passes: 1, playing: false });

  // In the gap: pause, go back into the passage, play on.
  command({ action: "pause" });
  vi.advanceTimersByTime(3_000);
  expect(app.state).toMatchObject({ playing: false });
  command({ action: "seek", time: 15 });
  command({ action: "play" });
  vi.advanceTimersByTime(1_000);
  video.at(20.1);
  vi.advanceTimersByTime(100);
  expect(app.state).toMatchObject({ passes: 2, playing: false });
  vi.advanceTimersByTime(2_000);
  expect(app.state).toMatchObject({ time: 10, playing: true });
});

it("a slow start's error goes once the player is here", async () => {
  const { early } = await player(0, true);
  expect(early).toMatchObject({
    loaded: false,
    error: expect.stringMatching(/too long/),
  });
  expect(app.state).toMatchObject({ loaded: true });
  expect(app.state).not.toHaveProperty("error");
});

it("a player's error goes once it plays after all", async () => {
  const { controls } = await player(0);
  controls.status("YouTube couldn't play this video here.", true);
  expect(app.state).toHaveProperty("error");
  command({ action: "play" });
  expect(app.state).toMatchObject({ playing: true });
  expect(app.state).not.toHaveProperty("error");
});

it("repeats when the video says it ended before the passage's end was noticed, and counts that pass once", async () => {
  const video = await player(0);
  command({ action: "play" });
  vi.advanceTimersByTime(2_000);
  // YouTube stops at the end it was given; a hidden tab looks at the clock only once a second.
  video.at(20);
  video.controls.ended();
  expect(app.state).toMatchObject({ passes: 1, time: 10, playing: true });
  // Said late, once the next pass has begun: not another.
  video.controls.ended();
  expect(app.state).toMatchObject({ passes: 1 });
});

const field = (id: string) =>
  document.getElementById(id) as unknown as { value: string; checked: boolean };

/** Plays the passage to its end, into the gap. */
function toTheGap(video: { at(seconds: number): void }) {
  command({ action: "play" });
  vi.advanceTimersByTime(2_000);
  video.at(20.1);
  vi.advanceTimersByTime(100);
}

it("keeps a typed gap within what the app hears", async () => {
  const video = await player(0);
  field("gap").value = "12";
  toTheGap(video);
  expect(app.state).toMatchObject({ gap: 10, passes: 1, playing: false });
  vi.advanceTimersByTime(10_000);
  expect(app.state).toMatchObject({ playing: true });
  field("gap").value = "-3";
  command({ action: "loop", loop: true });
  expect(app.state).toMatchObject({ gap: 0 });
});

it("plays no other pass once Repeat is off in the gap, and still ends one played by hand", async () => {
  const video = await player(3);
  toTheGap(video);
  command({ action: "loop", loop: false });
  vi.advanceTimersByTime(5_000);
  expect(app.state).toMatchObject({ playing: false, passes: 1 });
  video.at(15);
  video.controls.playingChanged(true);
  vi.advanceTimersByTime(1_000);
  video.at(20.1);
  vi.advanceTimersByTime(100);
  expect(app.state).toMatchObject({ playing: false, passes: 2 });
});

it("begins the next pass where a seek in the gap went, and doesn't start over once played from there", async () => {
  const video = await player(3);
  toTheGap(video);
  command({ action: "seek", time: 15 });
  vi.advanceTimersByTime(3_000);
  expect(app.state).toMatchObject({ playing: true, time: 15 });

  video.at(20.1);
  vi.advanceTimersByTime(400);
  expect(app.state).toMatchObject({ playing: false, passes: 2 });
  command({ action: "seek", time: 16 });
  command({ action: "play" });
  video.at(18);
  vi.advanceTimersByTime(3_000);
  expect(app.state).toMatchObject({ playing: true, time: 18 });
});

it("keeps what a tool sets before the player is here", async () => {
  const video = await player(0, false, [
    { action: "range", start: 30, end: 40 },
    { action: "set", settings: { loop: false, gap: 2 } },
    { action: "seek", time: 5 },
  ]);
  expect(video.early).toMatchObject({
    loaded: false,
    start: 30,
    end: 40,
    loop: false,
    gap: 2,
  });
  // The first press is in the site's own player, which knows only the old start.
  video.controls.playingChanged(true);
  expect(video.calls).toEqual(["seek 30"]);
  expect(app.state).toMatchObject({ time: 30, playing: true });
});

it("doesn't start a YouTube video that isn't playing with a seek: it goes there when it plays", async () => {
  const video = await player(0);
  command({ action: "seek", time: 12 });
  expect(video.calls).toEqual([]);
  expect(app.state).toMatchObject({ time: 12, playing: false });
  command({ action: "play" });
  expect(video.calls).toEqual(["seek 12", "play"]);
  // Once it has played, a seek is a seek; after its end it would start it again.
  command({ action: "seek", time: 14 });
  expect(video.calls.at(-1)).toBe("seek 14");
  command({ action: "loop", loop: false });
  vi.advanceTimersByTime(1_000);
  video.controls.ended();
  command({ action: "seek", time: 11 });
  expect(video.calls.at(-1)).toBe("seek 14");
  expect(app.state).toMatchObject({ time: 11, playing: false });
});

it("counts no pass for a time from before the seek that arrives late", async () => {
  const video = await player(0);
  toTheGap(video);
  expect(app.state).toMatchObject({ passes: 1 });
  // The new time is seen, then the player says the old one once more.
  vi.advanceTimersByTime(60);
  video.at(20.1);
  vi.advanceTimersByTime(60);
  expect(app.state).toMatchObject({ passes: 1 });
  video.at(10.2);
  vi.advanceTimersByTime(1_000);
  video.at(20.1);
  vi.advanceTimersByTime(100);
  expect(app.state).toMatchObject({ passes: 2 });
});
