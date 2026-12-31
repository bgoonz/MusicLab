import { explainActionError } from "../../app/load-state";
import { showNotice, showUndoFirst } from "../../app/interaction/undo-and-retry/undo";
import { t } from "../../i18n";
import { deleteRecording } from "../../services/lessons/recordings";

/** Taken off the list, with the Undo message still showing: on this device until that goes. */
const leaving = new Set<string>();
export const isLeaving = (id: string) => leaving.has(id);

/**
 * A lesson recording goes from the list at once, with Undo. It can be gigabytes and the only copy, so it is
 * erased only when Undo has gone, and is back in the list if the page is closed first. `changed` reads the list again.
 */
export function removeRecording(
  id: string,
  changed: () => void,
  erase = deleteRecording,
) {
  leaving.add(id);
  const listed = () => {
    leaving.delete(id);
    changed();
  };
  changed();
  showUndoFirst({
    message: t("Deleted the recording."),
    onUndo: listed,
    forGood: () =>
      void erase(id).then(listed, (error: unknown) => {
        listed();
        showNotice(
          explainActionError(t("Couldn't delete the recording."), error),
        );
      }),
  });
}
