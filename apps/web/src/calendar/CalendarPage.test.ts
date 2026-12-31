import "fake-indexeddb/auto";
import { describe, expect, it, vi } from "vitest";
import { IndexedDbRecords } from "../services/records";
import {
  addSlot,
  emptyWeek,
  toDateKey,
  weekStart,
  withDay,
  type CalendarWeek,
} from "../services/practice/calendar/calendar";
import { saveWeekChange, withShownWeek } from "./CalendarPage";
import { readWeeks } from "./AddToCalendar";
import { mondaysOfMonth, monthFocus, monthWeek } from "./shared";

let n = 0;

describe("saveWeekChange", () => {
  it("applies a change on top of what another tab or device saved since the week loaded", async () => {
    const calendar = new IndexedDbRecords<CalendarWeek>(
      "a",
      "calendar",
      `calendar-page-${++n}`,
    );
    const loaded = await calendar.save(emptyWeek("2026-W48", "a"));
    // Another tab plans Tuesday.
    await calendar.save(
      withDay(loaded, "2026-11-24", (day) => addSlot(day, "scales")),
    );
    // This tab, still showing the week as loaded, plans Wednesday.
    const change = (w: CalendarWeek) =>
      withDay(w, "2026-11-25", (day) => addSlot(day, "etude"));
    const saved = await saveWeekChange(calendar, change(loaded), change);
    expect(saved.days.tue.slots).toHaveLength(1);
    expect(saved.days.wed.slots).toHaveLength(1);
    expect((await calendar.get("2026-W48"))?.days.tue.slots).toHaveLength(1);
  });

  it("saves a week that was never stored", async () => {
    const calendar = new IndexedDbRecords<CalendarWeek>(
      "a",
      "calendar",
      `calendar-page-${++n}`,
    );
    const change = (w: CalendarWeek) =>
      withDay(w, "2026-11-25", (day) => addSlot(day, "etude"));
    const saved = await saveWeekChange(
      calendar,
      change(emptyWeek("2026-W48", "a")),
      change,
    );
    expect(saved.days.wed.slots).toHaveLength(1);
  });
});

describe("saveWeekChange offline", () => {
  it("keeps the change instead of losing what was typed", async () => {
    const calendar = new IndexedDbRecords<CalendarWeek>(
      "a",
      "calendar",
      `calendar-page-${++n}`,
    );
    const loaded = await calendar.save(emptyWeek("2026-W48", "a"));
    // A transaction can't run offline.
    vi.spyOn(calendar, "update").mockRejectedValueOnce(
      Object.assign(new Error("offline"), { code: "unavailable" }),
    );
    const note = (w: CalendarWeek) =>
      withDay(w, "2026-11-25", (day) => ({ ...day, note: "slow bow" }));
    await saveWeekChange(calendar, note(loaded), note);
    expect((await calendar.get("2026-W48"))?.days.wed.note).toBe("slow bow");
  });
});

describe("withShownWeek", () => {
  it("puts the week on screen in place of the month's older copy", () => {
    const old = emptyWeek("2026-W48", "a");
    const shown = withDay(old, "2026-11-25", (day) => addSlot(day, "etude"));
    const other = emptyWeek("2026-W49", "a");
    const weeks = withShownWeek([old, other], shown);
    expect(weeks.find((w) => w.id === "2026-W48")).toBe(shown);
    expect(weeks).toHaveLength(2);
  });
});

describe("the month on screen", () => {
  const month = (week: string, today: string) =>
    monthFocus(week, today).getMonth() + 1;

  it("is today's in this week, and the Thursday's in any other", () => {
    expect(month("2026-12-28", "2027-01-02")).toBe(1);
    expect(month("2026-12-28", "2026-12-30")).toBe(12);
    expect(month("2026-11-30", "2026-11-30")).toBe(11);
    expect(month("2026-11-30", "2026-12-30")).toBe(12);
  });

  it("moves one month at a time from every day", () => {
    for (let day = 0; day < 800; day++) {
      const today = toDateKey(new Date(2026, 0, 1 + day));
      let focus = monthFocus(weekStart(today), today);
      expect(focus.getMonth()).toBe(new Date(2026, 0, 1 + day).getMonth());
      for (const by of [1, 1, -1, -1, -1]) {
        const next = monthFocus(monthWeek(focus, by), today);
        expect(next.getMonth()).toBe((focus.getMonth() + by + 12) % 12);
        focus = next;
      }
    }
  });

  it("has every week with a day in it, the first and the last ones too", () => {
    expect(mondaysOfMonth(new Date(2027, 0, 14))).toEqual([
      "2026-12-28",
      "2027-01-04",
      "2027-01-11",
      "2027-01-18",
      "2027-01-25",
    ]);
    // Four weeks exactly, and six.
    expect(mondaysOfMonth(new Date(2027, 1, 1))).toHaveLength(4);
    expect(mondaysOfMonth(new Date(2027, 4, 1))).toHaveLength(6);
  });
});

describe("the weeks of the calendar file", () => {
  const week = emptyWeek("2026-W49", "a");
  const refused = (code: string) => Object.assign(new Error("no"), { code });

  it("takes the week on screen as it is, and tells which couldn't be read offline", async () => {
    const offline = refused("unavailable");
    const load = vi.fn((id: string) =>
      id === "2026-W50" ? Promise.reject(offline) : Promise.resolve(null),
    );
    const read = await readWeeks(
      ["2026-11-23", "2026-11-30", "2026-12-07"],
      week,
      load,
    );
    expect(read.weeks.map((w) => w.week)).toEqual([null, week, null]);
    expect(read.unread).toBe(offline);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("fails for any other reason", async () => {
    await expect(
      readWeeks(["2026-11-30"], null, () =>
        Promise.reject(refused("permission-denied")),
      ),
    ).rejects.toThrow("no");
  });
});
