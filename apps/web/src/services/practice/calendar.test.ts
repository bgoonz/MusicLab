import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import {
  addDays,
  emptyWeek,
  moveCalendarWeeks,
  practicedDays,
  weekId,
  weekStart,
  weekdayOf,
} from "./calendar";
import {
  applyPlannerAction,
  buildPlannerContext,
  describeAction,
  mondayOfWeekId,
} from "../ai/planner";
import { IndexedDbRecords } from "../records";
import {
  starterRoutine,
  type RoutineRecord,
  type SessionRecord,
} from "./routines";
import { IndexedDbToolRepository } from "../tools/tools";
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
    const at = (date: string) =>
      ({ endedAt: new Date(`${date}T12:00:00`).getTime() }) as SessionRecord;
    expect(
      practicedDays(
        [
          at("2026-12-03"),
          at("2026-12-03"),
          at("2026-12-01"),
          at("2026-11-01"),
        ],
        "2026-12-03",
        7,
      ),
    ).toBe(2);
  });
});

let n = 0;
function stores() {
  n += 1;
  return {
    ownerId: "g",
    calendar: new IndexedDbRecords<CalendarWeek>("g", "calendar", `cal-${n}`),
    routines: new IndexedDbRecords<RoutineRecord>(
      "g",
      "routines",
      `cal-routines-${n}`,
    ),
    tools: new IndexedDbToolRepository("g", `cal-tools-${n}`),
  };
}

describe("planner proposals", () => {
  it("schedules, moves and rests, refusing past days and unknown routines", async () => {
    const s = stores();
    const routine = await s.routines.save(starterRoutine("g"));
    const today = "2026-12-01";
    expect(
      await applyPlannerAction(
        { type: "schedule", date: "2026-12-02", routineId: routine.id },
        s,
        today,
      ),
    ).toMatchObject({ ok: true });
    expect(
      await applyPlannerAction(
        { type: "schedule", date: "2026-11-20", routineId: routine.id },
        s,
        today,
      ),
    ).toMatchObject({ ok: false });
    expect(
      await applyPlannerAction(
        { type: "schedule", date: "2026-12-02", routineId: "nope" },
        s,
        today,
      ),
    ).toMatchObject({ ok: false });
    await applyPlannerAction(
      {
        type: "move",
        from: "2026-12-02",
        to: "2026-12-07",
        routineId: routine.id,
      },
      s,
      today,
    );
    await applyPlannerAction(
      { type: "rest", date: "2026-12-03", rest: true },
      s,
      today,
    );
    const w49 = await s.calendar.get("2026-W49");
    const w50 = await s.calendar.get("2026-W50");
    expect(w49?.days.wed.slots).toEqual([]);
    expect(w49?.days.thu.rest).toBe(true);
    expect(w50?.days.mon.slots).toEqual([{ routineId: routine.id }]);
  });

  it("creates routines from built-in tools with checked settings, and adjusts drills", async () => {
    const s = stores();
    const created = await applyPlannerAction(
      {
        type: "create_routine",
        title: "Fifths",
        dates: ["2026-12-02"],
        drills: [
          {
            template: "interval-ear",
            minutes: 5,
            goal: "first time",
            settings: { focus: "perfect", direction: "sideways" },
          },
        ],
      },
      s,
      "2026-12-01",
    );
    expect(created).toMatchObject({ ok: true });
    const [routine] = await s.routines.list();
    expect(routine!.drills[0]).toMatchObject({
      title: "Ear Trainer",
      minutes: 5,
      settings: { focus: "perfect", direction: "up" },
    });
    expect((await s.calendar.get("2026-W49"))?.days.wed.slots).toEqual([
      { routineId: routine!.id },
    ]);
    expect(
      await applyPlannerAction(
        {
          type: "create_routine",
          title: "x",
          dates: [],
          drills: [{ template: "made-up", minutes: 5, goal: "" }],
        },
        s,
        "2026-12-01",
      ),
    ).toMatchObject({ ok: false });

    await applyPlannerAction(
      {
        type: "adjust_drill",
        routineId: routine!.id,
        drillId: routine!.drills[0]!.id,
        minutes: 8,
        settings: { direction: "down" },
      },
      s,
      "2026-12-01",
    );
    expect((await s.routines.get(routine!.id))!.drills[0]).toMatchObject({
      minutes: 8,
      settings: { focus: "perfect", direction: "down" },
    });
    expect(
      describeAction({ type: "rest", date: "2026-12-03", rest: true }, []),
    ).toMatch(/rest day/);
  });

  it("gives the planner a compact summary: upcoming calendar, recent sessions, templates", () => {
    const routine = starterRoutine("g");
    const week = emptyWeek("2026-W49", "g");
    week.days.wed.slots.push({ routineId: routine.id });
    week.days.mon.slots.push({ routineId: routine.id }); // in the past: left out
    const json = JSON.parse(
      buildPlannerContext({
        today: "2026-12-01",
        settings: {
          instrument: "cello",
          generationInstructions: "",
          defaultTempo: null,
        },
        routines: [routine],
        sessions: [],
        lessons: [],
        tools: [],
        weeks: [week],
      }),
    ) as {
      calendar: Record<string, unknown>;
      musician: { instrument: string };
      templates: { file: string }[];
    };
    expect(Object.keys(json.calendar)).toEqual(["2026-12-02"]);
    expect(json.musician.instrument).toBe("cello");
    expect(json.templates.map((t) => t.file)).toContain("interval-ear");
  });

  it("does not send free play (practice outside a routine) to the planner", () => {
    const at = new Date("2026-11-30T12:00:00").getTime();
    const session = (id: string, extra: Partial<SessionRecord>) =>
      ({
        id,
        ownerId: "u",
        routineId: "routine-1",
        routineTitle: "Morning",
        startedAt: at,
        endedAt: at,
        drills: [],
        pickUp: "",
        updatedAt: at,
        ...extra,
      }) as SessionRecord;
    const json = JSON.parse(
      buildPlannerContext({
        today: "2026-12-01",
        settings: {
          instrument: "cello",
          generationInstructions: "",
          defaultTempo: null,
        },
        routines: [],
        sessions: [
          session("a", {}),
          session("b", {
            routineId: "",
            routineTitle: "Standard Metronome",
            freePlay: {
              tool: "template:standard-metronome",
              title: "Standard Metronome",
              seconds: 1800,
            },
          }),
        ],
        lessons: [],
        tools: [],
        weeks: [],
      }),
    ) as { recentSessions: { routine: string }[] };
    expect(json.recentSessions.map((s) => s.routine)).toEqual(["Morning"]);
  });
});

