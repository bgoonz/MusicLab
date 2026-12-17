import type { DirHandle, FileHandle } from "./directory-store";

/**
 * An in-memory folder with the handle calls DirectoryStore uses, for unit tests. Names are matched ignoring
 * case, as on macOS and Windows. `withMove: false` leaves out FileSystemHandle.move, as older Chrome does
 * for a picked folder.
 */
export class FakeDirectory implements DirHandle {
  readonly kind = "directory" as const;
  readonly entries = new Map<string, FakeDirectory | FakeFile>();

  constructor(
    readonly name: string,
    readonly withMove = true,
  ) {}

  #find(name: string) {
    for (const [key, value] of this.entries)
      if (key.toLowerCase() === name.toLowerCase()) return value;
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
    const made = new FakeDirectory(name, this.withMove);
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

  async removeEntry(name: string): Promise<void> {
    for (const key of this.entries.keys())
      if (key.toLowerCase() === name.toLowerCase()) {
        this.entries.delete(key);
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

export class FakeFile implements FileHandle {
  readonly kind = "file" as const;
  bytes: Blob = new Blob([]);
  modified = clock;
  declare move?: (parent: DirHandle, name: string) => Promise<void>;

  constructor(
    public name: string,
    private parent: FakeDirectory,
  ) {
    if (parent.withMove)
      this.move = async (to, name) => {
        const target = to as FakeDirectory;
        await this.parent.removeEntry(this.name);
        this.name = name;
        this.parent = target;
        target.entries.set(name, this);
      };
  }

  async getFile(): Promise<File> {
    return new File([this.bytes], this.name, { lastModified: this.modified });
  }

  async createWritable() {
    const parts: Blob[] = [];
    return {
      write: async (data: Blob) => void parts.push(data),
      close: async () => {
        this.bytes = new Blob(parts);
        this.modified = clock += 1_000;
      },
    };
  }
}
