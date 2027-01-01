import type { Downloaded } from "../saving/offer";
import { openDB } from "idb";
import { IS_NATIVE } from "../../platform";
import type { ServiceId } from "../connect/cloud-name";
import { DirectoryStore, type DirHandle } from "./directory-store";
import { canPickFolder, cloudFlag, setFolderFlag } from "../flags";
import type { FileStore } from "../store";
import type { CloudService } from "../sync/clouds/cloud-service";
import type { SyncStatus } from "../sync/sync-engine";

/**
 * Where My files is on this device (docs/plans/product/my-files.md#where-the-files-live), as one state the page,
 * the Settings row and every save read:
 *
 * - "app": the phone app's own folder (native-store.ts).
 * - "none": the website in Chrome or Edge, before a folder is picked; saves are downloads.
 * - "locked": a folder was picked, but the browser wants the musician's OK again (after a restart). The first
 *   save asks for it, or Allow access on My files.
 * - "ready": saves go into the picked folder.
 * - "unavailable": nothing can hold the files here (Safari, Firefox, phones' browsers, older app builds);
 *   saves are downloads or the share sheet, as before.
 * - "cloud": the browser's own folder, which nobody has to pick, with Google Drive or Dropbox connected (`sync`);
 *   without it, what is still in there after disconnecting, and saves are downloads again.
 *
 * `connect` has what could be connected, or has to be again: one service at a time.
 */
export type FilesState = BaseState & {
  sync?: DriveSync | null;
  connect?: readonly Connect[];
  earlier?: EarlierFiles | null;
  /** Nothing is offered because this browser could keep files, but doesn't here: nearly always a private window. */
  refused?: boolean;
  /** Null where moving the files to the other service isn't offered. */
  move?: CloudSides | null;
  /** It couldn't be asked whether this account has cloud storage connected: asks again. */
  unsure?: (() => void) | null;
};

/**
 * Files this browser holds from another cloud account connected before. They stay apart, and go nowhere, until the
 * musician says so (Bryan, 29 December 2026): the account connected now may not be where they want them.
 */
export interface EarlierFiles {
  count: number;
  /** The musician's yes: puts them with the others, so they go to the account connected now. */
  add(): Promise<void>;
}

export interface Connect {
  service: ServiceId;
  /**
   * Opens the service's Allow screen: in this tab, coming back to `from`, or in the phone's sign-in window. With `aside`
   * (the website only), in a tab of its own, so this page stays as it is, and these files go to My files once it is
   * connected; rejects with TabBlocked where the browser allows no tab.
   */
  start(from: string, how?: { aside?: Downloaded[] }): Promise<void>;
}

export interface CloudSide {
  service: ServiceId;
  /** The connection. */
  id: string;
}

/** Google Drive and Dropbox as they stand, for moving everything from the one in use to the other (sync/moving/mover.ts). */
export interface CloudSides {
  account: string;
  inUse: CloudSide;
  /** Without an id it has to be connected first, or again. */
  other: { service: ServiceId; id: string | null };
  /** For the other one. */
  connect: Connect;
  storage(side: CloudSide): CloudService;
  /** My files uses this one from now on, on every device. */
  use(service: ServiceId): Promise<void>;
  /** Asks our server whether `inUse` still is. Throws when it can't say. */
  stillInUse(): Promise<boolean>;
  /** Asks our server how things stand. */
  recheck(): Promise<void>;
  disconnectOther(): Promise<{ cancelled: boolean }>;
  /** From now on this browser notes files' names, which go when signing out. */
  named(): void;
  /** What to end before another account, or none, is here. */
  onLeave(stop: () => Promise<void>): void;
}

export interface DriveSync {
  service: ServiceId;
  status(): SyncStatus;
  onStatus(listener: () => void): () => void;
  /** The musician's yes for a picked folder that has files already. */
  begin(): Promise<void>;
  uploadKept(): Promise<void>;
  /** Big files go up over mobile data after all. */
  sendNow(): Promise<void>;
  /** The files the cloud wouldn't take are tried again now. */
  retryFailed(): Promise<void>;
  /** Whether the service cancelled the key too. Ours is gone either way. */
  disconnect(): Promise<{ cancelled: boolean }>;
}

/** What syncing adds. drive-files.ts hands it over, so this module stays small and works without it. */
export interface CloudFiles {
  connect: readonly Connect[];
  refused: boolean;
  unsure?: (() => void) | null;
  sync: DriveSync | null;
  move?: CloudSides | null;
  /** The browser's own folder, while it holds My files. */
  inBrowser: FileStore | null;
  /** The picked folder, or the app's own, with sync, for the same folder without. */
  over: { folder: FileStore; store: FileStore } | null;
  earlier: EarlierFiles | null;
}

