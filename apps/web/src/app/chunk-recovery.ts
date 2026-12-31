import { apiFetch } from "@practice-lab/protocol";
import { lazy, type ComponentType, type LazyExoticComponent } from "react";
import { liveCallInProgress } from "./frame/live-dock";

/**
 * After a deploy, a tab opened before it still runs the old app, and the old app's page code (hashed
 * `assets/*.js` and `*.css` chunks) is gone from the server: Firebase Hosting replaces every file. The
 * first time such a tab opens a page whose code it hasn't loaded yet, that load fails. This module turns
 * every such failure into a reload of the same address (which keeps `history.state`, so a prompt
 * carried in router state survives), and, when a reload can't help, into a clear "Practice Lab was just
 * updated" message instead of "Something went wrong".
 *
 * The loop guard is keyed on the build the tab is running (its entry script's hashed URL): one
 * automatic reload per build. A deploy changes the entry's hash, so the next deploy can recover again;
 * a real outage (the reload brings back the same build, still missing a chunk) can't loop.
 *
 * Leaving a page looks the same from here: Safari and Firefox give up its downloads as soon as a full page
 * load starts, and a reload then would beat that load and keep the person where they were. So nothing
 * reloads while the page is being left (watchForLeaving).
 *
 * Nor does anything reload with no network: that would leave the browser's own blank offline page, and take a
 * running tool with it. The page says it needs a connection and opens once the site answers (reopenOnceOnline).
 */

/** A page's code (or a part of one) couldn't be loaded because the app was updated under the tab. */
export class StaleChunkError extends Error {
  readonly stale = true;
  constructor(cause?: unknown) {
    super(
      "Practice Lab was updated while this page was open, so part of it couldn't load.",
      { cause },
    );
    this.name = "StaleChunkError";
  }
}

// Chromium, Firefox, Safari, Vite's CSS preload, and webpack-style wording.
const CHUNK_MESSAGES = [
  /failed to fetch dynamically imported module/i,
  /error loading dynamically imported module/i,
  /importing a module script failed/i,
  /unable to preload css/i,
  /loading (css )?chunk .* failed/i,
  /'text\/html' is not a valid javascript mime type/i,
];

/** Whether an error means a chunk of the app couldn't be loaded (after a deploy, almost always). */
export function isChunkLoadError(error: unknown): boolean {
  if (error instanceof StaleChunkError) return true;
  if (!error || typeof error !== "object") return false;
  if ((error as { stale?: unknown }).stale === true) return true;
  if ((error as { name?: unknown }).name === "ChunkLoadError") return true;
  const message = (error as { message?: unknown }).message;
  return (
    typeof message === "string" &&
    CHUNK_MESSAGES.some((pattern) => pattern.test(message))
  );
}

export interface RecoveryEnv {
  /** The build this tab runs; changes with every deploy. */
  build(): string;
  now(): number;
  read(key: string): string | null;
  write(key: string, value: string): void;
  reload(): void;
  /** Whether a live lesson is on (a reload would hang it up). */
  inCall?(): boolean;
  /** Whether the device has a network. The phone apps hold all their own code, so there it doesn't matter. */
  online?(): boolean;
  /** Whether the site answers: a phone says it's online a moment before anything gets through. */
  reachable?(): Promise<boolean>;
}

export const RELOADED_KEY = "practice-lab:reloaded-for-chunk";
/**
 * The same build may try again after this long: a tab left open through a short outage (or a deploy
 * that reused the entry's hash) still recovers in the end, and a real outage reloads at most this often.
 */
export const RETRY_SAME_BUILD_MS = 10 * 60_000;

/** The hashed URL of the app's entry script, which every deploy changes. */
function currentBuild(): string {
  const entry = document.querySelector<HTMLScriptElement>(
    'script[type="module"][src*="/assets/"]',
  );
  return entry?.src ?? import.meta.url;
}

function browserEnv(): RecoveryEnv {
  return {
    build: currentBuild,
    now: () => Date.now(),
    read: (key) => {
      try {
        return sessionStorage.getItem(key);
      } catch {
        return null;
      }
    },
    write: (key, value) => {
      try {
        sessionStorage.setItem(key, value);
      } catch {
        // Storage blocked: the in-memory flag below still stops a second reload from this page.
      }
    },
    reload: () => location.reload(),
    inCall: liveCallInProgress,
    online: () =>
      import.meta.env.VITE_TARGET === "native" || navigator.onLine !== false,
    reachable: () =>
      apiFetch("never", location.pathname, {
        method: "HEAD",
        cache: "no-store",
      }).then(
        (response) => response.status < 500,
        () => false,
      ),
  };
}

