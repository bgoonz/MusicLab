import type { PlannerAction } from "@practice-lab/protocol";
import type {
  EditableRecords,
  OwnedRecord,
  RecordRepository,
} from "../../records";
import { sentOrQueued } from "../../firestore/queued-write";
import type { RoutineRecord, SessionRecord } from "../routines/routines";

/**
 * The practice calendar (phase 12): one record per ISO week (users/{uid}/calendar/{2026-W49}),
 * holding each day's planned routines, a rest-day flag and a note, plus that week's planner chat.
 * Whether a planned routine was practiced comes from the sessions themselves, not stored here.
 */

export const WEEKDAYS = [
  "mon",
  "tue",
  "wed",
  "thu",
  "fri",
  "sat",
  "sun",
] as const;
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
  actions?: {
    action: PlannerAction;
    status: "proposed" | "accepted" | "skipped" | "failed";
    detail?: string;
  }[];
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

export const weekdayOf = (key: string): Weekday =>
  WEEKDAYS[(fromDateKey(key).getDay() + 6) % 7]!;

/** ISO week id ("2026-W49") for a date. */
export function weekId(key: string): string {
  const date = fromDateKey(key);
  const thursday = new Date(date);
  thursday.setDate(date.getDate() + 3 - ((date.getDay() + 6) % 7));
  const firstThursday = new Date(thursday.getFullYear(), 0, 4);
  const week =
    1 +
    Math.round(
      ((thursday.getTime() - firstThursday.getTime()) / 86_400_000 -
        3 +
        ((firstThursday.getDay() + 6) % 7)) /
        7,
    );
  return `${thursday.getFullYear()}-W${String(week).padStart(2, "0")}`;
}

export const weekDates = (start: string) =>
  WEEKDAYS.map((_, i) => addDays(start, i));

export function emptyWeek(id: string, ownerId: string): CalendarWeek {
  const days = Object.fromEntries(
    WEEKDAYS.map((d): [Weekday, CalendarDay] => [
      d,
      { slots: [], rest: false, note: "" },
    ]),
  ) as Record<Weekday, CalendarDay>;
  return { id, ownerId, days, chat: [], updatedAt: Date.now() };
}

/** Practice that ends before this hour still belongs to the evening it began in. */
const NIGHT_ENDS = 4;

/**
 * The day a session counts for (local time): the day it began when it ended before four the next morning, so a
 * routine begun at 23:40 does that day's plan and not the next one's. Else the day it ended: one left open and
 * finished the next morning counts for that morning.
 */
export function sessionDay(
  session: Pick<SessionRecord, "startedAt" | "endedAt">,
): string {
  const ended = new Date(session.endedAt);
  const day = toDateKey(ended);
  if (ended.getHours() >= NIGHT_ENDS || !session.startedAt) return day;
  const began = toDateKey(new Date(session.startedAt));
  return began === addDays(day, -1) ? began : day;
}

/** Milliseconds from `now` to the next local midnight. */
export const untilMidnight = (now: Date) =>
  new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() -
  now.getTime();

/** Call `then` just after every local midnight, until the returned function is called. */
export function atMidnight(then: () => void): () => void {
  let timer: ReturnType<typeof setTimeout>;
  const wait = () => {
    timer = setTimeout(
      () => {
        wait();
        then();
      },
      untilMidnight(new Date()) + 500,
    );
  };
  wait();
  return () => clearTimeout(timer);
}

/** Sessions grouped by the day they count for (`sessionDay`). */
export function sessionsByDate(
  sessions: SessionRecord[],
): Map<string, SessionRecord[]> {
  const byDate = new Map<string, SessionRecord[]>();
  for (const session of sessions) {
    const key = sessionDay(session);
    byDate.set(key, [...(byDate.get(key) ?? []), session]);
  }
  return byDate;
}

/** Whether anything was practiced: a session ended before its first drill leaves every drill skipped. */
export const wasPracticed = (session: SessionRecord): boolean =>
  session.drills.some((drill) => !drill.skipped);

/**
 * For each planned routine of a day, the session that did it, if any. One session does one: a routine planned
 * twice (morning and evening) is done twice.
 */
export function sessionsForSlots(
  slots: readonly { routineId: string }[],
  sessions: readonly SessionRecord[],
): (SessionRecord | undefined)[] {
  const left = [...sessions].sort((a, b) => a.endedAt - b.endedAt);
  return slots.map((slot) => {
    const at = left.findIndex((s) => s.routineId === slot.routineId);
    return at < 0 ? undefined : left.splice(at, 1)[0];
  });
}

/** What was practiced beside the plan: the sessions no planned routine of the day was done by. */
export const unplannedSessions = (
  sessions: readonly SessionRecord[],
  doneBy: readonly (SessionRecord | undefined)[],
): SessionRecord[] => sessions.filter((session) => !doneBy.includes(session));

