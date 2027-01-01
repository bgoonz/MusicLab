import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { useNavigate } from "react-router";
import { classes } from "../../app/interaction/classes";
import { Button, IconButton, TryAgain } from "../../ui";
import type { Role } from "../../services/lessons/live";
import type { CallStatus, useCall } from "./useCall";
import { Stage } from "./Stage";
import { EchoNotice } from "../echo/EchoNotice";
import styles from "../Live.module.css";

const c = classes(styles);

/** Where you left the window, and whether it was folded down to its bar. */
const PLACE_KEY = "practice-lab:live-window";
/** Space kept between the window and the edge of the screen. */
const EDGE = 8;
/** How far an arrow key moves the window (with Shift, further). */
const STEP = 24;

interface Place {
  x: number;
  y: number;
}

function savedPlace(): { place: Place | null; folded: boolean } {
  try {
    const saved = JSON.parse(localStorage.getItem(PLACE_KEY) ?? "null") as {
      x?: unknown;
      y?: unknown;
      folded?: unknown;
    } | null;
    const place =
      typeof saved?.x === "number" && typeof saved.y === "number"
        ? { x: saved.x, y: saved.y }
        : null;
    return { place, folded: saved?.folded === true };
  } catch {
    return { place: null, folded: false };
  }
}

function remember(place: Place | null, folded: boolean) {
  try {
    localStorage.setItem(PLACE_KEY, JSON.stringify({ ...place, folded }));
  } catch {
    // Not remembered; it opens in the corner next time.
  }
}

/** Keep the whole window on screen (after a drag, a resize or a phone turning). */
function clamp(place: Place, box: HTMLElement | null): Place {
  const width = box?.offsetWidth ?? 320;
  const height = box?.offsetHeight ?? 220;
  return {
    x: Math.round(
      Math.max(EDGE, Math.min(window.innerWidth - width - EDGE, place.x)),
    ),
    y: Math.round(
      Math.max(EDGE, Math.min(window.innerHeight - height - EDGE, place.y)),
    ),
  };
}

const SHORT_STATUS: Record<CallStatus, string> = {
  starting: "Starting…",
  waiting: "Waiting",
  connecting: "Connecting…",
  connected: "Connected",
  reconnecting: "Reconnecting…",
  left: "They left",
  failed: "Not connected",
  ended: "Ended",
};

const ENDED: Record<"ended" | "left" | "elsewhere", string> = {
  ended: "This lesson has ended.",
  left: "You left the lesson.",
  elsewhere: "The lesson moved to another tab or device with your account.",
};

/**
 * The lesson in a small window, shown while you use the rest of the site: the other person (their
 * sound keeps playing), your picture, mute, camera, the way back to the lesson's page, and leave.
 * Drag it by its bar (or focus the bar and use the arrow keys); fold it down to just the bar.
 * Where you put it, and whether it's folded, is remembered.
 */
