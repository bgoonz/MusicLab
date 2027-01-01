import { changeLesson, type LessonRepository } from "./lessons";

/** The step of a lesson's plan a tool is built for. A build carries it along, so it outlives the page. */
export interface LessonLink {
  lessonId: string;
  itemId: string;
  lessonTitle: string;
}

/** Point the plan's step at a tool. False when the lesson or the step is gone: there is nothing to link. */
export async function linkPlanItem(
  lessons: LessonRepository,
  { lessonId, itemId }: LessonLink,
  toolId: string,
): Promise<boolean> {
  const lesson = await lessons.get(lessonId);
  if (!lesson?.plan.some((item) => item.id === itemId)) return false;
  await changeLesson(lessons, lesson, (current) => ({
    ...current,
    plan: current.plan.map((item) =>
      item.id === itemId ? { ...item, toolId } : item,
    ),
  }));
  return true;
}
