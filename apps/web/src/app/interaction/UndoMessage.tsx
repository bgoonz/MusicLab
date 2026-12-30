import { useEffect, useState, useSyncExternalStore } from "react";
import { Button } from "../../ui";
import { classes } from "./classes";
import { Icon } from "../frame/icons";
import { RetryNoticeHost } from "./RetryNotice";
import { t } from "../../i18n";
import {
  UNDO_MS,
  currentUndo,
  dismissUndo,
  subscribeUndo,
  type UndoNote,
} from "./undo";
import styles from "./UndoMessage.module.css";

const c = classes(styles);

/**
 * The one Undo message, at the bottom of the screen: what was removed and an Undo button. It stays about
 * 8 seconds, stays while the pointer or focus is on it, and is read out by screen readers (a polite live
 * region that is always in the page, so the text it receives is announced). Rendered once, in App.tsx,
 * with the retry notice (RetryNotice.tsx) above it.
 */
export function UndoMessage() {
  const note = useSyncExternalStore(subscribeUndo, currentUndo, currentUndo);
  return (
    <div className={c("undo-region")}>
      <RetryNoticeHost />
      <div role="status" aria-live="polite" aria-atomic="true">
        {note && <Message key={note.id} note={note} />}
      </div>
    </div>
  );
}

function Message({ note }: { note: UndoNote }) {
  const [held, setHeld] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (held) return;
    const timer = window.setTimeout(() => dismissUndo(note.id), UNDO_MS);
    return () => window.clearTimeout(timer);
  }, [held, note.id]);

  async function undo() {
    try {
      await note.onUndo?.();
      dismissUndo(note.id);
    } catch {
      setFailed(true);
    }
  }

  return (
    <div
      className={c("undo-message", note.tone === "notice" && "notice")}
      data-testid="undo-message"
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <span className={c("text")} data-testid="undo-text">
        {failed ? t("Couldn't bring it back.") : note.message}
      </span>
      {note.onUndo && !failed && (
        <Button
          size="sm"
          variant="primary"
          data-testid="undo-button"
          onClick={() => void undo()}
        >
          {note.undoLabel ?? t("Undo")}
        </Button>
      )}
      <button
        type="button"
        className={c("close")}
        aria-label={t("Close")}
        data-testid="undo-close"
        onClick={() => dismissUndo(note.id)}
      >
        <Icon name="close" size={16} />
      </button>
    </div>
  );
}
