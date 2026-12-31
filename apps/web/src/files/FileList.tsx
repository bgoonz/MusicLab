import { focusIfLost } from "../app/interaction/motion";
import { cloudName } from "./connect/cloud-name";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { currentPlatform } from "../sandbox/offline-sandbox";
import { useNavigate } from "react-router";
import {
  FILE_PICK_MAX_BYTES,
  ToolFileError,
  composing,
} from "@practice-lab/protocol";
import { classes } from "../app/interaction/classes";
import { useConfirm } from "../app/interaction/ConfirmDialog";
import { Icon, type IconName } from "../app/frame/icons";
import { plainMessage } from "../app/load-state";
import { Modal } from "../app/interaction/Modal";
import { showUndo } from "../app/interaction/undo";
import { useServices } from "../app/services";
import { t, tn, intlLocale } from "../i18n";
import { askImport, importToolFile, timeAgo } from "../library/export/files";
import { templatePath } from "../library/practice-pages/practice-routes";
import { TEMPLATE_IDS } from "../library/templates/templates";
import { useListedTemplates } from "../library/templates/useTemplateStatus";
import { downloadCopy } from "../services/files/download";
import { Button, Notice } from "../ui";
import {
  FOLDERS,
  LESSONS,
  TOP_FOLDERS,
  extensionOf,
  isKnownFolder,
  kindOf,
  typeFor,
  typedName,
} from "./layout";
import { useStatus } from "./connect/DriveBar";
import { defaultToolFor, handToTool, type DefaultTool } from "./opening/open-in";
import { cloudProblem, readEntry } from "./opening/read-entry";
import { placeText } from "./saving/SavedToast";
import { showInTab } from "./opening/show-in-tab";
import {
  samePath,
  type FileEntry,
  type FileStore,
  type OpenedFile,
} from "./store";
import { useFilesState } from "./useFiles";
import styles from "./MyFilesPage.module.css";

const c = classes(styles);

/** How big a deleted file may be to wait in memory for Undo. */
const UNDO_BYTES = 50 * 1024 * 1024;

const keyOf = (file: FileEntry) => [...file.path, file.name].join("/");

/**
 * Text files the browser shows safely as plain text in a new tab (never HTML or SVG: they'd run scripts). Not MusicXML
 * or a backup, which are only code to a musician.
 */
const TEXT = new Set(["txt", "csv", "md", "abc", "tsv", "vtt"]);

const OTHER_ICONS: Record<string, IconName> = {
  mid: "music",
  midi: "music",
  musicxml: "music",
  mxl: "music",
  abc: "music",
  pdf: "music",
  ics: "calendar",
  json: "archive",
  zip: "archive",
  csv: "guides",
  txt: "guides",
  md: "guides",
  vtt: "guides",
};

function iconFor(file: FileEntry): IconName {
  switch (kindOf(file.name)) {
    case "audio":
    case "video":
      return "audio";
    case "image":
      return "music";
    case "tool":
      return "templates";
    default:
      return OTHER_ICONS[extensionOf(file.name)] ?? "file";
  }
}

/** "512 bytes", "48 KB", "3.2 MB". */
export function sizeText(bytes: number) {
  if (bytes < 1_000) return tn(bytes, "{count} byte", "{count} bytes");
  if (bytes < 1_000_000)
    return t("{count} KB", { count: Math.max(1, Math.round(bytes / 1_000)) });
  return t("{count} MB", {
    count: (bytes / 1_000_000).toLocaleString(intlLocale(), {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }),
  });
}

interface ListProps {
  store: FileStore;
  /** Every file, for the Move dialog's folders. */
  files: readonly FileEntry[];
  list: readonly FileEntry[];
  onChange: () => void;
  /** A file to open and scroll to (the toast's Show). */
  picked: string | null;
  /** Show each file's folder (Recent, search results). */
  showPlace?: boolean;
}

