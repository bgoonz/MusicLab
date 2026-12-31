import { useRef, useState } from "react";
import { plainMessage } from "../app/load-state";
import { useServices } from "../app/services";
import type { LessonLink } from "../lessons/LessonPage";
import { changeLesson } from "../services/lessons/lessons";

/**
 * Building for a lesson's plan item: the first tool built is linked to that item. The link stays
 * pending until it works; `failure` says why it didn't, with the tool to try again with.
 */
export function useLessonLink(lessonLink: LessonLink | null) {
  const { lessons } = useServices();
  const pending = useRef(lessonLink !== null);
  const [failure, setFailure] = useState<{
    toolId: string;
    message: string;
  } | null>(null);

  /** Point the plan item at a tool. True when it was linked just now. */
  async function link(toolId: string) {
    if (!lessonLink || !pending.current) return false;
    try {
      const lesson = await lessons.get(lessonLink.lessonId);
      if (
        !lesson ||
        !lesson.plan.some((item) => item.id === lessonLink.itemId)
      ) {
        pending.current = false; // the lesson or item is gone: nothing to link
        return false;
      }
      await changeLesson(lessons, lesson, (current) => ({
        ...current,
        plan: current.plan.map((item) =>
          item.id === lessonLink.itemId ? { ...item, toolId } : item,
        ),
      }));
      pending.current = false;
      setFailure(null);
      return true;
    } catch (error) {
      setFailure({ toolId, message: plainMessage(error) });
      return false;
    }
  }

  return { failure, link };
}
