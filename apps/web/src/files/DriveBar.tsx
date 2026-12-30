import { useEffect, useState } from "react";
import { classes } from "../app/classes";
import { Icon } from "../app/icons";
import { showNotice } from "../app/undo";
import { t, tn } from "../i18n";
import { Button, Card, Notice } from "../ui";
import { useFolderButton } from "./ChooseFolder";
import { ConnectDrive } from "./ConnectDrive";
import type { DriveSync, EarlierFiles, FilesState } from "./location";
import type { FileStore } from "./store";
import type { SyncStatus } from "./sync/sync-engine";
import styles from "./MyFilesPage.module.css";

const c = classes(styles);

/** How syncing is going, kept up to date. */
export function useStatus(
  sync: DriveSync | null | undefined,
): SyncStatus | null {
  const [, update] = useState(0);
  useEffect(() => sync?.onStatus(() => update((n) => n + 1)), [sync]);
  return sync?.status() ?? null;
}

/** How long files may wait before it is worth a word: most are up sooner, and nothing should flash by. */
const WAITS_MS = 10_000;

/**
 * Files wait to go up, and the browser may clear them: it hasn't promised to keep this site's storage. After a while
 * without a visit Safari does (docs/features/my-files.md).
 */
function useMayBeCleared(waits: boolean): boolean {
  const [may, setMay] = useState(false);
  useEffect(() => {
    if (!waits) return setMay(false);
    let gone = false;
    const timer = window.setTimeout(() => {
      const asked = navigator.storage?.persisted?.() ?? Promise.resolve(false);
      void asked.catch(() => false).then((lasting) => gone || setMay(!lasting));
    }, WAITS_MS);
    return () => {
      gone = true;
      window.clearTimeout(timer);
    };
  }, [waits]);
  return may;
}

function statusText({
  state,
  waiting,
  syncedAt,
  uploading,
}: SyncStatus): string {
  switch (state) {
    case "syncing":
      if (uploading)
        return tn(
          uploading.files,
          "Uploading {count} file",
          "Uploading {count} files",
        );
      return t("Syncing…");
    case "offline":
      return waiting
        ? tn(
            waiting,
            "Offline: {count} file waits to go up",
            "Offline: {count} files wait to go up",
          )
        : t("Offline");
    case "signed-out":
      return t("Not connected any more");
    case "error":
      return t("Couldn't sync. It tries again by itself.");
    case "not-started":
    case "other-connection":
      return t("Not started");
    case "idle":
      if (waiting)
        return tn(
          waiting,
          "{count} file waits to go up",
          "{count} files wait to go up",
        );
      return syncedAt ? t("Up to date") : t("Syncing…");
  }
}

