import {
  LESSON_LIMITS,
  type GenerateUsage,
  type LessonDigest,
} from "@practice-lab/protocol";
import { toDateKey } from "../practice/calendar/calendar";
import { inOneStep, sentOrQueued } from "../firestore/queued-write";
import {
  IndexedDbRecords,
  type EditableRecords,
  type OwnedRecord,
} from "../records";
import type { VideoResources } from "../tools/youtube-library";

/**
 * Lessons the user saved: what they pasted (a transcript or notes), the cleaned-up notes and a
 * practice plan whose items can link to tools. Stored like tools: IndexedDB for the guest,
 * Firestore (users/{uid}/lessons/{id}) when signed in.
 */

export interface PlanItem {
  id: string;
  title: string;
  details: string;
  minutes: number | null;
  /** What a practice tool for this item should do: the prompt for "Build a tool". */
  toolIdea: string;
  /** A built-in template that fits (its file name), if any. */
  template: string | null;
  /** The tool built for this item, once there is one. */
  toolId: string | null;
  done: boolean;
}

export interface LessonRecord extends VideoResources, OwnedRecord {
  title: string;
  /** The day of the lesson, YYYY-MM-DD. */
  lessonDate: string;
  summary: string;
  topics: string[];
  /** Organized notes in light Markdown. */
  notes: string;
  /** What the user pasted, kept so the notes can be redone. */
  transcript: string;
  plan: PlanItem[];
  /** Whether the notes were written by AI from the transcript. */
  cleaned: boolean;
  usage: GenerateUsage | null;
  createdAt: number;
}

export interface LessonRepository extends EditableRecords<LessonRecord> {
  /** The owner's lessons, newest lesson date first. */
  list(): Promise<LessonRecord[]>;
  get(id: string): Promise<LessonRecord | null>;
  /** Create or replace a lesson; sets updatedAt. */
  save(lesson: LessonRecord): Promise<LessonRecord>;
  remove(id: string): Promise<void>;
  /** Keeps what changed until it can be laid over the lesson as it is by then (lesson-edits.ts); gives the lesson. */
  edit?(known: LessonRecord, next: LessonRecord): Promise<LessonRecord>;
}

const same = (a: unknown, b: unknown) =>
  JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/**
 * Change a saved lesson: on top of what is stored now, not `known` (the copy this page read), so a
 * change from another tab or device stays and a lesson deleted there isn't brought back. Offline
 * there's nothing newer to read: an account keeps the change on this device and lays it over the lesson once connected.
 */
export async function changeLesson(
  lessons: LessonRepository,
  known: LessonRecord,
  change: (lesson: LessonRecord) => LessonRecord,
): Promise<LessonRecord> {
  // What the step made of the lesson, should no answer come to it: it can have arrived all the same.
  let made: { from: LessonRecord; to: LessonRecord } | undefined;
  const step = (apply: (lesson: LessonRecord) => LessonRecord) =>
    lessons.update(known.id, apply);
  if (globalThis.navigator?.onLine !== false)
    try {
      // Only where the change can be kept on this device instead.
      if (!lessons.edit) return await step(change);
      return await inOneStep(step, (lesson) => {
        made = { from: lesson, to: change(lesson) };
        return made.to;
      });
    } catch (error) {
      const code = (error as { code?: unknown } | null)?.code;
      // One made offline can still be on its way to the account, which then doesn't know it.
      const onItsWay =
        code === undefined &&
        lessons.edit &&
        (await lessons.get(known.id).catch(() => null));
      if (code !== "unavailable" && !onItsWay) throw error;
    }
  if (made && lessons.edit) return lessons.edit(made.from, made.to);
  const next = change(known);
  if (lessons.edit) return lessons.edit(known, next);
  const fields = Object.fromEntries(
    Object.entries(next).filter(
      ([key, value]) => !same(value, known[key as keyof LessonRecord]),
    ),
  );
  await sentOrQueued(lessons.patch(known.id, fields));
  return { ...next, updatedAt: Date.now() };
}

/** What Edit on a lesson's page changes. */
export type LessonEdit = Pick<
  LessonRecord,
  "title" | "lessonDate" | "notes" | "plan"
>;

/**
 * An edit laid over the lesson as it is now. `opened` is the lesson when Edit was pressed: only what
 * differs from it was edited here, so the rest (a tool linked to an item meanwhile) stays as it is.
 */
export function applyLessonEdit(
  current: LessonRecord,
  opened: LessonRecord,
  edited: LessonEdit,
): LessonRecord {
  const before = new Map(opened.plan.map((item) => [item.id, item]));
  const now = new Map(current.plan.map((item) => [item.id, item]));
  const plan = edited.plan.flatMap((item) => {
    const was = before.get(item.id);
    const live = now.get(item.id);
    if (!was) return [item]; // Added in this edit.
    if (!live) return same(item, was) ? [] : [item]; // Removed elsewhere.
    const changed = Object.entries(item).filter(
      ([key, value]) => !same(value, was[key as keyof PlanItem]),
    );
    return [{ ...live, ...Object.fromEntries(changed) }];
  });
  const mine = new Set(plan.map((item) => item.id));
  const elsewhere = current.plan.filter(
    (item) => !before.has(item.id) && !mine.has(item.id),
  );
  return {
    ...current,
    ...(edited.title !== opened.title ? { title: edited.title } : {}),
    ...(edited.lessonDate !== opened.lessonDate
      ? { lessonDate: edited.lessonDate }
      : {}),
    ...(edited.notes !== opened.notes ? { notes: edited.notes } : {}),
    plan: [...plan, ...elsewhere].slice(0, LESSON_LIMITS.planItems),
  };
}