interface Reloaded {
  build: string;
  at: number;
}

function lastReload(env: RecoveryEnv): Reloaded | null {
  const raw = env.read(RELOADED_KEY);
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<Reloaded>;
    if (typeof value.build === "string" && typeof value.at === "number")
      return { build: value.build, at: value.at };
  } catch {
    // An older app stored a bare timestamp; any build differs from it.
  }
  return null;
}

let env: RecoveryEnv | null = null;
let reloading = false;
let missedOffline = false;
let stuck = false;
let leaving = false;
let missedWhileLeaving = false;
let leavingTimer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) listener();
}

/** Tests only: swap the browser for a fake, and forget an earlier reload. */
export function setRecoveryEnv(next: RecoveryEnv | null) {
  env = next;
  reloading = false;
  missedOffline = false;
  stuck = false;
  leaving = false;
  missedWhileLeaving = false;
  clearTimeout(leavingTimer);
  newerBuildLive = false;
}

/** Whether a reload to the new version has been started from this page. */
export function isReloading() {
  return reloading;
}

/**
 * Whether part of the app failed to load and an automatic reload wasn't allowed: UpdateBanner then
 * offers "Reload", wherever the failed part was (a dialog, the help panel, a page).
 */
export function isStuck() {
  return stuck;
}

/** Whether there's no network, so a failed load says nothing about a deploy and a reload would lose the page. */
export function isOffline() {
  return !((env ??= browserEnv()).online?.() ?? true);
}

/** A part outside any page (page help, a dialog) couldn't load with no network: UpdateBanner says so. */
export function partMissedOffline() {
  if (missedOffline) return;
  missedOffline = true;
  notify();
}

export function hasMissedOffline() {
  return missedOffline;
}

/** Whether the page is being left by a full page load, so a failed load says nothing about a deploy. */
export function isLeaving() {
  return leaving;
}

/** Called when a reload starts, the app gets stuck, or a page that lost some code while being left stays. */
export function onRecoveryChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/**
 * A page still here this long after it began to be left is staying: the load was stopped, or it was a
 * download. Nothing tells a page that, so it is a wait.
 */
export const LEAVING_MS = 10_000;

function startLeaving() {
  leaving = true;
  clearTimeout(leavingTimer);
  // The wait starts in a timer of its own because the browser may ask "Leave site?" first, which holds
  // every timer until it's answered.
  leavingTimer = setTimeout(() => {
    leavingTimer = setTimeout(stayed, LEAVING_MS);
  }, 0);
}

/** The page is staying after all. If part of it failed meanwhile, offer Reload: a slow load may still be on. */
function stayed() {
  leaving = false;
  if (!missedWhileLeaving) return;
  missedWhileLeaving = false;
  stuck = true;
  notify();
}

/**
 * Notices the page being left. `beforeunload` covers desktop browsers; Safari on the iPhone never sends
 * it, but has the Navigation API's `navigate` (from 26.2), which comes before the downloads fail too.
 * Neither keeps the page out of the back/forward cache, as `unload` would.
 */
export function watchForLeaving(
  target: EventTarget & { navigation?: EventTarget },
) {
  target.addEventListener("beforeunload", startLeaving);
  target.addEventListener("pagehide", startLeaving);
  target.navigation?.addEventListener("navigate", (event) => {
    // The router's own page changes stay in this document.
    const { destination } = event as Event & {
      destination?: { sameDocument: boolean };
    };
    if (destination && !destination.sameDocument) startLeaving();
  });
  // Back from the back/forward cache: the page that was left is on screen again, and no load is under way.
  target.addEventListener("pageshow", (event) => {
    if (!(event as PageTransitionEvent).persisted) return;
    leaving = false;
    clearTimeout(leavingTimer);
    if (!missedWhileLeaving) return;
    missedWhileLeaving = false;
    notify();
    recoverFromStaleChunk();
  });
}

