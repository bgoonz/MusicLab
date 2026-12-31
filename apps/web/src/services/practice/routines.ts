import type {
  SessionResult,
  SettingValues,
  Tool,
} from "@practice-lab/protocol";
import {
  RETIRED_KEYS,
  RETIRED_PRESETS,
  REMOVED_TEMPLATES,
  TEMPLATES,
  currentTemplate,
  loadTemplate,
} from "../../library/templates/templates";

const TEMPLATE_FILES = new Set(TEMPLATES.map((t) => t.file));
import { DRILL_PLANNED_MAX_MINUTES } from "./drill-timer";
import type { LessonRecord } from "../lessons/lessons";
import type { EditableRecords, OwnedRecord } from "../records";
import type { ToolRepository } from "../tools/tools";
import type { VideoResources } from "../tools/youtube-library";

/**
 * Routines (Today's Practice): an ordered list of drills, each a tool opened with saved settings
 * for a number of minutes. Playing one records a session with what each drill reported.
 */

export type DrillSource =
  | { kind: "template"; file: string }
  | { kind: "tool"; id: string };

export interface Drill {
  id: string;
  source: DrillSource;
  /** The tool's title when the drill was added (shown if the tool can't be found). */
  title: string;
  minutes: number;
  /** Values for the tool's declared settings, or null for its defaults / last-used settings. */
  settings: SettingValues | null;
  /** What to focus on, e.g. "ascending minor 6ths" or "bars 9–12 clean". */
  goal: string;
  /** Bring back what this drill missed recently (tools with "review": true). Missing means yes. */
  review?: boolean;
}

export interface RoutineRecord extends OwnedRecord, VideoResources {
  title: string;
  drills: Drill[];
  /** The lesson this routine was made from, if any. */
  lessonId: string | null;
  /** The shared routine (phase 14) this copy came from, so the recap can go back to its teacher. */
  sharedFrom?: { id: string; ownerName: string };
  createdAt: number;
  lastPracticedAt: number | null;
}

export interface DrillOutcome {
  drillId: string;
  title: string;
  source: DrillSource;
  plannedMinutes: number;
  /** Seconds actually spent, not counting pauses. */
  seconds: number;
  skipped: boolean;
  result: SessionResult | null;
  /** Items the drill was asked to bring back this time. */
  reviewed?: string[];
}

/**
 * What a free-play sitting adds to a session record: practice in a tool outside any routine
 * (services/practice/free-play.ts). Such a record has no routine (`routineId` is ""), no drills, and this.
 */
export interface FreePlay {
  /** Which tool: `template:<file>`, `tool:<id>` or `community:<id>`. */
  tool: string;
  /** The tool's title when it was played. */
  title: string;
  /** Seconds the tool was sounding or listening, not counting stops. */
  seconds: number;
}

export interface SessionRecord extends OwnedRecord {
  routineId: string;
  routineTitle: string;
  startedAt: number;
  endedAt: number;
  drills: DrillOutcome[];
  /** "Where to pick up next time", written at the end. */
  pickUp: string;
  /** Set on a free-play record only; a routine's session never has it. */
  freePlay?: FreePlay;
}

export const isFreePlay = (session: SessionRecord) =>
  session.freePlay !== undefined;

/**
 * The sessions a routine made. Everything that reads sessions as routine history (the calendar, the
 * planner, spaced review, "Last time") takes these, so free play never shows up as a routine.
 */
export const routineSessions = (sessions: readonly SessionRecord[]) =>
  sessions.filter((session) => !isFreePlay(session));

export const MAX_DRILLS = 30;
const shortId = () => crypto.randomUUID().slice(0, 8);

export function newRoutine(
  ownerId: string,
  title = "New routine",
  drills: Drill[] = [],
  lessonId: string | null = null,
): RoutineRecord {
  const now = Date.now();
  return {
    id: `routine-${crypto.randomUUID().slice(0, 12)}`,
    ownerId,
    title,
    drills,
    lessonId,
    createdAt: now,
    updatedAt: now,
    lastPracticedAt: null,
  };
}

