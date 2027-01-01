import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ClickTrack } from "./click-track";

/** An audio clock the test moves, keeping the times of the clicks still to be heard. */
function fakeAudio() {
  const clicks: { when: number; cancelled: boolean; pitch: number }[] = [];
  const node = () => ({ connect: (to: unknown) => to, disconnect: () => {} });
  const context = {
    currentTime: 10,
    state: "running",
    baseLatency: 0,
    outputLatency: 0,
    createOscillator: () => {
      const click = { when: 0, cancelled: false, pitch: 0 };
      const frequency = { value: 0 };
      return {
        ...node(),
        frequency,
        start: (when: number) => {
          click.when = when;
          click.pitch = frequency.value;
          clicks.push(click);
        },
        stop: (when?: number) => {
          if (when === undefined) click.cancelled = true;
        },
      };
    },
    createGain: () => ({
      ...node(),
      gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
    }),
  };
  /** Both clocks go on, looking for clicks to schedule every 50 ms as the page does. */
  const run = (track: ClickTrack, seconds: number, ahead = 0.25) => {
    for (let i = 0; i < Math.round(seconds / 0.05); i++) {
      vi.advanceTimersByTime(50);
      if (context.state === "running") context.currentTime += 0.05;
      track.schedule(ahead);
    }
  };
  return {
    context,
    run,
    make: (start: number, bpm: number, place = 0) =>
      new ClickTrack(
        context as unknown as AudioContext,
        {} as AudioNode,
        start,
        bpm,
        4,
        place,
      ),
    /** Which of the clicks are beat one. */
    strong: () => clicks.map(({ pitch }) => pitch > 1000),
    /** When the clicks that will be (or were) heard fall. */
    heard: () =>
      clicks
        .filter((c) => !c.cancelled)
        .map((c) => Math.round(c.when * 1000) / 1000),
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(100_000);
});
afterEach(() => vi.useRealTimers());

it("clicks on the agreed beats", () => {
  const audio = fakeAudio();
  audio.run(audio.make(100_500, 120), 1.5);
  expect(audio.heard()).toEqual([10.5, 11, 11.5]);
});

it("stopping takes back the clicks that haven't been heard, in a hidden tab too", () => {
  const audio = fakeAudio();
  const track = audio.make(100_000, 120);
  track.schedule(1.2);
  expect(audio.heard()).toEqual([10, 10.5, 11]);
  track.takeBack();
  expect(audio.heard()).toEqual([10]);
});

it("a tempo change doesn't leave the old tempo's clicks after the new start", () => {
  const audio = fakeAudio();
  const old = audio.make(100_000, 120);
  old.schedule(1.2);
  const next = audio.make(100_500, 60);
  old.takeBack(next.startsAt - 0.02);
  next.schedule(1.7);
  expect(audio.heard()).toEqual([10, 10.5, 11.5]);
});

it("a new tempo's clicks go on in the bar", () => {
  const audio = fakeAudio();
  audio.make(100_000, 60, 2).schedule(3.5);
  expect(audio.strong()).toEqual([false, false, true, false]);
});

it("lines up again after the sound was interrupted", () => {
  const audio = fakeAudio();
  const track = audio.make(100_000, 60);
  audio.run(track, 0.5);
  audio.context.state = "interrupted";
  audio.run(track, 3.3);
  audio.context.state = "running";
  audio.run(track, 3);
  // The clocks are now 3.3 s apart: a beat at 107 s on the wall is 13.7 s on the audio clock.
  const last = audio.heard().at(-1)!;
  const wall = 100 + (last - 10) + 3.3;
  expect(Math.abs(wall - Math.round(wall))).toBeLessThan(0.002);
});

it("one odd reading of the output delay moves nothing", () => {
  const audio = fakeAudio();
  const track = audio.make(100_000, 60);
  audio.run(track, 0.5);
  audio.context.outputLatency = 0.2;
  audio.run(track, 0.1);
  audio.context.outputLatency = 0;
  audio.run(track, 2);
  expect(audio.heard()).toEqual([10.05, 11, 12].slice(1));
});