/**
 * Reload the same address to get the new version, unless this build already reloaded for a missing
 * chunk recently (then the reload didn't help, and the page shows the "just updated" message instead)
 * or a live lesson is on. While the page is being left it only notes the failure (see stayed), and with
 * no network it does nothing: the page on screen says so (reopenOnceOnline).
 * Returns whether a reload is under way.
 */
export function recoverFromStaleChunk(): boolean {
  if (reloading) return true;
  if (leaving) {
    missedWhileLeaving = true;
    return false;
  }
  if (isOffline()) return false;
  const e = (env ??= browserEnv());
  const build = e.build();
  const last = lastReload(e);
  // During a live lesson a reload would hang up the call (as ReloadOnNavigate knows): offer "Reload"
  // instead, without using up this build's automatic reload.
  const inCall = e.inCall?.() ?? false;
  if (
    inCall ||
    (last && last.build === build && e.now() - last.at < RETRY_SAME_BUILD_MS)
  ) {
    if (!stuck) {
      stuck = true;
      notify();
    }
    return false;
  }
  startReload(e);
  return true;
}

function startReload(e: RecoveryEnv) {
  e.write(
    RELOADED_KEY,
    JSON.stringify({ build: e.build(), at: e.now() } satisfies Reloaded),
  );
  reloading = true;
  notify();
  e.reload();
}

/** How often a page that is waiting for a connection looks whether there is one. */
export const RECONNECT_MS = 2_000;

/**
 * For a page that couldn't load with no network: reloads the same address once the site answers again (a
 * browser may remember that a module failed, so asking for it again isn't enough). An earlier reload doesn't
 * count against it: it waited for the network, so it can't loop. A live lesson is never hung up for it.
 * Returns how to stop waiting, for when the person goes to another page.
 */
export function reopenOnceOnline(): () => void {
  const e = (env ??= browserEnv());
  let waiting = true;
  let asking = false;
  const timer = setInterval(() => {
    if (asking || reloading || leaving || isOffline() || e.inCall?.()) return;
    asking = true;
    void (e.reachable?.() ?? Promise.resolve(true)).then((answers) => {
      asking = false;
      if (answers && waiting && !reloading && !leaving && !e.inCall?.())
        startReload(e);
    });
  }, RECONNECT_MS);
  return () => {
    waiting = false;
    clearInterval(timer);
  };
}

/**
 * Loads a chunk and picks what's needed from it. A failed load, or a module that came back empty (as
 * Vite's preload helper returns when something cancels its `vite:preloadError`), starts the recovery
 * and rejects with a StaleChunkError, which PageErrorBoundary shows as "just updated".
 */
export async function loadChunk<M, T>(
  load: () => Promise<M>,
  pick: (module: M) => T,
): Promise<T> {
  let module: M;
  try {
    module = await load();
  } catch (error) {
    if (!isChunkLoadError(error)) throw error;
    recoverFromStaleChunk();
    throw new StaleChunkError(error);
  }
  const picked = module == null ? undefined : pick(module);
  if (picked == null) {
    recoverFromStaleChunk();
    throw new StaleChunkError();
  }
  return picked;
}

let warming = 0;

/**
 * Fetch a page's code before anyone asks for it. A failure does nothing: whoever opens the page asks again, and
 * that one recovers. (Vite reports every failed import to the window, and a reload here would stop a running tool.)
 */
export async function warmChunk(load: () => Promise<unknown>): Promise<void> {
  warming += 1;
  try {
    await load();
  } catch {
    // Offline, or the app was updated.
  } finally {
    warming -= 1;
  }
}

/** Vite couldn't load a chunk (its `vite:preloadError`). One being opened also fails in loadChunk, which recovers. */
export function onPreloadError() {
  if (!warming) recoverFromStaleChunk();
}

/** React.lazy for a named export, with the stale-chunk recovery of loadChunk. */
export function lazyChunk<M, P extends object>(
  load: () => Promise<M>,
  pick: (module: M) => ComponentType<P>,
): LazyExoticComponent<ComponentType<P>> {
  return lazy(() =>
    loadChunk(load, pick).then((component) => ({ default: component })),
  );
}

let newerBuildLive = false;

/** UpdateBanner saw a newer deploy: the next page change loads it with a full page load. */
export function markNewerBuildLive() {
  newerBuildLive = true;
}

export function isNewerBuildLive() {
  return newerBuildLive;
}
