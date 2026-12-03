import { useEffect, useState } from "react";
import { afterStartup } from "../services/after-startup";
import { classes } from "./classes";
import styles from "./UpdateBanner.module.css";

const c = classes(styles);
const CHECK_EVERY_MS = 5 * 60_000;

async function deployedCommit(): Promise<string | null> {
  try {
    const response = await fetch("/deploy-meta.json", { cache: "no-store" });
    return response.ok ? ((await response.json()) as { commit?: string }).commit ?? null : null;
  } catch {
    return null;
  }
}

/**
 * A single-page app keeps running the code it loaded, so a tab opened before a deploy shows the old
 * app until it's reloaded. This notices a newer deploy (on returning to the tab, and every few
 * minutes) and offers to reload. Only on the live site, which has deploy-meta.json.
 */
export function UpdateBanner() {
  const [stale, setStale] = useState(false);

  useEffect(() => {
    if (!import.meta.env.PROD) return;
    let loaded: string | null = null;
    let live = true;
    const check = async () => {
      const commit = await deployedCommit();
      if (!live || !commit) return;
      if (loaded === null) loaded = commit;
      else if (commit !== loaded) setStale(true);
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

  if (!stale) return null;
  return (
    <div className={c("update-banner")} role="status" data-testid="update-banner">
      A new version of Practice Lab is available.
      <button type="button" className={c("primary small-button")} onClick={() => location.reload()}>Reload</button>
    </div>
  );
}