/** Files as rows; a tap opens one in place with its preview and actions. */
export function FileList({
  store,
  files,
  list,
  onChange,
  picked,
  showPlace,
}: ListProps) {
  const [open, setOpen] = useState<string | null>(() => {
    const found = picked
      ? list.find((file) => file.name === picked)
      : undefined;
    return found ? keyOf(found) : null;
  });
  const rows = useRef<HTMLUListElement>(null);
  const followed = useRef<{ from: string; to: string; at: number } | null>(
    null,
  );
  // A renamed or moved file is another row once the list is read again: the keyboard goes along, or stays at its place.
  useEffect(() => {
    const next = followed.current;
    if (!next) return;
    const at = list.findIndex((file) => keyOf(file) === next.to);
    if (at < 0 && list.some((file) => keyOf(file) === next.from)) return;
    followed.current = null;
    focusIfLost(() =>
      rows.current?.children[
        at < 0 ? Math.min(next.at, list.length - 1) : at
      ]?.querySelector("button"),
    );
  }, [list]);
  const state = useFilesState();
  const uploading = useStatus("sync" in state ? state.sync : null)?.uploading;
  return (
    <ul ref={rows} className={c("file-list")} data-testid="file-list">
      {list.map((file, at) => {
        const key = keyOf(file);
        return (
          <FileRow
            key={key}
            file={file}
            store={store}
            files={files}
            open={open === key}
            scrollTo={picked === file.name && open === key}
            showPlace={showPlace}
            uploading={
              uploading &&
              uploading.file.name === file.name &&
              samePath(uploading.file.path, file.path)
                ? uploading.percent
                : null
            }
            onToggle={() => setOpen(open === key ? null : key)}
            onChange={(next) => {
              if (next) {
                setOpen(keyOf(next));
                followed.current = { from: key, to: keyOf(next), at };
              }
              onChange();
            }}
          />
        );
      })}
    </ul>
  );
}

function FileRow({
  file,
  store,
  files,
  open,
  scrollTo,
  showPlace,
  uploading,
  onToggle,
  onChange,
}: {
  file: FileEntry;
  store: FileStore;
  files: readonly FileEntry[];
  open: boolean;
  scrollTo: boolean;
  showPlace?: boolean;
  /** How much of it has gone up, in percent, while it does. */
  uploading: number | null;
  onToggle: () => void;
  onChange: (renamedOrMoved?: FileEntry) => void;
}) {
  const row = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (scrollTo) row.current?.scrollIntoView({ block: "center" });
  }, [scrollTo]);
  const id = `file-${keyOf(file).replace(/[^a-z0-9]+/gi, "-")}`;
  return (
    <li ref={row} className={c("file", open && "open")} data-testid="file-row">
      <button
        type="button"
        className={c("file-head")}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={onToggle}
      >
        <span className={c("file-icon")}>
          <Icon name={iconFor(file)} size={20} />
        </span>
        <span className={c("file-text")}>
          <strong className={c("file-name")} data-help-private>
            {file.name}
          </strong>
          <span className={c("muted")}>
            {showPlace && file.path.length > 0 && (
              <span data-help-private>{placeText(file.path)} · </span>
            )}
            {sizeText(file.size)} ·{" "}
            {/* In place of its age, so the line stays one line. */}
            {uploading === null
              ? timeAgo(file.modified)
              : t("Uploading, {count}%", { count: uploading })}
            {file.away &&
              store.cloud &&
              ` · ${t("in {cloud}", { cloud: cloudName(store.cloud) })}`}
          </span>
        </span>
        <span className={c("chevron")} aria-hidden="true">
          <Icon name="more" size={18} />
        </span>
      </button>
      {open && (
        <FileDetails
          id={id}
          file={file}
          store={store}
          files={files}
          onChange={onChange}
        />
      )}
    </li>
  );
}

