/**
 * Whether the ended lesson's transcript should be saved to Lessons as it is now (LiveRoomPage).
 * Once true, the page marks the auto-save done. Not while another save runs ("Save with AI"):
 * save() would return early, and if that AI save then failed the transcript was never saved.
 */
export function shouldAutoSave(state: {
  ended: boolean;
  saving: boolean;
  done: boolean;
  lessonId: string | null;
  text: string;
}): boolean {
  return (
    state.ended &&
    !state.saving &&
    !state.done &&
    !state.lessonId &&
    Boolean(state.text.trim())
  );
}
