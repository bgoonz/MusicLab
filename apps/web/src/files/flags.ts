import { IS_NATIVE } from "../platform";

/**
 * The few things `services/download.ts` must know at once, in the click, without loading My files: whether
 * a folder is picked, whether this browser could pick one, and whether the one-time tip was shown.
 */

/** Set while a folder is picked (location.ts keeps it in step with IndexedDB). */
export const FOLDER_FLAG = "practice-lab:files-folder";
/** How many downloads the website made before a folder was picked; the tip shows at TIP_AFTER, once. */
const TIP_COUNT = "practice-lab:files-tip";
export const TIP_AFTER = 3;

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Storage blocked: saves stay downloads, and the tip stays quiet. Both are safe.
  }
}

export function hasFolderFlag(): boolean {
  return read(FOLDER_FLAG) === "1";
}

/** Set while the browser's own folder holds My files (sync/drive-files.ts): "on" when saves go there too. */
export const CLOUD_FLAG = "practice-lab:files-cloud";
export type CloudFlag = "on" | "here" | null;
const flagListeners = new Set<() => void>();

export function cloudFlag(): CloudFlag {
  const value = read(CLOUD_FLAG);
  return value === "on" || value === "here" ? value : null;
}

export function setCloudFlag(value: CloudFlag) {
  if (cloudFlag() === value) return;
  write(CLOUD_FLAG, value);
  for (const listener of flagListeners) listener();
}

export function subscribeCloudFlag(listener: () => void): () => void {
  flagListeners.add(listener);
  return () => flagListeners.delete(listener);
}

/**
 * What still has to be tried with the real Google: uploads that say how far they are (sync/send-with-progress.ts) and the
 * offer to connect after a download. On only in a browser that opened `/files?try-new` (`=off` ends it). Take this out
 * then, for everyone.
 */
export const TRIES_NEW = "practice-lab:files-try-new";
export const triesNew = (): boolean => read(TRIES_NEW) === "1";

export function noteTriesNew(search: string) {
  const asked = new URLSearchParams(search).get("try-new");
  if (asked !== null) write(TRIES_NEW, asked === "off" ? null : "1");
}

/** What this browser remembers of each account's Google Drive (sync/drive-files.ts). It stays after signing out. */
export const DRIVE_RECORDS = "practice-lab:files-drive";

/**
 * Whether this browser may hold files of a connected Google Drive, now or from before: then the Drive code has to
 * look, whatever is switched on. False for everyone who never connected one.
 */
export function mayHoldDriveFiles(): boolean {
  return cloudFlag() !== null || /"id":/.test(read(DRIVE_RECORDS) ?? "");
}

/**
 * Whether My files can use Google Drive here: on the website, not in the phone apps yet, which load none of its code
 * and ask our server nothing. Whether an account may connect is the Worker's to say (CLOUD_SYNC in wrangler.toml).
 */
export const driveHere = (native = IS_NATIVE): boolean => !native;

/** Whether the page loads the Drive code: for an account, for files it may have left here, and for Google's answer. */
export const wantsDrive = (
  { guest, connecting }: { guest: boolean; connecting: boolean },
  native = IS_NATIVE,
): boolean =>
  driveHere(native) && (!guest || connecting || mayHoldDriveFiles());

/** Whether a save goes into My files on the website, rather than to Downloads. */
export function savesToMyFiles(): boolean {
  return hasFolderFlag() || cloudFlag() === "on";
}

export function setFolderFlag(on: boolean) {
  write(FOLDER_FLAG, on ? "1" : null);
}

type Picker = (...args: never[]) => Promise<unknown>;

/** True where this browser lets a page keep a folder on disk (Chrome and Edge on a computer). */
export function canPickFolder(native = IS_NATIVE): boolean {
  return (
    !native &&
    typeof (globalThis as { showDirectoryPicker?: Picker })
      .showDirectoryPicker === "function"
  );
}

/** Counts a plain download; true exactly once, at the TIP_AFTER-th, where a folder could be picked. */
export function countDownloadForTip(): boolean {
  if (!canPickFolder()) return false;
  const count = Number(read(TIP_COUNT) ?? "0");
  if (!Number.isFinite(count) || count >= TIP_AFTER) return false;
  write(TIP_COUNT, String(count + 1));
  return count + 1 === TIP_AFTER;
}
