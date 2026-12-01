import type { PlannerAction } from "@practice-lab/protocol";
import type { OwnedRecord } from "./records";
import type { RoutineRecord, SessionRecord } from "./routines";

/**
 * The practice calendar (phase 12): one record per ISO week (users/{uid}/calendar/{2026-W49}),
 * holding each day's planned routines, a rest-day flag and a note, plus that week's planner chat.
 * Whether a planned routine was practiced comes from the sessions themselves, not stored here.
 */

export const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export type Weekday = (typeof WEEKDAYS)[number];

export interface CalendarSlot {
  routineId: string;
}

export interface CalendarDay {
  slots: CalendarSlot[];
  rest: boolean;
  note: string;
}

export interface PlannerChatMessage {
  role: "user" | "assistant";
  text: string;
  at: number;
  /** Proposals and what happened to each. */
  actions?: { action: PlannerAction; status: "proposed" | "accepted" | "skipped" | "failed"; detail?: string }[];
}

export interface CalendarWeek extends OwnedRecord {
  /** ISO week, e.g. "2026-W49". */
  id: string;
  days: Record<Weekday, CalendarDay>;
  chat: PlannerChatMessage[];
}

export const MAX_CHAT = 50;
export const LONG_DAY_MINUTES = 75;

// ---------- dates (local time, YYYY-MM-DD) ----------

export function toDateKey(date: Date): string {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

export function fromDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y!, m! - 1, d!);
}

export const addDays = (key: string, days: number) => {
  const date = fromDateKey(key);
  date.setDate(date.getDate() + days);
  return toDateKey(date);
};

/** Monday of the week containing `key`. */
export function weekStart(key: string): string {
  const day = (fromDateKey(key).getDay() + 6) % 7; // Monday = 0
  return addDays(key, -day);
}

export const weekdayOf = (key: string): Weekday => WEEKDAYS[(fromDateKey(key).getDay() + 6) % 7]!;

/** ISO week id ("2026-W49") for a date. */
export function weekId(key: string): string {
  const date = fromDateKey(key);
  const thursday = new Date(date);
  thursday.setDate(date.getDate() + 3 - ((date.getDay() + 6) % 7));
  const firstThursday = new Date(thursday.getFullYear(), 0, 4);
  const week = 1 + Math.round(((thursday.getTime() - firstThursday.getTime()) / 86_400_000 - 3 + ((firstThursday.getDay() + 6) % 7)) / 7);
  return `${thursday.getFullYear()}-W${String(week).padStart(2, "0")}`;
}

export const weekDates = (start: string) => WEEKDAYS.map((_, i) => addDays(start, i));

export function emptyWeek(id: string, ownerId: string): CalendarWeek {
  const days = Object.fromEntries(WEEKDAYS.map((d): [Weekday, CalendarDay] => [d, { slots: [], rest: false, note: "" }])) as Record<Weekday, CalendarDay>;
  return { id, ownerId, days, chat: [], updatedAt: Date.now() };
}

/** Sessions grouped by the day they ended (local time). */
export function sessionsByDate(sessions: SessionRecord[]): Map<string, SessionRecord[]> {
  const byDate = new Map<string, SessionRecord[]>();
  for (const session of sessions) {
    const key = toDateKey(new Date(session.endedAt));
    byDate.set(key, [...(byDate.get(key) ?? []), session]);
  }
  return byDate;
}

/** How many of the last `days` days (including today) had at least one finished session. */
export function practicedDays(sessions: SessionRecord[], today: string, days: number): number {
  const dates = new Set(sessions.map((s) => toDateKey(new Date(s.endedAt))));
  let count = 0;
  for (let i = 0; i < days; i++) if (dates.has(addDays(today, -i))) count += 1;
  return count;
}

export const routineMinutes = (routine: RoutineRecord | undefined) => routine?.drills.reduce((sum, d) => sum + d.minutes, 0) ?? 0;

// ---------- changing weeks ----------

/** A day of a week, changed by `change` (pure: returns new objects). */
export function withDay(week: CalendarWeek, key: string, change: (day: CalendarDay) => CalendarDay): CalendarWeek {
  const weekday = weekdayOf(key);
  return { ...week, days: { ...week.days, [weekday]: change(week.days[weekday]) } };
}

export const addSlot = (day: CalendarDay, routineId: string): CalendarDay => ({ ...day, slots: [...day.slots, { routineId }], rest: false });
/** Swap one planned routine for another in the same place (for an entry whose routine was deleted). */
export const replaceSlot = (day: CalendarDay, routineId: string, withId: string): CalendarDay => {
  const index = day.slots.findIndex((s) => s.routineId === routineId);
  return index < 0 ? day : { ...day, slots: day.slots.map((slot, i) => (i === index ? { routineId: withId } : slot)) };
};
export const removeSlot = (day: CalendarDay, routineId: string): CalendarDay => {
  const index = day.slots.findIndex((s) => s.routineId === routineId);
  return index < 0 ? day : { ...day, slots: day.slots.filter((_, i) => i !== index) };
};
