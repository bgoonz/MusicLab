import type { Marker } from "@practice-lab/protocol";
import { useState } from "react";
import { classes } from "../app/classes";
import { formatTime } from "../services/takes";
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
  const finish = (marker: Marker) => {
    const name = draft.trim().slice(0, 60);
    if (name && name !== marker.name) onRename(marker, name);
    setEditing(null);
  };
  return (
    <div
      className={c("markers small")}
      role="group"
      aria-label="Markers"
      data-testid="markers"
    >
      <button type="button" onClick={onAdd} disabled={!canAdd}>
        Add marker
      </button>
      {!markers.length && (
        <span className="muted">
          Mark the intro, verse or solo to jump and loop between them.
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
                  aria-label={`New name for ${m.name}`}
                  onChange={(event) => setDraft(event.target.value)}
                  onBlur={() => finish(m)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") finish(m);
                    if (event.key === "Escape") setEditing(null);
                  }}
                />
              ) : (
                <button
                  type="button"
                  className={c("link marker-jump")}
                  disabled={!canJump}
                  onClick={() => onJump(m)}
                  aria-label={`Jump to ${m.name} at ${formatTime(m.time)}`}
                >
                  {m.name} <span className="muted">{formatTime(m.time)}</span>
                </button>
              )}
              <button
                type="button"
                className="link"
                disabled={!canLoop}
                onClick={() => onLoop(m)}
                aria-label={`Loop ${m.name} to ${next ? next.name : "the end"}`}
                title={`Loop to ${next ? next.name : "the end"}`}
              >
                Loop
              </button>
              <button
                type="button"
                className="link"
                onClick={() => {
                  setDraft(m.name);
                  setEditing(m.id);
                }}
                aria-label={`Rename ${m.name}`}
                title="Rename"
              >
                ✎
              </button>
              <button
                type="button"
                className="link"
                onClick={() => onRemove(m)}
                aria-label={`Remove ${m.name}`}
                title="Remove"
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
