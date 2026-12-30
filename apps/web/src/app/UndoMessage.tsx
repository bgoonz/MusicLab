import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Button } from "../ui";
import { classes } from "./classes";
import { currentCover, subscribeCover } from "./cover";
import { Icon } from "./icons";
import { RetryNoticeHost } from "./RetryNotice";
import { t } from "../i18n";
import {
  UNDO_MS,
  currentUndo,
  dismissUndo,
  showNotice,
  subscribeUndo,
  undoInTime,
  type UndoNote,
} from "./undo";
import styles from "./UndoMessage.module.css";

const c = classes(styles);

/**
 * The one Undo message, at the bottom of the screen: what was removed and an Undo button. It stays about
 * 8 seconds, stays while the pointer or focus is on it or Undo is at work, and is read out by screen readers (a polite live
 * region that is always in the page, so the text it receives is announced). Rendered once, in App.tsx,
 * with the retry notice (RetryNotice.tsx) above it. While a tool or a video covers the window (cover.ts),
 * the whole region is drawn inside it instead: nothing outside it can be seen then.
 */
export function UndoMessage() {
  const note = useSyncExternalStore(subscribeUndo, currentUndo, currentUndo);
  const cover = useSyncExternalStore(subscribeCover, currentCover, () => null);
  const region = (
    <div className={c("undo-region", cover && "over-cover")}>
      <RetryNoticeHost />
      <div role="status" aria-live="polite" aria-atomic="true">
        {note && <Message key={note.id} note={note} />}
      </div>
    </div>
  );
  return cover ? createPortal(region, cover) : region;
}

function Message({ note }: { note: UndoNote }) {
  const [held, setHeld] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (held || busy) return;
    const timer = window.setTimeout(() => dismissUndo(note.id), UNDO_MS);
    return () => window.clearTimeout(timer);
  }, [held, busy, note.id]);

  async function undo() {
    setBusy(true);
    try {
      const late = () => {
        // The message has gone; a newer one isn't replaced.
        if (!currentUndo()) showNotice(t("Couldn't bring it back."));
      };
      if (await undoInTime(note, late)) dismissUndo(note.id);
    } catch {
      setFailed(true);
      setBusy(false);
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
          disabled={busy}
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
