import { useEffect, useRef, useState, type RefObject } from "react";
import type { LessonRecord } from "../services/lessons/lessons";

/** An open edit of a lesson: what is written, and the lesson when Edit was pressed. */
export interface LessonDraft {
  lessonId: string;
  draft: LessonRecord;
  opened: LessonRecord | null;
}

/**
 * The edit open on a lesson's page. Signing in there starts the page again for the account: `kept`, which outlives
 * that, hands over what a guest was writing, so it is still there once the lesson is moved to the account.
 */
export function useLessonDraft(
  kept: RefObject<LessonDraft | null>,
  lessonId: string,
  isGuest: boolean,
) {
  const [before] = useState(() =>
    kept.current?.lessonId === lessonId ? kept.current : null,
  );
  const [draft, setDraft] = useState<LessonRecord | null>(
    before?.draft ?? null,
  );
  /** The lesson when Edit was pressed: what the draft is compared with when it's saved. */
  const opened = useRef<LessonRecord | null>(before?.opened ?? null);
  useEffect(() => {
    // Only a guest's: one account's words are never handed to another.
    kept.current =
      isGuest && draft ? { lessonId, draft, opened: opened.current } : null;
  }, [kept, lessonId, isGuest, draft]);
  return { draft, setDraft, opened };
}
