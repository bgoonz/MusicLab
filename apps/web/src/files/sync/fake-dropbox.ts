/**
 * Dropbox's web addresses, in memory: what Dropbox (dropbox.ts) talks to in tests instead of the real one. It follows
 * the documented answers (docs/plans/my-files-sync.md#dropbox-second), and where the documentation is silent it does
 * the harder thing: a deleted folder is one entry that says nothing of its files, and a folder's case in a file's path
 * is wrong. The methods at the end are the musician in Dropbox.
 */

const MB = 1024 * 1024;

interface Version {
  /** The file it is a version of, and where that was. */
  id: string;
  path: string;
  rev: string;
  bytes: Uint8Array<ArrayBuffer>;
  modified: string;
}
interface Item {
  id: string;
  /** With its case, from the top: "/Recordings/Take.m4a". */
  path: string;
  version: Version;
  /** As Google Docs are. */
  noBytes?: boolean;
}
type Entry = Record<string, unknown> & { ".tag": string };

/** Something that goes wrong once. `after`: Dropbox did it, but the answer never arrived. */
export interface DropboxFault {
  /** Part of the call: "files/upload". */
  at?: string;
  /** An answer to give; without one the connection drops. */
  status?: number;
  summary?: string;
  after?: boolean;
}

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });
/** Dropbox adds a number of dots, so that nobody compares the whole text. */
const refuse = (summary: string, more: object = {}, status = 409) =>
  reply({ error_summary: `${summary}/...`, error: more }, status);

const lower = (path: string) => path.normalize("NFC").toLowerCase();
const nameOf = (path: string) => path.slice(path.lastIndexOf("/") + 1);
const above = (path: string) => path.slice(0, path.lastIndexOf("/"));