/** A drill's preset settings, plus what a merged template needs to open as the retired one did. */
export function drillSettings(
  drill: Pick<Drill, "source" | "settings">,
): SettingValues | null {
  const file =
    drill.source.kind === "template" && !TEMPLATE_FILES.has(drill.source.file)
      ? drill.source.file
      : null;
  if (!file) return drill.settings;
  const keys = RETIRED_KEYS[file] ?? {};
  const renamed: SettingValues = {};
  for (const [key, value] of Object.entries(drill.settings ?? {}))
    renamed[keys[key] ?? key] = value;
  const extra = RETIRED_PRESETS[file];
  return extra || drill.settings ? { ...(extra ?? {}), ...renamed } : null;
}

/**
 * A drill after its settings were changed from what `drillSettings` shows. A merged template's drill becomes
 * its survivor's: kept under the old file, its preset would go over the new settings and open another tool.
 */
export function withDrillSettings(
  source: DrillSource,
  settings: SettingValues | null,
): Pick<Drill, "source" | "settings"> {
  return {
    source:
      source.kind === "template" && settings
        ? { kind: "template", file: currentTemplate(source.file) }
        : source,
    settings,
  };
}

const same = (a: unknown, b: unknown) =>
  JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** What the routine's page changes. */
export type RoutineEdit = Pick<RoutineRecord, "title" | "drills">;

/**
 * An edit laid over the routine as it is stored now. `opened` is what the page last knew to be stored: only
 * what differs from it was changed here, so a drill added or changed in another tab or on another device stays.
 */
export function applyRoutineEdit(
  current: RoutineEdit,
  opened: RoutineEdit,
  edited: RoutineEdit,
): RoutineEdit {
  const before = new Map(opened.drills.map((d) => [d.id, d]));
  const now = new Map(current.drills.map((d) => [d.id, d]));
  const drills = edited.drills.flatMap((drill) => {
    const was = before.get(drill.id);
    const live = now.get(drill.id);
    if (!was) return [drill]; // Added in this edit.
    if (!live) return same(drill, was) ? [] : [drill]; // Removed elsewhere.
    const changed = Object.entries(drill).filter(
      ([key, value]) => !same(value, was[key as keyof Drill]),
    );
    return [{ ...live, ...Object.fromEntries(changed) }];
  });
  const order = (list: readonly Drill[]) => list.map((d) => d.id);
  // Not moved here: the order is the one there now.
  if (same(order(edited.drills), order(opened.drills))) {
    const at = (drill: Drill) => order(current.drills).indexOf(drill.id);
    const there = drills
      .filter((d) => at(d) >= 0)
      .sort((a, b) => at(a) - at(b));
    drills.forEach((drill, i) => {
      if (at(drill) >= 0) drills[i] = there.shift()!;
    });
  }
  // Added elsewhere: each goes after the drill it follows there.
  current.drills.forEach((drill, i) => {
    if (before.has(drill.id) || drills.some((d) => d.id === drill.id)) return;
    const previous = current.drills[i - 1]?.id;
    const at = drills.findIndex((d) => d.id === previous);
    drills.splice(i === 0 ? 0 : at < 0 ? drills.length : at + 1, 0, drill);
  });
  return {
    title: edited.title !== opened.title ? edited.title : current.title,
    drills: drills.slice(0, MAX_DRILLS),
  };
}

/** A place that keeps an edit until it can be laid over the routine as it is by then (routine-edits.ts). */
export interface RoutineEdits {
  edit(
    id: string,
    opened: RoutineEdit,
    edited: RoutineEdit,
  ): Promise<RoutineEdit>;
}

/** Save what an edit changed on top of the routine as it is stored by then; gives what is stored after it. */
export async function editRoutine(
  routines: EditableRecords<RoutineRecord> & Partial<RoutineEdits>,
  id: string,
  opened: RoutineEdit,
  edited: RoutineEdit,
): Promise<RoutineEdit> {
  if (routines.edit) return routines.edit(id, opened, edited);
  return routines.update(id, (stored) => ({
    ...stored,
    ...applyRoutineEdit(stored, opened, edited),
  }));
}

