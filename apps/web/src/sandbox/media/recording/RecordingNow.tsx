import { useEffect, useRef, type ReactNode } from "react";
import { classes } from "../../../app/interaction/classes";
import { formatTime } from "../../../services/recordings/takes";
import { t } from "../../../i18n";
import styles from "../../ToolFrame.module.css";

const c = classes(styles);

/**
 * The one recording state of the media player (open "record" or "link"): how long it has run, how
 * loud the sound coming in is, and a big Stop. The tool hears the same through MediaState.recording.
 */
export function RecordingNow({
  seconds,
  limit,
  level,
  title,
  stopLabel = t("Stop"),
  onStop,
  children,
}: {
  seconds: number;
  /** The longest it records, seconds; shown as "of 6:00". */
  limit: number;
  /** The loudest level since the last call, 0–1. */
  level: () => number;
  title: string;
  stopLabel?: string;
  onStop: () => void;
  children?: ReactNode;
}) {
  const bar = useRef<HTMLSpanElement>(null);
  const read = useRef(level);
  read.current = level;
  // Straight on the element, about 20 times a second: rises at once, falls gently.
  useEffect(() => {
    let shown = 0;
    const timer = setInterval(() => {
      const loud = Math.min(1, Math.sqrt(read.current()) * 1.4);
      shown = loud > shown ? loud : Math.max(loud, shown * 0.85);
      bar.current?.style.setProperty("--level", shown.toFixed(3));
    }, 50);
    return () => clearInterval(timer);
  }, []);
  const time = formatTime(seconds).replace(/\.\d$/, "");
  const most = formatTime(limit).replace(/\.\d$/, "");
  return (
    <div
      className={c("media-recording")}
      role="group"
      aria-label={title}
      data-testid="media-recording"
      data-swipe-blocked=""
    >
      <div className={c("media-recording-head")}>
        <span className={c("media-recording-dot")} aria-hidden="true" />
        <strong>{title}</strong>
        <span
          className={c("media-recording-time")}
          role="timer"
          aria-label={t("{time} recorded, at most {limit}", {
            time,
            limit: most,
          })}
        >
          {t("{time} of {total}", { time, total: most })}
        </span>
        <span
          className={c("media-level")}
          aria-hidden="true"
          data-testid="media-recording-level"
        >
          <span ref={bar} className={c("media-level-bar")} />
        </span>
      </div>
      {children}
      <button
        type="button"
        className={c("button primary media-stop")}
        data-testid="media-recording-stop"
        onClick={onStop}
      >
        {stopLabel}
      </button>
    </div>
  );
}
