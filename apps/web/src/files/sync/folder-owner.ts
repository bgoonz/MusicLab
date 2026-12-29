import type { DirHandle } from "../directory-store";

/**
 * Which connection a folder's files were last synced with. It belongs to the folder, not to the browser: a
 * second person who picks the same folder again, or opens it in another browser, must be asked before the first
 * one's files go to their Drive. So on the website it is a hidden file in the folder, which My files never
 * lists. (The phone apps have one folder of their own and will keep it with the app's data, step 3.)
 */
export interface FolderOwner {
  /** The connection's opaque id; null for a folder never synced. */
  read(): Promise<string | null>;
  write(connection: string): Promise<void>;
}

export const OWNER_FILE = ".practice-lab-sync";

export function folderOwner(root: DirHandle): FolderOwner {
  return {
    async read() {
      try {
        const file = await (await root.getFileHandle(OWNER_FILE)).getFile();
        return (await file.text()).trim() || null;
      } catch (error) {
        if ((error as Error)?.name === "NotFoundError") return null;
        throw error;
      }
    },
    async write(connection) {
      const handle = await root.getFileHandle(OWNER_FILE, { create: true });
      const writable = await handle.createWritable();
      await writable.write(new Blob([connection]));
      await writable.close();
    },
  };
}
