import { useRef, useState } from "react";
import { plainMessage } from "../app/load-state";
import { useServices } from "../app/services";
import { linkPlanItem, type LessonLink } from "../services/lessons/lesson-link";

/**
 * Building for a step of a lesson's plan (`handed` over by the lesson): the first tool built is linked to it.
 * The build carries the link, so one collected after a reload, or carried on after paying, is linked as well.
 */
export function useLessonLink(handed: LessonLink | null) {
  const { lessons } = useServices();
  /** What the next new tool is for: nothing once one was linked. */
  const next = useRef(handed);
  const [building, setBuilding] = useState(handed);
  const [failure, setFailure] = useState<{
    toolId: string;
    link: LessonLink;
    message: string;
  } | null>(null);

  /** Point the plan item at a tool. True when it was linked just now. */
  async function link(toolId: string, to: LessonLink) {
    setBuilding(to);
    try {
      const linked = await linkPlanItem(lessons, to, toolId);
      if (next.current?.itemId === to.itemId) next.current = null;
      setFailure(null);
      return linked;
    } catch (error) {
      setFailure({ toolId, link: to, message: plainMessage(error) });
      return false;
    }
  }

  return { building, failure, link, next: () => next.current ?? undefined };
}