function Preview({ file, store }: { file: FileEntry; store: FileStore }) {
  const kind = kindOf(file.name);
  const [opened, setOpened] = useState<OpenedFile | null>(null);
  const [failed, setFailed] = useState<{ file: FileEntry; why: string } | null>(
    null,
  );
  const [tries, setTries] = useState(0);
  // It comes from the cloud first: that takes a while, and its place says so.
  const [comes] = useState(file.away);
  const latest = useRef(file);
  latest.current = file;
  // Not the entry itself: each reading of the list makes a new one, and opening the file again stops what plays.
  // Whole seconds, as some clouds keep them.
  const same = `${keyOf(file)} ${file.size} ${Math.floor(file.modified / 1_000)}`;
  // What couldn't be opened is tried again with the next reading of the list.
  useEffect(() => {
    if (failed && failed.file !== file) setTries((n) => n + 1);
  }, [failed, file]);
  useEffect(() => {
    if (kind !== "audio" && kind !== "video" && kind !== "image") return;
    let live = true;
    let mine: OpenedFile | null = null;
    const { current } = latest;
    store.open(current).then(
      (result) => {
        if (live) {
          mine = result;
          setOpened(result);
          setFailed(null);
        } else result.release();
      },
      (error: unknown) => {
        if (!live) return;
        const why =
          cloudProblem(error, current.name) ??
          t("“{name}” couldn't be opened. It may have been moved.", {
            name: current.name,
          });
        setFailed({ file: current, why });
      },
    );
    return () => {
      live = false;
      mine?.release();
    };
  }, [same, store, kind, tries]);
  if (!opened)
    return failed || (comes && kind !== "tool" && kind !== "other") ? (
      <p
        className={c("preview-wait", "muted")}
        role="status"
        data-help-private={failed ? true : undefined}
      >
        {failed ? failed.why : t("Opening…")}
      </p>
    ) : null;
  // A lesson recording is a video; a take saved as .webm is sound, which <audio> plays without a black box.
  const asVideo =
    kind === "video" &&
    (file.path.some((part) => part.toLowerCase() === LESSONS.toLowerCase()) ||
      ["mp4", "m4v", "mov"].includes(extensionOf(file.name)));
  if (kind === "image")
    return (
      <img className={c("preview-image")} src={opened.url} alt={file.name} />
    );
  if (asVideo)
    return (
      <video
        className={c("preview-video")}
        src={opened.url}
        controls
        playsInline
        preload="metadata"
      />
    );
  if (kind === "audio" || kind === "video")
    return (
      <audio
        className={c("preview-audio")}
        src={opened.url}
        controls
        preload="metadata"
        data-testid="file-audio"
      />
    );
  return null;
}

