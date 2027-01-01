import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { Button, Notice, TryAgain, useWhenBackOnline } from "../../../ui";
import { t } from "../../../i18n";
import { classes } from "../classes";
import { Icon } from "../../frame/icons";
import {
  currentRetries,
  notesToShow,
  raiseRetry,
  subscribeRetries,
} from "./retry-notice";
import styles from "./RetryNotice.module.css";

const c = classes(styles);

/**
 * The one way to say that something failed and can be tried again (docs/retries.md). Put it where the
 * missing thing would be: while it is there, one small notice floats at the bottom of the screen, over
 * the page, so nothing moves. It goes when the thing loads, or the person leaves. Closed by the person,
 * it becomes a line in the page instead (`whenClosed`), so the way to try again is never lost.
 *
 * Reads are also tried again when the connection returns; `reads={false}` is for a press that does more.
 */
export function RetryNotice({
  message,
  detail,
  onRetry,
  reads = true,
  extra,
  whenClosed,
  testId = "load-failed",
}: {
  message: string;
  detail?: string;
  onRetry: () => void;
  reads?: boolean;
  extra?: ReactNode;
  /** In its place once closed; a line with the same words and button when left out. */
  whenClosed?: ReactNode;
  testId?: string;
}) {
  const [closed, setClosed] = useState(false);
  const latest = useRef({ onRetry, extra });
  latest.current = { onRetry, extra };
  useWhenBackOnline(reads, onRetry);
  useEffect(() => {
    if (closed) return;
    return raiseRetry({
      message,
      detail,
      reads,
      testId,
      extra: latest.current.extra,
      retry: () => latest.current.onRetry(),
      close: () => setClosed(true),
    });
  }, [closed, message, detail, reads, testId]);
  if (!closed) return null;
  if (whenClosed !== undefined) return whenClosed;
  return (
    <Notice
      tone="warn"
      data-testid={testId}
      action={
        <span className="row">
          {/* The connection's return is already listened for above. */}
          <TryAgain
            size="sm"
            reads={false}
            data-testid="load-retry"
            onRetry={onRetry}
          />
          {extra}
        </span>
      }
    >
      {message} {detail}
    </Notice>
  );
}

/**
 * Draws the notice, in UndoMessage.tsx above the Undo message. A screen without one shows no notice at all:
 * App.tsx has it, and so do the waits before the app (services.tsx).
 */
export function RetryNoticeHost() {
  const all = useSyncExternalStore(
    subscribeRetries,
    currentRetries,
    currentRetries,
  );
  const notes = notesToShow(all);
  const first = notes[0];
  const several = notes.length > 1;
  return (
    // Always in the page, so screen readers read out what appears in it.
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      data-testid="retry-host"
    >
      {first && (
        <div className={c("retry-notice")} data-testid={first.testId}>
          <p className={c("text")}>
            <strong>
              {several ? t("Some of this page didn't load.") : first.message}
            </strong>
            {first.detail && (
              <span className={c("detail")}>{first.detail}</span>
            )}
          </p>
          <div className={c("actions")}>
            {first.label !== "" && (
              <Button
                size="sm"
                variant="primary"
                data-testid="load-retry"
                onClick={() => notes.forEach((note) => note.retry())}
              >
                {first.label ?? t("Try again")}
              </Button>
            )}
            {!several && first.extra}
          </div>
          <button
            type="button"
            className={c("close")}
            aria-label={t("Close")}
            data-testid="retry-close"
            onClick={() => notes.forEach((note) => note.close())}
          >
            <Icon name="close" size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
