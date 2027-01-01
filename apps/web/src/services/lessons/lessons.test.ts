import "fake-indexeddb/auto";
import { describe, expect, it, vi } from "vitest";
import type { LessonDigest } from "@practice-lab/protocol";
import {
  IndexedDbLessonRepository,
  applyDigest,
  replacesOwnWork,
  writtenSince,
  applyLessonEdit,
  changeLesson,
  newLesson,
} from "./lessons";
import { moveDeviceLessons } from "../account/move";
import { FirestoreLessonRepository, FirestoreRecords } from "../firestore/firestore";
import { IndexedDbRecords } from "../records";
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

  it("AI notes keep a name the musician gave, and replace only the date's", () => {
    const input = {
      ownerId: "me",
      transcript: "We worked on thirds.",
      lessonDate: "2026-12-30",
    };
    expect(applyDigest(newLesson(input), digest).title).toBe(digest.title);
    const named = newLesson({ ...input, title: "Before the recital" });
    expect(applyDigest(named, digest).title).toBe("Before the recital");
  });

  it("asks before AI notes replace the musician's own, not the pasted text", () => {
    const lesson = newLesson({
      ownerId: "me",
      transcript: "We worked on thirds.",
      lessonDate: "2026-12-30",
    });
    expect(replacesOwnWork(lesson)).toBe(false);
    expect(replacesOwnWork({ ...lesson, notes: "Mine" })).toBe(true);
    expect(replacesOwnWork(applyDigest(lesson, digest))).toBe(true);
  });

  it("knows what was written while the AI was busy, but not a tick or a tool, which stay", () => {
    const asked = applyDigest(
      newLesson({
        ownerId: "me",
        transcript: "We worked on thirds.",
        lessonDate: "2026-12-30",
      }),
      digest,
    );
    const [first, second] = asked.plan as [
      (typeof asked.plan)[0],
      (typeof asked.plan)[0],
    ];
    expect(writtenSince(asked, asked)).toBe(false);
    expect(writtenSince(asked, { ...asked, title: "Other" })).toBe(false);
    expect(
      writtenSince(asked, {
        ...asked,
        plan: [
          { ...first, title: "Renamed", toolId: "t1" },
          { ...second, done: true },
        ],
      }),
    ).toBe(false);
    expect(writtenSince(asked, { ...asked, notes: "Mine" })).toBe(true);
    expect(
      writtenSince(asked, {
        ...asked,
        plan: [first, { ...second, minutes: 15 }],
      }),
    ).toBe(true);
    expect(
      writtenSince(asked, {
        ...asked,
        plan: [...asked.plan, { ...first, id: "added" }],
      }),
    ).toBe(true);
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

    // An old copy still on the device never goes over the account's.
    await account.save({ ...moved!, notes: "Edited in the account" });
    await device.save(lesson);
    await moveDeviceLessons(device, account);
    expect((await account.get(lesson.id))?.notes).toBe("Edited in the account");
    expect(await device.list()).toEqual([]);
  });
});