export function FloatingCall({
  roomId,
  title,
  other,
  role,
  call,
  active,
  ended,
  volume,
  recording,
  recordingError,
  otherRecording,
  metronome,
  echo,
  onEnd,
  onReconnect,
  onClose,
}: {
  roomId: string;
  title: string;
  other: string | null;
  role: Role;
  call: ReturnType<typeof useCall>;
  active: boolean;
  /** Why the call stopped while you were away, if it has. */
  ended: "ended" | "left" | "elsewhere" | null;
  volume: number;
  recording: boolean;
  /** What went wrong with this side's recording, or "". */
  recordingError: string;
  otherRecording: string | null;
  metronome: { bpm: number; stop: () => void } | null;
  /** Set while this side's speakers leak into the call. */
  echo: { musicOff: () => void; dismiss: () => void } | null;
  onEnd: () => void;
  /** Set once the call has given up: a fresh connection. */
  onReconnect: (() => void) | null;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const box = useRef<HTMLElement>(null);
  const [{ place, folded }, setState] = useState(savedPlace);
  const drag = useRef<{ id: number; dx: number; dy: number } | null>(null);

  const setPlace = useCallback(
    (next: Place | null) => setState((s) => ({ ...s, place: next })),
    [],
  );

  // Back on screen when the window changes size, or the box does (folding, the call ending).
  useLayoutEffect(() => {
    const fit = () =>
      setState((s) => {
        if (!s.place) return s;
        const next = clamp(s.place, box.current);
        return next.x === s.place.x && next.y === s.place.y
          ? s
          : { ...s, place: next };
      });
    fit();
    window.addEventListener("resize", fit);
    const watch =
      typeof ResizeObserver === "function" ? new ResizeObserver(fit) : null;
    if (box.current) watch?.observe(box.current);
    return () => {
      window.removeEventListener("resize", fit);
      watch?.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!drag.current) remember(place, folded);
  }, [place, folded]);

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || (event.target as HTMLElement).closest("button"))
      return;
    const rect = box.current?.getBoundingClientRect();
    if (!rect) return;
    drag.current = {
      id: event.pointerId,
      dx: event.clientX - rect.left,
      dy: event.clientY - rect.top,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
  }
  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    setPlace(
      clamp({ x: event.clientX - d.dx, y: event.clientY - d.dy }, box.current),
    );
  }
  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    if (drag.current?.id !== event.pointerId) return;
    drag.current = null;
    remember(place, folded);
  }
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const move = (
      {
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
      } as Record<string, [number, number]>
    )[event.key];
    if (!move || event.target !== event.currentTarget) return;
    event.preventDefault();
    const rect = box.current?.getBoundingClientRect();
    if (!rect) return;
    const step = event.shiftKey ? STEP * 4 : STEP;
    setPlace(
      clamp(
        { x: rect.left + move[0] * step, y: rect.top + move[1] * step },
        box.current,
      ),
    );
  }

  const back = () => navigate(`/live/${roomId}`);
  const quality =
    call.status === "connected" ? (call.stats?.quality ?? null) : null;
  const tone = ended
    ? ""
    : call.status === "connected"
      ? quality === "poor"
        ? "bad"
        : quality === "fair"
          ? "warn"
          : "good"
      : call.status === "failed"
        ? "bad"
        : "warn";
  const status = ended
    ? "Ended"
    : call.status === "connected" && quality && quality !== "good"
      ? `${quality === "poor" ? "Poor" : "Fair"} connection`
      : call.status === "waiting" && other
        ? `Waiting for ${other}`
        : SHORT_STATUS[call.status];

  return (
    <aside
      ref={box}
      className={c("float", folded && "folded")}
      data-testid="live-float"
      aria-label="Live lesson"
      style={
        place
          ? { left: place.x, top: place.y, right: "auto", bottom: "auto" }
          : undefined
      }
    >
      <div
        className={c("float-bar")}
        data-testid="live-float-bar"
        tabIndex={0}
        role="group"
        aria-label="Live lesson window: drag, or use the arrow keys, to move it"
        title="Drag to move"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
        onDoubleClick={back}
      >
        <span className={c(`dot ${tone}`)} aria-hidden="true" />
        <span className={c("float-title")}>
          <strong data-help-private>{title}</strong>
          <span
            className={c("muted small")}
            data-testid="live-float-status"
            data-help-private
          >
            {status}
          </span>
        </span>
        {recording && (
          <span
            className={c("rec-dot")}
            role="img"
            aria-label="You're recording"
            title="You're recording"
          />
        )}
        <IconButton
          size="sm"
          ghost
          label={folded ? "Show the video" : "Fold down to the bar"}
          data-testid="live-float-fold"
          onClick={() => setState((s) => ({ ...s, folded: !s.folded }))}
        >
          {folded ? "▢" : "–"}
        </IconButton>
      </div>
      {/* Folding hides the picture but keeps the element: their sound plays through it. */}
      <div className={c("float-stage")} hidden={folded || Boolean(ended)}>
        <Stage
          remote={call.remote}
          local={call.local}
          cameraOn={call.cameraOn}
          status={call.status}
          other={other}
          sharing={call.sharing}
          volume={volume}
          micOn={call.micOn}
          onUnmute={call.toggleMic}
        />
      </div>
      {echo && !ended && (
        <EchoNotice
          other={other}
          onMusicOff={echo.musicOff}
          onDismiss={echo.dismiss}
        />
      )}
      {call.mediaError && !ended && (
        <p className={c("small float-note")} role="alert">
          {call.mediaError}{" "}
          {call.mediaFailed && (
            <TryAgain
              size="sm"
              variant="link"
              reads={false}
              onRetry={call.retryMedia}
            />
          )}
        </p>
      )}
      {/* After the end too: that is when the file is put together. */}
      {recordingError && (
        <p className={c("small float-note")} role="alert">
          {recordingError}
        </p>
      )}
      {otherRecording && !ended && (
        <p className={c("small float-note")} role="status">
          <span className={c("rec-dot")} aria-hidden="true" />{" "}
          <span data-help-private>{otherRecording}</span> is recording.
        </p>
      )}
      {metronome && !ended && (
        <p className={c("small float-note")}>
          Shared click at {metronome.bpm} BPM{" "}
          <Button size="sm" variant="link" onClick={metronome.stop}>
            Stop
          </Button>
        </p>
      )}
      {ended ? (
        <div className={c("float-controls")}>
          <p
            className={c("small")}
            role="status"
            data-testid="live-float-ended"
          >
            {ENDED[ended]}
          </p>
          <Button size="sm" variant="primary" onClick={back}>
            Open the lesson
          </Button>
          <Button size="sm" data-testid="live-float-close" onClick={onClose}>
            Close
          </Button>
        </div>
      ) : (
        <div className={c("float-controls")}>
          <button
            type="button"
            data-testid="live-float-mute"
            disabled={!active}
            onClick={call.toggleMic}
          >
            {call.micOn ? "Mute" : "Unmute"}
          </button>
          <button type="button" disabled={!active} onClick={call.toggleCamera}>
            {call.cameraOn ? "Camera off" : "Camera on"}
          </button>
          <span className={c("grow")} />
          {onReconnect && (
            <Button
              size="sm"
              variant="primary"
              data-testid="live-float-reconnect"
              onClick={onReconnect}
            >
              Reconnect
            </Button>
          )}
          <Button size="sm" data-testid="live-float-back" onClick={back}>
            Back to lesson
          </Button>
          <Button
            size="sm"
            variant="danger"
            data-testid="live-float-end"
            onClick={onEnd}
          >
            {role === "host" ? "End" : "Leave"}
          </Button>
        </div>
      )}
    </aside>
  );
}
