import { lazy, type ComponentType, type LazyExoticComponent } from "react";
import { liveCallInProgress } from "./live-dock";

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
let stuck = false;
const listeners = new Set<() => void>();

/** Tests only: swap the browser for a fake, and forget an earlier reload. */
export function setRecoveryEnv(next: RecoveryEnv | null) {
  env = next;
  reloading = false;
  stuck = false;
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

/** Called when a reload starts or the app gets stuck (see isReloading, isStuck). */
export function onRecoveryChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/**
 * Reload the same address to get the new version, unless this build already reloaded for a missing
 * chunk recently (then the reload didn't help, and the page shows the "just updated" message instead)
 * or a live lesson is on.
 * Returns whether a reload is under way.
 */
export function recoverFromStaleChunk(): boolean {
  if (reloading) return true;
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
      for (const listener of listeners) listener();
    }
    return false;
  }
  e.write(
    RELOADED_KEY,
    JSON.stringify({ build, at: e.now() } satisfies Reloaded),
  );
  reloading = true;
  for (const listener of listeners) listener();
  e.reload();
  return true;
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