describe("a lesson open in two places", () => {
  const start = async () => {
    const lessons = repo("g");
    const opened = await lessons.save(
      newLesson({
        ownerId: "g",
        transcript: "x",
        lessonDate: "2026-11-20",
        digest,
      }),
    );
    return { lessons, opened };
  };
  const linkFirst = (lesson: LessonRecord): LessonRecord => ({
    ...lesson,
    plan: lesson.plan.map((item, i) =>
      i === 0 ? { ...item, toolId: "bossa-tool" } : item,
    ),
  });

  it("a check-off keeps the tool another tab linked since this page read the lesson", async () => {
    const { lessons, opened } = await start();
    await changeLesson(lessons, opened, linkFirst);
    const saved = await changeLesson(lessons, opened, (current) => ({
      ...current,
      plan: current.plan.map((item, i) =>
        i === 1 ? { ...item, done: true } : item,
      ),
    }));
    expect(saved.plan.map((p) => [p.toolId, p.done])).toEqual([
      ["bossa-tool", false],
      [null, true],
    ]);
    expect(await lessons.get(opened.id)).toEqual(saved);
  });

  it("a lesson deleted elsewhere stays deleted", async () => {
    const { lessons, opened } = await start();
    await lessons.remove(opened.id);
    await expect(changeLesson(lessons, opened, linkFirst)).rejects.toThrow(
      /no longer available/,
    );
    expect(await lessons.get(opened.id)).toBeNull();
  });

  it("offline, sends only the fields that changed", async () => {
    const { lessons, opened } = await start();
    const update = vi
      .spyOn(lessons, "update")
      .mockRejectedValue(
        Object.assign(new Error("client is offline"), { code: "unavailable" }),
      );
    const patch = vi.spyOn(lessons, "patch").mockResolvedValue();
    const change = (l: LessonRecord) => ({ ...l, notes: "New" });
    expect(await changeLesson(lessons, opened, change)).toMatchObject({
      notes: "New",
      title: opened.title,
    });
    expect(update).toHaveBeenCalledOnce();
    expect(patch).toHaveBeenCalledWith(opened.id, { notes: "New" });
  });

  it("keeps a change on the device when nothing answers, and makes it only once if it arrives after all", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const { lessons, opened } = await start();
      const edit = vi.fn(async (_from: LessonRecord, to: LessonRecord) => to);
      Object.assign(lessons, { edit });
      let n = 0;
      const addItem = (lesson: LessonRecord) => ({
        ...lesson,
        plan: [...lesson.plan, { ...lesson.plan[0]!, id: `new-${++n}` }],
      });
      // The step reached the account; its answer never came.
      vi.spyOn(lessons, "update").mockImplementation((_id, change) => {
        change(opened);
        return new Promise(() => {});
      });
      const landed = changeLesson(lessons, opened, addItem);
      await vi.advanceTimersByTimeAsync(4_000);
      expect((await landed).plan.at(-1)?.id).toBe("new-1");
      expect(n).toBe(1);
      expect(edit).toHaveBeenCalledWith(opened, await landed);

      // It hung before it began: it isn't begun later.
      let begin = (): unknown => undefined;
      vi.spyOn(lessons, "update").mockImplementation((_id, change) => {
        begin = () => change(opened);
        return new Promise(() => {});
      });
      const hung = changeLesson(lessons, opened, addItem);
      await vi.advanceTimersByTimeAsync(4_000);
      expect((await hung).plan.at(-1)?.id).toBe("new-2");
      expect(begin).toThrow("No answer in time.");
    } finally {
      vi.useRealTimers();
    }
  });

  it("Edit saves what was edited and keeps the rest of the plan as it is now", async () => {
    const { opened } = await start();
    const [first, second] = opened.plan;
    const extra = { ...second!, id: "extra", title: "Added elsewhere" };
    const now = {
      ...linkFirst(opened),
      title: "Renamed elsewhere",
      plan: [...linkFirst(opened).plan, extra],
    };
    const mine = { ...second!, id: "mine", title: "Added here" };
    const edited = applyLessonEdit(now, opened, {
      title: opened.title,
      lessonDate: opened.lessonDate,
      notes: "My notes",
      // Renamed the first item, removed the second, added one.
      plan: [{ ...first!, title: "Comping at 90" }, mine],
    });
    expect(edited.title).toBe("Renamed elsewhere");
    expect(edited.notes).toBe("My notes");
    expect(edited.plan.map((p) => [p.title, p.toolId])).toEqual([
      ["Comping at 90", "bossa-tool"],
      ["Added here", null],
      ["Added elsewhere", null],
    ]);
    // An item removed elsewhere stays removed unless it was edited here.
    const shorter = { ...opened, plan: [first!] };
    expect(
      applyLessonEdit(shorter, opened, opened).plan.map((p) => p.id),
    ).toEqual([first!.id]);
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
