import { currentUndo, dismissUndo, showUndo, subscribeUndo } from "../../app/interaction/undo-and-retry/undo";
import { t } from "../../i18n";
import type { LooperAside, LooperHost } from "./looper";

/**
 * The Undo message for what a tool cleared or deleted in the loop (LooperHost's onAside). The layers are
 * kept only as long as the message shows: pressed, closed, timed out or replaced by another, their sound is
 * let go. It goes by itself once the loop has changed so that they can't come back.
 */
export function offerLooperUndo(
  host: () => Pick<LooperHost, "restoreAside" | "releaseAside"> | null,
): (aside: LooperAside | null) => void {
  let shown: number | undefined;
  return (aside) => {
    if (shown !== undefined) dismissUndo(shown);
    if (!aside) return;
    const id = showUndo({
      message:
        aside.layer === null
          ? t("The loop was cleared.")
          : t("Layer {number} was deleted.", { number: aside.layer }),
      onUndo: () => {
        if (!host()?.restoreAside(aside))
          throw new Error("The loop has changed since.");
      },
    });
    shown = id;
    const stop = subscribeUndo(() => {
      if (currentUndo()?.id === id) return;
      stop();
      if (shown === id) shown = undefined;
      host()?.releaseAside(aside);
    });
  };
}
