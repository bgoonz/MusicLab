import type { TakeSummary, TakesState } from "@practice-lab/protocol";
import { useEffect, useState } from "react";
import { classes } from "../app/classes";
import { formatTime } from "../services/takes";
import type { TakeHost } from "./takes";
import { Button } from "../ui";
import { StatusPill, StatusPillButton, StatusPillLabel } from "./StatusPill";
import styles from "./TakesPanel.module.css";

const c = classes(styles);

/**
 * Under a tool with "record": the takes it recorded on this device. The musician can play, rename,
 * save and delete them here whatever the tool does; nothing is uploaded.
 */
export function TakesPanel({
  host,
  state,
  version,
  onDelete,
}: {
  host: TakeHost;
  state: TakesState;
  /** Changes whenever the takes may have changed. */
  version: number;
  /** Ask before deleting (the app's dialog). */
  onDelete: (take: TakeSummary) => Promise<boolean>;
}) {
  const [takes, setTakes] = useState<TakeSummary[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    host.list().then(
      (list) => {
        if (live) setTakes(list);
      },
      () => {
        if (live) setTakes([]);
      },
    );
    return () => {
      live = false;
    };
  }, [host, version]);
  if (!takes.length) return null;

  const run = (action: () => Promise<unknown>) => () => {
    setError("");
    action().catch((e: unknown) =>
      setError(e instanceof Error ? e.message : "That didn't work."),
    );
  };
  const rename = (take: TakeSummary) => {
    setEditing(null);
    if (draft.trim() && draft.trim() !== take.name)
      run(() => host.rename(take.id, draft))();
  };

  return (
    <details className={c("takes-panel")} data-testid="takes-panel" open>
      <summary>
        Your takes{" "}
        <span className={c("muted")}>
          ({takes.length}, kept on this device)
        </span>
      </summary>
      <ul className={c("takes-list")}>
        {[...takes].reverse().map((take) => {
          const playing = state.status === "playing" && state.take === take.id;
          return (
            <li key={take.id} className={c("take-row")} data-testid="take-row">
              {editing === take.id ? (
                <input
                  aria-label={`Name for ${take.name}`}
                  value={draft}
                  maxLength={60}
                  autoFocus
                  onChange={(event) => setDraft(event.target.value)}
                  onBlur={() => rename(take)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") rename(take);
                    if (event.key === "Escape") setEditing(null);
                  }}
                />
              ) : (
                <strong className={c("take-name")}>{take.name}</strong>
              )}
              <span className={c("muted take-meta")}>
                {formatTime(take.duration)}
                {take.bpm ? ` · ${Math.round(take.bpm)} BPM` : ""} ·{" "}
                {new Date(take.createdAt).toLocaleString(undefined, {
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </span>
              {take.note && (
                <span className={c("muted take-note")}>{take.note}</span>
              )}
              <span className={c("take-actions")}>
                {playing ? (
                  <Button size="sm" onClick={run(() => host.stop())}>
                    Stop
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    onClick={run(() => host.playFromApp(take.id))}
                    disabled={
                      state.status === "recording" || state.status === "waiting"
                    }
                    aria-label={`Play ${take.name}`}
                  >
                    Play
                  </Button>
                )}
                <Button
                  size="sm"
                  onClick={() => {
                    setDraft(take.name);
                    setEditing(take.id);
                  }}
                  aria-label={`Rename ${take.name}`}
                >
                  Rename
                </Button>
                <Button
                  size="sm"
                  onClick={run(() => host.download(take.id))}
                  aria-label={`Save ${take.name}`}
                >
                  Save
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={run(async () => {
                    if (await onDelete(take)) await host.remove(take.id);
                  })}
                  aria-label={`Delete ${take.name}`}
                >
                  Delete
                </Button>
              </span>
            </li>
          );
        })}
      </ul>
      {error && (
        <p className={c("error takes-error")} role="alert">
          {error}
        </p>
      )}
    </details>
  );
}

/** Over the tool while a take is recording, with Stop; drawn by the app, so the tool can't hide it. */
export function RecordingIndicator({
  state,
  onStop,
}: {
  state: TakesState;
  onStop: () => void;
}) {
  if (state.status !== "recording" && state.status !== "waiting") return null;
  return (
    <StatusPill place="takes" testId="recording">
      {state.status === "waiting" ? (
        <StatusPillLabel>Recording starts in a moment</StatusPillLabel>
      ) : state.take === null ? (
        <StatusPillLabel>Listening (not kept)</StatusPillLabel>
      ) : (
        <>
          <StatusPillLabel>Recording a take</StatusPillLabel>{" "}
          {formatTime(Math.max(0, state.time)).replace(/\.\d$/, "")}
        </>
      )}
      <StatusPillButton onClick={onStop}>Stop</StatusPillButton>
    </StatusPill>
  );
}