async function sha256(bytes: Uint8Array<ArrayBuffer>) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
}
async function contentHash(bytes: Uint8Array<ArrayBuffer>) {
  const sums: number[] = [];
  for (let at = 0; at < bytes.length; at += 4 * MB)
    sums.push(...(await sha256(bytes.slice(at, at + 4 * MB))));
  return [...(await sha256(new Uint8Array(sums)))]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
const join = (a: Uint8Array, b: Uint8Array) => {
  const both = new Uint8Array(a.length + b.length);
  both.set(a);
  both.set(b, a.length);
  return both;
};

interface Commit {
  path: string;
  mode: "add" | { ".tag": "update"; update: string };
  client_modified: string;
  strict_conflict?: boolean;
}

/** What the calls are asked with; each uses some of it. */
interface Args {
  path: string;
  limit: number;
  content_hash: string;
  cursor: string | { session_id: string; offset: number };
  commit: Commit;
  from_path: string;
  to_path: string;
  parent_rev: string;
}

export class FakeDropbox {
  /** Files by their path in lower case. */
  readonly files = new Map<string, Item>();
  /** Folders with their own case, by their path in lower case. */
  readonly folders = new Map<string, string>();
  /** Every version of every file, oldest first, until it is deleted for good. */
  versions: Version[] = [];
  /** When a path's last file was deleted; a file that was moved away has no date. */
  readonly #deleted = new Map<string, string>();
  /** Paths in the order they changed: a cursor is a place in it. */
  #log: string[] = [];
  #next = 0;
  /** The request being answered: Dropbox lets no other in between its check and its change. */
  #turn: Promise<unknown> = Promise.resolve();
  #oldest = 0;
  readonly #sessions = new Map<
    string,
    { got: Uint8Array<ArrayBuffer>; closed: boolean }
  >();
  /** Every request, as "files/upload". */
  readonly calls: string[] = [];
  faults: DropboxFault[] = [];
  offline = false;
  tokens = new Set(["token"]);
  capacity = Infinity;
  /** The whole app folder was deleted, until something is saved in it again. */
  noFolder = false;
  /** Runs before each request is answered: something happening meanwhile. */
  meanwhile: ((call: string) => Promise<void> | void) | null = null;

  #id() {
    // Not in the order they were made.
    const n = ++this.#next;
    return `${((n * 7919) % 1000).toString().padStart(3, "0")}${n}`;
  }

  /** `fetch`, for both of Dropbox's hosts. */
  readonly fetch = async (
    input: RequestInfo | URL,
    init: RequestInit = {},
  ): Promise<Response> => {
    const url = new URL(String(input));
    const call = url.pathname.replace("/2/", "");
    this.calls.push(call);
    await this.meanwhile?.(call);
    init.signal?.throwIfAborted();
    if (this.offline) throw new TypeError("Failed to fetch");
    const at = this.faults.findIndex(
      (fault) => !fault.at || call.includes(fault.at),
    );
    const fault = at < 0 ? undefined : this.faults.splice(at, 1)[0];
    const fail = () => {
      if (!fault!.status) throw new TypeError("Failed to fetch");
      return refuse(fault!.summary ?? "other", {}, fault!.status);
    };
    if (fault && !fault.after) return fail();
    const headers = new Headers(init.headers);
    if (init.method !== "POST") return refuse("method", {}, 400);
    const token = headers.get("authorization")?.replace("Bearer ", "") ?? "";
    if (!this.tokens.has(token)) return refuse("expired_access_token", {}, 401);
    const body = new Uint8Array(
      await new Response((init.body as BodyInit | null) ?? null).arrayBuffer(),
    );
    const content = url.host === "content.dropboxapi.com";
    const text = content
      ? headers.get("dropbox-api-arg")!
      : new TextDecoder().decode(body);
    // eslint-disable-next-line no-control-regex
    if (content && /[^\x00-\x7e]/.test(text)) return refuse("header", {}, 400);
    const args = JSON.parse(text) as Args;
    const turn = this.#turn.then(() =>
      this.#answer(call.replace("files/", ""), args, body),
    );
    this.#turn = turn.catch(() => {});
    const answer = await turn;
    return fault ? fail() : answer;
  };

  async #answer(
    call: string,
    args: Args,
    body: Uint8Array<ArrayBuffer>,
  ): Promise<Response> {
    switch (call) {
      case "list_folder":
        if (this.noFolder) return refuse("path/not_found");
        return this.#list(0, true);
      case "list_folder/continue": {
        if (this.noFolder) return refuse("path/not_found");
        const [from, whole] = String(args.cursor).split(":");
        if (Number(from) < this.#oldest) return refuse("reset");
        return this.#list(Number(from), whole === "whole");
      }
      case "get_metadata": {
        const item = this.#find(args.path);
        return item ? reply(await this.#entry(item)) : refuse("path/not_found");
      }
      case "list_revisions": {
        const path = lower(args.path);
        const all = this.versions.filter((item) => lower(item.path) === path);
        if (!all.length) return refuse("path/not_found");
        const live = this.files.has(path);
        return reply({
          entries: await Promise.all(
            all
              .slice(-args.limit)
              .reverse()
              .map((version) =>
                this.#entry({ id: version.id, path: version.path, version }),
              ),
          ),
          has_more: false,
          is_deleted: !live,
          ...(!live && this.#deleted.has(path)
            ? { server_deleted: this.#deleted.get(path) }
            : {}),
        });
      }
      case "download": {
        const item = this.#find(args.path);
        return item
          ? new Response(item.version.bytes)
          : refuse("path/not_found");
      }
      case "upload":
        if (body.length > 150 * MB) return refuse("payload_too_large");
        if (args.content_hash !== (await contentHash(body)))
          return refuse("content_hash_mismatch");
        return this.#commit(args as unknown as Commit, body);
      case "upload_session/start": {
        const session_id = `session-${this.#id()}`;
        this.#sessions.set(session_id, { got: body, closed: false });
        return reply({ session_id });
      }
      case "upload_session/append_v2":
      case "upload_session/finish": {
        const finish = call.endsWith("finish");
        const why = finish ? "lookup_failed/" : "";
        const { session_id: id, offset } = args.cursor as {
          session_id: string;
          offset: number;
        };
        const session = this.#sessions.get(id);
        if (!session) return refuse(`${why}not_found`);
        if (session.closed) return refuse(`${why}closed`);
        if (offset !== session.got.length)
          return refuse(`${why}incorrect_offset`, {
            correct_offset: session.got.length,
          });
        session.got = join(session.got, body);
        if (!finish) return reply(null);
        const answer = await this.#commit(args.commit, session.got);
        session.closed = answer.ok;
        return answer;
      }
      case "move_v2": {
        const item = this.#find(args.from_path);
        if (!item) return refuse("from_lookup/not_found");
        const to: string = args.to_path;
        // "We do not currently support case-only renaming."
        if (lower(to) === lower(item.path))
          return refuse("duplicated_or_nested_paths");
        const way = this.#inTheWay(to);
        if (way) return refuse(`to/conflict/${way}`);
        this.#leave(item);
        this.#put({ ...item, path: this.#settle(to) });
        return reply({ metadata: await this.#entry(this.#find(item.id)!) });
      }
      case "delete_v2": {
        const item = this.#find(args.path);
        if (!item) return refuse("path_lookup/not_found");
        if (args.parent_rev !== item.version.rev)
          return refuse("path_write/conflict/file");
        this.deleteThere(item.path);
        return reply({ metadata: await this.#entry(item) });
      }
      default:
        return refuse("no such call", {}, 400);
    }
  }

  #find(pathOrId: string): Item | undefined {
    if (!pathOrId.startsWith("id:")) return this.files.get(lower(pathOrId));
    return [...this.files.values()].find((item) => item.id === pathOrId);
  }

  async #entry({ id, path, version, noBytes }: Item): Promise<Entry> {
    return {
      ".tag": "file",
      id,
      name: nameOf(path),
      path_lower: lower(path),
      // Only the last part is sure to have its own case.
      path_display: `${lower(above(path))}/${nameOf(path)}`,
      rev: version.rev,
      size: version.bytes.length,
      client_modified: version.modified,
      server_modified: "2026-12-29T12:00:00Z",
      content_hash: await contentHash(version.bytes),
      is_downloadable: !noBytes,
    };
  }

  /** Pages of three: every path once, as it is now. */
  async #list(from: number, whole: boolean): Promise<Response> {
    const to = Math.min(this.#log.length, from + 3);
    const entries: Entry[] = [];
    for (const path of new Set(this.#log.slice(from, to))) {
      const item = this.files.get(path);
      const folder = this.folders.get(path);
      if (item) entries.push(await this.#entry(item));
      else if (folder)
        entries.push({
          ".tag": "folder",
          id: `id:folder-${path}`,
          name: nameOf(folder),
          path_lower: path,
          path_display: folder,
        });
      else if (!whole)
        entries.push({
          ".tag": "deleted",
          name: nameOf(path),
          path_lower: path,
          path_display: path,
        });
    }
    const more = to < this.#log.length;
    return reply({
      entries,
      cursor: `${to}:${whole && more ? "whole" : ""}`,
      has_more: more,
    });
  }

  #inTheWay(path: string): string | null {
    const at = lower(path);
    if (this.files.has(at)) return "file";
    if (this.folders.has(at)) return "folder";
    for (let up = above(at); up; up = above(up))
      if (this.files.has(up)) return "file_ancestor";
    return null;
  }

  /** Makes the folders of a new path, and gives it the case of those that are there. */
  #settle(path: string): string {
    this.noFolder = false;
    let at = "";
    for (const part of path.split("/").slice(1, -1)) {
      const next = `${at}/${part}`;
      if (!this.folders.has(lower(next))) {
        this.folders.set(lower(next), next);
        this.#log.push(lower(next));
      }
      at = this.folders.get(lower(next))!;
    }
    return `${at}/${nameOf(path)}`;
  }

  #put(item: Item) {
    // A move is a new version too: Dropbox gives it another `rev`.
    const version = { ...item.version, path: item.path, rev: this.#id() };
    this.versions.push(version);
    this.files.set(lower(item.path), { ...item, version });
    this.#log.push(lower(item.path));
  }

  /** Gone from its path, without a date: moved. */
  #leave(item: Item) {
    this.files.delete(lower(item.path));
    this.#deleted.delete(lower(item.path));
    this.#log.push(lower(item.path));
  }

  async #commit(
    commit: Commit,
    bytes: Uint8Array<ArrayBuffer>,
  ): Promise<Response> {
    if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(commit.client_modified))
      return refuse("client_modified", {}, 400);
    const { mode, path, strict_conflict: strict } = commit;
    const there = this.#find(path);
    if (mode === "add") {
      const way = this.#inTheWay(path);
      const same =
        there &&
        (await contentHash(there.version.bytes)) === (await contentHash(bytes));
      if (same && !strict) return reply(await this.#entry(there));
      if (way) return refuse(`path/conflict/${way}`);
    } else if (!there || there.version.rev !== mode.update)
      return refuse("path/conflict/file");
    else if (
      strict &&
      (await contentHash(there.version.bytes)) === (await contentHash(bytes))
    )
      return refuse("path/conflict/file");
    let used = bytes.length;
    for (const item of this.files.values())
      if (item !== there) used += item.version.bytes.length;
    if (used > this.capacity) return refuse("path/insufficient_space");
    const id = there?.id ?? `id:${this.#id()}`;
    const to = there?.path ?? this.#settle(path);
    this.#put({
      id,
      path: to,
      version: {
        id,
        path: to,
        rev: "",
        bytes,
        modified: commit.client_modified,
      },
    });
    return reply(await this.#entry(this.#find(id)!));
  }

  /** Upload sessions end, as after a week. */
  expireUploads() {
    this.#sessions.clear();
  }
  /** Cursors stop working. */
  expireCursors() {
    this.#oldest = this.#log.length + 1;
    this.#log.push("/nothing");
  }

  // The musician, in Dropbox.

  /** "Recordings/Take.m4a=bytes" for every file. */
  tree(): string[] {
    return [...this.files.values()]
      .map(
        ({ path, version }) =>
          `${path.slice(1)}=${new TextDecoder().decode(version.bytes)}`,
      )
      .sort();
  }

  named(name: string): Item {
    const item = [...this.files.values()].find(
      ({ path }) => nameOf(path) === name,
    );
    if (!item) throw new Error(`No ${name} in Dropbox`);
    return item;
  }

  putThere(path: string, text: string, noBytes = false) {
    const id = `id:${this.#id()}`;
    const at = this.#settle(path);
    const bytes = new TextEncoder().encode(text);
    const modified = "1970-01-01T01:23:20Z";
    this.#put({
      id,
      path: at,
      version: { id, path: at, rev: "", bytes, modified },
      noBytes,
    });
  }

  editThere(path: string, text: string) {
    const item = this.files.get(lower(path))!;
    const bytes = new TextEncoder().encode(text);
    const modified = "1970-01-01T01:40:00Z";
    this.#put({ ...item, version: { ...item.version, bytes, modified } });
  }

  /** A file, or a folder with all that is in it. */
  moveThere(from: string, to: string) {
    const at = lower(from);
    const inside = [...this.files.values()].filter(({ path }) =>
      lower(path).startsWith(`${at}/`),
    );
    const item = this.files.get(at);
    if (item) {
      this.#leave(item);
      this.#put({ ...item, path: this.#settle(to) });
      return;
    }
    this.#forgetFolder(at);
    for (const file of inside) {
      this.files.delete(lower(file.path));
      this.#deleted.delete(lower(file.path));
      this.#put({
        ...file,
        path: this.#settle(to + file.path.slice(from.length)),
      });
    }
  }

  /** Into Dropbox's deleted files. A folder is one entry, whatever was in it. */
  deleteThere(path: string) {
    const at = lower(path);
    const files = [...this.files.keys()].filter(
      (file) => file === at || file.startsWith(`${at}/`),
    );
    for (const file of files) {
      this.files.delete(file);
      this.#deleted.set(file, "2026-12-29T12:00:00Z");
    }
    this.#forgetFolder(at);
  }

  #forgetFolder(at: string) {
    for (const folder of [...this.folders.keys()])
      if (folder === at || folder.startsWith(`${at}/`))
        this.folders.delete(folder);
    this.#log.push(at);
  }

  /** The whole `Apps/Practice Lab`. */
  deleteFolder() {
    for (const file of [...this.files.keys()]) {
      this.files.delete(file);
      this.#deleted.set(file, "2026-12-29T12:00:00Z");
    }
    this.folders.clear();
    this.noFolder = true;
  }

  /** Moved somewhere else in their Dropbox, where this app can't see. */
  moveOut(path: string) {
    this.#leave(this.files.get(lower(path))!);
  }

  deleteForGood(path: string) {
    this.deleteThere(path);
    this.versions = this.versions.filter(
      (version) => lower(version.path) !== lower(path),
    );
  }
}
