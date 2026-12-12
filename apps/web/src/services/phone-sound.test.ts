import { describe, expect, it } from "vitest";
import {
  onPhoneSound,
  pausedByRouteLoss,
  reportPhoneSound,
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
});