export const newLessonId = () => `lesson-${crypto.randomUUID().slice(0, 12)}`;
export const newPlanItemId = () => crypto.randomUUID().slice(0, 8);

/** Today in the user's time zone, as YYYY-MM-DD. */
export function today(): string {
  return toDateKey(new Date());
}

export function sortLessons(lessons: LessonRecord[]): LessonRecord[] {
  return [...lessons].sort(
    (a, b) =>
      b.lessonDate.localeCompare(a.lessonDate) || b.createdAt - a.createdAt,
  );
}

/** A plan item from the AI's suggestion. */
export function planItemFrom(
  suggestion: LessonDigest["plan"][number],
): PlanItem {
  return { id: newPlanItemId(), ...suggestion, toolId: null, done: false };
}

/** Notes for a lesson saved without AI: what was pasted, cut to fit (the full text stays as the transcript). */
function rawNotes(transcript: string) {
  const text = transcript.trim();
  const note = "\n\n(The rest is in the original transcript below.)";
  return text.length <= LESSON_LIMITS.notes
    ? text
    : `${text.slice(0, LESSON_LIMITS.notes - note.length)}${note}`;
}

/** A new lesson from what the user pasted, cleaned up by AI when a digest is given. */
export function newLesson(input: {
  ownerId: string;
  transcript: string;
  lessonDate: string;
  title?: string;
  digest?: LessonDigest;
  usage?: GenerateUsage;
}): LessonRecord {
  const now = Date.now();
  const { digest } = input;
  return {
    id: newLessonId(),
    ownerId: input.ownerId,
    title:
      input.title?.trim() || digest?.title || `Lesson on ${input.lessonDate}`,
    lessonDate: input.lessonDate,
    summary: digest?.summary ?? "",
    topics: digest?.topics ?? [],
    notes: digest?.notes ?? rawNotes(input.transcript),
    transcript: input.transcript.trim(),
    plan: digest?.plan.map(planItemFrom) ?? [],
    cleaned: Boolean(digest),
    usage: input.usage ?? null,
    createdAt: now,
    updatedAt: now,
  };
}

/** Whether AI notes would replace something the musician wrote: other notes than what was pasted, or plan items. */
export function replacesOwnWork(lesson: LessonRecord): boolean {
  return (
    lesson.cleaned ||
    lesson.notes.trim() !== rawNotes(lesson.transcript).trim() ||
    lesson.plan.some((item) => !item.toolId && !item.done)
  );
}

const WRITTEN = [
  "title",
  "details",
  "minutes",
  "toolIdea",
  "template",
] as const satisfies readonly (keyof PlanItem)[];

/**
 * Whether the lesson has notes or plan items that weren't there when a digest was `asked` for (written while it ran,
 * here or on another device): saving that digest would replace them.
 */
export function writtenSince(
  asked: LessonRecord,
  current: LessonRecord,
): boolean {
  const before = new Map(asked.plan.map((item) => [item.id, item]));
  return (
    current.notes !== asked.notes ||
    current.plan.some((item) => {
      const was = before.get(item.id);
      return (
        !item.toolId &&
        !item.done &&
        (!was || WRITTEN.some((key) => item[key] !== was[key]))
      );
    })
  );
}

/** The title a lesson gets when nobody named it: only that one gives way to the AI's. */
const UNNAMED = /^Lesson on \d{4}-\d{2}-\d{2}$/;

/** Replace a lesson's notes and plan with a fresh digest, keeping its name and the plan items that already have tools or are done. */
export function applyDigest(
  lesson: LessonRecord,
  digest: LessonDigest,
  usage?: GenerateUsage,
): LessonRecord {
  const kept = lesson.plan.filter((item) => item.toolId || item.done);
  const keptTitles = new Set(kept.map((item) => item.title.toLowerCase()));
  return {
    ...lesson,
    title: UNNAMED.test(lesson.title) ? digest.title : lesson.title,
    summary: digest.summary,
    topics: digest.topics,
    notes: digest.notes,
    plan: [
      ...kept,
      ...digest.plan
        .filter((s) => !keptTitles.has(s.title.toLowerCase()))
        .map(planItemFrom),
    ].slice(0, LESSON_LIMITS.planItems),
    cleaned: true,
    usage: usage ?? null,
  };
}

/**
 * The guest's lessons: the generic record store, in the same IndexedDB database
 * ("practice-lab-lessons", store "lessons") lessons have always used. Only the order is particular.
 */
export class IndexedDbLessonRepository
  extends IndexedDbRecords<LessonRecord>
  implements LessonRepository
{
  constructor(ownerId: string, name = "practice-lab-lessons") {
    super(ownerId, "lessons", name);
  }

  override async list() {
    return sortLessons(await super.list());
  }
}
