import type { FileLibraryPlugin } from "./native-store";

/** The phone app's folder in memory, for tests of what sits on NativeStore: it answers like FileLibraryPlugin.swift. */
export class FakeLibrary implements FileLibraryPlugin {
  readonly files: {
    path: string[];
    name: string;
    data: string;
    modified: number;
  }[] = [];
  readonly #writing = new Map<
    string,
    { path: string[]; name: string; parts: string[] }
  >();
  #clock = 1_000;

  readonly #at = (path: readonly string[], name: string) =>
    [...path, name].join("/").toLowerCase();
  #find(where: { path: string[]; name: string }) {
    const key = this.#at(where.path, where.name);
    const file = this.files.find((f) => this.#at(f.path, f.name) === key);
    if (!file) throw new Error("That file isn't there any more.");
    return file;
  }
  #free(path: string[], name: string): string {
    const [, base, ext] = /^(.*?)(\.[^.]*)?$/.exec(name)!;
    let free = name;
    for (
      let n = 2;
      this.files.some((f) => this.#at(f.path, f.name) === this.#at(path, free));
      n++
    )
      free = `${base} (${n})${ext ?? ""}`;
    return free;
  }
  readonly #out = (file: FakeLibrary["files"][number]) => ({
    name: file.name,
    path: file.path,
    folder: false,
    // Without decoding it: a test may hold a long take here.
    size: (file.data.length * 3) / 4 - (/=*$/.exec(file.data)?.[0].length ?? 0),
    modified: file.modified,
  });

  list: FileLibraryPlugin["list"] = async ({ path, deep }) => {
    const inside = this.files.filter(
      (file) =>
        path.every(
          (part, i) => file.path[i]?.toLowerCase() === part.toLowerCase(),
        ) &&
        (deep || file.path.length === path.length),
    );
    return { entries: inside.map(this.#out) };
  };
  begin: FileLibraryPlugin["begin"] = async ({ path, name }) => {
    const id = `file-${this.#clock++}`;
    this.#writing.set(id, { path, name, parts: [] });
    return { id };
  };
  append: FileLibraryPlugin["append"] = async ({ id, data }) => {
    this.#writing.get(id)!.parts.push(atob(data));
  };
  finish: FileLibraryPlugin["finish"] = async ({ id }) => {
    const { path, name, parts } = this.#writing.get(id)!;
    const data = btoa(parts.join(""));
    this.#writing.delete(id);
    const modified = (this.#clock += 1_000);
    const file = { path, name: this.#free(path, name), data, modified };
    this.files.push(file);
    return this.#out(file);
  };
  cancel: FileLibraryPlugin["cancel"] = async ({ id }) => {
    this.#writing.delete(id);
  };
  rename: FileLibraryPlugin["rename"] = async ({ to, ...where }) => {
    const file = this.#find(where);
    file.name = this.#free(file.path, to);
    return this.#out(file);
  };
  move: FileLibraryPlugin["move"] = async ({ to, ...where }) => {
    const file = this.#find(where);
    file.name = this.#free(to, file.name);
    file.path = to;
    return this.#out(file);
  };
  remove: FileLibraryPlugin["remove"] = async (where) => {
    const key = this.#at(where.path, where.name);
    const at = this.files.findIndex((f) => this.#at(f.path, f.name) === key);
    if (at >= 0) this.files.splice(at, 1);
  };
  url: FileLibraryPlugin["url"] = async (where) => ({
    url: `data:application/octet-stream;base64,${this.#find(where).data}`,
  });
  share: FileLibraryPlugin["share"] = async () => ({ completed: true });
}
