import { newLesson, type LessonRecord } from "../../services/lessons/lessons";

/**
 * A lesson saved from this room before everything was said (saved partway, or left and rejoined), now
 * with the whole transcript; null when it has it all. Notes that are only the transcript grow with it;
 * notes the AI or the musician wrote stay (the lesson's page can write them again from the transcript).
 */
export function withWholeTranscript(
  lesson: LessonRecord,
  text: string,
): LessonRecord | null {
  const transcript = text.trim();
  if (transcript.length <= lesson.transcript.length) return null;
  const plainNotes = (words: string) =>
    newLesson({ ownerId: "", transcript: words, lessonDate: "" }).notes;
  return {
    ...lesson,
    transcript,
    notes:
      !lesson.cleaned && lesson.notes === plainNotes(lesson.transcript)
        ? plainNotes(transcript)
        : lesson.notes,
  };
}

/**
 * The lesson a room is saved as, the same from every device, so a second one opens it instead of saving a copy.
 */
export const lessonIdForRoom = (roomId: string) => `lesson-live-${roomId}`;

/**
 * Whether the ended lesson's transcript should be saved to Lessons as it is now (LiveRoomPage).
 * Once true, the page marks the auto-save done. Not while another save runs ("Save with AI"):
 * save() would return early, and if that AI save then failed the transcript was never saved.
 */
export function shouldAutoSave(state: {
  ended: boolean;
  saving: boolean;
  /**
   * Whether this person was in the call in this browser. Opened anywhere else later, it was saved there (or
   * deleted since, and stays deleted).
   */
  here: boolean;
  done: boolean;
  lessonId: string | null;
  text: string;
}): boolean {
  return (
    state.ended &&
    state.here &&
    !state.saving &&
    !state.done &&
    !state.lessonId &&
    Boolean(state.text.trim())
  );
}
