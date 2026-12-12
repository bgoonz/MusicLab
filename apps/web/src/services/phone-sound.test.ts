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

  it("counts a player's pause as the headphones' doing only close to it, either way round", () => {
    expect(pausedByRouteLoss(1000, 1200)).toBe(true);
    expect(pausedByRouteLoss(1200, 1000)).toBe(true);
    expect(pausedByRouteLoss(1000, 3000)).toBe(false);
    expect(pausedByRouteLoss(null, 1000)).toBe(false);
    expect(pausedByRouteLoss(1000, null)).toBe(false);
  });
});
