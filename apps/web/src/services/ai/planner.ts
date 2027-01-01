import { intlLocale } from "../../i18n";
import {
  PLANNER_CONTEXT_MAX_CHARS,
  resolveSettings,
  type PlannerAction,
  type UserSettings,
} from "@practice-lab/protocol";
import { TEMPLATES, templateManifest } from "../../library/templates/templates";
import { TEMPLATE_DETAILS } from "../../library/templates/template-details";
import {
  currentTemplateStatus,
  templateListed,
} from "../../library/templates/template-status";
import {
  addDays,
  removeSlot,
  addSlot,
  changeWeek,
  routineMinutes,
  sessionDay,
  toDateKey,
  weekId,
  weekdayOf,
  withDay,
  WEEKDAYS,
  type CalendarWeek,
} from "../practice/calendar/calendar";
import type { LessonRecord } from "../lessons/lessons";
import { inOneStep, sentOrQueued } from "../firestore/queued-write";
import type { EditableRecords } from "../records";
import {
  drillSettings,
  loadDrillTool,
  newDrill,
  newRoutine,
  routineSessions,
  withDrillSettings,
  type Drill,
  type DrillSource,
  type RoutineEdits,
  type RoutineRecord,
  type SessionRecord,
} from "../practice/routines/routines";
import type { ToolRecord, ToolRepository } from "../tools/tools";

/**
 * The practice planner's side in the app: what it gets to read (a compact summary, never tool code
 * or lesson transcripts), how its proposals read on a card, and what accepting one does.
 */

export interface PlannerData {
  today: string;
  settings: Pick<
    UserSettings,
    "instrument" | "generationInstructions" | "defaultTempo"
  >;
  routines: RoutineRecord[];
  sessions: SessionRecord[];
  lessons: LessonRecord[];
  weeks: CalendarWeek[];
  tools: ToolRecord[];
}

/** The JSON the planner reads: recent and upcoming only, sizes capped. */
export function buildPlannerContext(data: PlannerData): string {
  const horizon = addDays(data.today, 27);
  const recentFrom = addDays(data.today, -21);
  const calendar: Record<
    string,
    { routines: string[]; rest?: true; note?: string }
  > = {};
  for (const week of data.weeks) {
    for (const [i, weekday] of WEEKDAYS.entries()) {
      const start = mondayOfWeekId(week.id);
      if (!start) continue;
      const date = addDays(start, i);
      if (date < data.today || date > horizon) continue;
      const day = week.days[weekday];
      if (!day.slots.length && !day.rest && !day.note) continue;
      calendar[date] = {
        routines: day.slots.map((s) => s.routineId),
        ...(day.rest ? { rest: true as const } : {}),
        ...(day.note ? { note: day.note } : {}),
      };
    }
  }
  const scheduled = new Set(
    Object.values(calendar).flatMap((day) => day.routines),
  );
  /** When a routine was last of use: planned ahead comes before anything practiced or changed. */
  const lastUse = (r: RoutineRecord) =>
    scheduled.has(r.id) ? Infinity : (r.lastPracticedAt ?? r.updatedAt);
  const context = {
    today: `${data.today} (${weekdayOf(data.today)})`,
    musician: {
      instrument: data.settings.instrument || undefined,
      aboutThem: data.settings.generationInstructions || undefined,
      usualTempo: data.settings.defaultTempo ?? undefined,
    },
    // The ones in use first: only so many fit, and withinLimit drops from the end.
    routines: [...data.routines]
      .map((r) => ({ r, used: lastUse(r) }))
      .sort((a, b) => (a.used === b.used ? 0 : b.used - a.used))
      .slice(0, 40)
      .map(({ r }) => ({
        id: r.id,
        title: r.title,
        minutes: routineMinutes(r),
        lastPracticed: r.lastPracticedAt
          ? toDateKey(new Date(r.lastPracticedAt))
          : null,
        drills: r.drills.map((d) => ({
          id: d.id,
          tool: d.title,
          source: sourceLabel(d.source),
          minutes: d.minutes,
          goal: d.goal || undefined,
          settings: d.settings ?? undefined,
        })),
      })),
    recentSessions: routineSessions(data.sessions)
      .filter((s) => sessionDay(s) >= recentFrom)
      .sort((a, b) => b.endedAt - a.endedAt)
      .slice(0, 30)
      .map((s) => ({
        date: sessionDay(s),
        routine: s.routineTitle,
        routineId: s.routineId,
        pickUp: s.pickUp || undefined,
        drills: s.drills.map((d) => ({
          tool: d.title,
          // To a tenth: a drill of twenty seconds was practiced too.
          minutes: Math.round(d.seconds / 6) / 10,
          skipped: d.skipped || undefined,
          result: d.result?.summary,
          missed: d.result?.missed?.slice(0, 8),
        })),
      })),
    lessons: [...data.lessons]
      .sort((a, b) => b.lessonDate.localeCompare(a.lessonDate))
      .slice(0, 5)
      .map((l) => ({
        title: l.title,
        date: l.lessonDate,
        summary: l.summary.slice(0, 400) || undefined,
        plan: l.plan.map((item) => ({
          title: item.title,
          minutes: item.minutes,
          details: item.details.slice(0, 200) || undefined,
          template: item.template ?? undefined,
          toolId: item.toolId ?? undefined,
          done: item.done || undefined,
        })),
      })),
    calendar,
    // The planner suggests only templates everyone can see (none an admin hid or deleted).
    templates: TEMPLATES.filter(
      (t) => t.tool && templateListed(currentTemplateStatus(), t.file),
    ).map((t) => ({
      file: t.file,
      title: t.tool!.manifest.title,
      category: t.tool!.manifest.category,
      settings: TEMPLATE_DETAILS.get(t.file)?.settings?.map((f) => ({
        key: f.key,
        type: f.type,
        default: f.default,
        ...(f.type === "select"
          ? {
              options: f.options.map((o) =>
                typeof o === "string" ? o : o.value,
              ),
            }
          : {}),
        ...(f.type === "number" ? { min: f.min, max: f.max } : {}),
      })),
    })),
    yourTools: data.tools
      .slice(0, 40)
      .map((t) => ({ id: t.id, title: t.title, category: t.category })),
  };
  return withinLimit(context);
}

