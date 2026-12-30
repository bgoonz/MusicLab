import { DirectoryStore, type DirHandle } from "./directory-store";
import { hasWebLocks } from "./sync/sync-locks";

/** Whether this browser has every part My files needs to keep files itself (docs/features/my-files.md). */
const hasParts = () =>
  hasWebLocks() &&
  typeof FileSystemFileHandle !== "undefined" &&
  "createWritable" in FileSystemFileHandle.prototype;

/** The browser's private file storage; null where it has none, or refuses it, as some do in a private window. */
export async function browserRoot(): Promise<DirHandle | null> {
  if (!hasParts()) return null;
  try {
    return (await navigator.storage.getDirectory()) as unknown as DirHandle;
  } catch {
    return null;
  }
}

/** Whether the storage really takes a file, gives it back and lets it go: having the functions isn't enough. */
export async function keepsFiles(root: DirHandle | null): Promise<boolean> {
  if (!root) return false;
  const name = `try-${crypto.randomUUID()}`;
  try {
    const store = new DirectoryStore(
      await root.getDirectoryHandle(name, { create: true }),
    );
    try {
      const file = await store.save([], "try.txt", new Blob(["try"]));
      return (await (await store.read(file)).text()) === "try";
    } finally {
      await root.removeEntry(name, { recursive: true });
    }
  } catch (error) {
    console.warn("This browser can't keep files", error);
    return false;
  }
}

/** The browser could keep files, but doesn't here: nearly always a private window. */
export const refusesFiles = async (): Promise<boolean> =>
  hasParts() && !(await keepsFiles(await browserRoot()));
