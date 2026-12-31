import type { DirHandle, FileHandle } from "./directory-store";

const same = (a: string, b: string) => {
  const [x, y] = [a, b].map((name) => name.normalize("NFC").toUpperCase());
  return x === y;
};

/**
 * An in-memory folder with the handle calls DirectoryStore uses, for unit tests. Names are matched ignoring
 * case, as on macOS and Windows, and as a Mac's disk does "ß" with "SS" and é with e and an accent.
 * `exact`: capitals and accents tell names apart, as in the browser's own folder and on Linux.
 * `withMove: false` leaves out FileSystemHandle.move, as older Chrome does for a picked folder.
 */
export class FakeDirectory implements DirHandle {
  readonly kind = "directory" as const;
  readonly entries = new Map<string, FakeDirectory | FakeFile>();

  constructor(
    readonly name: string,
    readonly withMove = true,
    readonly exact = false,
  ) {}

  #same(a: string, b: string) {
    return this.exact ? a === b : same(a, b);
  }

  #find(name: string) {
    for (const [key, value] of this.entries)
      if (this.#same(key, name)) return value;
    return undefined;
  }

  async getDirectoryHandle(
    name: string,
    options?: { create?: boolean },
  ): Promise<DirHandle> {
    const found = this.#find(name);
    if (found instanceof FakeDirectory) return found;
    if (found)
      throw Object.assign(new Error("A file"), { name: "TypeMismatchError" });
    if (!options?.create)
      throw Object.assign(new Error("Missing"), { name: "NotFoundError" });
    const made = new FakeDirectory(name, this.withMove, this.exact);
    this.entries.set(name, made);
    return made;
  }

  async getFileHandle(
    name: string,
    options?: { create?: boolean },
  ): Promise<FileHandle> {
    const found = this.#find(name);
    if (found instanceof FakeFile) return found;
    if (found)
      throw Object.assign(new Error("A folder"), { name: "TypeMismatchError" });
    if (!options?.create)
      throw Object.assign(new Error("Missing"), { name: "NotFoundError" });
    const made = new FakeFile(name, this);
    this.entries.set(name, made);
    return made;
  }

  async isSameEntry(other: DirHandle): Promise<boolean> {
    return other === this;
  }

  async removeEntry(name: string, { recursive = false } = {}): Promise<void> {
    for (const [key, value] of this.entries)
      if (this.#same(key, name)) {
        if (value instanceof FakeDirectory && value.entries.size && !recursive)
          throw Object.assign(new Error("Not empty"), {
            name: "InvalidModificationError",
          });
        this.entries.delete(key);
        if (value instanceof FakeFile && !value.moving) value.removed = true;
        return;
      }
    throw Object.assign(new Error("Missing"), { name: "NotFoundError" });
  }

  async *values(): AsyncIterable<DirHandle | FileHandle> {
    for (const value of [...this.entries.values()]) yield value;
  }

  /** "Recordings/Looper/Take.m4a" for every file below, for checking a test's result. */
  tree(prefix = ""): string[] {
    return [...this.entries.values()]
      .flatMap((entry) =>
        entry instanceof FakeDirectory
          ? entry.entries.size
            ? entry.tree(`${prefix}${entry.name}/`)
            : [`${prefix}${entry.name}/`]
          : [`${prefix}${entry.name}`],
      )
      .sort();
  }
}

let clock = 1_000;

/** The handle each File from getFile came from: as in Chrome, it can't be read once that file is deleted. */
const snapshots = new WeakMap<Blob, FakeFile>();

export class FakeFile implements FileHandle {
  readonly kind = "file" as const;
  bytes: Blob = new Blob([]);
  modified = clock;
  /** Deleted: Files read from it before can't be read now. */
  removed = false;
  /** Inside its own move(), which removes the entry without deleting the file. */
  moving = false;
  declare move?: (parent: DirHandle, name: string) => Promise<void>;

  constructor(
    public name: string,
    private parent: FakeDirectory,
  ) {
    if (parent.withMove)
      this.move = async (to, name) => {
        const target = to as FakeDirectory;
        this.moving = true;
        await this.parent.removeEntry(this.name).finally(() => {
          this.moving = false;
        });
        this.name = name;
        this.parent = target;
        target.entries.set(name, this);
      };
  }

  async getFile(): Promise<File> {
    const file = new File([this.bytes], this.name, {
      lastModified: this.modified,
    });
    snapshots.set(file, this);
    return file;
  }

  async createWritable() {
    const parts: Blob[] = [];
    return {
      write: async (data: Blob) => {
        if (snapshots.get(data)?.removed)
          throw Object.assign(new Error("The file was deleted"), {
            name: "NotReadableError",
          });
        parts.push(data);
      },
      close: async () => {
        this.bytes = new Blob(parts);
        this.modified = clock += 1_000;
      },
    };
  }
}