/**
 * As text the Worker takes (PLANNER_CONTEXT_MAX_CHARS). Someone who practices long routines every day has more than
 * that: the oldest sessions go first, then the drill settings of the routines, then the oldest lessons.
 */
function withinLimit(context: {
  recentSessions: unknown[];
  routines: { drills: { settings?: unknown }[] }[];
  lessons: unknown[];
}): string {
  let text = JSON.stringify(context);
  const tooLong = () => text.length > PLANNER_CONTEXT_MAX_CHARS;
  const shorten = (change: () => void) => {
    change();
    text = JSON.stringify(context);
  };
  while (tooLong() && context.recentSessions.length > 5)
    shorten(() => context.recentSessions.pop());
  for (const routine of [...context.routines].reverse())
    if (tooLong())
      shorten(() => routine.drills.forEach((d) => delete d.settings));
  while (tooLong() && context.lessons.length)
    shorten(() => context.lessons.pop());
  while (tooLong() && context.recentSessions.length)
    shorten(() => context.recentSessions.pop());
  while (tooLong() && context.routines.length)
    shorten(() => context.routines.pop());
  return text;
}

const sourceLabel = (source: DrillSource) =>
  source.kind === "template" ? `template:${source.file}` : `tool:${source.id}`;

/** Monday's date for "2026-W49". */
export function mondayOfWeekId(id: string): string | null {
  const match = /^(\d{4})-W(\d{2})$/.exec(id);
  if (!match) return null;
  const year = Number(match[1]);
  const week = Number(match[2]);
  const jan4 = new Date(year, 0, 4);
  const monday = new Date(jan4);
  monday.setDate(jan4.getDate() - ((jan4.getDay() + 6) % 7) + (week - 1) * 7);
  return toDateKey(monday);
}

// ---------- describing proposals ----------

