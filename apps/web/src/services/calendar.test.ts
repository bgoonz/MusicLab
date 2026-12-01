import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { addDays, emptyWeek, practicedDays, weekId, weekStart, weekdayOf } from "./calendar";
import { applyPlannerAction, buildPlannerContext, describeAction, mondayOfWeekId } from "./planner";
import { IndexedDbRecords } from "./records";
import { starterRoutine, type RoutineRecord, type SessionRecord } from "./routines";
import { IndexedDbToolRepository } from "./tools";
import type { CalendarWeek } from "./calendar";

describe("calendar dates", () => {
  it("finds ISO weeks and their Mondays", () => {
    expect(weekId("2026-11-30")).toBe("2026-W49");
    expect(weekId("2026-12-06")).toBe("2026-W49");
    expect(weekId("2027-01-01")).toBe("2026-W53");
    expect(weekStart("2026-12-03")).toBe("2026-11-30");
    expect(weekdayOf("2026-12-06")).toBe("sun");
    expect(mondayOfWeekId("2026-W49")).toBe("2026-11-30");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("counts days with practice", () => {
    const at = (date: string) => ({ endedAt: new Date(`${date}T12:00:00`).getTime() }) as SessionRecord;
    expect(practicedDays([at("2026-12-03"), at("2026-12-03"), at("2026-12-01"), at("2026-11-01")], "2026-12-03", 7)).toBe(2);
  });
});

let n = 0;
function stores() {
  n += 1;
  return {
    ownerId: "g",
    calendar: new IndexedDbRecords<CalendarWeek>("g", "calendar", `cal-${n}`),
    routines: new IndexedDbRecords<RoutineRecord>("g", "routines", `cal-routines-${n}`),
    tools: new IndexedDbToolRepository("g", `cal-tools-${n}`),
  };
}

describe("planner proposals", () => {
  it("schedules, moves and rests, refusing past days and unknown routines", async () => {
    const s = stores();
    const routine = await s.routines.save(starterRoutine("g"));
    const today = "2026-12-01";
    expect(await applyPlannerAction({ type: "schedule", date: "2026-12-02", routineId: routine.id }, s, today)).toMatchObject({ ok: true });
    expect(await applyPlannerAction({ type: "schedule", date: "2026-11-20", routineId: routine.id }, s, today)).toMatchObject({ ok: false });
    expect(await applyPlannerAction({ type: "schedule", date: "2026-12-02", routineId: "nope" }, s, today)).toMatchObject({ ok: false });
    await applyPlannerAction({ type: "move", from: "2026-12-02", to: "2026-12-07", routineId: routine.id }, s, today);
    await applyPlannerAction({ type: "rest", date: "2026-12-03", rest: true }, s, today);
    const w49 = await s.calendar.get("2026-W49");
    const w50 = await s.calendar.get("2026-W50");
    expect(w49?.days.wed.slots).toEqual([]);
    expect(w49?.days.thu.rest).toBe(true);
    expect(w50?.days.mon.slots).toEqual([{ routineId: routine.id }]);
  });

  it("creates routines from built-in tools with checked settings, and adjusts drills", async () => {
    const s = stores();
    const created = await applyPlannerAction({
      type: "create_routine", title: "Fifths", dates: ["2026-12-02"],
      drills: [{ template: "interval-ear", minutes: 5, goal: "first time", settings: { focus: "perfect", direction: "sideways" } }],
    }, s, "2026-12-01");
    expect(created).toMatchObject({ ok: true });
    const [routine] = await s.routines.list();
    expect(routine!.drills[0]).toMatchObject({ title: "Interval Ear Trainer", minutes: 5, settings: { focus: "perfect", direction: "up" } });
    expect((await s.calendar.get("2026-W49"))?.days.wed.slots).toEqual([{ routineId: routine!.id }]);
    expect(await applyPlannerAction({ type: "create_routine", title: "x", dates: [], drills: [{ template: "made-up", minutes: 5, goal: "" }] }, s, "2026-12-01")).toMatchObject({ ok: false });

    await applyPlannerAction({ type: "adjust_drill", routineId: routine!.id, drillId: routine!.drills[0]!.id, minutes: 8, settings: { direction: "down" } }, s, "2026-12-01");
    expect((await s.routines.get(routine!.id))!.drills[0]).toMatchObject({ minutes: 8, settings: { focus: "perfect", direction: "down" } });
    expect(describeAction({ type: "rest", date: "2026-12-03", rest: true }, [])).toMatch(/rest day/);
  });

  it("gives the planner a compact summary: upcoming calendar, recent sessions, templates", () => {
    const routine = starterRoutine("g");
    const week = emptyWeek("2026-W49", "g");
    week.days.wed.slots.push({ routineId: routine.id });
    week.days.mon.slots.push({ routineId: routine.id }); // in the past: left out
    const json = JSON.parse(buildPlannerContext({
      today: "2026-12-01",
      settings: { instrument: "cello", generationInstructions: "", defaultTempo: null },
      routines: [routine], sessions: [], lessons: [], tools: [], weeks: [week],
    })) as { calendar: Record<string, unknown>; musician: { instrument: string }; templates: { file: string }[] };
    expect(Object.keys(json.calendar)).toEqual(["2026-12-02"]);
    expect(json.musician.instrument).toBe("cello");
    expect(json.templates.map((t) => t.file)).toContain("interval-ear");
  });
});

describe("replaceSlot", () => {
  it("swaps a routine in place and leaves other days' plans alone", async () => {
    const { replaceSlot } = await import("./calendar");
    const day = { slots: [{ routineId: "a" }, { routineId: "gone" }, { routineId: "c" }], rest: false, note: "" };
    expect(replaceSlot(day, "gone", "b").slots.map((s) => s.routineId)).toEqual(["a", "b", "c"]);
    expect(replaceSlot(day, "missing", "b")).toBe(day);
  });
});
