import { PlannerDrillSchema } from "@practice-lab/protocol";
import { describe, expect, it } from "vitest";
import {
  DRILL_MAX_SECONDS,
  OPEN_GUARD,
  READY_TIMER,
  addDrillSeconds,
  answerCounts,
  drillQuiet,
  drillTimer,
  guardedSeconds,
  timerCounting,
  timerStatus,
  type DrillTimer,
  type DrillTimerEvent,
  DRILL_PLANNED_MAX_MINUTES,
} from "./drill-timer";

const run = (...events: DrillTimerEvent[]): DrillTimer =>
  events.reduce(drillTimer, READY_TIMER);

describe("drill timer", () => {
  it("waits until the tool plays", () => {
    expect(timerCounting(READY_TIMER)).toBe(false);
    expect(timerStatus(READY_TIMER)).toMatch(/^Ready/);
    expect(timerCounting(run("tool-start"))).toBe(true);
    expect(timerStatus(run("tool-start"))).toBeNull();
  });

  it("starts from the Start drill button for tools that never report playing", () => {
    expect(timerCounting(run("start"))).toBe(true);
  });

  it("starts, and goes on, with answers alone in a tool that makes no sound", () => {
    expect(answerCounts(READY_TIMER, false, undefined, { attempts: 1 })).toBe(
      true,
    );
    const on = run("tool-start");
    expect(answerCounts(on, true, { attempts: 1 }, { attempts: 2 })).toBe(true);
    // Nothing new answered, or a clock keeps it going.
    expect(answerCounts(READY_TIMER, false, undefined, { attempts: 0 })).toBe(
      false,
    );
    expect(answerCounts(on, true, { attempts: 2 }, { attempts: 2 })).toBe(
      false,
    );
    expect(answerCounts(on, false, { reps: 1 }, { reps: 2 })).toBe(false);
    // The musician's Pause, and the last result of a tool that has just stopped.
    for (const stop of ["pause", "tool-stop"] as const)
      expect(
        answerCounts(run("tool-start", stop), true, undefined, { correct: 3 }),
      ).toBe(false);
  });

  it("doesn't count before it starts, whatever else happens", () => {
    for (const event of ["tool-stop", "pause", "resume"] as const)
      expect(run(event)).toEqual(READY_TIMER);
  });

  it("holds while the tool is stopped and carries on when it plays again", () => {
    const stopped = run("tool-start", "tool-stop");
    expect(timerCounting(stopped)).toBe(false);
    expect(timerStatus(stopped)).toMatch(/tool is stopped/);
    expect(timerCounting(drillTimer(stopped, "tool-start"))).toBe(true);
    // The musician can carry on without it (e.g. playing along with the clock off).
    expect(timerCounting(drillTimer(stopped, "resume"))).toBe(true);
  });

  it("keeps the musician's pause when the tool starts or stops", () => {
    const paused = run("tool-start", "pause");
    expect(timerStatus(paused)).toBe("Paused");
    expect(drillTimer(paused, "tool-start")).toEqual(paused);
    expect(drillTimer(paused, "tool-stop")).toEqual(paused);
    expect(timerCounting(drillTimer(paused, "resume"))).toBe(true);
  });

  it("returns the same state when nothing changes, so React skips the render", () => {
    const counting = run("tool-start");
    expect(drillTimer(counting, "tool-start")).toBe(counting);
    expect(drillTimer(counting, "start")).toBe(counting);
  });
});

describe("drill time guards (C-5)", () => {
  const s = 1000;
  it("counts the whole tick while the page shows and a clock keeps the drill going", () => {
    expect(guardedSeconds(OPEN_GUARD, 0, 250)).toBe(0.25);
  });

  it("counts ten minutes of a hidden page, then holds until it shows again", () => {
    const hidden = { hiddenAt: 1_000 * s, soundAt: null };
    expect(guardedSeconds(hidden, 1_000 * s, 1_300 * s)).toBe(300);
    expect(guardedSeconds(hidden, 1_300 * s, 2_000 * s)).toBe(300);
    expect(guardedSeconds(hidden, 1_700 * s, 1_800 * s)).toBe(0);
    // A tick throttled while hidden (one a minute) never counts the time past the limit.
    expect(guardedSeconds(hidden, 1_590 * s, 1_650 * s)).toBe(10);
  });

  it("counts until thirty seconds after the last sound when sounds alone keep it going", () => {
    const sounding = { hiddenAt: null, soundAt: 100 * s };
    expect(guardedSeconds(sounding, 110 * s, 120 * s)).toBe(10);
    expect(guardedSeconds(sounding, 125 * s, 140 * s)).toBe(5);
    expect(guardedSeconds(sounding, 130 * s, 500 * s)).toBe(0);
    expect(drillQuiet(sounding, 129 * s)).toBe(false);
    expect(drillQuiet(sounding, 131 * s)).toBe(true);
    expect(drillQuiet(OPEN_GUARD, 10_000 * s)).toBe(false);
  });

  it("counts nothing for a sleep: ticks that far apart while the page shows", () => {
    expect(guardedSeconds(OPEN_GUARD, 0, 3_600 * s)).toBe(0);
    expect(guardedSeconds(OPEN_GUARD, 0, 60 * s)).toBe(60);
  });

  it("applies both limits together", () => {
    expect(
      guardedSeconds({ hiddenAt: 0, soundAt: 590 * s }, 600 * s, 700 * s),
    ).toBe(0);
    expect(
      guardedSeconds({ hiddenAt: 0, soundAt: 595 * s }, 590 * s, 700 * s),
    ).toBe(10);
  });

  it("stops a drill at three hours", () => {
    expect(DRILL_MAX_SECONDS).toBe(3 * 60 * 60);
    expect(addDrillSeconds(10_600, 500)).toBe(10_800);
    expect(addDrillSeconds(10_800, 0.25)).toBe(10_800);
    expect(addDrillSeconds(60, 0.25)).toBe(60.25);
  });
});

describe("a drill's planned minutes and its counted time agree", () => {
  it("plans at most 120 minutes, the planner's limit too, and counts up to three hours", () => {
    expect(PlannerDrillSchema.shape.minutes.maxValue).toBe(
      DRILL_PLANNED_MAX_MINUTES,
    );
    // A drill may run over its plan; the three-hour cap never cuts a planned drill short.
    expect(DRILL_MAX_SECONDS).toBeGreaterThanOrEqual(
      DRILL_PLANNED_MAX_MINUTES * 60,
    );
  });
});
