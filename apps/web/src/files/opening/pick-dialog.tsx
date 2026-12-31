import { useEffect, useMemo, useRef, useState } from "react";
import { acceptParts, acceptWords } from "@practice-lab/protocol";
import { Modal } from "../../app/interaction/dialogs/Modal";
import { classes } from "../../app/interaction/classes";
import { Icon } from "../../app/frame/icons";
import { t } from "../../i18n";
import { timeAgo } from "../../library/export/files";
import { Button, EmptyState, Notice, TryAgain } from "../../ui";
import { sizeText } from "../size-text";
import { isKnownFolder } from "../layout";
import { allowAccess } from "../storage/location";
import { eligibleFiles } from "./eligible";
import { storeOf } from "./pick";
import { cloudProblem, readEntry } from "./read-entry";
import { partKey, type FileEntry } from "../store";
import { useAllFiles, useAtMost, useFilesState } from "../useFiles";
import styles from "./pick.module.css";

const c = classes(styles);

const placeText = (path: readonly string[]) =>
  path.map((part) => (isKnownFolder(part) ? t(part) : part)).join(" › ");

/** What an `accept` opens, in the page's language: ".mxl, audio files" (acceptWords). */
function openWords(accept: string): string[] {
  const groups: Record<string, string> = {
    "audio files": t("audio files"),
    "video files": t("video files"),
    "image files": t("image files"),
    "text files": t("text files"),
  };
  return acceptWords(accept).map((word) => groups[word] ?? word);
}

/** A search box shows once the list is longer than this. */
const SEARCH_FROM = 8;

/**
 * The chooser itself. `onDevice` adds "From this device" (a tool's chooser); without it the dialog is
 * only My files (a page that already has its own Open button).
 */
export function PickFileDialog({
  accept,
  title,
  onPick,
  onDevice,
  onClose,
}: {
  accept: string;
  /** Who is asking, for the heading: "Open a file in Score Player". */
  title?: string;
  onPick: (file: File) => void;
  onDevice?: () => void;
  onClose: () => void;
}) {
  const state = useFilesState();
  const store = storeOf(state);
  const { files, error, waiting, refresh } = useAllFiles(store);
  // The cloud's first list still on its way: nothing yet isn't nothing there (as on the My files page).
  const firstList = useAtMost(waiting, 30_000);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState("");
  const [refused, setRefused] = useState(false);
  const eligible = useMemo(
    () => (files ? eligibleFiles(files, accept) : null),
    [files, accept],
  );
  const words = openWords(accept);
  // Takes only some kinds, even when none of them has a name to show.
  const choosy = acceptParts(accept).length > 0;
  const shown = useMemo(() => {
    if (!eligible) return [];
    const terms = partKey(query).split(/\s+/).filter(Boolean);
    if (!terms.length) return eligible;
    return eligible.filter((file) => {
      const text = partKey(`${file.name} ${placeText(file.path)}`);
      return terms.every((term) => text.includes(term));
    });
  }, [eligible, query]);

  // A cloud file can take a while: closed meanwhile, it opens nothing.
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => void (live.current = false);
  }, []);

  async function choose(entry: FileEntry) {
    if (!store) return;
    const key = [...entry.path, entry.name].join("/");
    setBusy(key);
    setProblem("");
    try {
      const file = await readEntry(store, entry);
      if (live.current) onPick(file);
    } catch (error) {
      setProblem(
        cloudProblem(error, entry.name) ??
          t("“{name}” couldn't be opened. It may have been moved.", {
            name: entry.name,
          }),
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <Modal
      className={c("pick-dialog")}
      aria-labelledby="pick-file-title"
      data-testid="pick-file-dialog"
      onClose={onClose}
    >
      <div className={c("pick-bar")}>
        <h2 id="pick-file-title">{title ?? t("Open a file")}</h2>
        <Button size="sm" variant="ghost" onClick={onClose}>
          {t("Close")}
        </Button>
      </div>
      {words.length > 0 && (
        <p className={c("muted", "pick-takes")} data-testid="pick-file-takes">
          {t("Opens {types}", { types: words.join(", ") })}
        </p>
      )}
      {onDevice && (
        <Button
          className={c("pick-device")}
          icon={<Icon name="upload" size={18} />}
          data-testid="pick-file-device"
          onClick={onDevice}
        >
          {t("From this device…")}
        </Button>
      )}
      <h3 className={c("pick-section")}>{t("From My files")}</h3>
      {state.status === "locked" ? (
        <div className={c("pick-locked")}>
          <p>
            {t(
              "Your browser wants your OK again before Practice Lab opens {folder}.",
              { folder: state.folder.name },
            )}
          </p>
          <Button
            size="sm"
            data-testid="pick-file-allow"
            onClick={() => void allowAccess().then((ok) => setRefused(!ok))}
          >
            {t("Allow access")}
          </Button>
          {refused && (
            <p className={c("muted")} role="status">
              {t("The browser didn't allow it. Try again.")}
            </p>
          )}
        </div>
      ) : !store ? (
        <p className={c("muted")}>
          {t("My files isn't set up in this browser.")}
        </p>
      ) : error ? (
        // In the dialog itself: the notice that floats over the page can't be reached from here.
        <Notice
          tone="warn"
          role="alert"
          action={<TryAgain size="sm" onRetry={refresh} />}
        >
          {t("Your files couldn't be listed.")}
        </Notice>
      ) : eligible === null || (firstList && eligible.length === 0) ? (
        <p className={c("muted")} role="status">
          {t("Opening your files…")}
        </p>
      ) : eligible.length === 0 ? (
        <EmptyState title={t("No files this can open yet")}>
          {words.length
            ? t(
                "Nothing in My files is a kind this opens ({types}). Add one on the My files page, or open one from this device.",
                { types: words.join(", ") },
              )
            : choosy
              ? t(
                  "Nothing in My files is a kind this opens. Add one on the My files page, or open one from this device.",
                )
              : t("My files is empty. Add files on the My files page.")}
        </EmptyState>
      ) : (
        <>
          {eligible.length > SEARCH_FROM && (
            <input
              type="search"
              className={c("pick-search")}
              placeholder={t("Search your files")}
              aria-label={t("Search your files")}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          )}
          {problem && (
            <p className={c("error")} role="alert" data-help-private>
              {problem}
            </p>
          )}
          {shown.length === 0 ? (
            <p className={c("muted")} role="status">
              {t("No file matches that.")}
            </p>
          ) : (
            <ul className={c("pick-list")} aria-label={t("Files you can open")}>
              {shown.map((file) => {
                const key = [...file.path, file.name].join("/");
                return (
                  <li key={key}>
                    <button
                      type="button"
                      className={c("pick-row")}
                      data-testid="pick-file-row"
                      aria-busy={busy === key || undefined}
                      disabled={busy !== null}
                      onClick={() => void choose(file)}
                    >
                      <strong className={c("pick-name")} data-help-private>
                        {file.name}
                      </strong>
                      <span className={c("muted", "pick-meta")}>
                        {file.path.length > 0 && (
                          <span data-help-private>
                            {placeText(file.path)} ·{" "}
                          </span>
                        )}
                        {sizeText(file.size)} · {timeAgo(file.modified)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </Modal>
  );
}
