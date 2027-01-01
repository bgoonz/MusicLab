import { describe, expect, it } from "vitest";
import {
  CLOCK_STOP_GRACE_MS,
  HELD_REPORT_MS,
  SOUND_REPORT_MS,
  createActivityReporter,
  type ActivityTimers,
} from "./activity";

function fakeTimers() {
  let now = 0;
  let next = 1;
  const pending = new Map<number, { at: number; callback: () => void }>();
  const timers: ActivityTimers = {
    now: () => now,
    setTimeout: (callback, ms) => {
      const id = next++;
      pending.set(id, { at: now + ms, callback });
      return id;
    },
    clearTimeout: (handle) => {
      pending.delete(handle as number);
    },
  };
  const advance = (ms: number) => {
    now += ms;
    for (const [id, timer] of [...pending]) {
      if (timer.at <= now) {
        pending.delete(id);
        timer.callback();
      }
    }
  };
  return { timers, advance };
}

function setup() {
  const sent: [source: string, active: boolean, held?: true][] = [];
  const { timers, advance } = fakeTimers();
  const activity = createActivityReporter(
    (source, active, held) =>
      sent.push(held ? [source, active, true] : [source, active]),
    timers,
  );
  return { activity, sent, advance };
}

describe("activity reporter", () => {
  it("goes on reporting a drone until it stops", () => {
    const { activity, sent, advance } = setup();
    activity.sound();
    const first = activity.hold();
    const second = activity.hold();
    for (let i = 0; i < 4; i++) advance(HELD_REPORT_MS);
    expect(sent).toHaveLength(5);
    // Said apart from a sound just played: nobody need be there.
    expect(sent[0]).toEqual(["sound", true]);
    expect(sent[1]).toEqual(["sound", true, true]);
    first();
    first();
    advance(HELD_REPORT_MS);
    expect(sent).toHaveLength(6);
    second();
    for (let i = 0; i < 4; i++) advance(HELD_REPORT_MS);
    expect(sent).toHaveLength(6);
    // All at once, and a later drone starts again.
    activity.hold();
    activity.releaseAll();
    advance(HELD_REPORT_MS);
    expect(sent).toHaveLength(6);
    activity.hold();
    advance(HELD_REPORT_MS);
    expect(sent).toHaveLength(7);
  });

  it("reports the clock starting once and stopping after a grace period", () => {
    const { activity, sent, advance } = setup();
    activity.clock(true);
    activity.clock(true);
    expect(sent).toEqual([["clock", true]]);
    activity.clock(false);
    advance(CLOCK_STOP_GRACE_MS - 1);
    expect(sent).toEqual([["clock", true]]);
    advance(1);
    expect(sent).toEqual([
      ["clock", true],
      ["clock", false],
    ]);
  });

  it("doesn't report a stop that is followed straight away by a start (setRange restarting)", () => {
    const { activity, sent, advance } = setup();
    activity.clock(true);
    activity.clock(false);
    activity.clock(true);
    advance(CLOCK_STOP_GRACE_MS * 2);
    expect(sent).toEqual([["clock", true]]);
  });

  it("ignores a stop when the clock never started (e.g. audio failed to unlock)", () => {
    const { activity, sent, advance } = setup();
    activity.clock(false);
    advance(CLOCK_STOP_GRACE_MS);
    expect(sent).toEqual([]);
  });

  it("reports sounds at most once a second", () => {
    const { activity, sent, advance } = setup();
    activity.sound();
    activity.sound();
    advance(SOUND_REPORT_MS - 1);
    activity.sound();
    advance(1);
    activity.sound();
    expect(sent).toEqual([
      ["sound", true],
      ["sound", true],
    ]);
  });
});
