import { t } from "../../i18n";
import { isKnownFolder, nameKey, uniqueName } from "../layout";
import {
  FileChangedError,
  checkName,
  checkPath,
  ownName,
  sameBytes,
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

/** What a Mac's Finder leaves in every folder it shows. */
const DESK = ".DS_Store";
const litter = (name: string) => name === DESK || name.endsWith(".crswap");

const isMissing = (error: unknown) =>
  (error as { name?: string } | null)?.name === "NotFoundError";

async function namesIn(dir: DirHandle): Promise<string[]> {
  const names: string[] = [];
  for await (const entry of dir.values()) names.push(entry.name);
  return names;
}

async function folderLike(
  dir: DirHandle,
  name: string,
): Promise<DirHandle | null> {
  for await (const entry of dir.values())
    if (entry.kind === "directory" && nameKey(entry.name) === nameKey(name))
      return entry;
  return null;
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
        dir = await dir.getDirectoryHandle(part);
        continue;
      } catch (error) {
        const name = (error as Error)?.name;
        if (name === "TypeMismatchError" && !create) return null;
        if (!isMissing(error)) throw error;
      }
      // A disk that tells "Takes" from "takes" would make a second one, and the cloud has one place for both.
      const alike = await folderLike(dir, part);
      if (!alike && !create) return null;
      dir = alike ?? (await dir.getDirectoryHandle(part, { create }));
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
        let file: File;
        try {
          file = await handle.getFile();
        } catch (error) {
          if (!isMissing(error)) throw error;
          // Deleted or replaced since the listing started. With the whole folder gone, this throws instead.
          await namesIn(this.root);
          continue;
        }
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
    let writable: Awaited<ReturnType<FileHandle["createWritable"]>> | null =
      null;
    try {
      writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
    } catch (error) {
      await writable?.abort?.().catch(() => {});
      // Only the empty file made above: nothing is in it until close(), so one with bytes isn't ours.
      const left = await handle.getFile().catch(() => null);
      if (left?.size === 0) await dir.removeEntry(name).catch(() => {});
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

  replace(file: FileEntry, blob: Blob): Promise<FileEntry> {
    return this.#serial(async () => {
      const dir = await this.#mustDir(file.path);
      const handle = await dir.getFileHandle(ownName(file.name));
      const writable = await handle.createWritable();
      try {
        // Written beside it; close() puts it in its place.
        await writable.write(blob);
        const now = await handle.getFile();
        if (now.size !== file.size || now.lastModified !== file.modified)
          throw new Error(`${file.name} has changed`);
        await writable.close();
      } catch (error) {
        await writable.abort?.().catch(() => {});
        throw error;
      }
      const { size, lastModified } = await handle.getFile();
      return { ...file, size, modified: lastModified };
    });
  }

  async read(file: FileEntry): Promise<Blob> {
    const dir = await this.#mustDir(file.path);
    return (await dir.getFileHandle(ownName(file.name))).getFile();
  }

  async open(file: FileEntry): Promise<OpenedFile> {
    const url = URL.createObjectURL(await this.read(file));
    return { url, release: () => URL.revokeObjectURL(url) };
  }

  rename(file: FileEntry, name: string): Promise<FileEntry> {
    return this.#serial(async () => {
      const dir = await this.#mustDir(file.path);
      const names = await namesIn(dir);
      // Only its own: a disk that tells "Take" from "take" may have both.
      const own = names.includes(file.name)
        ? file.name
        : names.find((other) => nameKey(other) === nameKey(file.name));
      const others = names.filter((other) => other !== own);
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
    const handle = await from.getFileHandle(ownName(file.name));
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
    // Only the case changes, or how é is written, on a disk that ignores it: writing the new name would write the
    // same file.
    if (from === to && nameKey(name) === nameKey(file.name)) {
      const spare = `.rename-${Date.now()}`;
      await this.#write(to, toPath, spare, blob);
      await from.removeEntry(file.name);
      // From the spare: `blob` read the file just deleted, and Chrome won't read it now.
      const copy = await (await to.getFileHandle(spare)).getFile();
      let done: FileEntry;
      try {
        done = await this.#write(to, toPath, name, copy);
      } catch (error) {
        // Back under its old name: the spare is hidden, and it is the only copy.
        await this.#write(from, file.path, file.name, copy);
        await to.removeEntry(spare);
        throw error;
      }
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
        if (entry.kind === "file") {
          const handle = await dir.getFileHandle(ownName(entry.name));
          const { size, lastModified: modified } = await handle.getFile();
          if (!sameBytes({ size, modified }, entry))
            throw new FileChangedError(entry.name);
        }
        await dir.removeEntry(ownName(entry.name), { recursive: true });
      } catch (error) {
        if (!isMissing(error)) throw error;
      }
      await this.#prune(entry.path);
    });
  }

  dropIfEmpty(path: readonly string[]): Promise<void> {
    return this.#serial(async () => {
      for (let at = [...path]; at.length; at = at.slice(0, -1)) {
        if (at.length === 1 && isKnownFolder(at[0]!)) return;
        const dir = await this.#dir(at);
        if (dir) {
          const names = await namesIn(dir);
          if (names.some((name) => name !== DESK)) return;
          if (names.length) await dir.removeEntry(DESK);
          // Not "recursive": the disk itself refuses when something was put there meanwhile.
          const parent = await this.#dir(at.slice(0, -1));
          await parent?.removeEntry(at.at(-1)!);
        }
      }
    });
  }

  /** A tool's folder left empty goes too; the top folders stay. */
  async #prune(path: readonly string[]) {
    if (path.length < 2) return;
    const dir = await this.#dir(path);
    // Only what the computer itself leaves there may go with it: other hidden files are somebody's.
    if (!dir || (await namesIn(dir)).some((name) => !litter(name))) return;
    const parent = await this.#dir(path.slice(0, -1));
    await parent
      ?.removeEntry(path[path.length - 1]!, { recursive: true })
      .catch(() => {});
  }
}
