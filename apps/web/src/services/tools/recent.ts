/**
 * Which tools this person opened last, kept on this device (per account), so the Library can offer
 * Continue and show when each tool was last practiced. Open counts live beside that list so the
 * Library can put the tools you use most first. Nothing here leaves the browser.
 */

export interface RecentTool {
  /** The app address that opens it: /t/{id}, /practice/{slug} or /templates/{file}. */
  path: string;
  title: string;
  at: number;
}

const MAX = 30;
/** A tool page's effect runs twice in the same moment in development; that must not count as two practices. */
const BUMP_GAP_MS = 300;
const key = (userId: string) => `practice-lab:recent:${userId}`;
const countsKey = (userId: string) => `practice-lab:opens:${userId}`;
const lastBump = new Map<string, number>();

export function recentTools(userId: string): RecentTool[] {
  try {
    const list = JSON.parse(
      localStorage.getItem(key(userId)) ?? "[]",
    ) as RecentTool[];
    return Array.isArray(list)
      ? list.filter(
          (r) => typeof r?.path === "string" && typeof r.at === "number",
        )
      : [];
  } catch {
    return [];
  }
}

function writeRecent(userId: string, list: RecentTool[]) {
  try {
    localStorage.setItem(key(userId), JSON.stringify(list.slice(0, MAX)));
  } catch {
    // Storage full or blocked: Continue just won't show, and a deletion goes on all the same.
  }
}

function writeCounts(userId: string, counts: Record<string, number>) {
  try {
    localStorage.setItem(countsKey(userId), JSON.stringify(counts));
  } catch {
    // Storage full or blocked: the shelf falls back to last-opened order.
  }
}

/**
 * How many times each path was opened. The first time this is read, each tool already in the
 * recent list counts as one open, because older visits were not counted.
 */
function readCounts(userId: string): Record<string, number> {
  try {
    const raw = localStorage.getItem(countsKey(userId));
    if (raw !== null) {
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        const counts: Record<string, number> = {};
        for (const [path, n] of Object.entries(parsed)) {
          if (typeof n === "number" && Number.isFinite(n) && n > 0)
            counts[path] = Math.floor(n);
        }
        return counts;
      }
      return {};
    }
  } catch {
    return {};
  }
  const seeded: Record<string, number> = {};
  for (const recent of recentTools(userId)) seeded[recent.path] = 1;
  if (Object.keys(seeded).length) writeCounts(userId, seeded);
  return seeded;
}

/** How many times each path was opened on this device. */
export function openCounts(userId: string): Map<string, number> {
  return new Map(Object.entries(readCounts(userId)));
}

/**
 * Told of each tool opened, and when the account signs out or is deleted. The iPhone app's shell sets it,
 * to keep the home-screen shortcut to the last tool current and to take it away with the account
 * (native/shortcuts.ts, phone app M13); on the website nothing is set.
 */
export interface OpenedListener {
  opened(path: string, title: string): void;
  forget(): void;
}

let openedListener: OpenedListener | null = null;

/** The app's shell listens to tools opened; null stops it (tests). */
export function setOpenedListener(listener: OpenedListener | null) {
  openedListener = listener;
}

/**
 * The account signed out or was deleted (services/sign-in/firebase-auth.ts): nothing it opened stays on the
 * phone's home screen. Never throws.
 */
export function forgetLastOpened() {
  try {
    openedListener?.forget();
  } catch {
    // A shortcut is a nicety: never let it stop a sign-out.
  }
}

export function rememberOpened(
  userId: string,
  path: string,
  title: string,
  at = Date.now(),
) {
  try {
    openedListener?.opened(path, title);
  } catch {
    // A shortcut is a nicety: never let it stop a tool from opening.
  }
  const counts = readCounts(userId);
  const bump = `${userId}\0${path}`;
  const previous = lastBump.get(bump) ?? 0;
  if (at - previous >= BUMP_GAP_MS) {
    counts[path] = (counts[path] ?? 0) + 1;
    lastBump.set(bump, at);
    writeCounts(userId, counts);
  }
  const list = [
    { path, title, at },
    ...recentTools(userId).filter((r) => r.path !== path),
  ];
  writeRecent(userId, list);
}

/** When each path was last opened. */
export const lastOpened = (userId: string) =>
  new Map(recentTools(userId).map((r) => [r.path, r.at]));

/** What was kept about one address, for restoreOpened when a deletion is undone. */
export interface ForgottenOpens {
  recent?: RecentTool;
  opens: number;
}

export function forgetOpened(userId: string, path: string): ForgottenOpens {
  const counts = readCounts(userId);
  const list = recentTools(userId);
  const forgotten = {
    recent: list.find((r) => r.path === path),
    opens: counts[path] ?? 0,
  };
  if (counts[path]) {
    delete counts[path];
    writeCounts(userId, counts);
  }
  writeRecent(
    userId,
    list.filter((r) => r.path !== path),
  );
  return forgotten;
}

/** Undo of a deletion: the tool is back in its place in Continue and among the most used. */
export function restoreOpened(
  userId: string,
  path: string,
  { recent, opens }: ForgottenOpens,
) {
  if (opens) {
    const counts = readCounts(userId);
    writeCounts(userId, { ...counts, [path]: (counts[path] ?? 0) + opens });
  }
  const list = recentTools(userId);
  if (recent && !list.some((r) => r.path === path))
    writeRecent(
      userId,
      [...list, recent].sort((a, b) => b.at - a.at),
    );
}
