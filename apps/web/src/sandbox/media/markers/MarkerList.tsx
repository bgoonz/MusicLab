import { backToRow, focusIfLost } from "../../../app/interaction/motion";
import { composing, type Marker } from "@practice-lab/protocol";
import { useEffect, useRef, useState } from "react";
import { classes } from "../../../app/interaction/classes";
import { cutName } from "../../../services/files/cut-name";
import { formatTime } from "../../../services/recordings/takes";
import { t } from "../../../i18n";
import styles from "./Markers.module.css";

const c = classes(styles);

/** Thin lines with names on a waveform, one per marker. */
export function MarkerTicks({
  markers,
  duration,
}: {
  markers: readonly Marker[];
  duration: number;
}) {
  if (!duration) return null;
  return (
    <>
      {markers.map((m) => (
        <span
          key={m.id}
          className={c("marker-tick")}
          style={{ left: `${(100 * Math.min(m.time, duration)) / duration}%` }}
          data-testid="marker-tick"
        >
          <span>{m.name}</span>
        </span>
      ))}
    </>
  );
}

/**
 * The musician's markers on a recording or video: add one at the current position, jump to one,
 * loop from one to the next, rename or remove. Saved with the recording, so every tool sees them.
 */
export function MarkerList({
  markers,
  onAdd,
  onJump,
  onLoop,
  onRename,
  onRemove,
  canAdd = true,
  canJump = true,
  canLoop = true,
}: {
  markers: readonly Marker[];
  onAdd: () => void;
  onJump: (marker: Marker) => void;
  onLoop: (marker: Marker) => void;
  onRename: (marker: Marker, name: string) => void;
  onRemove: (marker: Marker) => void;
  canAdd?: boolean;
  canJump?: boolean;
  canLoop?: boolean;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const removed = useRef<number | null>(null);
  // A removed marker takes its button with it: the keyboard goes on at the marker now in its place (not at its
  // Remove: a held Enter would take them all), or at Add marker.
  useEffect(() => {
    const at = removed.current;
    if (at === null) return;
    removed.current = null;
    focusIfLost(
      () =>
        box.current
          ?.querySelectorAll("li")
          [
            Math.min(at, markers.length - 1)
          ]?.querySelector<HTMLButtonElement>("button:enabled") ??
        box.current?.querySelector("button"),
    );
  }, [markers]);
  const finish = (marker: Marker) => {
    const name = cutName(draft.trim(), 60);
    if (name && name !== marker.name) onRename(marker, name);
    setEditing(null);
  };
  return (
    <div
      ref={box}
      className={c("markers small")}
      role="group"
      aria-label={t("Markers")}
      data-testid="markers"
    >
      <button type="button" onClick={onAdd} disabled={!canAdd}>
        {t("Add marker")}
      </button>
      {!markers.length && (
        <span className="muted">
          {t("Mark the intro, verse or solo to jump and loop between them.")}
        </span>
      )}
      <ul>
        {markers.map((m, i) => {
          const next = markers[i + 1];
          return (
            <li key={m.id} className={c("marker")}>
              {editing === m.id ? (
                <input
                  autoFocus
                  value={draft}
                  maxLength={60}
                  aria-label={t("New name for {name}", { name: m.name })}
                  onChange={(event) => setDraft(event.target.value)}
                  onBlur={() => finish(m)}
                  onKeyDown={(event) => {
                    // Enter and Escape for a word being composed don't end the name.
                    if (composing(event)) return;
                    if (event.key === "Enter" || event.key === "Escape")
                      backToRow(event.currentTarget);
                    if (event.key === "Enter") finish(m);
                    if (event.key === "Escape") {
                      // The dialog a saved video plays in stays open.
                      event.preventDefault();
                      setEditing(null);
                    }
                  }}
                />
              ) : (
                <button
                  type="button"
                  className={c("link marker-jump")}
                  disabled={!canJump}
                  onClick={() => onJump(m)}
                  aria-label={t("Jump to {name} at {time}", {
                    name: m.name,
                    time: formatTime(m.time),
                  })}
                >
                  {m.name} <span className="muted">{formatTime(m.time)}</span>
                </button>
              )}
              <button
                type="button"
                className="link"
                disabled={!canLoop}
                onClick={() => onLoop(m)}
                aria-label={
                  next
                    ? t("Loop {name} to {next}", {
                        name: m.name,
                        next: next.name,
                      })
                    : t("Loop {name} to the end", { name: m.name })
                }
                title={
                  next
                    ? t("Loop to {next}", { next: next.name })
                    : t("Loop to the end")
                }
              >
                {t("Loop")}
              </button>
              <button
                type="button"
                className="link"
                onClick={() => {
                  setDraft(m.name);
                  setEditing(m.id);
                }}
                aria-label={t("Rename {name}", { name: m.name })}
                title={t("Rename")}
              >
                ✎
              </button>
              <button
                type="button"
                className="link"
                onClick={() => {
                  removed.current = i;
                  onRemove(m);
                }}
                aria-label={t("Remove {name}", { name: m.name })}
                title={t("Remove")}
              >
                ×
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
