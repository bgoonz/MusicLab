import { useEffect, useState } from "react";
import { classes } from "../app/classes";
import { Icon } from "../app/icons";
import { showNotice } from "../app/undo";
import { t, tn } from "../i18n";
import { Button, Card, Notice } from "../ui";
import { cloudName } from "./cloud-name";
import { ConnectDrive } from "./ConnectDrive";
import type { DriveSync, FilesState } from "./location";
import type { FileStore } from "./store";
import { IS_NATIVE } from "../platform";
import { KEEP_OPEN_BYTES } from "./sync-on";
import type { SyncStatus } from "./sync/sync-engine";
import styles from "./MyFilesPage.module.css";

const c = classes(styles);

function useStatus(sync: DriveSync | null | undefined): SyncStatus | null {
  const [, update] = useState(0);
  useEffect(() => sync?.onStatus(() => update((n) => n + 1)), [sync]);
  return sync?.status() ?? null;
}

function statusText({ state, waiting, syncedAt }: SyncStatus): string {
  switch (state) {
    case "syncing":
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

/** Google Drive or Dropbox in My files: how it is going, and what only the musician can decide. */
export function DriveBar({
  state,
}: {
  state: Extract<FilesState, { store: FileStore }>;
}) {
  const { sync, connect = [], store } = state;
  const status = useStatus(sync);
  const [busy, setBusy] = useState(false);
  if (!sync || !status) {
    const kept = state.status === "cloud";
    if (!kept && !connect.length) return null;
    return (
      <Notice
        tone={kept ? "warn" : "info"}
        role="status"
        data-testid="drive-off"
        action={connect.map((each) => (
          <ConnectDrive key={each.service} connect={each} size="sm" />
        ))}
      >
        {kept
          ? t(
              "These files are only in this browser. Download the ones you want to keep: clearing browsing data deletes them. New saves go to your Downloads folder.",
            )
          : t(
              "Connect your own cloud storage to have these files on every device you sign in on.",
            )}
      </Notice>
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
            <span className={c("muted", "drive-status")} role="status">
              {statusText(status)}
            </span>
          </span>
        </span>
        <span className={c("folder-bar-actions")}>
          {connect.map((each) => (
            <ConnectDrive key={each.service} connect={each} size="sm" again />
          ))}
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
      {asks && (
        <SyncFolder
          sync={sync}
          store={store}
          status={status}
          app={state.status === "app"}
        />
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
          onClick={() => void sync.begin()}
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