/** Planned routines still to do from `today` to the end of its week. Not on a rest day, nor one deleted since. */
export function plannedLeft(
  week: CalendarWeek | null,
  today: string,
  byDate: ReadonlyMap<string, SessionRecord[]>,
  routines: ReadonlyMap<string, unknown>,
): number {
  let left = 0;
  for (const date of weekDates(weekStart(today))) {
    const day = week?.days[weekdayOf(date)];
    if (date < today || !day || day.rest) continue;
    const slots = day.slots.filter((slot) => routines.has(slot.routineId));
    left += sessionsForSlots(slots, byDate.get(date) ?? []).filter(
      (session) => !session,
    ).length;
  }
  return left;
}

/** How many of the last `days` days (including today) had at least one finished session. */
export function practicedDays(
  sessions: SessionRecord[],
  today: string,
  days: number,
): number {
  const dates = new Set(sessions.map(sessionDay));
  let count = 0;
  for (let i = 0; i < days; i++) if (dates.has(addDays(today, -i))) count += 1;
  return count;
}

export const routineMinutes = (routine: RoutineRecord | undefined) =>
  routine?.drills.reduce((sum, d) => sum + d.minutes, 0) ?? 0;

// ---------- changing weeks ----------

/** A day of a week, changed by `change` (pure: returns new objects). */
export function withDay(
  week: CalendarWeek,
  key: string,
  change: (day: CalendarDay) => CalendarDay,
): CalendarWeek {
  const weekday = weekdayOf(key);
  return {
    ...week,
    days: { ...week.days, [weekday]: change(week.days[weekday]) },
  };
}

/**
 * A week to show. Offline, Firestore refuses to read one this device has no copy of, also one nobody ever
 * planned: null then, so the routines and the practice history beside it still show.
 */
export async function readWeek(
  calendar: Pick<EditableRecords<CalendarWeek>, "get">,
  id: string,
): Promise<CalendarWeek | null> {
  try {
    return await calendar.get(id);
  } catch (error) {
    if ((error as { code?: unknown } | null)?.code !== "unavailable")
      throw error;
    return null;
  }
}

/** Changes still on their way to the account, by week: the next one to that week goes after them, in the same queue. */
const onTheirWay = new WeakMap<object, Map<string, number>>();

/** Keep a write on this device and send it when it can go, remembering that it hasn't yet. */
async function queue(
  calendar: EditableRecords<CalendarWeek>,
  id: string,
  write: Promise<void>,
) {
  const weeks = onTheirWay.get(calendar) ?? new Map<string, number>();
  onTheirWay.set(calendar, weeks);
  weeks.set(id, (weeks.get(id) ?? 0) + 1);
  const gone = () => void weeks.set(id, weeks.get(id)! - 1);
  write.then(gone, gone);
  await sentOrQueued(write);
}

/** What a step on the account set out to write, for telling later whether it got there. */
interface Attempt {
  startedAt: number;
  before?: CalendarWeek;
  after?: CalendarWeek;
}

/** As text, whatever order the account keeps a map's keys in. */
const inOrder = (value: unknown): string =>
  JSON.stringify(value, (_key, part: unknown) =>
    part && typeof part === "object" && !Array.isArray(part)
      ? Object.fromEntries(
          Object.entries(part).sort(([a], [b]) => (a < b ? -1 : 1)),
        )
      : part,
  ) ?? "";
const sameContent = (a: unknown, b: unknown) => inOrder(a) === inOrder(b);

/** Whether the week read now already holds what `attempt` was writing when its answer didn't come. */
function madeAlready(
  attempt: Attempt,
  known: CalendarWeek,
  fresh: CalendarWeek,
): boolean {
  const { before, after } = attempt;
  // Nothing was stored when it looked, or it never looked: only a week written since can be the attempt's own.
  if (!before || !after)
    return (
      known.updatedAt >= attempt.startedAt &&
      sameContent(known.days, fresh.days) &&
      sameContent(known.chat, fresh.chat)
    );
  return (
    WEEKDAYS.every(
      (day) =>
        sameContent(after.days[day], before.days[day]) ||
        sameContent(after.days[day], known.days[day]),
    ) &&
    (sameContent(after.chat, before.chat) ||
      sameContent(after.chat, known.chat))
  );
}

/**
 * The change in one step on the account, given up when no answer comes in time. It isn't begun later, then; one
 * already on its way can still arrive, which `attempt` is for.
 */
async function changeAtOnce(
  calendar: EditableRecords<CalendarWeek>,
  id: string,
  change: (week: CalendarWeek) => CalendarWeek,
  fresh: CalendarWeek,
  attempt: Attempt,
): Promise<CalendarWeek> {
  let late = false;
  const noAnswer = () =>
    Object.assign(new Error("No answer in time."), { code: "unavailable" });
  const step = calendar.update(
    id,
    (week) => {
      if (late) throw noAnswer();
      attempt.before = week;
      attempt.after = change(week);
      return attempt.after;
    },
    fresh,
  );
  if (await sentOrQueued(step)) return step;
  late = true;
  throw noAnswer();
}

/**
 * Change a week on top of the stored copy, in one step, so a change made meanwhile (on screen, in another
 * tab, by the planner) stays. A week nobody has planned yet starts empty. Offline, or when nothing answers, only the
 * days (and the conversation) that changed are sent, once connected, so the other days stay as another device
 * planned them; a week that was never read here can't be changed until then.
 */
