import { describe, expect, it } from "vitest";
import {
  READY_TIMER,
  drillTimer,
  timerCounting,
  timerStatus,
  type DrillTimer,
  type DrillTimerEvent,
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
