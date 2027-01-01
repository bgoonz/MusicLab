import { expect, it, vi } from "vitest";
import { linkPlanItem } from "./lesson-link";
import type { LessonRecord, LessonRepository } from "./lessons";

const lesson = {
  id: "l1",
  plan: [
    { id: "i1", title: "Drone" },
    { id: "i2", title: "Scales" },
  ],
} as unknown as LessonRecord;
const link = { lessonId: "l1", itemId: "i2", lessonTitle: "Tuesday" };

const repository = (found: LessonRecord | null) => {
  let now = found;
  const update = vi.fn(
    async (_id: string, change: (l: LessonRecord) => LessonRecord) =>
      (now = change(now!)),
  );
  return {
    update,
    lessons: { get: async () => now, update } as unknown as LessonRepository,
    plan: () => now?.plan,
  };
};

it("points the step it was built for at the tool", async () => {
  const { lessons, plan } = repository(lesson);
  expect(await linkPlanItem(lessons, link, "t1")).toBe(true);
  expect(plan()).toEqual([
    { id: "i1", title: "Drone" },
    { id: "i2", title: "Scales", toolId: "t1" },
  ]);
});

it("changes nothing when the lesson or its step is gone", async () => {
  for (const found of [null, { ...lesson, plan: lesson.plan.slice(0, 1) }]) {
    const { lessons, update } = repository(found);
    expect(await linkPlanItem(lessons, link, "t1")).toBe(false);
    expect(update).not.toHaveBeenCalled();
  }
});
