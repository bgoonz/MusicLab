import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { acceptParts, acceptWords } from "@practice-lab/protocol";
import { Modal } from "../../app/interaction/Modal";
import { classes } from "../../app/interaction/classes";
import { Icon } from "../../app/frame/icons";
import { t } from "../../i18n";
import { timeAgo } from "../../library/export/files";
import { IS_NATIVE } from "../../platform";
import { Button, EmptyState, Notice, TryAgain } from "../../ui";
import { sizeText } from "../size-text";
import { isKnownFolder } from "../layout";
import {
  allowAccess,
  filesState,
  loadFiles,
  type FilesState,
} from "../storage/location";
import { eligibleFiles } from "./eligible";
import { cloudProblem, readEntry } from "./read-entry";
import { partKey, type FileEntry, type FileStore } from "../store";
import { useAllFiles, useFilesState } from "../useFiles";
import styles from "./pick.module.css";

const c = classes(styles);

/**
 * Opening a file from My files (docs/plans/my-files.md): one chooser for every tool and page that opens
 * a file. It lists only the files the opener's `accept` takes (an `<input type="file">` accept, matched
 * by `acceptsFile`), newest first, beside "From this device". A tool in the sandbox reaches it through
 * lab.files.pick; the tool then gets the one file picked, never the list.
 */

/** Where a pick came from. */
export interface Picked {
  file: File;
  from: "my-files" | "device";
}

/** A list in My files only works on the website with a folder (the phone apps keep their own chooser). */
function storeOf(state: FilesState): FileStore | null {
  if (IS_NATIVE) return null;
  return state.status === "ready" || state.status === "cloud"
    ? state.store
    : null;
}

/** True where My files can be chosen from now: a folder picked on the website, allowed or waiting for an OK. */
export function canPickFromMyFiles(state: FilesState = filesState()): boolean {
  return !IS_NATIVE && ["ready", "locked", "cloud"].includes(state.status);
}

/**
 * The browser's own chooser, from this page: needs a press that is still fresh. Null when the musician
 * closes it. `doc` for tests.
 */
export function chooseFromDevice(
  accept: string,
  doc: Document = document,
): Promise<File | null> {
  return new Promise((resolve) => {
    const input = doc.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.hidden = true;
    input.dataset.testid = "pick-file-input";
    let settled = false;
    const done = (file: File | null) => {
      if (settled) return;
      settled = true;
      input.remove();
      resolve(file);
    };
    input.addEventListener("change", () => done(input.files?.[0] ?? null));
    input.addEventListener("cancel", () => done(null));
    doc.body.appendChild(input);
    input.click();
  });
}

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
  const { files, error, refresh } = useAllFiles(store);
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
      ) : eligible === null ? (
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

/**
 * The chooser for a tool (lab.files.pick, and its own `<input type="file">`): `pick(accept)` shows it and
 * resolves to the file picked and where from, or null. With nothing in My files the tool could open, it
 * goes straight to the browser's chooser while the press is fresh. Render `dialog`.
 */
export function usePickFile(title?: string) {
  const [asking, setAsking] = useState<{
    accept: string;
    resolve: (picked: Picked | null) => void;
  } | null>(null);
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  // Leaving the page answers "nothing" to a chooser still open.
  useEffect(
    () => () => {
      asking?.resolve(null);
    },
    [asking],
  );

  const pick = useCallback(async (accept: string): Promise<Picked | null> => {
    await loadFiles();
    const state = filesState();
    const store = storeOf(state);
    if (store) {
      // The cloud's first list still on its way: nothing here yet isn't nothing there, so the chooser waits for it.
      const waiting = store.waiting ?? false;
      const all = await store.all().catch(() => null);
      const fresh = (
        navigator as Navigator & { userActivation?: { isActive: boolean } }
      ).userActivation?.isActive;
      if (all && !waiting && eligibleFiles(all, accept).length === 0 && fresh) {
        const file = await chooseFromDevice(accept);
        return file ? { file, from: "device" } : null;
      }
    }
    if (!live.current) return null;
    return new Promise<Picked | null>((resolve) =>
      setAsking({ accept, resolve }),
    );
  }, []);

  const finish = (picked: Picked | null) => {
    asking?.resolve(picked);
    // Only its own: a later question may be open by now.
    setAsking((now) => (now === asking ? null : now));
  };

  const dialog = asking ? (
    <PickFileDialog
      accept={asking.accept}
      {...(title ? { title } : {})}
      onPick={(file) => finish({ file, from: "my-files" })}
      onDevice={() => {
        void chooseFromDevice(asking.accept).then((file) => {
          if (file) finish({ file, from: "device" });
        });
      }}
      onClose={() => finish(null)}
    />
  ) : null;
  return { pick, dialog };
}

/**
 * "From My files" beside a page's own Open button: shown where My files is set up and holds a file
 * `accept` takes (or is waiting for the browser's OK, when it can't tell). Opens the chooser with My
 * files only; `onFile` gets the File picked.
 */
export function FromMyFiles({
  accept,
  onFile,
  title,
  size = "sm",
  className,
  disabled,
  plainClassName,
  testId = "from-my-files",
}: {
  accept: string;
  onFile: (file: File) => void;
  title?: string;
  size?: "sm" | "md";
  className?: string;
  disabled?: boolean;
  /** A plain <button> with these classes, for a panel with its own button look (the media player). */
  plainClassName?: string;
  testId?: string;
}) {
  const state = useFilesState();
  const store = storeOf(state);
  const { files } = useAllFiles(store);
  const [open, setOpen] = useState(false);
  const any = files ? eligibleFiles(files, accept).length > 0 : false;
  if (!canPickFromMyFiles(state)) return null;
  if (state.status !== "locked" && !any) return null;
  return (
    <>
      {plainClassName ? (
        <button
          type="button"
          className={plainClassName}
          data-testid={testId}
          disabled={disabled}
          onClick={() => setOpen(true)}
        >
          {t("From My files")}
        </button>
      ) : (
        <Button
          size={size}
          {...(className ? { className } : {})}
          icon={<Icon name="folder" size={16} />}
          data-testid={testId}
          disabled={disabled}
          onClick={() => setOpen(true)}
        >
          {t("From My files")}
        </Button>
      )}
      {open && (
        <PickFileDialog
          accept={accept}
          {...(title ? { title } : {})}
          onPick={(file) => {
            setOpen(false);
            onFile(file);
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
