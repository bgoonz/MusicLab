import { useEffect, useState } from "react";
import { afterStartup } from "../services/after-startup";
import { classes } from "./classes";
import styles from "./UpdateBanner.module.css";

const c = classes(styles);
const CHECK_EVERY_MS = 5 * 60_000;
const DISMISSED = "practice-lab:update-dismissed";

type DeployMeta = { commit?: string; change?: string };

async function deployed(): Promise<DeployMeta | null> {
  try {
    const response = await fetch("/deploy-meta.json", { cache: "no-store" });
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
 */
export function UpdateBanner() {
  const [update, setUpdate] = useState<DeployMeta | null>(null);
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
      else if (meta.commit !== loaded) setUpdate(meta);
    };
    // The first check records the deployed commit; it waits until the page is on screen.
    const cancel = afterStartup(() => void check());
    const onVisible = () => { if (document.visibilityState === "visible") void check(); };
    document.addEventListener("visibilitychange", onVisible);
    const timer = window.setInterval(() => void check(), CHECK_EVERY_MS);
    return () => {
      live = false;
      cancel();
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(timer);
    };
  }, []);

  if (!update?.commit || dismissed === update.commit) return null;
  const commit = update.commit;
  return (
    <div className={c("update-banner")} role="status" data-testid="update-banner">
      <span>
        A new version of Practice Lab is available.
        {update.change ? <strong className={c("change")}>{update.change}</strong> : null}
      </span>
      <button type="button" className={c("primary small-button")} onClick={() => location.reload()}>Reload</button>
      <button
        type="button"
        className="link"
        onClick={() => {
          try {
            localStorage.setItem(DISMISSED, commit);
          } catch {
            // storage blocked: hide it for this page only
          }
          setDismissed(commit);
        }}
      >
        Dismiss
      </button>
    </div>
  );
}
