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

async function player(gap: number, slow = false) {
  const { createLoopPlayer } = await import("./loop");
  const controls = createLoopPlayer("youtube", {
    source: { provider: "youtube", id: "abcdefghijk" },
    start: 10,
    end: 20,
    loop: true,
    gap,
  });
  let time = 10;
  const driver: Driver = {
    play: () => controls.playingChanged(true),
    pause: () => controls.playingChanged(false),
    seek: (seconds) => {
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
  const early = app.state;
  controls.attach(driver);
  return {
    controls,
    early,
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