/** Whether a drill's tool said anything about how it went. */
export const saidSomething = (result: SessionResult | null): boolean =>
  Boolean(
    result &&
    (result.summary ||
      result.attempts ||
      result.correct ||
      result.reps ||
      result.missed?.length ||
      result.correctItems?.length ||
      Object.keys(result.measurements ?? {}).length),
  );

/** What a routine's player says when a drill's tool can't be opened. */
export function missingDrillMessage(source: DrillSource): string {
  return source.kind === "template" && REMOVED_TEMPLATES.has(source.file)
    ? "This tool was removed from Practice Lab. Skip it, or take it out of the routine."
    : "This drill's tool couldn't be found. Skip it, or fix the routine.";
}

export function newDrill(
  source: DrillSource,
  title: string,
  minutes = 5,
  settings: SettingValues | null = null,
  goal = "",
): Drill {
  return { id: shortId(), source, title, minutes, settings, goal };
}

export const newSessionId = () => `session-${crypto.randomUUID().slice(0, 12)}`;

export function newSession(
  ownerId: string,
  routine: RoutineRecord,
): SessionRecord {
  const now = Date.now();
  return {
    id: newSessionId(),
    ownerId,
    routineId: routine.id,
    routineTitle: routine.title,
    startedAt: now,
    endedAt: now,
    drills: [],
    pickUp: "",
    updatedAt: now,
  };
}

export const totalMinutes = (routine: RoutineRecord) =>
  routine.drills.reduce((sum, drill) => sum + drill.minutes, 0);
export const sourceKey = (source: DrillSource) =>
  source.kind === "template" ? `template:${source.file}` : `tool:${source.id}`;

/** The tool a drill opens: a built-in template, or the current version of one of yours. */
export async function loadDrillTool(
  source: DrillSource,
  tools: ToolRepository,
): Promise<Tool | null> {
  if (source.kind === "template") return loadTemplate(source.file);
  return (await tools.current(source.id))?.tool ?? null;
}

/** The 10-minute warm-up from the ideas doc: intervals, rhythm, then chord changes. */
export function starterRoutine(ownerId: string): RoutineRecord {
  return newRoutine(ownerId, "10-minute warm-up", [
    newDrill(
      { kind: "template", file: "interval-ear" },
      "Ear Trainer",
      2,
      { hear: "intervals", direction: "up", focus: "all", sound: "piano" },
      "Name each interval before replaying",
    ),
    newDrill(
      { kind: "template", file: "rhythm-reading" },
      "Rhythm Reading",
      3,
      {
        bpm: 70,
        level: "1",
        mode: "practice",
        passage: 1,
        scan: 8,
      },
      "A clean run under 30 ms average",
    ),
    newDrill(
      { kind: "template", file: "chord-play-along" },
      "Chord Play-Along",
      5,
      {
        progression: "C G Am F",
        bpm: 70,
        barsPerChord: 1,
        drums: "pop",
        loop: false,
        loopFrom: 1,
        loopTo: 2,
        loopRepeat: "4",
        rampStep: 0,
        rampTo: 95,
        keys: "off",
        bass: "roots",
        chords: true,
        scale: "none",
      },
      "Change on the downbeat without stopping",
    ),
  ]);
}

/** What a plan item is practiced with: its tool while that still exists, else its template. */
export function planItemSource(
  item: LessonRecord["plan"][number],
  toolExists: (id: string) => boolean,
): DrillSource | null {
  if (item.toolId && toolExists(item.toolId))
    return { kind: "tool", id: item.toolId };
  return item.template ? { kind: "template", file: item.template } : null;
}

/** A routine from a lesson's practice plan: every item that has a tool or a template becomes a drill. */
export function routineFromLesson(
  ownerId: string,
  lesson: LessonRecord,
  toolExists: (id: string) => boolean = () => true,
): RoutineRecord {
  const drills = lesson.plan.flatMap((item) => {
    const source = planItemSource(item, toolExists);
    return source
      ? [
          newDrill(
            source,
            item.title,
            Math.min(DRILL_PLANNED_MAX_MINUTES, item.minutes ?? 5),
            null,
            [item.title, item.details].filter(Boolean).join(". ").slice(0, 300),
          ),
        ]
      : [];
  });
  return {
    ...newRoutine(
      ownerId,
      `Practice: ${lesson.title}`.slice(0, 120),
      drills.slice(0, MAX_DRILLS),
      lesson.id,
    ),
    ...(lesson.videos && { videos: lesson.videos }),
    ...(lesson.playlistIds && { playlistIds: lesson.playlistIds }),
  };
}

