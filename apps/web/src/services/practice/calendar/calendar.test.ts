import "fake-indexeddb/auto";
import { describe, expect, it, vi } from "vitest";
import {
  addDays,
  addSlot,
  atMidnight,
  changeWeek,
  readWeek,
  emptyWeek,
  moveCalendarWeeks,
  plannedLeft,
  practicedDays,
  putSlotBack,
  sessionDay,
  sessionsByDate,
  toDateKey,
  removeSlot,
  sessionsForSlots,
  unplannedSessions,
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
} from "../../ai/planner";
import { PLANNER_CONTEXT_MAX_CHARS } from "@practice-lab/protocol";
import { IndexedDbRecords } from "../../records";
import {
  starterRoutine,
  type RoutineRecord,
  type SessionRecord,
} from "../routines/routines";
import { IndexedDbToolRepository } from "../../tools/tools";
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
    expect(
      await applyPlannerAction(
        { type: "rest", date: "2026-11-20", rest: true },
        s,
        today,
      ),
    ).toMatchObject({ ok: false });
    const w49 = await s.calendar.get("2026-W49");
    const w50 = await s.calendar.get("2026-W50");
    expect(w49?.days.wed.slots).toEqual([]);
    expect(w49?.days.thu.rest).toBe(true);
    expect(w50?.days.mon.slots).toEqual([{ routineId: routine.id }]);
  });

  it("adds the planner's note to a day stored without one", async () => {
    const s = stores();
    const week = emptyWeek("2026-W49", "g");
    delete (week.days.wed as Partial<(typeof week.days)["wed"]>).note;
    await s.calendar.save(week);
    await applyPlannerAction(
      { type: "note", date: "2026-12-02", text: "Lesson at 5" },
      s,
      "2026-12-01",
    );
    expect((await s.calendar.get("2026-W49"))?.days.wed.note).toBe(
      "Lesson at 5",
    );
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
    // Thursday alone: the other days may have been planned on another device meanwhile.
    expect(patch.mock.calls[0]!.slice(1)).toEqual([
      {},
      {
        days: {
          thu: { slots: [{ routineId: "etude" }], rest: false, note: "" },
        },
      },
    ]);
    vi.spyOn(s.calendar, "get").mockRejectedValue(offline);
    const save = vi.spyOn(s.calendar, "save");
    await expect(
      changeWeek(s.calendar, "2026-W50", "g", (week) => week),
    ).rejects.toThrow("offline");
    expect(save).not.toHaveBeenCalled();
  });

  it("keeps what another device planned when a change made offline is sent", async () => {
    const s = stores();
    await s.calendar.save(emptyWeek("2026-W49", "g"));
    // The change waits on the phone while the laptop plans Thursday.
    vi.spyOn(s.calendar, "update").mockRejectedValueOnce(
      Object.assign(new Error("offline"), { code: "unavailable" }),
    );
    const patch = s.calendar.patch.bind(s.calendar);
    vi.spyOn(s.calendar, "patch").mockImplementation(async (...write) => {
      await s.calendar.update("2026-W49", (week) =>
        withDay(week, "2026-12-03", (day) => addSlot(day, "laptop")),
      );
      await patch(...write);
    });
    await changeWeek(s.calendar, "2026-W49", "g", (week) =>
      withDay(week, "2026-11-30", (day) => addSlot(day, "phone")),
    );
    const week = await s.calendar.get("2026-W49");
    expect(week?.days.mon.slots).toEqual([{ routineId: "phone" }]);
    expect(week?.days.thu.slots).toEqual([{ routineId: "laptop" }]);
  });

  it("two devices planning the same new week at once keep both plans", async () => {
    const s = stores();
    await Promise.all(
      ["2026-11-30", "2026-12-03"].map((date) =>
        changeWeek(s.calendar, "2026-W49", "g", (week) =>
          withDay(week, date, (day) => addSlot(day, "etude")),
        ),
      ),
    );
    const week = await s.calendar.get("2026-W49");
    expect(week?.days.mon.slots).toHaveLength(1);
    expect(week?.days.thu.slots).toHaveLength(1);
  });

  it("goes on when nothing answers, and the changes after it wait their turn behind it", async () => {
    const s = stores();
    await s.calendar.save(emptyWeek("2026-W49", "g"));
    // The connection is there in name only: the step on the account gets no answer until much later.
    let answer = () => {};
    let late: Promise<unknown> = Promise.resolve();
    vi.spyOn(s.calendar, "update").mockImplementationOnce((_id, change) => {
      late = new Promise((resolve) => {
        answer = () => resolve(undefined);
      }).then(() => change(emptyWeek("2026-W49", "g")));
      return late as Promise<CalendarWeek>;
    });
    const patch = s.calendar.patch.bind(s.calendar);
    // Kept on the device at once; the account's answer is still to come.
    vi.spyOn(s.calendar, "patch").mockImplementation(async (...write) => {
      await patch(...write);
      await new Promise(() => {});
    });
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      for (const [date, routine] of [
        ["2026-11-30", "scales"],
        ["2026-11-30", "etude"],
      ] as const) {
        const change = changeWeek(s.calendar, "2026-W49", "g", (week) =>
          withDay(week, date, (day) => addSlot(day, routine)),
        );
        let done = false;
        void change.then(() => (done = true));
        for (let i = 0; i < 40 && !done; i++) {
          await vi.advanceTimersByTimeAsync(1_000);
          await new Promise((resolve) => setImmediate(resolve));
        }
        expect(done).toBe(true);
      }
    } finally {
      vi.useRealTimers();
    }
    expect((await s.calendar.get("2026-W49"))?.days.mon.slots).toEqual([
      { routineId: "scales" },
      { routineId: "etude" },
    ]);
    // The first step isn't made after all once the connection is back.
    answer();
    await expect(late).rejects.toThrow("No answer in time.");
  });

  describe("a step that reached the account although its answer didn't come in time", () => {
    /** The step is made, but nobody hears of it; then the week is changed. */
    async function changeUnheard(
      s: ReturnType<typeof stores>,
      change: (week: CalendarWeek) => CalendarWeek,
      elsewhere?: (week: CalendarWeek) => CalendarWeek,
    ) {
      const update = s.calendar.update.bind(s.calendar);
      vi.spyOn(s.calendar, "update").mockImplementationOnce(async (...step) => {
        await update(...step);
        if (elsewhere) await update("2026-W49", elsewhere);
        throw Object.assign(new Error("No answer"), { code: "unavailable" });
      });
      await changeWeek(s.calendar, "2026-W49", "g", change);
      return (await s.calendar.get("2026-W49"))!.days;
    }
    const add = (week: CalendarWeek) =>
      withDay(week, "2026-12-03", (day) => addSlot(day, "etude"));

    it("isn't made again: a routine is added once, and one of two is removed", async () => {
      const s = stores();
      await s.calendar.save(emptyWeek("2026-W49", "g"));
      expect((await changeUnheard(s, add)).thu.slots).toHaveLength(1);
      await s.calendar.save(add(add(emptyWeek("2026-W49", "g"))));
      const days = await changeUnheard(s, (week) =>
        withDay(week, "2026-12-03", (day) => removeSlot(day, "etude")),
      );
      expect(days.thu.slots).toHaveLength(1);
    });

    it("isn't made again in a week nobody had planned", async () => {
      expect((await changeUnheard(stores(), add)).thu.slots).toHaveLength(1);
    });

    it("isn't made again when another device planned another day since", async () => {
      const s = stores();
      await s.calendar.save(emptyWeek("2026-W49", "g"));
      const days = await changeUnheard(s, add, (week) =>
        withDay(week, "2026-12-04", (day) => addSlot(day, "scales")),
      );
      expect(days.thu.slots).toHaveLength(1);
      expect(days.fri.slots).toHaveLength(1);
    });
  });

  it("Undo puts a routine back in its place, and a rest day stays one", () => {
    const day = {
      slots: [{ routineId: "a" }, { routineId: "c" }],
      rest: true,
      note: "",
    };
    expect(putSlotBack(day, "b", 1)).toEqual({
      slots: [{ routineId: "a" }, { routineId: "b" }, { routineId: "c" }],
      rest: true,
      note: "",
    });
  });

  it("a routine planned once and practiced twice leaves one practice beside the plan", () => {
    const at = (id: string, endedAt: number) =>
      ({ id, routineId: "scales", endedAt }) as SessionRecord;
    const sessions = [at("morning", 1), at("evening", 2)];
    const doneBy = sessionsForSlots([{ routineId: "scales" }], sessions);
    expect(unplannedSessions(sessions, doneBy).map((s) => s.id)).toEqual([
      "evening",
    ]);
  });

  it("adds to a new week without replacing one planned elsewhere meanwhile", async () => {
    const s = stores();
    const elsewhere = emptyWeek("2026-W49", "g");
    elsewhere.days.thu.note = "Lesson at 5";
    const update = vi
      .spyOn(s.calendar, "update")
      .mockRejectedValueOnce(
        Object.assign(new Error("offline"), { code: "unavailable" }),
      );
    vi.spyOn(s.calendar, "get").mockImplementationOnce(async () => {
      await s.calendar.save(elsewhere);
      return null;
    });
    await changeWeek(s.calendar, "2026-W49", "g", (week) =>
      withDay(week, "2026-11-30", (day) => addSlot(day, "etude")),
    );
    expect(update).toHaveBeenCalled();
    const week = await s.calendar.get("2026-W49");
    expect(week?.days.thu.note).toBe("Lesson at 5");
    expect(week?.days.mon.slots).toHaveLength(1);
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

  it("reads the routines in use first when there are more than fit", () => {
    const routines = Array.from(
      { length: 60 },
      (_, i): RoutineRecord => ({
        ...starterRoutine("g"),
        id: `r${i}`,
        updatedAt: i,
      }),
    );
    routines[0]!.lastPracticedAt = 1_000;
    const week = emptyWeek("2026-W49", "g");
    week.days.wed.slots.push({ routineId: "r1" });
    const json = JSON.parse(
      buildPlannerContext({
        today: "2026-12-01",
        settings: {
          instrument: "",
          generationInstructions: "",
          defaultTempo: null,
        },
        routines,
        sessions: [],
        lessons: [],
        tools: [],
        weeks: [week],
      }),
    ) as { routines: { id: string }[] };
    // The planned one, the practiced one, then the last changed.
    expect(json.routines.slice(0, 4).map((r) => r.id)).toEqual([
      "r1",
      "r0",
      "r59",
      "r58",
    ]);
    expect(json.routines).toHaveLength(40);
  });

  describe("adjusting one drill of a routine", () => {
    async function adjust(online: boolean) {
      const s = stores();
      const routine = starterRoutine("g");
      const [first, second] = routine.drills;
      await s.routines.save(routine);
      const elsewhere = {
        ...routine,
        title: "Evening",
        drills: [first!, second!],
      };
      if (!online)
        vi.spyOn(s.routines, "update").mockRejectedValueOnce(
          Object.assign(new Error("offline"), { code: "unavailable" }),
        );
      // Read here, then changed on another device before the answer is saved.
      const get = s.routines.get.bind(s.routines);
      vi.spyOn(s.routines, "get").mockImplementationOnce(async (id) => {
        const known = await get(id);
        await s.routines.save(elsewhere);
        return known;
      });
      const result = await applyPlannerAction(
        {
          type: "adjust_drill",
          routineId: routine.id,
          drillId: first!.id,
          minutes: 9,
        },
        s,
        "2026-12-01",
      );
      return { result, saved: (await s.routines.get(routine.id))! };
    }

    it("leaves what another device changed meanwhile", async () => {
      const { result, saved } = await adjust(true);
      expect(result.ok).toBe(true);
      expect(saved.title).toBe("Evening");
      expect(saved.drills).toHaveLength(2);
      expect(saved.drills[0]!.minutes).toBe(9);
    });

    it("offline, sends only the drills", async () => {
      const { result, saved } = await adjust(false);
      expect(result.ok).toBe(true);
      expect(saved.title).toBe("Evening");
      expect(saved.drills[0]!.minutes).toBe(9);
    });

    it("offline on an account, hands the one change over to be sent later", async () => {
      const s = stores();
      const routine = starterRoutine("g");
      await s.routines.save(routine);
      const edit = vi.fn(
        async (_id: string, _opened: unknown, to: unknown) => to,
      );
      const patch = vi.spyOn(s.routines, "patch");
      vi.spyOn(s.routines, "update").mockRejectedValue(
        Object.assign(new Error("offline"), { code: "unavailable" }),
      );
      Object.assign(s.routines, { edit });
      const first = routine.drills[0]!;
      const result = await applyPlannerAction(
        {
          type: "adjust_drill",
          routineId: routine.id,
          drillId: first.id,
          minutes: 9,
        },
        s,
        "2026-12-01",
      );
      expect(result.ok).toBe(true);
      expect(patch).not.toHaveBeenCalled();
      const [id, opened, edited] = edit.mock.calls[0]! as unknown as [
        string,
        RoutineRecord,
        RoutineRecord,
      ];
      expect(id).toBe(routine.id);
      expect(opened.drills[0]!.minutes).toBe(first.minutes);
      expect(edited.drills[0]!.minutes).toBe(9);
    });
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

describe("the day a session counts for", () => {
  const at = (from: string, to: string) =>
    ({
      routineId: "scales",
      startedAt: new Date(from).getTime(),
      endedAt: new Date(to).getTime(),
    }) as SessionRecord;

  it("is the evening it began, not the next day whose plan it would tick", () => {
    const late = at("2026-12-31T23:40:00", "2027-01-01T00:05:00");
    expect([...sessionsByDate([late]).keys()]).toEqual(["2026-12-31"]);
    expect(practicedDays([late], "2027-01-01", 1)).toBe(0);
  });

  it("is the day it ended when finished the next morning, or begun after midnight", () => {
    expect(sessionDay(at("2026-12-31T20:00:00", "2027-01-01T07:00:00"))).toBe(
      "2027-01-01",
    );
    expect(sessionDay(at("2027-01-01T00:30:00", "2027-01-01T01:00:00"))).toBe(
      "2027-01-01",
    );
    expect(sessionDay(at("2026-12-29T23:00:00", "2027-01-01T01:00:00"))).toBe(
      "2027-01-01",
    );
  });
});

it("tells a page left open at every midnight, until it stops waiting", () => {
  vi.useFakeTimers({ now: new Date("2026-12-31T22:00:00") });
  try {
    const days: string[] = [];
    const stop = atMidnight(() => days.push(toDateKey(new Date())));
    vi.advanceTimersByTime(3 * 3_600_000);
    expect(days).toEqual(["2027-01-01"]);
    vi.advanceTimersByTime(24 * 3_600_000);
    expect(days).toEqual(["2027-01-01", "2027-01-02"]);
    stop();
    vi.advanceTimersByTime(24 * 3_600_000);
    expect(days).toHaveLength(2);
  } finally {
    vi.useRealTimers();
  }
});