type BaseState =
  | { status: "loading" }
  | { status: "app"; store: FileStore }
  | { status: "unavailable"; why: "browser" | "app" }
  | { status: "none" }
  | { status: "locked"; folder: FolderName }
  | {
      status: "ready";
      store: FileStore;
      folder: FolderName;
      /** Which picked folder this is, to this browser. None for one picked before they were told apart. */
      place?: string;
    }
  | { status: "cloud"; store: FileStore };

/** The picked folder and the folder it is in, for "Documents › Practice Lab". */
export interface FolderName {
  name: string;
  parent: string;
}

type Permission = "granted" | "denied" | "prompt";

/** The handle as Chrome gives it: the permission calls aren't in TypeScript's DOM types yet. */
type PickedHandle = DirHandle & {
  isSameEntry?(other: DirHandle): Promise<boolean>;
  queryPermission?(options: { mode: "readwrite" }): Promise<Permission>;
  requestPermission?(options: { mode: "readwrite" }): Promise<Permission>;
};

interface Saved {
  handle: PickedHandle;
  name: string;
  parent: string;
  /** `place` in the state above. */
  id?: string;
}

type Picker = (options?: {
  id?: string;
  mode?: "readwrite";
  startIn?: "documents" | "music" | "downloads" | "desktop";
}) => Promise<PickedHandle>;

/** The folder made inside the one picked, unless the picked one already has this name. */
export const FOLDER_NAME = "Practice Lab";

/** How long a save waits for the browser's own folder to open, before it is a download. */
const CLOUD_WAIT_MS = 5_000;
const DB = "practice-lab-files";
const KEY = "folder";
/** The folders picked before, so that one picked again is known: what was last synced with it is noted under its id. */
const EARLIER = "earlier-folders";
const EARLIER_MOST = 20;

function picker(): Picker | undefined {
  const pick = (globalThis as { showDirectoryPicker?: Picker })
    .showDirectoryPicker;
  return typeof pick === "function" ? pick : undefined;
}

const db = () =>
  openDB(DB, 1, {
    upgrade(database) {
      database.createObjectStore("handles");
    },
  });

async function loadSaved(): Promise<Saved | null> {
  try {
    return (
      ((await (await db()).get("handles", KEY)) as Saved | undefined) ?? null
    );
  } catch {
    return null;
  }
}

async function loadEarlier(): Promise<Saved[]> {
  try {
    const saved = await (await db()).get("handles", EARLIER);
    return (saved as Saved[] | undefined) ?? [];
  } catch {
    return [];
  }
}

const sameFolder = async (a: PickedHandle, b: PickedHandle) =>
  a === b || ((await a.isSameEntry?.(b).catch(() => false)) ?? false);

/** Notes the folder in use among the earlier ones, before another takes its place or none does. */
async function putAside(): Promise<Saved[]> {
  const now = await loadSaved();
  const earlier = await loadEarlier();
  if (!now) return earlier;
  const others: Saved[] = [];
  for (const one of earlier)
    if (!(await sameFolder(one.handle, now.handle))) others.push(one);
  const all = [now, ...others].slice(0, EARLIER_MOST);
  // Not noted, it counts as a new folder when it is picked again: My files asks, and compares every file.
  await (await db()).put("handles", all, EARLIER).catch(() => {});
  return all;
}

async function permission(
  handle: PickedHandle,
  ask: boolean,
): Promise<Permission> {
  try {
    const call = ask ? handle.requestPermission : handle.queryPermission;
    // A handle without the calls (a browser's private folder) is always allowed.
    return call ? await call.call(handle, { mode: "readwrite" }) : "granted";
  } catch {
    // requestPermission without a tap or click throws; the musician can allow it on My files.
    return "prompt";
  }
}

let base: BaseState = { status: "loading" };
let cloud: CloudFiles | null = null;
let state: FilesState = base;
let started: Promise<void> | null = null;
const listeners = new Set<() => void>();

const baseListeners = new Set<() => void>();
let cloudKnown = () => {};
let cloudWait = new Promise<void>((resolve) => (cloudKnown = resolve));

function combined(): FilesState {
  if (!cloud) return base;
  const { connect, sync, inBrowser, over, earlier, refused, unsure, move } =
    cloud;
  if (base.status === "ready" || base.status === "app")
    return over?.folder === base.store
      ? { ...base, store: over.store, sync, connect, earlier, move }
      : { ...base, connect, earlier };
  if (base.status !== "none" && base.status !== "unavailable") return base;
  return inBrowser
    ? { status: "cloud", store: inBrowser, sync, connect, earlier, move }
    : { ...base, connect, earlier, refused, unsure };
}

function changed() {
  state = combined();
  for (const listener of listeners) listener();
}

function set(next: BaseState) {
  base = next;
  changed();
  for (const listener of baseListeners) listener();
}

/** Null: nothing connected and nothing to connect. */
export function setCloudFiles(next: CloudFiles | null) {
  cloud = next;
  cloudKnown();
  changed();
}

/** Where My files is without sync, for drive-files.ts. */
export function filesBase(): BaseState {
  return base;
}
export function onFilesBase(listener: () => void): () => void {
  baseListeners.add(listener);
  return () => baseListeners.delete(listener);
}