function FileDetails({
  id,
  file,
  store,
  files,
  onChange,
}: {
  id: string;
  file: FileEntry;
  store: FileStore;
  files: readonly FileEntry[];
  onChange: (renamedOrMoved?: FileEntry) => void;
}) {
  const navigate = useNavigate();
  const { tools } = useServices();
  const { confirm, choose, dialog } = useConfirm();
  const inBrowser = useFilesState().status === "cloud";
  const [mode, setMode] = useState<"actions" | "rename" | "move">("actions");
  const renameButton = useRef<HTMLButtonElement>(null);
  const moveButton = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const kind = kindOf(file.name);
  const ext = extensionOf(file.name);
  // Its own tool, unless an admin has taken that off the site.
  const { state } = useListedTemplates();
  const found = defaultToolFor(file.name);
  const itsTool = found && state(found.file) === "listed" ? found : null;
  const [opening, setOpening] = useState(false);
  const shown = useRef(true);
  useEffect(() => {
    shown.current = true;
    return () => void (shown.current = false);
  }, []);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setProblem("");
    try {
      await work();
    } catch (error) {
      setProblem(
        error instanceof ToolFileError
          ? t("That isn't a valid tool file. {error}", { error: error.message })
          : (cloudProblem(error, file.name) ?? plainMessage(error)),
      );
    } finally {
      setBusy(false);
    }
  }

  const openTool = () =>
    run(async () => {
      const blob = await store.read(file);
      const record = await importToolFile(
        new File([blob], file.name, { type: "text/html" }),
        tools,
        TEMPLATE_IDS,
        askImport(choose),
      );
      if (record) void navigate(`/t/${record.id}`);
    });

  const openInItsTool = (tool: DefaultTool) => {
    setOpening(true);
    return run(async () => {
      if (tool.by === "input" && file.size > FILE_PICK_MAX_BYTES)
        throw new Error(
          t("This file is too big to open in a tool (over {count} MB).", {
            count: FILE_PICK_MAX_BYTES / 1_000_000,
          }),
        );
      // Read first, from Google Drive too: what goes wrong with the file is said here, beside it.
      const opened = await readEntry(store, file);
      // They closed the file or left the page while it came: don't pull them along.
      if (!shown.current) return;
      handToTool(tool, opened);
      void navigate(templatePath(tool.file));
    }).finally(() => setOpening(false));
  };

  const openInTab = () =>
    run(() =>
      showInTab(
        () => store.read(file),
        ext === "pdf" ? "application/pdf" : "text/plain;charset=utf-8",
      ),
    );

  const remove = () => {
    // The question whether it should go everywhere is behind us, and Undo brings it back.
    if (file.kept && file.size <= UNDO_BYTES && store.removeKept)
      return void run(async () => {
        const putBack = await store.removeKept!(file);
        onChange();
        showUndo({
          message: t("Deleted {what}.", { what: file.name }),
          onUndo: () => putBack().then(() => onChange()),
        });
      });
    void confirm({
      title: t("Delete {name}?", { name: file.name }),
      privateTitle: true,
      body:
        store.synced && store.cloud
          ? t(
              file.unsent
                ? "It goes from My files on all your devices. It isn't in {cloud} as it is here, so this can't be undone."
                : "It goes from My files on all your devices and from {cloud}, where you can still get it back for 30 days.",
              { cloud: cloudName(store.cloud) },
            )
          : store.backing === "app"
            ? currentPlatform() === "android"
              ? t("It can't be undone.")
              : t(
                  "It goes from My files and from the Files app. This can't be undone.",
                )
            : inBrowser
              ? t("It goes from this browser. This can't be undone.")
              : t(
                  "It goes from the folder on this computer. This can't be undone.",
                ),
      action: t("Delete"),
    }).then((ok) => {
      if (ok)
        void run(async () => {
          // Refused when it changed meanwhile: the list then shows it as it is now.
          await store.remove(file).finally(() => onChange());
        });
    });
  };

  return (
    <div id={id} className={c("file-details")}>
      <Preview file={file} store={store} />
      {mode === "rename" ? (
        <RenameForm
          file={file}
          busy={busy}
          onCancel={() => {
            setMode("actions");
            focusIfLost(() => renameButton.current);
          }}
          onSave={(name) =>
            void run(async () => {
              const renamed = await store.rename(file, name);
              setMode("actions");
              onChange(renamed);
            })
          }
        />
      ) : (
        <div className={c("file-actions")}>
          {kind === "tool" && (
            <Button
              size="sm"
              variant="primary"
              disabled={busy}
              onClick={() => void openTool()}
            >
              {t("Open in Library")}
            </Button>
          )}
          {itsTool && (
            <Button
              size="sm"
              variant="primary"
              icon={
                opening ? (
                  <span className={c("opening-file spinner")} />
                ) : (
                  <Icon name="templates" size={16} />
                )
              }
              disabled={busy}
              data-testid="file-open-in"
              onClick={() => void openInItsTool(itsTool)}
            >
              {t("Open in {tool}", { tool: itsTool.title })}
            </Button>
          )}
          <span className="sr-only" role="status">
            {opening && t("Opening…")}
          </span>
          {store.share ? (
            <Button
              size="sm"
              icon={<Icon name="share" size={16} />}
              disabled={busy}
              data-testid="file-share"
              onClick={() =>
                void run(async () => void (await store.share!(file)))
              }
            >
              {t("Share")}
            </Button>
          ) : (
            <>
              {(TEXT.has(ext) || ext === "pdf") && (
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() => void openInTab()}
                >
                  {t("Open in a new tab")}
                </Button>
              )}
              <Button
                size="sm"
                icon={<Icon name="download" size={16} />}
                disabled={busy}
                data-testid="file-download"
                onClick={() =>
                  void run(async () => {
                    const blob = await store.read(file);
                    downloadCopy(
                      file.name,
                      new Blob([blob], { type: typeFor(file.name) }),
                    );
                  })
                }
              >
                {t("Download a copy")}
              </Button>
            </>
          )}
          <span className={c("file-actions-end")}>
            <Button
              ref={renameButton}
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => setMode("rename")}
            >
              {t("Rename")}
            </Button>
            <Button
              ref={moveButton}
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => setMode("move")}
            >
              {t("Move")}
            </Button>
            <Button
              size="sm"
              variant="danger"
              disabled={busy}
              data-testid="file-delete"
              onClick={remove}
            >
              {t("Delete")}
            </Button>
          </span>
        </div>
      )}
      {problem && (
        <Notice tone="bad" role="alert" data-help-private>
          {problem}
        </Notice>
      )}
      {mode === "move" && (
        <MoveDialog
          file={file}
          files={files}
          store={store}
          onClose={() => setMode("actions")}
          onMove={(to) => {
            // Closed first: the row shows it is busy, and why a move didn't work.
            setMode("actions");
            void run(async () => onChange(await store.move(file, to))).then(
              () => focusIfLost(() => moveButton.current),
            );
          }}
        />
      )}
      {dialog}
    </div>
  );
}

