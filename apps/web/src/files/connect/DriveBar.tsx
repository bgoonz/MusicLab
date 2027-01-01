import { useEffect, useState } from "react";
import { classes } from "../../app/interaction/classes";
import { Icon } from "../../app/frame/icons";
import { RetryNotice } from "../../app/interaction/undo-and-retry/RetryNotice";
import { showNotice } from "../../app/interaction/undo-and-retry/undo";
import { t, tn } from "../../i18n";
import { Button, Card, Notice } from "../../ui";
import { cloudName } from "./cloud-name";
import { useFolderButton } from "../storage/ChooseFolder";
import { ConnectDrive } from "./ConnectDrive";
import type { DriveSync, EarlierFiles, FilesState } from "../storage/location";
import type { FileStore } from "../store";
import { IS_NATIVE } from "../../platform";
import { KEEP_OPEN_BYTES } from "../flags";
import type { SyncStatus } from "../sync/sync-engine";
import styles from "../MyFilesPage.module.css";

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
 * without a visit Safari does (docs/features/app/my-files.md).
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

/** The screens for moving to the other service, for someone it is offered to. Without them the page is as it was. */
function useMoveFiles(wanted: boolean) {
  const [screens, setScreens] = useState<typeof import("./MoveFiles") | null>(
    null,
  );
  useEffect(() => {
    if (!wanted) return;
    let live = true;
    import("./MoveFiles").then(
      (loaded) => live && setScreens(loaded),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [wanted]);
  return wanted ? screens : null;
}

/** Google Drive or Dropbox in My files: how it is going, and what only the musician can decide. */
export function DriveBar({
  state,
}: {
  state: Extract<FilesState, { store: FileStore }>;
}) {
  const { sync, connect = [], store, move = null } = state;
  const status = useStatus(sync);
  const [busy, setBusy] = useState(false);
  // In a picked folder the files are the musician's own; when Drive is full, that says it.
  const mayBeCleared = useMayBeCleared(
    state.status === "cloud" && Boolean(status?.waiting) && !status?.full,
  );
  const folder = useFolderButton(state, "sm");
  const moving = useMoveFiles(move !== null);
  // Once it was up to date the button stays: each round would take it away otherwise.
  const upToDate =
    status?.state === "idle" && !status.waiting && status.syncedAt !== null;
  const [wasUpToDate, setWasUpToDate] = useState(false);
  if (upToDate && !wasUpToDate) setWasUpToDate(true);
  // With a folder picked already, its own bar changes it.
  const choose = state.status === "cloud" ? folder.button : null;
  if (!sync || !status) {
    const kept = state.status === "cloud";
    if (!kept && !connect.length) return null;
    return (
      <>
        <Notice
          tone={kept ? "warn" : "info"}
          role="status"
          data-testid="drive-off"
          action={
            (connect.length > 0 || choose) && (
              <span className={c("folder-bar-actions")}>
                {connect.map((each) => (
                  <ConnectDrive key={each.service} connect={each} size="sm" />
                ))}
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
                "Connect your own cloud storage to have these files on every device you sign in on.",
              )}
        </Notice>
        {folder.problem}
      </>
    );
  }
  const cloud = cloudName(sync.service);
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
            {cloud} › Practice Lab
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
          {connect.map((each) => (
            <ConnectDrive key={each.service} connect={each} size="sm" again />
          ))}
          {choose}
          {moving &&
            move &&
            wasUpToDate &&
            move.inUse.service === sync.service && (
              <moving.MoveButton sides={move} />
            )}
          <Button
            size="sm"
            variant="ghost"
            data-testid="disconnect-drive"
            disabled={busy}
            // One press does it: every file stays, here and there, and Connect brings it back.
            onClick={() =>
              run(async () => {
                const { cancelled } = await sync.disconnect();
                showNotice(
                  cancelled
                    ? t(
                        "{cloud} is disconnected. Your files stay there, and the ones on this device stay here.",
                        { cloud },
                      )
                    : t(
                        "{cloud} is disconnected, and your files stay in both places. {cloud} may still list Practice Lab among your connected apps. You can remove it there.",
                        { cloud },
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
      {moving && move && <moving.MoveNotes sides={move} open={sync.service} />}
      {asks && (
        <SyncFolder
          sync={sync}
          store={store}
          status={status}
          app={state.status === "app"}
        />
      )}
      {mayBeCleared && (
        <Notice tone="warn" role="status" data-testid="keep-page-open">
          {t(
            "Not everything is in {cloud} yet. Keep this page open until it is.",
            { cloud },
          )}
        </Notice>
      )}
      {status.full && (
        <Notice tone="warn" role="status">
          {t(
            "{cloud} is full. New files stay on this device until there is room.",
            { cloud },
          )}
        </Notice>
      )}
      {IS_NATIVE && (status.sending ?? 0) > KEEP_OPEN_BYTES && (
        <Notice tone="info" role="status" data-testid="keep-open">
          {t("Keep Practice Lab open while this uploads.")}
        </Notice>
      )}
      {status.held > 0 && (
        <Notice
          tone="info"
          role="status"
          data-testid="waits-for-wifi"
          action={
            <Button
              size="sm"
              data-testid="send-now"
              disabled={busy}
              onClick={() => run(() => sync.sendNow())}
            >
              {t("Send now")}
            </Button>
          }
        >
          {tn(
            status.held,
            "{count} big file waits for Wi-Fi.",
            "{count} big files wait for Wi-Fi.",
          )}
        </Notice>
      )}
      {status.failed.length > 0 && (
        <RetryNotice
          message={tn(
            status.failed.length,
            "“{name}” couldn't be sent to {cloud}. It is still here.",
            "{count} files couldn't be sent to {cloud}, such as “{name}”. They are still here.",
            { name: status.failed[0]!, cloud },
          )}
          onRetry={() => run(() => sync.retryFailed())}
        />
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
            "{count} file went from {cloud} and was kept here.",
            "{count} files went from {cloud} and were kept here.",
            { cloud },
          )}
        </Notice>
      )}
    </>
  );
}

/** Files of an account connected before: they go to this one only after a yes. */
export function EarlierFilesNotice({
  earlier,
  cloud,
}: {
  earlier: EarlierFiles;
  /** The one connected now, or that can be. */
  cloud: string;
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
        "{count} file in this browser is from another account you connected before. It stays apart. If you add it here, it goes to {cloud} too, whenever that is connected.",
        "{count} files in this browser are from another account you connected before. They stay apart. If you add them here, they go to {cloud} too, whenever that is connected.",
        { cloud },
      )}
    </Notice>
  );
}

/** A picked folder, or the app's own, that already has files: they go up only after a yes that says how many. */
function SyncFolder({
  sync,
  store,
  status,
  app,
}: {
  sync: DriveSync;
  store: FileStore;
  status: SyncStatus;
  app: boolean;
}) {
  const cloud = cloudName(sync.service);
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
          onClick={() =>
            void sync
              .begin()
              .catch(() => showNotice(t("That didn't work. Try again.")))
          }
        >
          {app ? t("Sync them too") : t("Sync this folder too")}
        </Button>
      }
    >
      {status.state === "other-connection" &&
        `${app ? t("My files here was synced with another account before.") : t("This folder was synced with another account before.")} `}
      {app
        ? tn(
            count,
            "{count} file on this device goes to {cloud}.",
            "{count} files on this device go to {cloud}.",
            { cloud },
          )
        : tn(
            count,
            "{count} file in this folder goes to {cloud}.",
            "{count} files in this folder go to {cloud}.",
            { cloud },
          )}
    </Notice>
  );
}