/** How many recent sessions of a drill's tool to look at when picking what to review. */
const REVIEW_SESSIONS = 5;

/**
 * What a drill's tool missed most in its recent sessions (from any routine), most often missed
 * first, so the tool can bring those items back.
 */
export function recentMissed(
  sessions: SessionRecord[],
  source: DrillSource,
  limit = 8,
): string[] {
  const key = sourceKey(source);
  const outcomes = [...sessions]
    .sort((a, b) => b.endedAt - a.endedAt)
    // One without a miss counts too: what was missed long ago and right since isn't asked for ever.
    .flatMap((s) =>
      s.drills.filter((d) => sourceKey(d.source) === key && d.result),
    )
    .slice(0, REVIEW_SESSIONS);
  const counts = new Map<string, number>();
  for (const outcome of outcomes)
    for (const item of outcome.result!.missed ?? [])
      counts.set(item, (counts.get(item) ?? 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([item]) => item);
}

/** Skip after this much practice goes on to the next drill; it doesn't make the drill a skipped one. */
export const skipsDrill = (seconds: number) => seconds < 60;

/** A drill's time as it is kept: a skipped one has none, in the recap, the teacher's copy and the calendar alike. */
export function countedTime(
  seconds: number,
  skipped: boolean,
): Pick<DrillOutcome, "seconds" | "skipped"> {
  return skipped || seconds < 1
    ? { seconds: 0, skipped: true }
    : { seconds: Math.round(seconds), skipped: false };
}

/** How much was right, or null for a tool that counts tries (passes, takes) and not right answers. */
export function percentRight(result: SessionResult | null): number | null {
  return result?.attempts && result.correct !== undefined
    ? Math.round((result.correct / result.attempts) * 100)
    : null;
}

/** Suggested "pick up next time" text from what the drills reported. */
export function suggestPickUp(outcomes: DrillOutcome[]): string {
  const missed = outcomes.flatMap((o) =>
    (o.result?.missed ?? []).slice(0, 3).map((item) => `${item} (${o.title})`),
  );
  const skipped = outcomes.filter((o) => o.skipped).map((o) => o.title);
  return [
    missed.length ? `Review: ${missed.slice(0, 6).join(", ")}.` : "",
    skipped.length ? `Skipped: ${skipped.join(", ")}.` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

/**
 * A drill's result when its tool started again (a reload, Back to the drills, Reset): the tool counts from nothing,
 * so what it says now goes with `before`, the result from before that start.
 */
export function joinResults(
  before: SessionResult | undefined,
  now: SessionResult,
): SessionResult {
  if (!before) return now;
  const sum = (key: "attempts" | "correct" | "reps") =>
    before[key] === undefined && now[key] === undefined
      ? {}
      : { [key]: Math.min(1_000_000, (before[key] ?? 0) + (now[key] ?? 0)) };
  const items = (key: "missed" | "correctItems", most: number) => {
    // The newest are kept when there are too many.
    const all = [...new Set([...(now[key] ?? []), ...(before[key] ?? [])])];
    return all.length ? { [key]: all.slice(0, most) } : {};
  };
  const measurements = Object.entries({
    ...now.measurements,
    ...before.measurements,
    ...now.measurements,
  }).slice(0, 10);
  const both = [before.summary, now.summary].filter(Boolean).join("; ");
  const summary = both.length <= 200 ? both : (now.summary ?? before.summary);
  return {
    ...(summary ? { summary } : {}),
    ...sum("attempts"),
    ...sum("correct"),
    ...sum("reps"),
    ...(measurements.length
      ? { measurements: Object.fromEntries(measurements) }
      : {}),
    ...items("missed", 30),
    ...items("correctItems", 60),
  };
}

export const formatSeconds = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