const dayName = (date: string) =>
  new Date(`${date}T12:00:00`).toLocaleDateString(intlLocale(), {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

export function describeAction(
  action: PlannerAction,
  routines: RoutineRecord[],
  /** The musician's own tools, by id: a card names them, never shows an id. */
  toolTitles: ReadonlyMap<string, string> = new Map(),
): string {
  const routineTitle = (id: string) =>
    routines.find((r) => r.id === id)?.title ?? "a routine";
  switch (action.type) {
    case "schedule":
      return `Add ${routineTitle(action.routineId)} on ${dayName(action.date)}`;
    case "unschedule":
      return `Remove ${routineTitle(action.routineId)} from ${dayName(action.date)}`;
    case "move":
      return `Move ${routineTitle(action.routineId)} from ${dayName(action.from)} to ${dayName(action.to)}`;
    case "rest":
      return action.rest
        ? `Make ${dayName(action.date)} a rest day`
        : `${dayName(action.date)} is no longer a rest day`;
    case "note":
      return `Note on ${dayName(action.date)}: ${action.text}`;
    case "create_routine": {
      const minutes = action.drills.reduce((sum, d) => sum + d.minutes, 0);
      const drills = action.drills
        .map((d) => `${toolTitle(d, toolTitles)} ${d.minutes} min`)
        .join(", ");
      return `New routine "${action.title}" (${minutes} min: ${drills})${action.dates.length ? ` on ${action.dates.map(dayName).join(", ")}` : ""}`;
    }
    case "adjust_drill": {
      const routine = routines.find((r) => r.id === action.routineId);
      const drill = routine?.drills.find((d) => d.id === action.drillId);
      const changes = [
        action.minutes !== undefined ? `${action.minutes} min` : "",
        action.goal ? `goal "${action.goal}"` : "",
        action.settings
          ? Object.entries(action.settings)
              .map(([k, v]) => `${k} ${v}`)
              .join(", ")
          : "",
      ]
        .filter(Boolean)
        .join("; ");
      return `Change ${drill?.title ?? "a drill"} in ${routine?.title ?? "a routine"}: ${changes}`;
    }
    case "build_tool":
      return `Build a new tool: ${action.prompt}`;
  }
}

const toolTitle = (
  drill: { template?: string; toolId?: string },
  toolTitles: ReadonlyMap<string, string>,
) =>
  drill.template
    ? (templateManifest(drill.template)?.title ?? drill.template)
    : ((drill.toolId && toolTitles.get(drill.toolId)) ?? "one of your tools");

// ---------- applying proposals ----------

export interface PlannerStores {
  ownerId: string;
  calendar: EditableRecords<CalendarWeek>;
  routines: EditableRecords<RoutineRecord> & Partial<RoutineEdits>;
  tools: ToolRepository;
}

/** Change one day of the stored week, keeping anything changed in it meanwhile. */
export async function changeDay(
  stores: PlannerStores,
  date: string,
  change: Parameters<typeof withDay>[2],
): Promise<CalendarWeek> {
  return changeWeek(stores.calendar, weekId(date), stores.ownerId, (week) =>
    withDay(week, date, change),
  );
}

/** The planner's note under the musician's own, which stays. A day's note holds 500 characters. */
function joinNotes(own: string | undefined = "", added: string): string {
  const note = added.trim();
  if (note.includes(own.trim())) return note.slice(0, 500);
  if (own.includes(note)) return own;
  const room = 500 - own.length - 1;
  return room > 0 ? `${own}\n${note.slice(0, room)}` : own;
}

/**
 * One drill changed on top of the routine as stored, so steps changed on another device meanwhile stay. Offline
 * there is nothing newer to read, and only the drills are sent, once connected. False when the drill has gone.
 */
async function adjustDrill(
  routines: EditableRecords<RoutineRecord> & Partial<RoutineEdits>,
  known: RoutineRecord,
  drillId: string,
  adjusted: (drill: Drill) => Drill,
): Promise<boolean> {
  let found = false;
  const change = (routine: RoutineRecord): RoutineRecord => {
    found = routine.drills.some((d) => d.id === drillId);
    return {
      ...routine,
      drills: routine.drills.map((d) => (d.id === drillId ? adjusted(d) : d)),
    };
  };
  if (globalThis.navigator?.onLine !== false)
    try {
      const step = (apply: typeof change) => routines.update(known.id, apply);
      await (routines.edit ? inOneStep(step, change) : step(change));
      return found;
    } catch (error) {
      if ((error as { code?: unknown } | null)?.code !== "unavailable")
        throw error;
    }
  const changed = change(known);
  // Kept on this device until it can go on top of what another device changed meanwhile.
  if (routines.edit) {
    if (found) await routines.edit(known.id, known, changed);
    return found;
  }
  const { drills } = changed;
  await sentOrQueued(routines.patch(known.id, { drills }));
  return found;
}

export type ApplyResult =
  | {
      ok: true;
      detail?: string;
      navigateTo?: { path: string; state?: unknown };
    }
  | { ok: false; detail: string };

/** Accept one proposal. Checks everything it refers to exists before changing anything. */
export async function applyPlannerAction(
  action: PlannerAction,
  stores: PlannerStores,
  today: string,
): Promise<ApplyResult> {
  const routineExists = async (id: string) =>
    (await stores.routines.get(id)) !== null;
  const notPast = (date: string) => date >= today;
  switch (action.type) {
    case "schedule":
      if (!(await routineExists(action.routineId)))
        return { ok: false, detail: "That routine doesn't exist any more." };
      if (!notPast(action.date))
        return { ok: false, detail: "That day has passed." };
      await changeDay(stores, action.date, (day) =>
        addSlot(day, action.routineId),
      );
      return { ok: true };
    case "unschedule":
      await changeDay(stores, action.date, (day) =>
        removeSlot(day, action.routineId),
      );
      return { ok: true };
    case "move":
      if (!(await routineExists(action.routineId)))
        return { ok: false, detail: "That routine doesn't exist any more." };
      if (!notPast(action.to))
        return { ok: false, detail: "That day has passed." };
      {
        const from = await stores.calendar.get(weekId(action.from));
        const planned = from?.days[weekdayOf(action.from)]?.slots ?? [];
        if (!planned.some((slot) => slot.routineId === action.routineId))
          return {
            ok: false,
            detail: "That routine isn't planned on that day any more.",
          };
      }
      await changeDay(stores, action.from, (day) =>
        removeSlot(day, action.routineId),
      );
      await changeDay(stores, action.to, (day) =>
        addSlot(day, action.routineId),
      );
      return { ok: true };
    case "rest":
      if (!notPast(action.date))
        return { ok: false, detail: "That day has passed." };
      await changeDay(stores, action.date, (day) => ({
        ...day,
        rest: action.rest,
      }));
      return { ok: true };
    case "note":
      await changeDay(stores, action.date, (day) => ({
        ...day,
        note: joinNotes(day.note, action.text),
      }));
      return { ok: true };
    case "create_routine": {
      const drills: Drill[] = [];
      for (const proposed of action.drills) {
        const source: DrillSource | null = proposed.template
          ? { kind: "template", file: proposed.template }
          : proposed.toolId
            ? { kind: "tool", id: proposed.toolId }
            : null;
        const tool = source ? await loadDrillTool(source, stores.tools) : null;
        if (!source || !tool)
          return {
            ok: false,
            detail: `The tool "${proposed.template ?? proposed.toolId ?? "?"}" isn't available.`,
          };
        const fields = tool.manifest.settings ?? [];
        const settings =
          proposed.settings && fields.length
            ? resolveSettings(fields, proposed.settings)
            : null;
        drills.push(
          newDrill(
            source,
            tool.manifest.title,
            proposed.minutes,
            settings,
            proposed.goal,
          ),
        );
      }
      const routine = newRoutine(stores.ownerId, action.title, drills);
      await sentOrQueued(stores.routines.save(routine));
      const dates = action.dates.filter(notPast);
      for (const date of dates)
        await changeDay(stores, date, (day) => addSlot(day, routine.id));
      return {
        ok: true,
        detail: dates.length
          ? `Scheduled on ${dates.length} ${dates.length === 1 ? "day" : "days"}.`
          : "Added to your routines.",
      };
    }
    case "adjust_drill": {
      const routine = await stores.routines.get(action.routineId);
      const drill = routine?.drills.find((d) => d.id === action.drillId);
      if (!routine || !drill)
        return { ok: false, detail: "That drill doesn't exist any more." };
      const tool = await loadDrillTool(drill.source, stores.tools);
      const fields = tool?.manifest.settings ?? [];
      const adjusted = (d: Drill): Drill => ({
        ...d,
        minutes: action.minutes ?? d.minutes,
        goal: action.goal ?? d.goal,
        ...(action.settings &&
          fields.length > 0 &&
          withDrillSettings(
            d.source,
            resolveSettings(fields, {
              ...(drillSettings(d) ?? {}),
              ...action.settings,
            }),
          )),
      });
      const found = await adjustDrill(
        stores.routines,
        routine,
        drill.id,
        adjusted,
      );
      return found
        ? { ok: true }
        : { ok: false, detail: "That drill doesn't exist any more." };
    }
    case "build_tool":
      return {
        ok: true,
        navigateTo: { path: "/new", state: { prompt: action.prompt } },
      };
  }
}
