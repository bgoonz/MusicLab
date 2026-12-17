import { openDB } from "idb";
import { IS_NATIVE } from "../platform";
import { DirectoryStore, type DirHandle } from "./directory-store";
import { canPickFolder, setFolderFlag } from "./flags";
import type { FileStore } from "./store";

/**
 * Where My files is on this device (docs/plans/my-files.md#where-the-files-live), as one state the page,
 * the Settings row and every save read:
 *
 * - "app": the iPhone app's own folder (native-store.ts).
 * - "none": the website in Chrome or Edge, before a folder is picked; saves are downloads.
 * - "locked": a folder was picked, but the browser wants the musician's OK again (after a restart). The first
 *   save asks for it, or Allow access on My files.
 * - "ready": saves go into the picked folder.
 * - "unavailable": nothing can hold the files here (Safari, Firefox, phones' browsers, the Android app);
 *   saves are downloads or the share sheet, as before.
 */
export type FilesState =
  | { status: "loading" }
  | { status: "app"; store: FileStore }
  | { status: "unavailable"; why: "browser" | "app" }
  | { status: "none" }
  | { status: "locked"; folder: FolderName }
  | { status: "ready"; store: FileStore; folder: FolderName };

/** The picked folder and the folder it is in, for "Documents › Practice Lab". */
export interface FolderName {
  name: string;
  parent: string;
}

type Permission = "granted" | "denied" | "prompt";

/** The handle as Chrome gives it: the permission calls aren't in TypeScript's DOM types yet. */
type PickedHandle = DirHandle & {
  queryPermission?(options: { mode: "readwrite" }): Promise<Permission>;
  requestPermission?(options: { mode: "readwrite" }): Promise<Permission>;
};

interface Saved {
  handle: PickedHandle;
  name: string;
  parent: string;
}

type Picker = (options?: {
  id?: string;
  mode?: "readwrite";
  startIn?: "documents" | "music" | "downloads" | "desktop";
}) => Promise<PickedHandle>;

/** The folder made inside the one picked, unless the picked one already has this name. */
export const FOLDER_NAME = "Practice Lab";

const DB = "practice-lab-files";
const KEY = "folder";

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

let state: FilesState = { status: "loading" };
let started: Promise<void> | null = null;
const listeners = new Set<() => void>();

function set(next: FilesState) {
  state = next;
  for (const listener of listeners) listener();
}

function ready(saved: Saved): FilesState {
  return {
    status: "ready",
    store: new DirectoryStore(saved.handle, saved.name),
    folder: { name: saved.name, parent: saved.parent },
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
  const saved: Saved = {
    handle: inside,
    name: inside.name,
    parent: inside === picked ? "" : picked.name,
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
  const now = state;
  if (now.status === "app" || now.status === "ready") return now.store;
  if (now.status === "locked" && (await allowAccess())) {
    const after = state;
    return after.status === "ready" ? after.store : null;
  }
  return null;
}

/** For tests: forget what was worked out, so the next call starts again. */
export function resetFilesForTest() {
  started = null;
  state = { status: "loading" };
}
