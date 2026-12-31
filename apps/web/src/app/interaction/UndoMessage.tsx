import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { Button } from "../../ui";
import { classes } from "./classes";
import { currentCover, subscribeCover } from "./cover";
import { Icon } from "../frame/icons";
import { RetryNoticeHost } from "./RetryNotice";
import { t } from "../../i18n";
import {
  UNDO_MS,
  currentUndo,
  dismissUndo,
  showUndo,
  subscribeUndo,
  undoInTime,
  type UndoNote,
} from "./undo";
import styles from "./UndoMessage.module.css";

const c = classes(styles);

/** Whether the last thing pressed was a key: only then does the focus follow a message (it holds it open). */
let byKeyboard = false;
const nowhere = () =>
  !document.activeElement || document.activeElement === document.body;

/**
 * The one Undo message, at the bottom of the screen: what was removed and an Undo button. It stays about
 * 8 seconds, stays while the pointer or focus is on it or Undo is at work, and is read out by screen readers (a polite live
 * region that is always in the page, so the text it receives is announced). Rendered once, in App.tsx,
 * with the retry notice (RetryNotice.tsx) above it. While a tool, a video or a dialog covers the window (cover.ts),
 * the whole region is drawn inside it instead: nothing outside it can be seen then.
 */
export function UndoMessage() {
  const note = useSyncExternalStore(subscribeUndo, currentUndo, currentUndo);
  const cover = useSyncExternalStore(subscribeCover, currentCover, () => null);
  useEffect(() => {
    const key = () => void (byKeyboard = true);
    const pointer = () => void (byKeyboard = false);
    window.addEventListener("keydown", key, true);
    window.addEventListener("pointerdown", pointer, true);
    return () => {
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("pointerdown", pointer, true);
    };
  }, []);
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

  // What was removed took the keyboard's place on the page with it: Undo is next, and then the page again.
  const box = useRef<HTMLDivElement>(null);
  // A layout effect: it cleans up while the message, and the focus in it, are still on the page.
  useLayoutEffect(() => {
    const message = box.current;
    const timer = window.setTimeout(() => {
      if (byKeyboard && nowhere())
        message?.querySelector<HTMLElement>("button")?.focus();
    }, 50);
    return () => {
      window.clearTimeout(timer);
      if (!byKeyboard || !message?.contains(document.activeElement)) return;
      window.setTimeout(() => {
        const main = document.querySelector<HTMLElement>("main");
        if (!main || !nowhere()) return;
        if (!main.hasAttribute("tabindex")) main.tabIndex = -1;
        main.focus({ preventScroll: true });
      }, 50);
    };
  }, []);

  async function undo() {
    setBusy(true);
    setFailed(false);
    try {
      const late = () => {
        // The message has gone; a newer one isn't replaced.
        if (!currentUndo() && note.onUndo)
          showUndo({
            message: t("Couldn't bring it back."),
            onUndo: note.onUndo,
            undoLabel: t("Try again"),
          });
      };
      if (await undoInTime(note, late)) dismissUndo(note.id);
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <div
      ref={box}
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
      {note.onUndo && (
        <Button
          size="sm"
          variant="primary"
          data-testid="undo-button"
          disabled={busy}
          onClick={() => void undo()}
        >
          {failed ? t("Try again") : (note.undoLabel ?? t("Undo"))}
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
