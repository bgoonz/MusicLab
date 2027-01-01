import { IS_NATIVE } from "../platform";
import { currentPlatform } from "../sandbox/offline-sandbox";

/**
 * The few things `services/files/download.ts` must know at once, in the click, without loading My files: whether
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
 * What still has to be tried with the real Google: uploads that say how far they are (sync/clouds/send-with-progress.ts) and the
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
 * Whether My files can use Google Drive or Dropbox here: on the website and in the iPhone app. The Android app loads
 * none of the code and asks our server nothing: it waits for a sign-in of its own (docs/plans/product/my-files-sync.md, step 3b).
 * Whether an account may connect is the Worker's to say (CLOUD_SYNC and CLOUD_SYNC_DROPBOX in wrangler.toml): without
 * "ios" in them, My files in the iPhone app stays as it was.
 */
export const driveHere = (
  native = IS_NATIVE,
  platform = currentPlatform(),
): boolean => !native || platform === "ios";

/** Uploads from this size say to keep the app open: iOS stops a page soon after the app is left. */
export const KEEP_OPEN_BYTES = 50 * 1024 * 1024;

/** Whether the page loads the syncing code: for an account, for files it may have left here, and for the service's answer. */
export const wantsDrive = (
  { guest, connecting }: { guest: boolean; connecting: boolean },
  native = IS_NATIVE,
  platform = currentPlatform(),
): boolean =>
  driveHere(native, platform) && (!guest || connecting || mayHoldDriveFiles());

/** Whether a save goes into My files on the website, rather than to Downloads. */
export function savesToMyFiles(): boolean {
  return hasFolderFlag() || cloudFlag() === "on";
}

export function setFolderFlag(on: boolean) {
  write(FOLDER_FLAG, on ? "1" : null);
}

/**
 * Whether My files has its entries here: the sidebar, the phone app's tab, and the rows on Library and in Settings.
 * Always on the website, signed in or not, because the page itself says what works in this browser (Bryan, 30 December
 * 2026). In the apps, in a build with FileLibraryPlugin. Known at once: the native side lists its plugins before the
 * page's code runs, so no entry comes late and moves the others.
 */
export const myFilesHere = (
  native = IS_NATIVE,
  scope: {
    Capacitor?: { PluginHeaders?: readonly { name: string }[] };
  } = globalThis as never,
): boolean =>
  !native ||
  Boolean(
    scope.Capacitor?.PluginHeaders?.some(({ name }) => name === "FileLibrary"),
  );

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
