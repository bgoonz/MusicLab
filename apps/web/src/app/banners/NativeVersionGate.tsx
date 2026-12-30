/**
 * The phone apps' version check on screen (app-versions.ts has the rules). App.tsx loads this module
 * only in the app's build (IS_NATIVE), and the website's build replaces it with an empty one
 * (vite.config.ts, leaveOutOfWebsite).
 *
 * - `NativeVersionGate` checks the live `app-versions.json` once the first page is up, and again when the
 *   app comes back to the front (at most every 10 minutes after a good answer). Below `minimum` it shows
 *   "Update Practice Lab" over everything, and tells App.tsx to stop drawing the app behind it. That
 *   unmounts the page, so a tool that was sounding stops with it (chosen 11 December: the simplest safe
 *   answer; it can only happen on a return to the front, when iOS has already paused the sound).
 * - `AppUpdateNote` is the quiet note under the banners when a newer version is out. Dismissing it hides
 *   it until the file names a newer `latest`.
 *
 * A failed check changes nothing: no network, a timeout or a bad file never shows anything, and never
 * takes away an answer already shown.
 */
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { appInfo } from "../../native/app-info";
import { openVideoLink } from "../../native/video-link";
import { APP_VERSIONS_URL } from "../../platform";
import { afterStartup } from "../../services/after-startup";
import { Button } from "../../ui";
import {
  VERSION_CHECK_EVERY_MS,
  decideUpdate,
  dismissNote,
  dismissedNote,
  fetchAppVersions,
  type AppPlatform,
  type UpdateVerdict,
} from "./app-versions";
import { classes } from "../interaction/classes";
import bannerStyles from "./UpdateBanner.module.css";
import styles from "./NativeVersionGate.module.css";
import { msg, t } from "../../i18n";

const c = classes(styles);
const banner = classes(bannerStyles);

// One verdict for the page, shared by the gate and the note.
let verdict: UpdateVerdict = { kind: "none" };
let platform: AppPlatform = "ios";
const listeners = new Set<() => void>();
function setVerdict(next: UpdateVerdict, on: AppPlatform) {
  verdict = next;
  platform = on;
  for (const listener of listeners) listener();
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
const useVerdict = () =>
  useSyncExternalStore(
    subscribe,
    () => verdict,
    () => verdict,
  );

const STORE_NAME: Record<AppPlatform, string> = {
  ios: msg("the App Store"),
  android: msg("Google Play"),
};

/** Opens the store listing the way the app opens other apps' links (native/video-link.ts). */
function openStore(url: string) {
  void openVideoLink(url).catch(() => {});
}

function useVersionCheck() {
  useEffect(() => {
    let live = true;
    let running = false;
    let lastGood = 0;
    const check = async () => {
      if (
        running ||
        (lastGood && Date.now() - lastGood < VERSION_CHECK_EVERY_MS)
      )
        return;
      running = true;
      try {
        const info = await appInfo();
        if (!info) return;
        const file = await fetchAppVersions(APP_VERSIONS_URL);
        if (!live || file === null) return;
        lastGood = Date.now();
        setVerdict(
          decideUpdate(info.version, file, info.platform),
          info.platform,
        );
      } catch {
        // Never an error on screen: the check is a nicety.
      } finally {
        running = false;
      }
    };
    const cancel = afterStartup(() => void check());
    const onVisible = () => {
      if (document.visibilityState === "visible") void check();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      live = false;
      cancel();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
}

export function NativeVersionGate({
  onBlockedChange,
  covering = false,
}: {
  onBlockedChange: (blocked: boolean) => void;
  /** App.tsx has drawn nothing else: the page and any open dialog are gone. */
  covering?: boolean;
}) {
  useVersionCheck();
  const current = useVerdict();
  const blocked = current.kind === "block";
  useEffect(() => onBlockedChange(blocked), [blocked, onBlockedChange]);
  const heading = useRef<HTMLHeadingElement>(null);
  // Only once App.tsx has removed everything else, in the render after this one. Until then an open
  // dialog (the first launch's sign-in choice is a modal <dialog>) makes the heading inert, so focus()
  // does nothing, and closing the dialog hands focus back elsewhere. This runs in the commit that
  // removed it, after its close.
  const inFront = blocked && covering;
  useLayoutEffect(() => {
    if (inFront) heading.current?.focus();
  }, [inFront]);
  if (current.kind !== "block") return null;
  const store = STORE_NAME[platform];
  return (
    <div
      className={c("update-required")}
      role="dialog"
      aria-modal="true"
      aria-labelledby="app-update-title"
      aria-describedby="app-update-body"
      data-testid="app-update-required"
    >
      <div className={c("card")}>
        <h1 id="app-update-title" ref={heading} tabIndex={-1}>
          {t("Update Practice Lab")}
        </h1>
        <p id="app-update-body">
          {t(
            "This version of Practice Lab Music is too old to keep working. Update it to the newest version to carry on practicing. Your tools, routines and progress are kept.",
          )}
        </p>
        {current.url ? (
          <Button
            variant="primary"
            size="lg"
            block
            onClick={() => openStore(current.url!)}
            data-testid="app-update-open-store"
          >
            {t("Open {store}", { store: t(store) })}
          </Button>
        ) : (
          <p className={c("how")}>
            {t(
              "Open {store} on this phone, find Practice Lab Music and tap Update.",
              { store: t(store) },
            )}
          </p>
        )}
      </div>
    </div>
  );
}

export function AppUpdateNote() {
  const current = useVerdict();
  const [dismissed, setDismissed] = useState(() =>
    dismissedNote(globalThis.localStorage),
  );
  if (current.kind !== "note" || dismissed === current.latest) return null;
  const { latest, url } = current;
  return (
    <div
      className={banner("update-banner")}
      role="status"
      data-testid="app-update-note"
    >
      <span>
        {t(
          "Practice Lab Music {version} is out. Update it from {store} when you can.",
          { version: latest, store: t(STORE_NAME[platform]) },
        )}
      </span>
      {url && (
        <Button
          variant="primary"
          size="sm"
          onClick={() => openStore(url)}
          data-testid="app-update-note-open"
        >
          {t("Update")}
        </Button>
      )}
      <Button
        variant="link"
        data-testid="app-update-note-dismiss"
        onClick={() => {
          dismissNote(latest, globalThis.localStorage);
          setDismissed(latest);
        }}
      >
        {t("Dismiss")}
      </Button>
    </div>
  );
}
