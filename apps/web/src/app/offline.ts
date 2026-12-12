/**
 * What the app says with no network (docs/plans/mobile-offline.md). Templates, saved tools, their sounds
 * and practice progress work offline; the pages below need the internet, so offline they say so plainly
 * instead of failing with an error.
 */
import { useEffect, useState } from "react";

const ONLINE_ONLY: { test: RegExp; what: string }[] = [
  { test: /^\/(community|discover)(\/|$)/, what: "Community" },
  { test: /^\/(u|posts)(\/|$)/, what: "Community" },
  { test: /^\/live(\/|$)/, what: "Live lessons" },
];

/** The feature a page belongs to if it needs the internet, or null if it works offline. */
export function onlineOnlyFeature(pathname: string): string | null {
  return ONLINE_ONLY.find((page) => page.test.test(pathname))?.what ?? null;
}

export const OFFLINE_NOTE =
  "Offline. Templates and your saved tools still work.";

export function needsConnection(what: string): string {
  return `${what} needs a connection. Templates and your saved tools still work offline.`;
}

export const SIGN_IN_OFFLINE =
  "Signing in needs a connection. You can keep practicing without an account.";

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
