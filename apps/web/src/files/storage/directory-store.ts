import { t } from "../../i18n";
import { uniqueName } from "../layout";
import {
  checkName,
  checkPath,
  samePath,
  type Entry,
  type FileEntry,
  type FileStore,
  type OpenedFile,
} from "../store";

/**
 * My files in a folder on disk, through the browser's File System Access handles: the folder a musician
 * picked on the website (Chrome and Edge, `showDirectoryPicker`), or a private one the browser keeps
 * (`navigator.storage.getDirectory()`, which the tests stand in for the picker). Only the parts of the
 * handles used here, so a test can pass a fake.
 */

export interface DirHandle {
  readonly kind: "directory";
  readonly name: string;
  getDirectoryHandle(
    name: string,
    options?: { create?: boolean },
  ): Promise<DirHandle>;
  getFileHandle(
    name: string,
    options?: { create?: boolean },
  ): Promise<FileHandle>;
  removeEntry(name: string, options?: { recursive?: boolean }): Promise<void>;
  values(): AsyncIterable<DirHandle | FileHandle>;
}

export interface FileHandle {
  readonly kind: "file";
  readonly name: string;
  getFile(): Promise<File>;
  createWritable(): Promise<{
    write(data: Blob): Promise<void>;
    close(): Promise<void>;
    abort?(): Promise<void>;
  }>;
  /** Chrome 110 and later (OPFS), and for picked folders since Chrome 123: moves or renames in place. */
  move?(parent: DirHandle, name: string): Promise<void>;
}

/** Hidden files (".DS_Store") and Chrome's half-written ".crswap" copies aren't the musician's files. */
const hidden = (name: string) =>
  name.startsWith(".") || name.endsWith(".crswap");

const isMissing = (error: unknown) =>
  (error as { name?: string } | null)?.name === "NotFoundError";

async function namesIn(dir: DirHandle): Promise<string[]> {
  const names: string[] = [];
  for await (const entry of dir.values()) names.push(entry.name);
  return names;
}

export class DirectoryStore implements FileStore {
  readonly backing = "folder" as const;
  /** One change at a time, so two saves of "Take.m4a" can't both pick the same free name. */
  #queue: Promise<unknown> = Promise.resolve();

  constructor(
    readonly root: DirHandle,
    readonly label: string = root.name,
  ) {}

