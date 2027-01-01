import { leaveRow } from "../../app/interaction/keep-place";
import { backToRow } from "../../app/interaction/motion";
import {
  composing,
  type TakeSummary,
  type TakesState,
} from "@practice-lab/protocol";
import { useEffect, useState } from "react";
import { classes } from "../../app/interaction/classes";
import { formatTime } from "../../services/recordings/takes";
import { notKeptText, type TakeHost } from "./takes";
import { t, intlLocale } from "../../i18n";
import { Button } from "../../ui";
import {
  StatusPill,
  StatusPillButton,
  StatusPillLabel,
} from "../tool-view/StatusPill";
import styles from "./TakesPanel.module.css";

const c = classes(styles);

/** "Dec 31, 10:12 AM" this year, with the year for any other. */
export function takeDate(ms: number, now = new Date()): string {
  const date = new Date(ms);
  return date.toLocaleString(intlLocale(), {
    month: "short",
    day: "numeric",
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
    hour: "numeric",
    minute: "2-digit",
  });
}

/**
 * Under a tool with "record": the takes it recorded on this device. The musician can play, rename,
 * save and delete them here whatever the tool does; nothing leaves the device but a saved copy, when a cloud is connected in My files.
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
      setError(e instanceof Error ? e.message : t("That didn't work.")),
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
        {t("Your takes")}{" "}
        <span className={c("muted")}>
          {t("({count}, kept on this device)", { count: takes.length })}
        </span>
      </summary>
      <ul className={c("takes-list")}>
        {[...takes].reverse().map((take) => {
          const playing = state.status === "playing" && state.take === take.id;
          return (
            <li key={take.id} className={c("take-row")} data-testid="take-row">
              {editing === take.id ? (
                <input
                  aria-label={t("Name for {name}", { name: take.name })}
                  value={draft}
                  maxLength={60}
                  autoFocus
                  onChange={(event) => setDraft(event.target.value)}
                  onBlur={() => rename(take)}
                  onKeyDown={(event) => {
                    // Enter and Escape for a word being composed don't end the name.
                    if (composing(event)) return;
                    if (event.key === "Enter" || event.key === "Escape")
                      backToRow(event.currentTarget);
                    if (event.key === "Enter") rename(take);
                    if (event.key === "Escape") setEditing(null);
                  }}
                />
              ) : (
                <strong className={c("take-name")}>{take.name}</strong>
              )}
              <span className={c("muted take-meta")}>
                {formatTime(take.duration)}
                {take.bpm
                  ? ` · ${t("{bpm} BPM", { bpm: Math.round(take.bpm) })}`
                  : ""}{" "}
                · {takeDate(take.createdAt)}
              </span>
              {take.note && (
                <span className={c("muted take-note")}>{take.note}</span>
              )}
              {host.isHeld(take.id) && (
                <span className={c("muted take-note")}>
                  {notKeptText(take.name)}
                </span>
              )}
              <span className={c("take-actions")}>
                {playing ? (
                  <Button size="sm" onClick={run(() => host.stop())}>
                    {t("Stop")}
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    onClick={run(() => host.playFromApp(take.id))}
                    disabled={
                      state.status === "recording" || state.status === "waiting"
                    }
                    aria-label={t("Play {name}", { name: take.name })}
                  >
                    {t("player\u0004Play")}
                  </Button>
                )}
                <Button
                  size="sm"
                  onClick={() => {
                    setDraft(take.name);
                    setEditing(take.id);
                  }}
                  aria-label={t("Rename {name}", { name: take.name })}
                >
                  {t("Rename")}
                </Button>
                <Button
                  size="sm"
                  onClick={run(() => host.download(take.id))}
                  aria-label={t("Save {name}", { name: take.name })}
                >
                  {t("Save")}
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={(event) => {
                    const leave = leaveRow(event.currentTarget);
                    run(async () => {
                      if (!(await onDelete(take))) return;
                      await host.remove(take.id);
                      leave();
                    })();
                  }}
                  aria-label={t("Delete {name}", { name: take.name })}
                >
                  {t("Delete")}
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
        <StatusPillLabel>{t("Recording starts in a moment")}</StatusPillLabel>
      ) : state.take === null ? (
        <StatusPillLabel>{t("Listening (not kept)")}</StatusPillLabel>
      ) : (
        <>
          <StatusPillLabel>{t("Recording a take")}</StatusPillLabel>{" "}
          {/* Not read out: the sign is a live region, and it would be said every second, into the take. */}
          <span aria-hidden="true">
            {formatTime(Math.max(0, state.time)).replace(/\.\d$/, "")}
          </span>
        </>
      )}
      <StatusPillButton onClick={onStop}>{t("Stop")}</StatusPillButton>
    </StatusPill>
  );
}
