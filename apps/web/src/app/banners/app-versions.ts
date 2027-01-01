import { apiFetch } from "@practice-lab/protocol";

/**
 * The phone apps' version check (docs/plans/phone-apps/capacitor-app.md#the-reload-banner-becomes-a-version-check).
 *
 * A website deploy reaches everyone at once; an installed app stays on a phone for months. The live site
 * serves `app-versions.json` (apps/web/public), which says, for iOS and Android, the oldest app version
 * that still works (`minimum`) and the newest one in the store (`latest`). The app reads it at start and
 * when it comes back to the front (NativeVersionGate.tsx):
 *
 * - below `minimum`: a full-screen "Update Practice Lab";
 * - below `latest`: a small note that can be dismissed;
 * - anything else, including no network, a slow answer or a file it can't read: nothing at all.
 *
 * Everything here is plain logic with no Capacitor import, so it is tested on its own.
 */

export type AppPlatform = "ios" | "android";

export interface PlatformVersions {
  minimum: string;
  latest: string;
  /** The store listing, when it is one this app trusts (storeUrl). */
  url?: string;
}

export type UpdateVerdict =
  | { kind: "none" }
  | { kind: "note"; latest: string; url?: string }
  | { kind: "block"; url?: string };

const NONE: UpdateVerdict = { kind: "none" };

/** The longest the app waits for the file before it gives up and shows nothing. */
export const VERSION_CHECK_TIMEOUT_MS = 5000;

/** Returning to the app sooner than this after the last check doesn't fetch the file again. */
export const VERSION_CHECK_EVERY_MS = 10 * 60_000;

/** Where a dismissed note's `latest` is kept, so the note stays away until a newer version is out. */
export const DISMISSED_KEY = "practice-lab:app-update-dismissed";

/** "1.0.10" as [1, 0, 10]; null for anything that isn't dot-separated whole numbers. */
export function parseVersion(text: unknown): number[] | null {
  if (typeof text !== "string" || !/^\d{1,6}(\.\d{1,6}){0,3}$/.test(text))
    return null;
  return text.split(".").map(Number);
}

/**
 * Compares two versions part by part as numbers: "1.0" equals "1.0.0", and "1.0.10" is newer than
 * "1.0.9". Negative when `a` is older, positive when newer, 0 when equal; null when either can't be read.
 */
export function compareVersions(a: unknown, b: unknown): number | null {
  const left = parseVersion(a);
  const right = parseVersion(b);
  if (!left || !right) return null;
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const diff = (left[i] ?? 0) - (right[i] ?? 0);
    if (diff !== 0) return Math.sign(diff);
  }
  return 0;
}

const STORE_HOSTS: Record<AppPlatform, string> = {
  ios: "apps.apple.com",
  android: "play.google.com",
};

/** The store link, only when it is an https link to that platform's own store; otherwise undefined. */
export function storeUrl(
  value: unknown,
  platform: AppPlatform,
): string | undefined {
  if (typeof value !== "string") return undefined;
  try {
    const url = new URL(value);
    return url.protocol === "https:" &&
      url.hostname === STORE_HOSTS[platform] &&
      !url.username &&
      !url.password &&
      !url.port
      ? url.href
      : undefined;
  } catch {
    return undefined;
  }
}

/**
 * One platform's entry from the file, or null when it is missing or makes no sense (either version
 * unreadable, or `minimum` above `latest`).
 */
export function platformVersions(
  file: unknown,
  platform: AppPlatform,
): PlatformVersions | null {
  if (!file || typeof file !== "object" || Array.isArray(file)) return null;
  const entry = (file as Record<string, unknown>)[platform];
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) return null;
  const { minimum, latest, url } = entry as Record<string, unknown>;
  const order = compareVersions(minimum, latest);
  if (order === null || order > 0) return null;
  const store = storeUrl(url, platform);
  return {
    minimum: minimum as string,
    latest: latest as string,
    ...(store ? { url: store } : {}),
  };
}

/**
 * What this app should show, from its own version and the file. Anything it can't read means "no news":
 * an unreadable running version, a missing platform, a bad file.
 */
export function decideUpdate(
  running: unknown,
  file: unknown,
  platform: AppPlatform,
): UpdateVerdict {
  const versions = platformVersions(file, platform);
  if (!versions) return NONE;
  const toMinimum = compareVersions(running, versions.minimum);
  const toLatest = compareVersions(running, versions.latest);
  if (toMinimum === null || toLatest === null) return NONE;
  const url = versions.url ? { url: versions.url } : {};
  if (toMinimum < 0) return { kind: "block", ...url };
  if (toLatest < 0) return { kind: "note", latest: versions.latest, ...url };
  return NONE;
}

/**
 * The file from the live site, or null on any failure: no network, a timeout, an answer other than
 * 200, or a body that isn't JSON (a missing file gets the site's HTML 404 page). Never throws.
 * `cache: "no-store"`, so a phone never decides from a copy it kept.
 */
export async function fetchAppVersions(
  url: string,
  fetchImpl?: typeof fetch,
  timeoutMs = VERSION_CHECK_TIMEOUT_MS,
): Promise<unknown> {
  if (!url.startsWith("https://")) return null;
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve(null);
    }, timeoutMs);
  });
  const request = (async () => {
    try {
      const response = await apiFetch(
        "never",
        url,
        {
          cache: "no-store",
          credentials: "omit",
          signal: controller.signal,
        },
        { fetch: fetchImpl },
      );
      if (response.status !== 200) return null;
      return (await response.json()) as unknown;
    } catch {
      return null;
    }
  })();
  try {
    return await Promise.race([request, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/** The `latest` whose note was dismissed on this phone, or "" (storage blocked counts as none). */
export function dismissedNote(storage: Pick<Storage, "getItem"> | undefined) {
  try {
    return storage?.getItem(DISMISSED_KEY) ?? "";
  } catch {
    return "";
  }
}

export function dismissNote(
  latest: string,
  storage: Pick<Storage, "setItem"> | undefined,
) {
  try {
    storage?.setItem(DISMISSED_KEY, latest);
  } catch {
    // Storage blocked: the note is hidden until the app restarts.
  }
}

/** The installed app as Settings shows it, as "Practice Lab Music <version> (<build>)". */
export function appVersionLabel(info: {
  name?: string;
  version: string;
  build: string;
}): string {
  const name = info.name?.trim() || "Practice Lab Music";
  return info.build && info.build !== info.version
    ? `${name} ${info.version} (${info.build})`
    : `${name} ${info.version}`;
}

/** The line a feedback email from the app carries, so a report says which build it came from. */
export function feedbackAppLine(info: {
  name?: string;
  version: string;
  build: string;
  platform: AppPlatform;
}): string {
  return `${appVersionLabel(info)}, ${info.platform === "ios" ? "iOS" : "Android"}`;
}