  #serial<T>(work: () => Promise<T>): Promise<T> {
    const next = this.#queue.then(work, work);
    this.#queue = next.catch(() => {});
    return next;
  }

  /** The handle for a folder, made if `create`; null when it isn't there. */
  async #dir(
    path: readonly string[],
    create = false,
  ): Promise<DirHandle | null> {
    let dir = this.root;
    for (const part of checkPath(path)) {
      try {
        dir = await dir.getDirectoryHandle(part, { create });
      } catch (error) {
        if (
          !create &&
          (isMissing(error) || (error as Error)?.name === "TypeMismatchError")
        )
          return null;
        throw error;
      }
    }
    return dir;
  }

  async #mustDir(path: readonly string[]): Promise<DirHandle> {
    const dir = await this.#dir(path);
    if (!dir)
      throw Object.assign(new Error(t("That folder isn't there any more.")), {
        name: "NotFoundError",
      });
    return dir;
  }

  async list(path: readonly string[]): Promise<Entry[]> {
    const dir = await this.#dir(path);
    if (!dir) return [];
    const entries: Entry[] = [];
    for await (const handle of dir.values()) {
      if (hidden(handle.name)) continue;
      if (handle.kind === "directory") {
        entries.push({ kind: "folder", name: handle.name, path: [...path] });
      } else {
        const file = await handle.getFile();
        entries.push({
          kind: "file",
          name: handle.name,
          path: [...path],
          size: file.size,
          modified: file.lastModified,
        });
      }
    }
    return entries;
  }

  async all(): Promise<FileEntry[]> {
    const files: FileEntry[] = [];
    const walk = async (path: string[]) => {
      for (const entry of await this.list(path)) {
        if (entry.kind === "file") files.push(entry);
        else if (path.length < 6) await walk([...path, entry.name]);
      }
    };
    await walk([]);
    return files;
  }

  makeFolder(path: readonly string[]): Promise<void> {
    return this.#serial(async () => {
      await this.#dir(path, true);
    });
  }

  save(path: readonly string[], name: string, blob: Blob): Promise<FileEntry> {
    return this.#serial(async () => {
      const dir = (await this.#dir(path, true))!;
      const final = uniqueName(checkName(name), await namesIn(dir));
      return this.#write(dir, path, final, blob);
    });
  }

  async #write(
    dir: DirHandle,
    path: readonly string[],
    name: string,
    blob: Blob,
  ): Promise<FileEntry> {
    const handle = await dir.getFileHandle(name, { create: true });
    const writable = await handle.createWritable();
    try {
      await writable.write(blob);
      await writable.close();
    } catch (error) {
      await writable.abort?.().catch(() => {});
      await dir.removeEntry(name).catch(() => {});
      throw error;
    }
    const file = await handle.getFile();
    return {
      kind: "file",
      name,
      path: [...path],
      size: file.size,
      modified: file.lastModified,
    };
  }

  async read(file: FileEntry): Promise<Blob> {
    const dir = await this.#mustDir(file.path);
    return (await dir.getFileHandle(checkName(file.name))).getFile();
  }

  async open(file: FileEntry): Promise<OpenedFile> {
    const url = URL.createObjectURL(await this.read(file));
    return { url, release: () => URL.revokeObjectURL(url) };
  }

  rename(file: FileEntry, name: string): Promise<FileEntry> {
    return this.#serial(async () => {
      const dir = await this.#mustDir(file.path);
      const others = (await namesIn(dir)).filter(
        (other) => other.toLowerCase() !== file.name.toLowerCase(),
      );
      const final = uniqueName(checkName(name), others);
      if (final === file.name) return file;
      return this.#relocate(file, dir, file.path, dir, final);
    });
  }

  move(file: FileEntry, to: readonly string[]): Promise<FileEntry> {
    if (samePath(file.path, to)) return Promise.resolve(file);
    return this.#serial(async () => {
      const from = await this.#mustDir(file.path);
      const dest = (await this.#dir(to, true))!;
      const final = uniqueName(file.name, await namesIn(dest));
      const moved = await this.#relocate(file, from, to, dest, final);
      await this.#prune(file.path);
      return moved;
    });
  }

  /** Moves or renames with the handle's own move where the browser has it, else copies, then deletes. */
  async #relocate(
    file: FileEntry,
    from: DirHandle,
    toPath: readonly string[],
    to: DirHandle,
    name: string,
  ): Promise<FileEntry> {
    const handle = await from.getFileHandle(checkName(file.name));
    if (typeof handle.move === "function") {
      try {
        await handle.move(to, name);
        const moved = await (await to.getFileHandle(name)).getFile();
        return {
          kind: "file",
          name,
          path: [...toPath],
          size: moved.size,
          modified: moved.lastModified,
        };
      } catch (error) {
        // Older Chrome has move() for its private folders only; a picked folder answers NotSupported.
        if ((error as Error)?.name !== "NotSupportedError") throw error;
      }
    }
    const blob = await handle.getFile();
    // Only the case changes, on a disk that ignores case: writing the new name would write the same file.
    if (from === to && name.toLowerCase() === file.name.toLowerCase()) {
      const spare = `.rename-${Date.now()}`;
      await this.#write(to, toPath, spare, blob);
      await from.removeEntry(file.name);
      // From the spare: `blob` read the file just deleted, and Chrome won't read it now.
      const copy = await (await to.getFileHandle(spare)).getFile();
      const done = await this.#write(to, toPath, name, copy);
      await to.removeEntry(spare);
      return done;
    }
    const done = await this.#write(to, toPath, name, blob);
    await from.removeEntry(file.name);
    return done;
  }

  remove(entry: Entry): Promise<void> {
    return this.#serial(async () => {
      const dir = await this.#dir(entry.path);
      if (!dir) return;
      try {
        await dir.removeEntry(checkName(entry.name), { recursive: true });
      } catch (error) {
        if (!isMissing(error)) throw error;
      }
      await this.#prune(entry.path);
    });
  }

  /** A tool's folder left empty goes too; the top folders stay. */
  async #prune(path: readonly string[]) {
    if (path.length < 2) return;
    const dir = await this.#dir(path);
    if (!dir || (await namesIn(dir)).some((name) => !hidden(name))) return;
    const parent = await this.#dir(path.slice(0, -1));
    await parent
      ?.removeEntry(path[path.length - 1]!, { recursive: true })
      .catch(() => {});
  }
}