describe("replaceSlot", () => {
  it("swaps a routine in place and leaves other days' plans alone", async () => {
    const { replaceSlot } = await import("./calendar");
    const day = {
      slots: [{ routineId: "a" }, { routineId: "gone" }, { routineId: "c" }],
      rest: false,
      note: "",
    };
    expect(replaceSlot(day, "gone", "b").slots.map((s) => s.routineId)).toEqual(
      ["a", "b", "c"],
    );
    expect(replaceSlot(day, "missing", "b")).toBe(day);
  });
});

describe("moving a guest's weeks into an account", () => {
  it("keeps the account's plan for a week and adds the device's days to it", async () => {
    n += 1;
    const device = new IndexedDbRecords<CalendarWeek>(
      "guest",
      "calendar",
      `move-device-${n}`,
    );
    const account = new IndexedDbRecords<CalendarWeek>(
      "acct",
      "calendar",
      `move-account-${n}`,
    );
    const planned = emptyWeek("2026-W49", "acct");
    planned.days.mon = {
      slots: [{ routineId: "scales" }],
      rest: false,
      note: "Lesson at 5",
    };
    planned.days.wed = { slots: [], rest: true, note: "" };
    planned.chat = [{ role: "user", text: "plan my week", at: 2 }];
    await account.save(planned);
    const guest = emptyWeek("2026-W49", "guest");
    guest.days.mon = {
      slots: [{ routineId: "scales" }, { routineId: "chords" }],
      rest: false,
      note: "Warm up",
    };
    guest.days.tue = {
      slots: [{ routineId: "reading" }],
      rest: false,
      note: "",
    };
    guest.chat = [{ role: "user", text: "hi", at: 1 }];
    await device.save(guest);
    await device.save(emptyWeek("2026-W50", "guest"));

    expect(await moveCalendarWeeks(device, account)).toBe(2);
    const week = (await account.get("2026-W49"))!;
    expect(week.days.mon.slots.map((s) => s.routineId)).toEqual([
      "scales",
      "chords",
    ]);
    expect(week.days.mon.note).toBe("Lesson at 5\nWarm up");
    expect(week.days.tue.slots.map((s) => s.routineId)).toEqual(["reading"]);
    expect(week.days.wed.rest).toBe(true);
    expect(week.chat.map((m) => m.text)).toEqual(["hi", "plan my week"]);
    expect(await account.get("2026-W50")).not.toBeNull();
    expect(await device.list()).toEqual([]);
  });
});