function ready(saved: Saved): BaseState {
  return {
    status: "ready",
    store: new DirectoryStore(saved.handle, saved.name),
    folder: { name: saved.name, parent: saved.parent },
    ...(saved.id ? { place: saved.id } : {}),
  };
}

async function start(native: boolean) {
  if (native) {
    const { hasFileLibrary, NativeStore } = await import("./native-store");
    set(
      hasFileLibrary()
        ? { status: "app", store: new NativeStore() }
        : { status: "unavailable", why: "app" },
    );
    return;
  }
  if (!canPickFolder()) {
    set({ status: "unavailable", why: "browser" });
    return;
  }
  const saved = await loadSaved();
  if (!saved) {
    setFolderFlag(false);
    set({ status: "none" });
    return;
  }
  setFolderFlag(true);
  set(
    (await permission(saved.handle, false)) === "granted"
      ? ready(saved)
      : {
          status: "locked",
          folder: { name: saved.name, parent: saved.parent },
        },
  );
}

/** Works out the state once; later calls wait for the same answer. */
export function loadFiles(native = IS_NATIVE): Promise<void> {
  started ??= start(native).catch(() =>
    set({ status: "unavailable", why: "browser" }),
  );
  return started;
}

/**
 * Whether this state is settled as far as Google Drive goes. Without a picked folder it isn't until drive-files.ts has
 * said something (`setCloudFiles`): that there is a connection, that there could be one, or neither.
 */
export function driveKnown(state: FilesState): boolean {
  return (
    (state.status !== "none" && state.status !== "unavailable") ||
    state.connect !== undefined
  );
}

export function filesState(): FilesState {
  return state;
}

export function subscribeFiles(listener: () => void): () => void {
  listeners.add(listener);
  void loadFiles();
  return () => listeners.delete(listener);
}

/**
 * Asks for a folder (call it from a click). A folder not called "Practice Lab" gets one made inside it, so
 * picking Documents doesn't scatter folders there. False when the musician closed the picker.
 */
export async function chooseFolder(): Promise<boolean> {
  const pick = picker();
  if (!pick) return false;
  let picked: PickedHandle;
  try {
    picked = await pick({
      id: "practice-lab-files",
      mode: "readwrite",
      startIn: "documents",
    });
  } catch (error) {
    if ((error as Error)?.name === "AbortError") return false;
    throw error;
  }
  const inside =
    picked.name.toLowerCase() === FOLDER_NAME.toLowerCase()
      ? picked
      : ((await picked.getDirectoryHandle(FOLDER_NAME, {
          create: true,
        })) as PickedHandle);
  let known: Saved | undefined;
  for (const one of await putAside())
    if (!known && (await sameFolder(one.handle, inside))) known = one;
  const saved: Saved = {
    handle: inside,
    name: inside.name,
    parent: inside === picked ? "" : picked.name,
    // Another folder has files of its own, maybe older ones: what was synced with this one says nothing about it.
    id: known ? known.id : crypto.randomUUID(),
  };
  await (await db()).put("handles", saved, KEY);
  setFolderFlag(true);
  set(ready(saved));
  return true;
}

/** Asks the browser again for the picked folder (call it from a click). True when allowed. */
export async function allowAccess(): Promise<boolean> {
  const saved = await loadSaved();
  if (!saved) {
    set({ status: "none" });
    return false;
  }
  if ((await permission(saved.handle, true)) !== "granted") return false;
  set(ready(saved));
  return true;
}

/** Stops saving to the folder (the files stay on disk); saves are downloads again. */
export async function forgetFolder(): Promise<void> {
  try {
    await putAside();
    await (await db()).delete("handles", KEY);
  } finally {
    setFolderFlag(false);
    set(
      canPickFolder()
        ? { status: "none" }
        : { status: "unavailable", why: "browser" },
    );
  }
}

/**
 * The store a save goes to, or null for the old way (a download or the share sheet). A folder that needs
 * the musician's OK again asks for it here; saves come from a tap or click, so the browser can show it.
 */
export async function storeForSave(
  native = IS_NATIVE,
): Promise<FileStore | null> {
  await loadFiles(native);
  // Connected here before: it opens a moment after the page does.
  if (cloudFlag() === "on")
    await Promise.race([
      cloudWait,
      new Promise((resolve) => setTimeout(resolve, CLOUD_WAIT_MS)),
    ]);
  const now = state;
  if (now.status === "app" || now.status === "ready") return now.store;
  if (now.status === "cloud") return now.sync ? now.store : null;
  if (now.status === "locked" && (await allowAccess())) {
    const after = state;
    return after.status === "ready" ? after.store : null;
  }
  return null;
}

/** For tests: forget what was worked out, so the next call starts again. */
export function resetFilesForTest() {
  started = null;
  base = state = { status: "loading" };
  cloud = null;
  cloudWait = new Promise((resolve) => (cloudKnown = resolve));
}
