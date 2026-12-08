import {
  LESSON_LIMITS,
  type GenerateUsage,
  type LessonDigest,
} from "@practice-lab/protocol";
import { toDateKey } from "./calendar";
import { IndexedDbRecords, type OwnedRecord } from "./records";
import type { VideoResources } from "./youtube-library";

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

export interface LessonRepository {
  /** The owner's lessons, newest lesson date first. */
  list(): Promise<LessonRecord[]>;
  get(id: string): Promise<LessonRecord | null>;
  /** Create or replace a lesson; sets updatedAt. */
  save(lesson: LessonRecord): Promise<LessonRecord>;
  remove(id: string): Promise<void>;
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

/** Replace a lesson's notes and plan with a fresh digest, keeping plan items that already have tools or are done. */
export function applyDigest(
  lesson: LessonRecord,
  digest: LessonDigest,
  usage?: GenerateUsage,
): LessonRecord {
  const kept = lesson.plan.filter((item) => item.toolId || item.done);
  const keptTitles = new Set(kept.map((item) => item.title.toLowerCase()));
  return {
    ...lesson,
    title: lesson.cleaned ? lesson.title : digest.title,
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