export async function changeWeek(
  calendar: EditableRecords<CalendarWeek>,
  id: string,
  ownerId: string,
  change: (week: CalendarWeek) => CalendarWeek,
  /** The changed week as the page has it, for one nobody has planned yet. */
  fresh = change(emptyWeek(id, ownerId)),
): Promise<CalendarWeek> {
  const waiting = onTheirWay.get(calendar)?.get(id);
  let attempt: Attempt | undefined;
  if (globalThis.navigator?.onLine !== false && !waiting)
    try {
      attempt = { startedAt: Date.now() };
      return await changeAtOnce(calendar, id, change, fresh, attempt);
    } catch (error) {
      if ((error as { code?: unknown } | null)?.code !== "unavailable")
        throw error;
    }
  const known = await calendar.get(id);
  // It arrived, and only its answer didn't: made again, a routine would be there twice.
  if (known && attempt && madeAlready(attempt, known, fresh)) return known;
  const next = known ? change(known) : fresh;
  const before = known ?? emptyWeek(id, ownerId);
  const differs = (a: unknown, b: unknown) =>
    JSON.stringify(a) !== JSON.stringify(b);
  const days = Object.fromEntries(
    WEEKDAYS.filter((day) => differs(next.days[day], before.days[day])).map(
      (day) => [day, next.days[day]],
    ),
  );
  if (!known) await queue(calendar, id, calendar.add(fresh, { days }));
  else
    await queue(
      calendar,
      id,
      calendar.patch(
        id,
        differs(next.chat, known.chat) ? { chat: next.chat } : {},
        {
          days,
        },
      ),
    );
  return { ...next, updatedAt: Date.now() };
}

export const addSlot = (day: CalendarDay, routineId: string): CalendarDay => ({
  ...day,
  slots: [...day.slots, { routineId }],
  rest: false,
});
/** Swap one planned routine for another in the same place (for an entry whose routine was deleted). */
export const replaceSlot = (
  day: CalendarDay,
  routineId: string,
  withId: string,
): CalendarDay => {
  const index = day.slots.findIndex((s) => s.routineId === routineId);
  return index < 0
    ? day
    : {
        ...day,
        slots: day.slots.map((slot, i) =>
          i === index ? { routineId: withId } : slot,
        ),
      };
};
export const removeSlot = (
  day: CalendarDay,
  routineId: string,
): CalendarDay => {
  const index = day.slots.findIndex((s) => s.routineId === routineId);
  return index < 0
    ? day
    : { ...day, slots: day.slots.filter((_, i) => i !== index) };
};

/** Undo of a removal: the routine back in its place. A day marked as a rest day stays one, as it kept its routines. */
export const putSlotBack = (
  day: CalendarDay,
  routineId: string,
  index: number,
): CalendarDay => {
  const slots = [...day.slots];
  slots.splice(Math.min(index, slots.length), 0, { routineId });
  return { ...day, slots };
};

const EMPTY_DAY: CalendarDay = { slots: [], rest: false, note: "" };

/** Both plans for one day: the account's slots, then the device's that aren't already there (a routine planned twice stays twice). */
function mergeDay(
  account: CalendarDay = EMPTY_DAY,
  device: CalendarDay = EMPTY_DAY,
): CalendarDay {
  const unmatched = account.slots.map((slot) => slot.routineId);
  const added = device.slots.filter((slot) => {
    const at = unmatched.indexOf(slot.routineId);
    if (at < 0) return true;
    unmatched.splice(at, 1);
    return false;
  });
  const slots = [...account.slots, ...added];
  const notes = [account.note, device.note]
    .map((note) => (note ?? "").trim())
    .filter(Boolean);
  return {
    slots,
    rest: slots.length === 0 && (account.rest || device.rest),
    note: [...new Set(notes)].join("\n"),
  };
}

/** One week holding both plans, for moving a guest's week into an account that already planned the same week. */
export function mergeWeeks(
  account: CalendarWeek,
  device: CalendarWeek,
): CalendarWeek {
  const days = Object.fromEntries(
    WEEKDAYS.map((d): [Weekday, CalendarDay] => [
      d,
      mergeDay(account.days[d], device.days[d]),
    ]),
  ) as Record<Weekday, CalendarDay>;
  const seen = new Set<string>();
  const chat = [...(device.chat ?? []), ...(account.chat ?? [])]
    .filter((m) => {
      const key = `${m.at}:${m.role}:${m.text}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => a.at - b.at)
    .slice(-MAX_CHAT);
  return { ...account, days, chat };
}

/**
 * Move a guest's weeks from the device into the account. Weeks have fixed ids ("2026-W49"), so a week the
 * account already planned (on another device) is merged day by day rather than overwritten.
 */
export async function moveCalendarWeeks(
  from: RecordRepository<CalendarWeek>,
  to: RecordRepository<CalendarWeek>,
) {
  const weeks = await from.list();
  for (const week of weeks) {
    const existing = await to.get(week.id);
    await to.save(existing ? mergeWeeks(existing, week) : week);
    await from.remove(week.id);
  }
  return weeks.length;
}
