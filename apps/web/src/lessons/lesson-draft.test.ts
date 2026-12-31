import { expect, it, vi } from "vitest";
import { newLesson, type LessonRecord } from "../services/lessons/lessons";
import { mount } from "../testing/mini-react";
import { useLessonDraft, type LessonDraft } from "./lesson-draft";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../testing/mini-react")).hooks,
}));

const lesson = newLesson({
  ownerId: "guest",
  transcript: "Slowly.",
  lessonDate: "2026-12-30",
});
const page = (
  kept: { current: LessonDraft | null },
  id: string,
  isGuest: boolean,
) => mount(() => useLessonDraft(kept, id, isGuest));
const write = (on: ReturnType<typeof page>, draft: LessonRecord | null) => {
  on.result.opened.current = lesson;
  on.result.setDraft(draft);
  return on.settle();
};

it("an edit begun signed out is still open after signing in", async () => {
  const kept = { current: null };
  await write(page(kept, "l1", true), { ...lesson, notes: "Use more bow" });
  const account = page(kept, "l1", false);
  expect(account.result.draft?.notes).toBe("Use more bow");
  expect(account.result.opened.current).toBe(lesson);
  // Handed over once.
  expect(page(kept, "l1", false).result.draft).toBeNull();
});

it("isn't opened on another lesson, once it is saved, or for another account", async () => {
  const kept = { current: null };
  await write(page(kept, "l1", true), lesson);
  expect(page(kept, "l2", true).result.draft).toBeNull();
  expect(page(kept, "l1", true).result.draft).toBeNull();
  const saved = page(kept, "l1", true);
  await write(saved, lesson);
  await write(saved, null);
  expect(page(kept, "l1", false).result.draft).toBeNull();
  await write(page(kept, "l1", false), lesson);
  expect(page(kept, "l1", true).result.draft).toBeNull();
});
