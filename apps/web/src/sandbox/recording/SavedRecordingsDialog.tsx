import { intlLocale, t } from "../../i18n";
import { acceptsFile } from "@practice-lab/protocol";
import { useEffect, useRef, useState } from "react";
import { leaveRow } from "../../app/interaction/keep-place";
import { explainActionError } from "../../app/load-state";
import { showUndo } from "../../app/interaction/undo-and-retry/undo";
import { Modal } from "../../app/interaction/dialogs/Modal";
import { classes } from "../../app/interaction/classes";
import { Button, EmptyState } from "../../ui";
import { TryAgain } from "../../ui/TryAgain";
import { cloudProblem } from "../../files/opening/read-entry";
import { formatTime } from "../../services/recordings/takes";
import {
  deviceSources,
  listSavedRecordings,
  searchRecordings,
  type SavedFilesStatus,
  type SavedRecording,
  type SavedSources,
} from "../../services/recordings/saved-recordings";
import styles from "../ToolFrame.module.css";

const c = classes(styles);

/** A search box shows once the list is longer than this. */
const SEARCH_FROM = 8;

function shortDate(ms: number, now = new Date()): string {
  const date = new Date(ms);
  return date.toLocaleDateString(intlLocale(), {
    day: "numeric",
    month: "short",
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  });
}

/**
 * "Your saved recordings" (lab.media.offer open "saved", and the player's Saved recordings button): tool
 * takes and looper loops, Audio Practice takes and audio files in My files, newest first. Choosing one
 * opens it in the player. Drawn by the app; the tool never sees the list.
 */
