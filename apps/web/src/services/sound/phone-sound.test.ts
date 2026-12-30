import { describe, expect, it } from "vitest";
import {
  LEFT_SCREEN_NOTE,
  OWN_CHANGE_MS,
  lockScreenSound,
  onPhoneSound,
  pausedByRouteLoss,
  reportPhoneSound,
  setLockScreenSound,
  stopsTheTool,
  type PhoneSoundEvent,
} from "./phone-sound";

describe("what the phone does to the sound", () => {
  it("reaches every listener until it unsubscribes, even past one that throws", () => {
    const heard: PhoneSoundEvent[] = [];
    const stopThrowing = onPhoneSound(() => {
      throw new Error("broken listener");
    });
    const stop = onPhoneSound((event) => heard.push(event));
    reportPhoneSound({ kind: "route", lost: true });
    stop();
    stopThrowing();
    reportPhoneSound({ kind: "route", lost: false });
    expect(heard).toEqual([{ kind: "route", lost: true }]);
  });

  it("stops a tool only when the phone takes the sound, not for a trip to the background", () => {
    expect(
      stopsTheTool({ kind: "interruption", began: true, suspended: false }),
    ).toBe(true);
    expect(
      stopsTheTool({ kind: "interruption", began: true, suspended: true }),
    ).toBe(false);
    expect(
      stopsTheTool({ kind: "interruption", began: false, suspended: false }),
    ).toBe(false);
    expect(stopsTheTool({ kind: "route", lost: true })).toBe(false);
  });

  it("doesn't stop a tool for iOS answering the app's own session change or the route's (Looper, 1.0.2 (42))", () => {
    const began: PhoneSoundEvent = {
      kind: "interruption",
      began: true,
      suspended: false,
    };
    // AirPods in: the session moved to the phone's microphone seconds after the page opened it; the
    // native side says it changed 400 ms ago, so this "began" is its own, long after the page's change.
    expect(stopsTheTool({ ...began, sinceChangeMs: 400 }, 1_000, 6_000)).toBe(
      false,
    );
    expect(
      stopsTheTool({ ...began, sinceChangeMs: OWN_CHANGE_MS }, null, 6_000),
    ).toBe(false);
    // A route that went away isn't a call.
    expect(stopsTheTool({ ...began, routeGone: true }, null, 6_000)).toBe(
      false,
    );
    // A call long after any change still stops it.
    expect(
      stopsTheTool({ ...began, sinceChangeMs: 30_000 }, 1_000, 60_000),
    ).toBe(true);
  });

  it("doesn't stop a tool for iOS answering the page's own microphone (Overdub, 1.0.1 (37))", () => {
    const began: PhoneSoundEvent = {
      kind: "interruption",
      began: true,
      suspended: false,
    };
    // The Looper's Overdub opened the microphone at 10 s: iOS's "began" a moment later is its own.
    expect(stopsTheTool(began, 10_000, 10_000)).toBe(false);
    expect(stopsTheTool(began, 10_000, 10_300)).toBe(false);
    expect(stopsTheTool(began, 10_000, 10_000 + OWN_CHANGE_MS)).toBe(false);
    // A call later on still stops it.
    expect(stopsTheTool(began, 10_000, 10_001 + OWN_CHANGE_MS)).toBe(true);
    // Never a change of the page's own: a call stops it.
    expect(stopsTheTool(began, null, 10_000)).toBe(true);
    // A trip to the background never does, near a change or not.
    expect(
      stopsTheTool({ ...began, suspended: true } as PhoneSoundEvent, null, 0),
    ).toBe(false);
  });

  describe("a player's pause counts as the headphones' doing", () => {
    const lostAt = 10_000;
    const paused = (
      pausedAt: number | null,
      ownPauseAt: number | null = null,
    ) => pausedByRouteLoss({ pausedAt, lostAt, ownPauseAt });

    it("when it comes just after the headphones went, or a moment before", () => {
      expect(paused(lostAt + 50)).toBe(true);
      expect(paused(lostAt + 1_400)).toBe(true);
      expect(paused(lostAt)).toBe(true);
      expect(paused(lostAt - 200)).toBe(true);
    });

    it("not when the musician paused a second before pulling them out", () => {
      expect(paused(lostAt - 1_000)).toBe(false);
      expect(paused(lostAt - 300)).toBe(false);
    });

    it("not long after", () => {
      expect(paused(lostAt + 2_000)).toBe(false);
    });

    it("never when the app paused it itself, however close", () => {
      // The musician's Pause, the tool, a take or the phone stopping the tool, then the headphones.
      expect(paused(lostAt - 100, lostAt - 120)).toBe(false);
      expect(paused(lostAt + 100, lostAt + 90)).toBe(false);
      // An old one of its own doesn't count.
      expect(paused(lostAt + 100, lostAt - 5_000)).toBe(true);
    });

    it("not when either hasn't happened", () => {
      expect(paused(null)).toBe(false);
      expect(
        pausedByRouteLoss({ pausedAt: 1_000, lostAt: null, ownPauseAt: null }),
      ).toBe(false);
    });
  });

  it("plays on in the background only once the iPhone app says so (M12), and says why a listener stopped", () => {
    expect(lockScreenSound()).toBe(false);
    setLockScreenSound(true);
    expect(lockScreenSound()).toBe(true);
    setLockScreenSound(false);
    expect(lockScreenSound()).toBe(false);
    expect(LEFT_SCREEN_NOTE).toMatch(/left the screen/);
    expect(LEFT_SCREEN_NOTE).toMatch(/doesn't listen in the background/);
  });
});
