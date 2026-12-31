import { apiFetch } from "@practice-lab/protocol";
import { useEffect, useState } from "react";
import { afterStartup } from "../../services/after-startup";
import {
  hasMissedOffline,
  isStuck,
  markNewerBuildLive,
  onRecoveryChange,
} from "../chunk-recovery";
import { databaseEnded, onDatabaseEnded } from "../../services/firebase";
import { classes } from "../interaction/classes";
import { PART_NEEDS_CONNECTION, useOnline } from "./offline";
import { Button } from "../../ui";
import styles from "./UpdateBanner.module.css";
import { t } from "../../i18n";

const c = classes(styles);
const CHECK_EVERY_MS = 5 * 60_000;
const DISMISSED = "practice-lab:update-dismissed";

type DeployMeta = { commit?: string; change?: string };

async function deployed(): Promise<DeployMeta | null> {
  try {
    const response = await apiFetch("never", "/deploy-meta.json", {
      cache: "no-store",
    });
    if (!response.ok) return null;
    const meta = (await response.json()) as DeployMeta;
    return meta.commit ? meta : null;
  } catch {
    return null;
  }
}

/**
 * A single-page app keeps running the code it loaded, so a tab opened before a deploy shows the old
 * app until it's reloaded. This notices a newer deploy (on returning to the tab, and every few
 * minutes) and offers to reload, naming the newest change from the same log as the admin page.
 * Only on the live site, which has deploy-meta.json. Dismissing hides that deploy on this device.
 * Once a newer deploy is known, the next page change is a full page load (ReloadOnNavigate), so the old
 * app never asks for page code the deploy removed.
 */
export function UpdateBanner() {
  const [update, setUpdate] = useState<DeployMeta | null>(null);
  // Part of the app failed to load after a deploy and couldn't reload by itself (chunk-recovery.ts).
  const [stuck, setStuck] = useState(isStuck);
  // The same with no network.
  const [missed, setMissed] = useState(hasMissedOffline);
  // The account left in another tab, which ended the database in this one (services/firebase.ts).
  const [ended, setEnded] = useState(databaseEnded);
  useEffect(() => onDatabaseEnded(() => setEnded(true)), []);
  const online = useOnline();
  useEffect(
    () =>
      onRecoveryChange(() => {
        setStuck(isStuck());
        setMissed(hasMissedOffline());
      }),
    [],
  );
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(DISMISSED) ?? "";
    } catch {
      return ""; // storage blocked: the banner just can't remember a dismissal
    }
  });

  useEffect(() => {
    if (!import.meta.env.PROD) return;
    let loaded: string | null = null;
    let live = true;
    const check = async () => {
      const meta = await deployed();
      if (!live || !meta?.commit) return;
      if (loaded === null) loaded = meta.commit;
      else if (meta.commit !== loaded) {
        markNewerBuildLive();
        setUpdate(meta);
      }
    };
    // The first check records the deployed commit; it waits until the page is on screen.
    const cancel = afterStartup(() => void check());
    const onVisible = () => {
      if (document.visibilityState === "visible") void check();
    };
    document.addEventListener("visibilitychange", onVisible);
    const timer = window.setInterval(() => void check(), CHECK_EVERY_MS);
    return () => {
      live = false;
      cancel();
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(timer);
    };
  }, []);

  if (ended) {
    return (
      <div
        className={c("update-banner")}
        role="alert"
        data-testid="update-banner"
      >
        <span>
          {t(
            "Your account changed in another tab. Reload this page to carry on here.",
          )}
        </span>
        <Button variant="primary" size="sm" onClick={() => location.reload()}>
          {t("Reload")}
        </Button>
      </div>
    );
  }
  if (stuck) {
    return (
      <div
        className={c("update-banner")}
        role="alert"
        data-testid="update-banner"
      >
        <span>
          {t(
            "Practice Lab was just updated. Reload to get the new version. If a tool is being built, wait for it to finish first.",
          )}
        </span>
        <Button variant="primary" size="sm" onClick={() => location.reload()}>
          {t("Reload")}
        </Button>
      </div>
    );
  }
  if (missed) {
    return (
      <div
        className={c("update-banner")}
        role="alert"
        data-testid="update-banner"
      >
        <span>{t(PART_NEEDS_CONNECTION)}</span>
        {online ? (
          <Button variant="primary" size="sm" onClick={() => location.reload()}>
            {t("Reload")}
          </Button>
        ) : null}
      </div>
    );
  }
  if (!update?.commit || dismissed === update.commit) return null;
  const commit = update.commit;
  return (
    <div
      className={c("update-banner")}
      role="status"
      data-testid="update-banner"
    >
      <span>
        {t("A new version of Practice Lab is available.")}
        {update.change ? (
          <strong className={c("change")}>{update.change}</strong>
        ) : null}
      </span>
      <Button variant="primary" size="sm" onClick={() => location.reload()}>
        {t("Reload")}
      </Button>
      <Button
        variant="link"
        onClick={() => {
          try {
            localStorage.setItem(DISMISSED, commit);
          } catch {
            // storage blocked: hide it for this page only
          }
          setDismissed(commit);
        }}
      >
        {t("Dismiss")}
      </Button>
    </div>
  );
}