export function SavedRecordingsDialog({
  onChoose,
  onClose,
  sources = deviceSources,
  allowFiles,
  accept,
}: {
  onChoose: (file: File) => void;
  onClose: () => void;
  /** Where the recordings are; the device's by default (tests pass their own). */
  sources?: () => Promise<SavedSources>;
  /** Ask the browser again for My files' folder (from a click); true when allowed. */
  allowFiles?: () => Promise<boolean>;
  /** What the player opens (an input's `accept`): files in My files it takes are listed, videos too. */
  accept?: string;
}) {
  const [list, setList] = useState<SavedRecording[] | null>(null);
  const [files, setFiles] = useState<SavedFilesStatus>("none");
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  /** Some of the places couldn't be read, so the list may be short. */
  const [unread, setUnread] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const audio = useRef<HTMLAudioElement | null>(null);
  const audioUrl = useRef<string | null>(null);

  useEffect(() => {
    let live = true;
    void sources()
      .then((from) =>
        listSavedRecordings(
          from,
          accept ? (name) => acceptsFile(accept, { name }) : undefined,
        ),
      )
      .then((result) => {
        if (!live) return;
        setList(result.recordings);
        setFiles(result.files);
        setUnread(result.unread);
      })
      .catch(() => {
        if (live) {
          setList([]);
          setUnread(true);
        }
      });
    return () => {
      live = false;
    };
  }, [sources, reload, accept]);

  /** Counts presses: a recording that takes a while to get ready is dropped when something else was pressed. */
  const pressed = useRef(0);

  const stopPreview = () => {
    pressed.current++;
    audio.current?.pause();
    audio.current = null;
    if (audioUrl.current) URL.revokeObjectURL(audioUrl.current);
    audioUrl.current = null;
    setPlaying(null);
  };
  useEffect(() => stopPreview, []);

  async function preview(item: SavedRecording) {
    if (playing === item.id) return stopPreview();
    stopPreview();
    setError("");
    setPlaying(item.id);
    const mine = pressed.current;
    try {
      const file = await item.file();
      if (mine !== pressed.current) return;
      const url = URL.createObjectURL(file);
      audioUrl.current = url;
      const el = new Audio(url);
      audio.current = el;
      el.onended = () => stopPreview();
      await el.play();
    } catch (e) {
      if (mine !== pressed.current) return;
      stopPreview();
      setError(
        cloudProblem(e, item.name) ?? `“${item.name}” couldn't be played here.`,
      );
    }
  }

  async function choose(item: SavedRecording) {
    stopPreview();
    setBusy(item.id);
    setError("");
    const mine = pressed.current;
    try {
      const file = await item.file();
      if (mine === pressed.current) onChoose(file);
    } catch (e) {
      setError(
        cloudProblem(e, item.name) ??
          `“${item.name}” couldn't be opened. It may have been moved.`,
      );
    } finally {
      setBusy(null);
    }
  }

  /** Deleted at once, with Undo: here for a recording no tool lists as its own. */
  async function remove(item: SavedRecording, button: HTMLElement) {
    if (!item.remove) return;
    const leave = leaveRow(button);
    if (playing === item.id) stopPreview();
    setError("");
    setBusy(item.id);
    try {
      const restore = await item.remove();
      setList((now) => now && now.filter(({ id }) => id !== item.id));
      showUndo({
        message: t("Deleted the recording."),
        onUndo: async () => {
          await restore();
          setReload((n) => n + 1);
        },
      });
    } catch (e) {
      setError(explainActionError(t("Couldn't delete the recording."), e));
    } finally {
      setBusy(null);
      leave();
    }
  }

  const shown = list ? searchRecordings(list, query) : [];
  return (
    <Modal
      className={c("saved-dialog")}
      aria-labelledby="saved-dialog-title"
      data-testid="saved-recordings"
      onClose={() => {
        stopPreview();
        onClose();
      }}
    >
      <div className={c("tuner-dialog-bar")}>
        <h2 id="saved-dialog-title">Your saved recordings</h2>
        <Button size="sm" onClick={onClose}>
          Close
        </Button>
      </div>
      {list === null && (
        <p className={c("muted")} role="status">
          Looking for your recordings…
        </p>
      )}
      {list && list.length > SEARCH_FROM && (
        <input
          type="search"
          className={c("saved-search")}
          placeholder="Search by name or tool"
          aria-label="Search your saved recordings"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      )}
      {error && (
        <p className={c("error small")} role="alert">
          {error}
        </p>
      )}
      {list && unread && (
        <p className={c("error small")} role="alert">
          {list.length
            ? t(
                "Some of your recordings couldn't be read, so they aren't listed.",
              )
            : t("Your saved recordings couldn't be read.")}{" "}
          <TryAgain size="sm" onRetry={() => setReload((n) => n + 1)} />
        </p>
      )}
      {files === "locked" && (
        <p className={c("small")}>
          Your files in My files need the browser&apos;s OK again.{" "}
          <Button
            size="sm"
            onClick={() =>
              void (allowFiles ?? defaultAllow)().then((ok) => {
                if (ok) setReload((n) => n + 1);
              })
            }
          >
            Allow access
          </Button>
        </p>
      )}
      {list && list.length === 0 && !unread && (
        <EmptyState title="No saved recordings yet">
          Takes you keep in a tool, loops kept in the Looper and audio files in
          My files show up here.
        </EmptyState>
      )}
      {list && list.length > 0 && shown.length === 0 && (
        <p className={c("muted")} role="status">
          Nothing matches “{query.trim()}”.
        </p>
      )}
      {shown.length > 0 && (
        <ul className={c("saved-list")} aria-label="Saved recordings">
          {shown.map((item) => (
            <li key={item.id} className={c("saved-row")}>
              <button
                type="button"
                className={c("saved-choose")}
                data-testid="saved-recording"
                aria-busy={busy === item.id || undefined}
                disabled={busy !== null}
                onClick={() => void choose(item)}
              >
                <span className={c("saved-name")}>{item.name}</span>
                <span className={c("saved-meta")}>
                  {item.from}
                  {item.seconds !== null
                    ? ` · ${formatTime(item.seconds).replace(/\.\d$/, "")}`
                    : ""}
                  {` · ${shortDate(item.createdAt)}`}
                </span>
              </button>
              <Button
                size="sm"
                className={c("saved-play")}
                aria-label={`${playing === item.id ? "Stop" : "Play"} ${item.name}`}
                aria-pressed={playing === item.id}
                onClick={() => void preview(item)}
              >
                <span aria-hidden="true">
                  {playing === item.id ? "■" : "▶"}
                </span>
              </Button>
              {item.remove && (
                <Button
                  size="sm"
                  variant="danger"
                  data-testid="saved-delete"
                  aria-label={t("Delete {name}", { name: item.name })}
                  disabled={busy !== null}
                  onClick={(event) => void remove(item, event.currentTarget)}
                >
                  {t("Delete")}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

async function defaultAllow(): Promise<boolean> {
  const { allowAccess } = await import("../../files/storage/location");
  return allowAccess();
}