/** Google Drive in My files: how it is going, and what only the musician can decide. */
export function DriveBar({
  state,
}: {
  state: Extract<FilesState, { store: FileStore }>;
}) {
  const { sync, connect, store } = state;
  const status = useStatus(sync);
  const [busy, setBusy] = useState(false);
  // In a picked folder the files are the musician's own; when Drive is full, that says it.
  const mayBeCleared = useMayBeCleared(
    state.status === "cloud" && Boolean(status?.waiting) && !status?.full,
  );
  const folder = useFolderButton(state, "sm");
  // With a folder picked already, its own bar changes it.
  const choose = state.status === "cloud" ? folder.button : null;
  if (!sync || !status) {
    const kept = state.status === "cloud";
    if (!kept && !connect) return null;
    return (
      <>
        <Notice
          tone={kept ? "warn" : "info"}
          role="status"
          data-testid="drive-off"
          action={
            (connect || choose) && (
              <span className={c("folder-bar-actions")}>
                {connect && <ConnectDrive connect={connect} size="sm" />}
                {choose}
              </span>
            )
          }
        >
          {kept
            ? t(
                "These files are only in this browser. Download the ones you want to keep: clearing browsing data deletes them. New saves go to your Downloads folder.",
              )
            : t(
                "Connect your Google Drive to have these files on every device you sign in on.",
              )}
        </Notice>
        {folder.problem}
      </>
    );
  }
  const run = (work: () => Promise<void>) => {
    setBusy(true);
    work()
      .catch(() => showNotice(t("That didn't work. Try again.")))
      .finally(() => setBusy(false));
  };
  const asks =
    status.state === "not-started" || status.state === "other-connection";
  return (
    <>
      <Card
        tone="sunken"
        pad="sm"
        className={c("folder-bar")}
        data-testid="drive-bar"
      >
        <span className={c("folder-bar-name")}>
          <Icon name="folder" size={18} />
          <span>
            Google Drive › Practice Lab
            <span className={c("muted", "drive-status")}>
              <span role="status">{statusText(status)}</span>
              {/* Apart, so a screen reader hears the words once and not each percent. */}
              {status.state === "syncing" && status.uploading && (
                <span aria-hidden="true">
                  {`, ${status.uploading.allPercent}%`}
                </span>
              )}
            </span>
          </span>
        </span>
        <span className={c("folder-bar-actions")}>
          {connect && <ConnectDrive connect={connect} size="sm" again />}
          {choose}
          <Button
            size="sm"
            variant="ghost"
            data-testid="disconnect-drive"
            disabled={busy}
            // One press does it: every file stays, here and in Drive, and Connect brings it back.
            onClick={() =>
              run(async () => {
                const { cancelled } = await sync.disconnect();
                showNotice(
                  cancelled
                    ? t(
                        "Google Drive is disconnected. Your files stay there, and the ones on this device stay here.",
                      )
                    : t(
                        "Google Drive is disconnected, and your files stay in both places. Google may still list Practice Lab in your Google Account, under third-party connections. You can remove it there.",
                      ),
                );
              })
            }
          >
            {t("Disconnect")}
          </Button>
        </span>
      </Card>
      {folder.problem}
      {asks && <SyncFolder sync={sync} store={store} status={status} />}
      {mayBeCleared && (
        <Notice tone="warn" role="status" data-testid="keep-page-open">
          {t(
            "Not everything is in your Google Drive yet. Keep this page open until it is.",
          )}
        </Notice>
      )}
      {status.full && (
        <Notice tone="warn" role="status">
          {t(
            "Your Google Drive is full. New files stay on this device until there is room.",
          )}
        </Notice>
      )}
      {status.kept > 0 && (
        <Notice
          tone="warn"
          role="status"
          action={
            <Button
              size="sm"
              disabled={busy}
              onClick={() => run(() => sync.uploadKept())}
            >
              {t("Upload again")}
            </Button>
          }
        >
          {tn(
            status.kept,
            "{count} file went from your Google Drive and was kept here.",
            "{count} files went from your Google Drive and were kept here.",
          )}
        </Notice>
      )}
    </>
  );
}

/** Files of an account connected before: they go to this one only after a yes. */
export function EarlierFilesNotice({
  earlier,
  service = "Google Drive",
}: {
  earlier: EarlierFiles;
  /** The one connected now, or that can be. */
  service?: string;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <Notice
      tone="info"
      role="status"
      data-testid="earlier-files"
      action={
        <Button
          size="sm"
          data-testid="add-earlier-files"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            earlier
              .add()
              .catch(() => showNotice(t("That didn't work. Try again.")))
              .finally(() => setBusy(false));
          }}
        >
          {t("Add them here")}
        </Button>
      }
    >
      {tn(
        earlier.count,
        "{count} file in this browser is from another account you connected before. It stays apart. If you add it here, it goes to your {service} too, whenever that is connected.",
        "{count} files in this browser are from another account you connected before. They stay apart. If you add them here, they go to your {service} too, whenever that is connected.",
        { service },
      )}
    </Notice>
  );
}

/** A picked folder that already has files: they go up only after a yes that says how many. */
function SyncFolder({
  sync,
  store,
  status,
}: {
  sync: DriveSync;
  store: FileStore;
  status: SyncStatus;
}) {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    store.all().then(
      (files) => {
        if (live) setCount(files.filter((file) => !file.away).length);
      },
      () => {},
    );
    return () => {
      live = false;
    };
  }, [store]);
  if (count === null) return null;
  return (
    <Notice
      tone="info"
      role="status"
      data-testid="sync-folder"
      action={
        <Button
          size="sm"
          variant="primary"
          data-testid="sync-folder-yes"
          onClick={() => void sync.begin()}
        >
          {t("Sync this folder too")}
        </Button>
      }
    >
      {status.state === "other-connection" &&
        `${t("This folder was synced with another account before.")} `}
      {tn(
        count,
        "{count} file in this folder goes to your Google Drive.",
        "{count} files in this folder go to your Google Drive.",
      )}
    </Notice>
  );
}
