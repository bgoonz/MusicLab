/**
 * Keeping what a musician saves on this device (pass 3, C1: D-5 and D-6).
 *
 * D-5: Safari removes storage a site's scripts wrote after seven days without a visit, unless the site
 * is on the Home Screen; other browsers clear it when space runs low. When a take or a tool's progress
 * is saved, ask the browser to keep this site's data (`navigator.storage.persist()`), once per page
 * load. If it says no, tell the musician once on this device, in plain words.
 *
 * D-6: a save this device's storage turned away (full, or blocked in a private window) is said once
 * per page load, instead of a tool failing without a word.
 *
 * The notices are shown by the tool frame (`StorageNotice` in sandbox/ToolTrouble.tsx).
 */

export type StorageNoticeKind = "not-kept" | "save-failed";

export interface StorageNotice {
  kind: StorageNoticeKind;
  text: string;
}

/** Safari (not on the Home Screen) refused, or can't be asked. */
export const NOT_KEPT_SAFARI_TEXT =
  "Safari may clear recordings and progress kept on this device after seven days without a visit. To keep them, add Practice Lab to your Home Screen, or sign in so your progress is kept in your account.";
/** Another browser refused. */
export const NOT_KEPT_TEXT =
  "This browser hasn't agreed to keep this site's data, so it may clear recordings and progress kept on this device when space runs low. Sign in to keep your progress in your account.";
/** A save the device's storage turned away. */
export const SAVE_FAILED_TEXT =
  "This wasn't saved: this device's storage is full or blocked (a private window can block it). Free some space, or sign in to keep your progress in your account.";

/** Set once the musician has been told the browser won't keep the data, so it's said once per device. */
export const NOT_KEPT_TOLD_KEY = "practice-lab:storage-not-kept-told";

export interface KeepDataEnv {
  /** `navigator.storage`, when there is one. */
  storage?: Pick<StorageManager, "persist" | "persisted"> | null;
  /** Safari, where the seven-day limit applies (WebKit, not Chrome or another app's browser). */
  safari: boolean;
  /** Opened from the Home Screen (no seven-day limit there). */
  standalone: boolean;
  /** The iPhone app: its storage isn't cleared, so nothing to ask or say. */
  native: boolean;
  /** Where "told once" is remembered; null when storage is blocked. */
  store?: Pick<Storage, "getItem" | "setItem"> | null;
}

function browserEnv(): KeepDataEnv {
  const nav = typeof navigator === "undefined" ? undefined : navigator;
  const agent = nav?.userAgent ?? "";
  let store: KeepDataEnv["store"] = null;
  try {
    store = globalThis.localStorage ?? null;
  } catch {
    store = null;
  }
  return {
    storage: nav?.storage ?? null,
    safari:
      /AppleWebKit/.test(agent) &&
      /Safari/.test(agent) &&
      !/Chrome|Chromium|CriOS|FxiOS|EdgiOS|Android/.test(agent),
    standalone:
      (typeof matchMedia === "function" &&
        matchMedia("(display-mode: standalone)").matches) ||
      (nav as { standalone?: boolean } | undefined)?.standalone === true,
    native: import.meta.env.VITE_TARGET === "native",
    store,
  };
}

let current: StorageNotice | null = null;
const listeners = new Set<() => void>();
let asked: Promise<boolean> | null = null;
let toldSaveFailed = false;

function show(notice: StorageNotice) {
  current = notice;
  for (const listener of listeners) listener();
}

/** The notice to show now, if any. */
export function storageNotice(): StorageNotice | null {
  return current;
}

export function subscribeStorageNotice(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function dismissStorageNotice() {
  if (!current) return;
  current = null;
  for (const listener of listeners) listener();
}

/**
 * Ask the browser to keep this site's data; call when a take or progress is saved. Asks once per page
 * load and resolves to whether the data is kept. Never throws.
 */
export function keepDataOnDevice(env: KeepDataEnv = browserEnv()) {
  asked ??= ask(env);
  return asked;
}

async function ask(env: KeepDataEnv): Promise<boolean> {
  if (env.native) return true;
  let kept = false;
  try {
    if (env.storage?.persisted && (await env.storage.persisted())) return true;
    if (env.storage?.persist) kept = await env.storage.persist();
  } catch {
    kept = false;
  }
  if (kept) return true;
  // No way to ask (older Safari) is only worth saying where data is actually cleared.
  const refused = Boolean(env.storage?.persist);
  if (!refused && !env.safari) return false;
  if (env.safari && env.standalone) return false;
  try {
    if (env.store?.getItem(NOT_KEPT_TOLD_KEY)) return false;
    env.store?.setItem(NOT_KEPT_TOLD_KEY, String(Date.now()));
  } catch {
    // Can't remember it: say it this time anyway.
  }
  if (!current)
    show({
      kind: "not-kept",
      text: env.safari ? NOT_KEPT_SAFARI_TEXT : NOT_KEPT_TEXT,
    });
  return false;
}

/** A save was turned away by this device's storage: say so, once per page load. */
export function tellSaveFailed() {
  if (toldSaveFailed) return;
  toldSaveFailed = true;
  show({ kind: "save-failed", text: SAVE_FAILED_TEXT });
}

/** For tests: forget what was asked and told on this page. */
export function resetKeepData() {
  current = null;
  asked = null;
  toldSaveFailed = false;
  listeners.clear();
}
