import "fake-indexeddb/auto";
import { describe, expect, it, vi } from "vitest";
import {
  addDays,
  addSlot,
  changeWeek,
  readWeek,
  emptyWeek,
  moveCalendarWeeks,
  plannedLeft,
  practicedDays,
  sessionsForSlots,
  wasPracticed,
  weekId,
  weekStart,
  weekdayOf,
  withDay,
} from "./calendar";
import {
  applyPlannerAction,
  buildPlannerContext,
  describeAction,
  mondayOfWeekId,
} from "../ai/planner";
import { PLANNER_CONTEXT_MAX_CHARS } from "@practice-lab/protocol";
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

  it("keeps the musician's own note when the planner adds one", async () => {
    const s = stores();
    const note = (text: string) =>
      applyPlannerAction(
        { type: "note", date: "2026-12-02", text },
        s,
        "2026-12-01",
      );
    const read = async () => (await s.calendar.get("2026-W49"))?.days.wed.note;
    await note("Lesson at 5");
    await note("Slow the arpeggios down");
    expect(await read()).toBe("Lesson at 5\nSlow the arpeggios down");
    // The same note again changes nothing, and a day never holds more than 500 characters.
    await note("Slow the arpeggios down");
    expect(await read()).toBe("Lesson at 5\nSlow the arpeggios down");
    // One that repeats the musician's words and adds to them isn't doubled.
    await note("Lesson at 5\nSlow the arpeggios down, hands apart");
    expect(await read()).toBe(
      "Lesson at 5\nSlow the arpeggios down, hands apart",
    );
    await note("x".repeat(500));
    expect(await read()).toHaveLength(500);
    expect(await read()).toMatch(/^Lesson at 5\n/);
  });

  it("doesn't copy a routine that is no longer on the day it was to move from", async () => {
    const s = stores();
    const routine = await s.routines.save(starterRoutine("g"));
    expect(
      await applyPlannerAction(
        {
          type: "move",
          from: "2026-12-02",
          to: "2026-12-03",
          routineId: routine.id,
        },
        s,
        "2026-12-01",
      ),
    ).toMatchObject({ ok: false });
    expect(await s.calendar.get("2026-W49")).toBeNull();
  });

  it("keeps a change made to the same week while a proposal is applied", async () => {
    const s = stores();
    const routine = await s.routines.save(starterRoutine("g"));
    await s.calendar.save(emptyWeek("2026-W49", "g"));
    await Promise.all([
      applyPlannerAction(
        { type: "schedule", date: "2026-12-02", routineId: routine.id },
        s,
        "2026-12-01",
      ),
      changeWeek(s.calendar, "2026-W49", "g", (week) =>
        withDay(week, "2026-12-03", (day) => addSlot(day, "etude")),
      ),
    ]);
    const week = await s.calendar.get("2026-W49");
    expect(week?.days.wed.slots).toHaveLength(1);
    expect(week?.days.thu.slots).toHaveLength(1);
  });

  it("offline, sends only what changed in a week it knows, and doesn't guess at one it can't read", async () => {
    const s = stores();
    await s.calendar.save(emptyWeek("2026-W49", "g"));
    const offline = Object.assign(new Error("offline"), {
      code: "unavailable",
    });
    vi.spyOn(s.calendar, "update").mockRejectedValue(offline);
    // The account's write settles only once it's connected again.
    const patch = vi
      .spyOn(s.calendar, "patch")
      .mockReturnValue(new Promise(() => {}));
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const change = changeWeek(s.calendar, "2026-W49", "g", (week) =>
        withDay(week, "2026-12-03", (day) => addSlot(day, "etude")),
      );
      await vi.waitFor(() => expect(patch).toHaveBeenCalled());
      await vi.advanceTimersByTimeAsync(5_000);
      expect((await change).days.thu.slots).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
    expect(Object.keys(patch.mock.calls[0]![1])).toEqual(["days"]);
    vi.spyOn(s.calendar, "get").mockRejectedValue(offline);
    const save = vi.spyOn(s.calendar, "save");
    await expect(
      changeWeek(s.calendar, "2026-W50", "g", (week) => week),
    ).rejects.toThrow("offline");
    expect(save).not.toHaveBeenCalled();
  });

  it("names the musician's own tools on a card, never an id", () => {
    const action = {
      type: "create_routine" as const,
      title: "Fifths",
      dates: [],
      drills: [{ toolId: "exaxuqhknt-1", minutes: 5, goal: "" }],
    };
    expect(
      describeAction(action, [], new Map([["exaxuqhknt-1", "Bow Timer"]])),
    ).toContain("Bow Timer 5 min");
    expect(describeAction(action, [])).not.toContain("exaxuqhknt");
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

describe("a week to show (bug hunt, 30 December)", () => {
  const failing = (code: string) => ({
    get: async (): Promise<CalendarWeek | null> => {
      throw Object.assign(new Error("client is offline"), { code });
    },
  });

  it("is empty when this device has no copy and there is no connection", async () => {
    expect(await readWeek(failing("unavailable"), "2026-W49")).toBeNull();
  });

  it("still says when reading fails for another reason", async () => {
    await expect(
      readWeek(failing("permission-denied"), "2026-W49"),
    ).rejects.toThrow("client is offline");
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

describe("what is done on a day", () => {
  const session = (routineId: string, endedAt: number, skipped = false) =>
    ({ routineId, endedAt, drills: [{ skipped }] }) as unknown as SessionRecord;
  const slots = [
    { routineId: "scales" },
    { routineId: "etude" },
    { routineId: "scales" },
  ];

  it("one practice does one of a routine planned twice", () => {
    const morning = session("scales", 1);
    const evening = session("scales", 2);
    expect(sessionsForSlots(slots, [morning])).toEqual([
      morning,
      undefined,
      undefined,
    ]);
    expect(sessionsForSlots(slots, [evening, morning])).toEqual([
      morning,
      undefined,
      evening,
    ]);
  });

  it("a session with every drill skipped is no practice", () => {
    expect(wasPracticed(session("scales", 1, true))).toBe(false);
    expect(wasPracticed(session("scales", 1))).toBe(true);
  });

  it("counts what can still be done this week: no past or rest days, no deleted routines", () => {
    let week = emptyWeek("2026-W49", "g");
    for (const date of ["2026-11-30", "2026-12-02", "2026-12-03", "2026-12-04"])
      week = withDay(week, date, () => ({ slots, rest: false, note: "" }));
    week = withDay(week, "2026-12-04", (day) => ({ ...day, rest: true }));
    const done = new Map([["2026-12-02", [session("scales", 1)]]]);
    const routines = new Map([["scales", {}]]);
    expect(plannedLeft(week, "2026-12-02", done, routines)).toBe(3);
  });
});

describe("the planner's summary", () => {
  it("stays within what the Worker takes, keeping the newest practice", () => {
    const at = new Date(2026, 11, 2, 12).getTime();
    const drills = Array.from({ length: 30 }, (_, i) => ({
      id: `d${i}`,
      title: "Interval Ear Trainer",
      source: { kind: "template" as const, file: "interval-ear.html" },
      minutes: 5,
      seconds: 300,
      skipped: false,
      goal: "Slow and even, then faster",
      settings: { focus: "all", direction: "both" },
      result: { summary: "20 right of 24", missed: Array(8).fill("minor 6th") },
    }));
    const text = buildPlannerContext({
      today: "2026-12-02",
      settings: {
        instrument: "",
        generationInstructions: "",
        defaultTempo: null,
      },
      routines: Array.from({ length: 6 }, (_, i) => ({
        id: `r${i}`,
        title: "Daily",
        drills,
      })),
      sessions: Array.from({ length: 30 }, (_, i) => ({
        id: `s${i}`,
        routineId: "r0",
        routineTitle: "Daily",
        endedAt: at - i * 3_600_000,
        pickUp: `note ${i}`,
        drills,
      })),
      lessons: [],
      weeks: [],
      tools: [],
    } as unknown as Parameters<typeof buildPlannerContext>[0]);
    expect(text.length).toBeLessThanOrEqual(PLANNER_CONTEXT_MAX_CHARS);
    expect(JSON.parse(text).recentSessions[0].pickUp).toBe("note 0");
  });
});
