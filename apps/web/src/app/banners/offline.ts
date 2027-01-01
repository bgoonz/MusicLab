/**
 * What the app says with no network (docs/plans/phone-apps/mobile-offline.md). In the phone apps templates, saved tools, their
 * sounds and practice progress work offline; the pages below need the internet, so offline they say so plainly
 * instead of failing with an error.
 */
import { useEffect, useState } from "react";
import { msg, t } from "../../i18n";
import { OFFLINE_SANDBOX_ORIGIN } from "../../sandbox/offline-sandbox";

const ONLINE_ONLY: { test: RegExp; what: string }[] = [
  { test: /^\/(community|discover)(\/|$)/, what: msg("Community") },
  { test: /^\/(u|profile|posts)(\/|$)/, what: msg("Community") },
  { test: /^\/live(\/|$)/, what: msg("Live lessons") },
];

/** The feature a page belongs to if it needs the internet, or null if it works offline. */
export function onlineOnlyFeature(pathname: string): string | null {
  return ONLINE_ONLY.find((page) => page.test.test(pathname))?.what ?? null;
}

/**
 * The address whose page may show now, or null when it needs a connection there isn't. `shown` is the one
 * showing already: a page opened while online stays when the connection drops, with what was typed in it.
 */
export function pageToShow(
  pathname: string,
  online: boolean,
  shown: string | null,
): string | null {
  return online || !onlineOnlyFeature(pathname) || shown === pathname
    ? pathname
    : null;
}

/** Only the phone apps carry a copy of what runs a tool: on the website one that isn't open yet can't start. */
const HAS_COPY = OFFLINE_SANDBOX_ORIGIN !== null;

/** The line while there's no network. */
export const offlineNote = (hasCopy = HAS_COPY): string =>
  hasCopy
    ? t("Offline. Templates and your saved tools still work.")
    : t(
        "Offline. An open tool still works; opening another needs a connection.",
      );

export function needsConnection(what: string, hasCopy = HAS_COPY): string {
  const feature = t(what);
  return hasCopy
    ? t(
        "{feature} needs a connection. Templates and your saved tools still work offline.",
        { feature },
      )
    : t("{feature} needs a connection.", { feature });
}

/** English: show it with t(). A page whose code isn't on this device yet (chunk-recovery.ts). */
export const PAGE_NEEDS_CONNECTION = msg(
  "This page needs a connection. It opens by itself when you're back online.",
);

/** English: show it with t(). The same for a part outside any page, such as page help. */
export const PART_NEEDS_CONNECTION = msg(
  "This part needs a connection. Reload when you're back online to open it.",
);

/** English: show it with t(). */
export const SIGN_IN_OFFLINE = msg(
  "Signing in needs a connection. You can keep practising without an account.",
);

/** Whether the browser says it's online, following changes. */
export function useOnline(): boolean {
  const [online, setOnline] = useState(() =>
    typeof navigator === "undefined" ? true : navigator.onLine,
  );
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    update();
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return online;
}