function RenameForm({
  file,
  busy,
  onCancel,
  onSave,
}: {
  file: FileEntry;
  busy: boolean;
  onCancel: () => void;
  onSave: (name: string) => void;
}) {
  const ext = extensionOf(file.name);
  const base = ext ? file.name.slice(0, -(ext.length + 1)) : file.name;
  const [value, setValue] = useState(base);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const name = typedName(file.name, value);
    if (name === file.name) return onCancel();
    onSave(name);
  };
  return (
    <form className={c("rename")} onSubmit={submit}>
      <label className="field-label" htmlFor="file-rename">
        {t("New name")}
      </label>
      <span className={c("rename-field")}>
        <input
          id="file-rename"
          type="text"
          value={value}
          maxLength={120}
          autoFocus
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape" && !composing(event)) onCancel();
          }}
        />
        {ext && <span className={c("muted")}>.{ext}</span>}
      </span>
      <span className={c("rename-actions")}>
        <Button size="sm" variant="ghost" onClick={onCancel}>
          {t("Cancel")}
        </Button>
        <Button size="sm" variant="primary" type="submit" disabled={busy}>
          {t("Save")}
        </Button>
      </span>
    </form>
  );
}

/** The musician's own folders that hold nothing yet, which `files` can't name. The app's own come from TOP_FOLDERS. */
export async function emptyFolders(
  store: FileStore,
  path: readonly string[] = [],
): Promise<string[][]> {
  const entries = await store.list(path);
  const inside = entries.filter((entry) => entry.kind === "folder");
  const found = await Promise.all(
    inside.map(async ({ name }) => {
      const at = [...path, name];
      // Deep enough for anyone's folders, and never lost in a linked one.
      const below = at.length < 6 ? await emptyFolders(store, at) : [];
      return isKnownFolder(name) && path.length === 0 ? below : [at, ...below];
    }),
  );
  return found.flat();
}

/** The folders a file can move to: every top folder, every folder that already holds files, and the `empty` ones. */
function destinations(
  files: readonly FileEntry[],
  empty: readonly string[][],
): string[][] {
  const seen = new Map<string, string[]>();
  const add = (path: string[]) => {
    const key = path.join("/").toLowerCase();
    if (!seen.has(key)) seen.set(key, path);
  };
  for (const id of TOP_FOLDERS) add([FOLDERS[id].name]);
  for (const file of files)
    for (let depth = 1; depth <= file.path.length; depth++)
      add(file.path.slice(0, depth));
  for (const path of empty) add(path);
  const order = (path: string[]) => {
    const top = TOP_FOLDERS.findIndex(
      (id) => FOLDERS[id].name.toLowerCase() === path[0]?.toLowerCase(),
    );
    return top < 0 ? TOP_FOLDERS.length : top;
  };
  return [...seen.values()].sort(
    (a, b) => order(a) - order(b) || a.join("/").localeCompare(b.join("/")),
  );
}

function MoveDialog({
  file,
  files,
  store,
  onClose,
  onMove,
}: {
  file: FileEntry;
  files: readonly FileEntry[];
  store: FileStore;
  onClose: () => void;
  onMove: (to: string[]) => void;
}) {
  const [empty, setEmpty] = useState<string[][]>([]);
  useEffect(() => {
    let live = true;
    // Unread, the list is still the folders with files.
    emptyFolders(store).then(
      (found) => live && setEmpty(found),
      () => {},
    );
    return () => void (live = false);
  }, [store]);
  const places = destinations(files, empty).filter(
    (path) => !samePath(path, file.path),
  );
  return (
    <Modal
      className={c("move-dialog")}
      aria-labelledby="move-title"
      onClose={onClose}
    >
      <h2 id="move-title" data-help-private>
        {t("Move {name}", { name: file.name })}
      </h2>
      <ul className={c("move-list")}>
        {places.map((path) => (
          <li key={path.join("/")}>
            <button
              type="button"
              className={c("move-place", path.length > 1 && "nested")}
              onClick={() => onMove(path)}
            >
              <Icon name="folder" size={18} />
              <span
                data-help-private={
                  path.length > 1 || !isKnownFolder(path[0]!) || undefined
                }
              >
                {path.length > 1
                  ? path[path.length - 1]
                  : isKnownFolder(path[0]!)
                    ? t(path[0]!)
                    : path[0]}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className={c("move-actions")}>
        <Button onClick={onClose}>{t("Cancel")}</Button>
      </div>
    </Modal>
  );
}
