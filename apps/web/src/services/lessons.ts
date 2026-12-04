import { LESSON_LIMITS, type GenerateUsage, type LessonDigest } from "@practice-lab/protocol";
import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { LessonVideo } from "./youtube-library";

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

export interface LessonRecord {
  id: string;
  ownerId: string;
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
  /** YouTube links saved with the lesson. Older lessons may omit this field. */
  videos?: LessonVideo[];
  /** Whether the notes were written by AI from the transcript. */
  cleaned: boolean;
  usage: GenerateUsage | null;
  createdAt: number;
  updatedAt: number;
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
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

export function sortLessons(lessons: LessonRecord[]): LessonRecord[] {
  return [...lessons].sort((a, b) => b.lessonDate.localeCompare(a.lessonDate) || b.createdAt - a.createdAt);
}

/** A plan item from the AI's suggestion. */
export function planItemFrom(suggestion: LessonDigest["plan"][number]): PlanItem {
  return { id: newPlanItemId(), ...suggestion, toolId: null, done: false };
}

/** Notes for a lesson saved without AI: what was pasted, cut to fit (the full text stays as the transcript). */
function rawNotes(transcript: string) {
  const text = transcript.trim();
  const note = "\n\n(The rest is in the original transcript below.)";
  return text.length <= LESSON_LIMITS.notes ? text : `${text.slice(0, LESSON_LIMITS.notes - note.length)}${note}`;
}

/** A new lesson from what the user pasted, cleaned up by AI when a digest is given. */
export function newLesson(input: { ownerId: string; transcript: string; lessonDate: string; title?: string; digest?: LessonDigest; usage?: GenerateUsage }): LessonRecord {
  const now = Date.now();
  const { digest } = input;
  return {
    id: newLessonId(),
    ownerId: input.ownerId,
    title: input.title?.trim() || digest?.title || `Lesson on ${input.lessonDate}`,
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
export function applyDigest(lesson: LessonRecord, digest: LessonDigest, usage?: GenerateUsage): LessonRecord {
  const kept = lesson.plan.filter((item) => item.toolId || item.done);
  const keptTitles = new Set(kept.map((item) => item.title.toLowerCase()));
  return {
    ...lesson,
    title: lesson.cleaned ? lesson.title : digest.title,
    summary: digest.summary,
    topics: digest.topics,
    notes: digest.notes,
    plan: [...kept, ...digest.plan.filter((s) => !keptTitles.has(s.title.toLowerCase())).map(planItemFrom)].slice(0, LESSON_LIMITS.planItems),
    cleaned: true,
    usage: usage ?? null,
  };
}

interface Schema extends DBSchema {
  lessons: { key: string; value: LessonRecord; indexes: { byOwner: string } };
}

export class IndexedDbLessonRepository implements LessonRepository {
  #db: Promise<IDBPDatabase<Schema>>;

  constructor(private readonly ownerId: string, name = "practice-lab-lessons") {
    this.#db = openDB<Schema>(name, 1, {
      upgrade(db) {
        db.createObjectStore("lessons", { keyPath: "id" }).createIndex("byOwner", "ownerId");
      },
    });
  }

  async list() {
    return sortLessons(await (await this.#db).getAllFromIndex("lessons", "byOwner", this.ownerId));
  }

  async get(id: string) {
    const lesson = await (await this.#db).get("lessons", id);
    return lesson && lesson.ownerId === this.ownerId ? lesson : null;
  }

  async save(lesson: LessonRecord) {
    const saved = { ...lesson, ownerId: this.ownerId, updatedAt: Date.now() };
    await (await this.#db).put("lessons", saved);
    return saved;
  }

  async remove(id: string) {
    if (await this.get(id)) await (await this.#db).delete("lessons", id);
  }
}
