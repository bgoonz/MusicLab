import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import type { LessonDigest } from "@practice-lab/protocol";
import { IndexedDbLessonRepository, applyDigest, newLesson } from "./lessons";
import { moveDeviceLessons } from "./move";
import { FirestoreLessonRepository, FirestoreRecords } from "./firestore";
import { IndexedDbRecords } from "./records";
import type { LessonRecord } from "./lessons";

const digest: LessonDigest = {
  title: "Bossa comping",
  summary: "Comping patterns.",
  topics: ["bossa nova"],
  notes: "## Pattern\n- Thumb on 1 and 3",
  plan: [
    {
      title: "Comping at 80 BPM",
      details: "",
      minutes: 10,
      toolIdea: "A bossa play-along",
      template: "chord-play-along",
    },
    {
      title: "Listen to Getz/Gilberto",
      details: "",
      minutes: null,
      toolIdea: "",
      template: null,
    },
  ],
};

let n = 0;
const repo = (owner: string) =>
  new IndexedDbLessonRepository(owner, `lessons-${++n}`);

describe("lessons", () => {
  it("builds a lesson from a digest, or from raw notes without one", () => {
    const cleaned = newLesson({
      ownerId: "g",
      transcript: " um so the thumb ",
      lessonDate: "2026-11-20",
      digest,
    });
    expect(cleaned).toMatchObject({
      title: "Bossa comping",
      cleaned: true,
      transcript: "um so the thumb",
      notes: digest.notes,
    });
    expect(cleaned.plan[0]).toMatchObject({
      title: "Comping at 80 BPM",
      toolId: null,
      done: false,
      template: "chord-play-along",
    });
    const raw = newLesson({
      ownerId: "g",
      transcript: "My notes",
      lessonDate: "2026-11-21",
    });
    expect(raw).toMatchObject({
      title: "Lesson on 2026-11-21",
      notes: "My notes",
      cleaned: false,
      plan: [],
    });
  });

  it("keeps plan items with tools or marked done when redoing the notes", () => {
    const lesson = newLesson({
      ownerId: "g",
      transcript: "x",
      lessonDate: "2026-11-20",
      digest,
    });
    lesson.plan[0]!.toolId = "bossa-tool";
    lesson.plan.push({ ...lesson.plan[1]!, id: "z", title: "Old item" });
    const redone = applyDigest(lesson, { ...digest, notes: "## New" });
    expect(redone.notes).toBe("## New");
    expect(redone.plan.map((p) => p.title)).toEqual([
      "Comping at 80 BPM",
      "Listen to Getz/Gilberto",
    ]);
    expect(redone.plan[0]!.toolId).toBe("bossa-tool");
  });

  it("saves per owner, newest lesson first", async () => {
    const mine = repo("a");
    await mine.save(
      newLesson({ ownerId: "a", transcript: "old", lessonDate: "2026-10-01" }),
    );
    const recent = await mine.save(
      newLesson({ ownerId: "a", transcript: "new", lessonDate: "2026-11-01" }),
    );
    expect((await mine.list()).map((l) => l.transcript)).toEqual([
      "new",
      "old",
    ]);
    await mine.remove(recent.id);
    expect(await mine.get(recent.id)).toBeNull();
  });

  it("moves device lessons into the account, following renamed tools", async () => {
    const device = repo("guest");
    const account = repo("uid");
    const lesson = newLesson({
      ownerId: "guest",
      transcript: "x",
      lessonDate: "2026-11-20",
      digest,
    });
    lesson.plan[0]!.toolId = "drill";
    await device.save(lesson);
    expect(
      await moveDeviceLessons(
        device,
        account,
        new Map([["drill", "drill-abc123"]]),
      ),
    ).toBe(1);
    const moved = await account.get(lesson.id);
    expect(moved).toMatchObject({ ownerId: "uid" });
    expect(moved?.plan[0]?.toolId).toBe("drill-abc123");
    expect(await device.list()).toEqual([]);
  });
});

describe("lessons on the generic record store", () => {
  it("keeps the database, store and index guest lessons have always used", async () => {
    // A guest's lessons from before the change (written straight to "practice-lab-lessons" / "lessons")
    // must still be there: write through the generic store at that address, read through the lessons one.
    const older = new IndexedDbRecords<LessonRecord>(
      "guest-a",
      "lessons",
      "practice-lab-lessons",
    );
    const a = newLesson({
      ownerId: "guest-a",
      transcript: "a",
      lessonDate: "2026-11-01",
    });
    const b = newLesson({
      ownerId: "guest-a",
      transcript: "b",
      lessonDate: "2026-11-09",
    });
    await older.save(a);
    await older.save(b);
    await new IndexedDbRecords<LessonRecord>(
      "guest-b",
      "lessons",
      "practice-lab-lessons",
    ).save(
      newLesson({
        ownerId: "guest-b",
        transcript: "c",
        lessonDate: "2026-11-05",
      }),
    );
    const lessons = new IndexedDbLessonRepository("guest-a");
    expect((await lessons.list()).map((l) => l.id)).toEqual([b.id, a.id]);
    expect(await lessons.get(a.id)).toMatchObject({
      id: a.id,
      ownerId: "guest-a",
    });
    const before = Date.now();
    const saved = await lessons.save({
      ...a,
      ownerId: "someone-else",
      updatedAt: 0,
    });
    expect(saved.ownerId).toBe("guest-a");
    expect(saved.updatedAt).toBeGreaterThanOrEqual(before);
    await lessons.remove(b.id);
    expect((await older.list()).map((l) => l.id)).toEqual([a.id]);
  });

  it("keeps the account's lessons at users/{uid}/lessons", () => {
    const repo = new FirestoreLessonRepository({} as never, "uid-1");
    expect(repo).toBeInstanceOf(FirestoreRecords);
    expect(repo as unknown as { name: string; uid: string }).toMatchObject({
      name: "lessons",
      uid: "uid-1",
    });
  });
});
