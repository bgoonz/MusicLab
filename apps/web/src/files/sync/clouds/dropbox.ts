import { apiFetch, retryAfterMs } from "@practice-lab/protocol";
import {
  CloudError,
  reasonOf,
  type ChangePage,
  type CloudChange,
  type CloudFile,
  type CloudReason,
  type CloudService,
  type Place,
  type Upload,
} from "./cloud-service";
import type { AccessTokens } from "./google-drive";
import { UploadSender, type SendOptions } from "./upload-sender";

/**
 * The musician's Dropbox, behind `CloudService` (docs/plans/product/my-files-sync.md#dropbox-second). The files go straight
 * between this device and Dropbox with a short token from the Worker. The app sees only its own folder, `Apps/Practice
 * Lab`, whose top is "" here; whatever the musician puts in there shows up too.
 *
 * Where Dropbox differs from Drive:
 * - It reports what went by path, never by id, so the cursor carries which file was where.
 * - It gives no id beforehand, so a new file's token says what its first upload holds, and that is looked for among
 *   the versions at that path.
 * - A move gives a file a new `rev`, so the engine is given the checksum of the bytes instead.
 * - It calls a file moved out of our folder deleted, just like one that was (seen on 30 December 2026). So a delete in
 *   My files leaves a mark: the file gets a name that says so first (`markedPath`), and Dropbox remembers that name. What
 *   went without the mark is kept on every device, also when it was deleted on purpose in Dropbox. Dropbox remembers
 *   the name of a delete that was undone or came too late as well, so the mark is for one version only (`#deletedHere`).
 */

const API = "https://api.dropboxapi.com/2/";
const CONTENT = "https://content.dropboxapi.com/2/";
const MB = 1024 * 1024;
/** What `content_hash` is made of. */
const HASH_BLOCK = 4 * MB;
/**
 * A file up to this size goes in one request, a bigger one in pieces this big (Dropbox advises multiples of 4 MB).
 * Dropbox takes 150 MB at once, but a request cut off at 140 MB would start again from nothing.
 */
const PIECE = 8 * MB;
/** Versions asked for at once: Dropbox's most. */
const VERSIONS = 100;
/**
 * In a file's last name before My files deletes it, as "Take (deleted in My files k3f09a).m4a". The same in every language:
 * the other devices look for it, and it is what Dropbox lists under deleted files. The letters stand for the version
 * that was deleted.
 */
const MARK = "deleted in My files";
const MARKED = / \(deleted in my files [0-9a-z]{6}\)(?=(?:\.[^.]{0,19})?$)/i;
/** So that a name with the mark is no longer than Dropbox allows (255). */
const MARKED_BASE = 200;
/** Questions about files that went, at the same time. */
const AT_ONCE = 5;

/** A file, a folder or something deleted, as Dropbox describes it. */
interface Entry {
  ".tag"?: "file" | "folder" | "deleted";
  name: string;
  path_lower?: string;
  path_display?: string;
  id: string;
  rev?: string;
  size?: number;
  client_modified?: string;
  content_hash?: string;
  is_downloadable?: boolean;
  symlink_info?: object;
}

interface Versions {
  entries: Entry[];
  /** The last file there was deleted, or moved away: it is the same for both. */
  is_deleted: boolean;
}

/** Everything needed to carry on from here. Paths are in Dropbox's lower case. */
interface Cursor {
  cursor: string;
  /** The id of the file at each path. */
  files: Record<string, string>;
  /** Each folder's own name: a file's path may give it in the wrong case. */
  folders: Record<string, string>;
}

/** What a new file's first upload holds, so that it can be found again when its answer got lost. */
interface Token {
  path: string;
  hash: string;
  modified: string;
}

/** An answer that wasn't yes. `summary` is Dropbox's own, to be matched by its beginning ("path/not_found/.."). */
class DropboxError extends CloudError {
  constructor(
    reason: CloudReason,
    readonly summary: string,
    readonly detail: { correct_offset?: number } | undefined,
    status: number,
    retryAfter?: number,
  ) {
    super(reason, `Dropbox ${status} ${summary}`, retryAfter);
  }
}
const summaryOf = (error: unknown) =>
  error instanceof DropboxError ? error.summary : "";

function reasonFor(status: number, summary: string): CloudReason {
  if (status === 401) return "signed-out";
  if (status === 429 || status === 503) return "busy";
  if (status !== 409) return "failed";
  if (summary.startsWith("reset")) return "reset";
  if (summary.includes("too_many_write_operations")) return "busy";
  if (summary.includes("insufficient_space")) return "full";
  // A folder in the way isn't one the engine can name around.
  if (summary.includes("conflict/file/")) return "taken";
  if (summary.includes("not_found")) return "missing";
  return "failed";
}

/** Six letters for a version (`rev`). Two versions of one file that share them are not to be expected. */
function lettersOf(rev: string): string {
  let sum = 0x811c9dc5;
  for (const char of rev)
    sum = Math.imul(sum ^ char.codePointAt(0)!, 0x01000193) >>> 0;
  return sum.toString(36).padStart(6, "0").slice(-6);
}

/** Where this version of a file at `path` goes just before My files deletes it. */
function markedPath(path: string, rev: string): string {
  const slash = path.lastIndexOf("/") + 1;
  const name = path.slice(slash);
  const dot = name.lastIndexOf(".");
  const end = dot > 0 ? dot : name.length;
  // An ending longer than that isn't one, and would make the name too long.
  const [base, ext] =
    name.length - end <= 20
      ? [name.slice(0, end), name.slice(end)]
      : [name, ""];
  return `${path.slice(0, slash)}${[...base].slice(0, MARKED_BASE).join("")} (${MARK} ${lettersOf(rev)})${ext}`;
}
const isMarked = (path: string) => MARKED.test(path);
const withoutMark = (path: string) => path.replace(MARKED, "");

/** Dropbox keeps whole seconds. */
const timeOf = (ms: number) =>
  `${new Date(Math.max(0, ms)).toISOString().slice(0, 19)}Z`;

/** Dropbox's advice for a header: everything but plain ASCII written as \uXXXX. */
const headerJson = (value: object) =>
  JSON.stringify(value).replace(
    /[\u007f-\uffff]/g,
    (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );

const pathOf = ({ path, name }: Place) => `/${[...path, name].join("/")}`;

function readCursor(text: string): Cursor {
  try {
    const cursor = JSON.parse(text) as Partial<Cursor>;
    if (cursor.cursor && cursor.files && cursor.folders)
      return cursor as Cursor;
  } catch {
    // Written by another version.
  }
  throw new CloudError("reset");
}

function readToken(text: string): Token | null {
  try {
    const token = JSON.parse(text) as Partial<Token>;
    return token.path && token.hash ? (token as Token) : null;
  } catch {
    return null;
  }
}

/** The same but for case, and the two ways of writing é. */
const sameText = (a: string, b: string) =>
  a.normalize("NFC").toLowerCase() === b.normalize("NFC").toLowerCase();

const isUnder = (path: string, folder: string) => path.startsWith(`${folder}/`);

export class Dropbox implements CloudService {
  readonly #tokens: AccessTokens;
  readonly #fetch: typeof fetch | undefined;
  readonly #bytes: UploadSender;
  /** Each folder's own name by its path in lower case, as last heard. */
  #folders = new Map<string, string>();
  /** Where files sent or moved from here are, until the list of changes has had time to say so. */
  readonly #sent = new Map<string, string>();
  /** Tokens given out here whose upload hasn't been tried. */
  readonly #untried = new Set<string>();
  readonly #hashes = new WeakMap<Blob, Promise<string>>();

  constructor(tokens: AccessTokens, options: SendOptions = {}) {
    this.#tokens = tokens;
    this.#fetch = options.fetch;
    this.#bytes = new UploadSender(options);
  }

  /** One request, with a new token and one more try when Dropbox says the token is over. */
  async #ask(
    url: string,
    init: RequestInit & { signal: AbortSignal },
    send = this.#fetch,
  ): Promise<Response> {
    for (let attempt = 0; ; attempt++) {
      const token = await this.#tokens.get(init.signal);
      const headers = new Headers(init.headers);
      headers.set("Authorization", `Bearer ${token}`);
      let response: Response;
      try {
        // The sync engine asks again itself, in its next round (docs/retries.md).
        response = await apiFetch(
          "never",
          url,
          { ...init, method: "POST", headers },
          { fetch: send },
        );
      } catch {
        // No connection, or stopped; fetch doesn't say more.
        throw new CloudError("offline");
      }
      if (response.ok) return response;
      if (response.status === 401) {
        this.#tokens.refuse(token);
        if (attempt === 0) continue;
      }
      const body = (await response.json().catch(() => null)) as {
        error_summary?: string;
        error?: { correct_offset?: number };
      } | null;
      const summary = body?.error_summary ?? "";
      throw new DropboxError(
        reasonFor(response.status, summary),
        summary,
        body?.error,
        response.status,
        retryAfterMs(response.headers),
      );
    }
  }

  async #json<T>(response: Response): Promise<T> {
    try {
      return (await response.json()) as T;
    } catch {
      throw new CloudError("offline");
    }
  }

  /** A question about files, not their bytes. */
  async #call<T>(call: string, args: object, signal: AbortSignal): Promise<T> {
    return this.#json<T>(
      await this.#ask(`${API}files/${call}`, {
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(args),
        signal,
      }),
    );
  }

  /** Sends bytes. */
  #send(
    call: string,
    args: object,
    body: Blob,
    signal: AbortSignal,
    /** Hears how many bytes of `body` have gone up. */
    onProgress?: (bytes: number) => void,
  ) {
    return this.#ask(
      `${CONTENT}files/${call}`,
      {
        headers: {
          "Content-Type": "application/octet-stream",
          "Dropbox-API-Arg": headerJson(args),
        },
        body,
        signal,
      },
      onProgress &&
        this.#bytes.sending((share) => onProgress(share * body.size)),
    );
  }

  // What is there.

  /**
   * The file as the engine knows it; null for what has no bytes to keep (a Google Doc, a link). `asked`: where it was
   * just sent, for the case of folders that were made for it and that we haven't heard of yet.
   */
  #describe(entry: Entry, asked?: Place): CloudFile | null {
    const { path_lower: lower, path_display: display } = entry;
    if (!lower || !display) return null;
    if (entry.is_downloadable === false || entry.symlink_info) return null;
    const low = lower.split("/");
    const path = display
      .split("/")
      .slice(1, -1)
      .map((name, at) => {
        const known = this.#folders.get(low.slice(0, at + 2).join("/"));
        const ours = asked?.path[at];
        return known ?? (ours && sameText(ours, name) ? ours : name);
      });
    return {
      id: entry.id,
      path,
      name: entry.name,
      rev: entry.content_hash ?? entry.rev ?? "",
      size: entry.size ?? 0,
      modified: Date.parse(entry.client_modified ?? "") || 0,
      hash: entry.content_hash ?? null,
    };
  }

  /** A file sent or moved from here. */
  #known(entry: Entry, asked?: Place): CloudFile {
    const file = this.#describe(entry, asked);
    if (!file) throw new CloudError("missing");
    this.#sent.set(entry.id, entry.path_lower!);
    return file;
  }

  /** The file now, or null when it isn't there any more. */
  async #get(id: string, signal: AbortSignal): Promise<Entry | null> {
    try {
      const entry = await this.#call<Entry>(
        "get_metadata",
        { path: id },
        signal,
      );
      return entry[".tag"] === "file" ? entry : null;
    } catch (error) {
      if (summaryOf(error).startsWith("path/not_found")) return null;
      throw error;
    }
  }

  /** Every version Dropbox still has of what was at `path`, newest first; null when there are none. */
  async #versions(path: string, signal: AbortSignal): Promise<Versions | null> {
    try {
      return await this.#call<Versions>(
        "list_revisions",
        { path, mode: "path", limit: VERSIONS },
        signal,
      );
    } catch (error) {
      if (/^path\/not_f/.test(summaryOf(error))) return null;
      throw error;
    }
  }

  async changes(
    cursor: string | null,
    signal: AbortSignal,
  ): Promise<ChangePage> {
    const from = cursor === null ? null : readCursor(cursor);
    const at = new Map(Object.entries(from?.files ?? {}));
    this.#folders = new Map(Object.entries(from?.folders ?? {}));
    const where = new Map([...at].map(([path, id]) => [id, path]));
    const put = (id: string, path: string) => {
      const old = where.get(id);
      if (old !== undefined && at.get(old) === id) at.delete(old);
      const other = at.get(path);
      if (other !== undefined && other !== id) where.delete(other);
      at.set(path, id);
      where.set(id, path);
    };
    // Before what was sent from here is added: that may have taken the place of a file whose end is still news.
    const before = new Map(where);
    if (from)
      for (const [id, path] of this.#sent) {
        put(id, path);
        before.set(id, path);
      }
    const heard = new Map<string, Entry>();
    /** Deleted paths of which we didn't know what was there. */
    const strange = new Set<string>();
    /** Deleted paths that say My files did it. */
    const marked = new Set<string>();

    let next = from?.cursor ?? "";
    for (let more = true, first = !from; more; first = false) {
      const page = await this.#page(first ? null : next, signal);
      for (const entry of page.entries) {
        const path = entry.path_lower;
        if (!path) continue;
        if (entry[".tag"] === "folder") {
          this.#folders.set(path, entry.name);
          this.#drop(path, at, where, false);
        } else if (entry[".tag"] === "file") {
          if (at.get(path) !== entry.id) this.#drop(path, at, where, true);
          strange.delete(path);
          put(entry.id, path);
          heard.set(entry.id, entry);
        } else {
          const known = this.#drop(path, at, where, true);
          if (isMarked(path)) marked.add(path);
          else if (!known) strange.add(path);
        }
      }
      next = page.cursor;
      more = page.has_more;
    }

    const changes: CloudChange[] = [];
    for (const [id, entry] of heard) {
      const file = where.has(id) && this.#describe(entry);
      if (file) changes.push({ type: "file", file });
    }
    const gone = [...before].filter(([id]) => !where.has(id));
    // Heard of and gone again within these pages.
    for (const [id, entry] of heard)
      if (!where.has(id) && !before.has(id)) gone.push([id, entry.path_lower!]);
    // A file may have been renamed since we last heard of it, so what these were is asked first.
    const ours = new Set<string>();
    if (gone.length)
      await inTurns([...marked], async (path) => {
        const versions = await this.#versions(path, signal);
        for (const id of new Set(versions?.entries.map((entry) => entry.id)))
          if (await this.#deletedHere(id, withoutMark(path), signal))
            ours.add(id);
      });
    await inTurns(gone, async ([id, path]) => {
      const trashed =
        ours.has(id) || (await this.#deletedHere(id, path, signal));
      changes.push({ type: "gone", id, trashed });
    });
    for (const path of from ? strange : []) {
      // A file sent from here just before the page was closed, and deleted before we heard of it.
      const versions = await this.#versions(path, signal);
      const id = versions?.is_deleted && versions.entries[0]?.id;
      if (id && !where.has(id) && !before.has(id))
        changes.push({
          type: "gone",
          id,
          trashed: await this.#deletedHere(id, path, signal),
        });
    }
    this.#sent.clear();
    return {
      changes,
      cursor: JSON.stringify({
        cursor: next,
        files: Object.fromEntries(at),
        folders: Object.fromEntries(this.#folders),
      } satisfies Cursor),
      more: false,
    };
  }

  async #page(cursor: string | null, signal: AbortSignal) {
    try {
      return await this.#call<{
        entries: Entry[];
        cursor: string;
        has_more: boolean;
      }>(
        cursor === null ? "list_folder" : "list_folder/continue",
        cursor === null
          ? {
              path: "",
              recursive: true,
              include_non_downloadable_files: false,
            }
          : { cursor },
        signal,
      );
    } catch (error) {
      if (!summaryOf(error).startsWith("path/not_found")) throw error;
      // The whole app folder is gone. An empty list deletes nothing here, and the next upload makes it again.
      if (cursor !== null) throw new CloudError("reset");
      return { entries: [], cursor: "", has_more: false };
    }
  }

  /** What was at `path` isn't: the file, and for something deleted or replaced also what was in it. */
  #drop(
    path: string,
    at: Map<string, string>,
    where: Map<string, string>,
    inside: boolean,
  ): boolean {
    let known = false;
    const forget = (file: string) => {
      const id = at.get(file)!;
      at.delete(file);
      if (where.get(id) === file) where.delete(id);
      known = true;
    };
    if (at.has(path)) forget(path);
    if (!inside) return known;
    for (const file of [...at.keys()]) if (isUnder(file, path)) forget(file);
    for (const folder of [...this.#folders.keys()])
      if (folder === path || isUnder(folder, path)) {
        this.#folders.delete(folder);
        known = true;
      }
    return known;
  }

  /**
   * Whether My files deleted the file that was last heard of at `path`: its last version there went to the name with
   * that version's mark, and stayed as it was until it went. Dropbox can't say whether one without a mark was deleted
   * or moved out of our folder, where it is theirs to keep. A mark can also be left from a delete that lost to an
   * edit, or that was undone in Dropbox: then the file had a version after it, here or under the marked name.
   */
  async #deletedHere(id: string, path: string, signal: AbortSignal) {
    if (await this.#marked(id, path, null, true, signal)) return true;
    // Heard of between the two steps of a delete.
    return (
      isMarked(path) && this.#marked(id, withoutMark(path), path, true, signal)
    );
  }

  /** Whether the last version of `id` at `from` got its mark, there (`at`) or anywhere, and is that name gone or not. */
  async #marked(
    id: string,
    from: string,
    at: string | null,
    gone: boolean,
    signal: AbortSignal,
  ): Promise<boolean> {
    const last = (await this.#versions(from, signal))?.entries.find(
      (entry) => entry.id === id,
    );
    if (!last?.rev) return false;
    const to = markedPath(from, last.rev);
    if (at !== null && !sameText(at, to)) return false;
    const there = await this.#versions(to, signal);
    if (there?.is_deleted !== gone) return false;
    // Newest first. Should Dropbox list the versions from before the move here too, they don't count.
    const mine = there.entries.filter((entry) => entry.id === id);
    const old = mine.findIndex((entry) => entry.rev === last.rev);
    return (old < 0 ? mine.length : old) === 1;
  }

  // Sending.

  async reserve(
    signal: AbortSignal,
    first: Pick<Upload, "path" | "name" | "blob" | "modified">,
  ): Promise<string> {
    signal.throwIfAborted();
    const token = JSON.stringify({
      path: pathOf(first),
      hash: await this.hash(first.blob),
      modified: timeOf(first.modified),
    } satisfies Token);
    this.#untried.add(token);
    return token;
  }

  /** The file a token's upload made: null when it never arrived, "gone" when it went since. */
  async #made(
    token: string,
    signal: AbortSignal,
  ): Promise<Entry | "gone" | null> {
    const sent = readToken(token);
    const versions = sent && (await this.#versions(sent.path, signal));
    const ours = versions?.entries.find(
      (entry) =>
        entry.content_hash === sent!.hash &&
        entry.client_modified === sent!.modified,
    );
    return ours ? ((await this.#get(ours.id, signal)) ?? "gone") : null;
  }

  async created(token: string, signal: AbortSignal): Promise<CloudFile | null> {
    const made = await this.#made(token, signal);
    return made && made !== "gone" ? this.#known(made) : null;
  }

  create(token: string, upload: Upload) {
    return this.#bytes.orPlainly(upload, (up) => this.#create(token, up));
  }

  update(id: string, rev: string, upload: Upload): Promise<CloudFile> {
    return this.#bytes.orPlainly(upload, (up) => this.#update(id, rev, up));
  }

  async #create(token: string, upload: Upload) {
    if (!this.#untried.delete(token)) {
      const made = await this.#made(token, upload.signal);
      if (made === "gone") throw new CloudError("missing");
      if (made) return { file: this.#known(made, upload), existed: true };
    }
    // The same bytes already there under this name are that file: Dropbox answers with it and writes nothing.
    const entry = await this.#upload(upload, {
      path: pathOf(upload),
      mode: "add",
    });
    return { file: this.#known(entry, upload), existed: false };
  }

  async #update(id: string, rev: string, upload: Upload): Promise<CloudFile> {
    const now = await this.#still(id, rev, upload.signal);
    // Only saved again: there is nothing to send, and Dropbox would call it a conflict.
    if ((await this.hash(upload.blob)) === rev) return this.#known(now);
    try {
      return this.#known(
        await this.#upload(upload, {
          path: id,
          mode: { ".tag": "update", update: now.rev },
          // Also when it was deleted meanwhile, rather than making it anew.
          strict_conflict: true,
        }),
      );
    } catch (error) {
      if (/^path\/conflict/.test(summaryOf(error)))
        throw new CloudError("changed");
      throw error;
    }
  }

  /** The file while it still has the bytes of `rev`, with Dropbox's own `rev` for "only if unchanged". */
  async #still(id: string, rev: string, signal: AbortSignal): Promise<Entry> {
    const now = await this.#get(id, signal);
    if (!now) throw new CloudError("missing");
    if (this.#describe(now)?.rev !== rev) throw new CloudError("changed");
    return now;
  }

  async #upload(upload: Upload, to: object): Promise<Entry> {
    const { blob, signal } = upload;
    const commit = {
      ...to,
      client_modified: timeOf(upload.modified),
      // No message from the Dropbox app on their computer for each file.
      mute: true,
    };
    if (blob.size <= PIECE)
      return this.#json<Entry>(
        await this.#send(
          "upload",
          { ...commit, content_hash: await this.hash(blob) },
          blob,
          signal,
          (bytes) => upload.onProgress?.(bytes),
        ),
      );
    // How much of an upload that was cut off arrived.
    let { session } = upload;
    let sent = session ? await this.#arrived(session, upload) : 0;
    if (!session || sent === null) {
      session = (
        await this.#json<{ session_id: string }>(
          await this.#send(
            "upload_session/start",
            { close: false },
            new Blob(),
            signal,
          ),
        )
      ).session_id;
      await upload.onSession(session);
      sent = 0;
    }
    for (; sent < blob.size; sent += PIECE) {
      const before = sent;
      await this.#send(
        "upload_session/append_v2",
        { cursor: { session_id: session, offset: sent }, close: false },
        blob.slice(sent, sent + PIECE),
        signal,
        (bytes) => upload.onProgress?.(before + bytes),
      );
    }
    return this.#json<Entry>(
      await this.#send(
        "upload_session/finish",
        { cursor: { session_id: session, offset: blob.size }, commit },
        new Blob(),
        signal,
      ),
    );
  }

  /** How many bytes of an upload Dropbox has; null when it has to start again (after 7 days, or it was finished). */
  async #arrived(
    session: string,
    { blob, signal }: Upload,
  ): Promise<number | null> {
    try {
      // Nothing, at the beginning: Dropbox answers with where the beginning is by now.
      await this.#send(
        "upload_session/append_v2",
        { cursor: { session_id: session, offset: 0 }, close: false },
        new Blob(),
        signal,
      );
      return 0;
    } catch (error) {
      const summary = summaryOf(error);
      if (/^(not_found|closed)/.test(summary)) return null;
      const got = (error as DropboxError).detail?.correct_offset;
      if (!summary.startsWith("incorrect_offset") || got === undefined)
        throw error;
      return got <= blob.size ? got : null;
    }
  }

  async relocate(
    id: string,
    to: Place,
    signal: AbortSignal,
  ): Promise<CloudFile> {
    const now = await this.#get(id, signal);
    if (!now) throw new CloudError("missing");
    const target = pathOf(to);
    if (sameText(target, now.path_display ?? "")) {
      // Already there. A folder's case is the folder's own.
      if (to.name.normalize("NFC") === now.name.normalize("NFC"))
        return this.#known(now, to);
      // Dropbox can't change only the case of a name, so by way of another. Cut off between the two, the next try
      // finds it there.
      const dot = to.name.lastIndexOf(".");
      const base = dot > 0 ? to.name.slice(0, dot) : to.name;
      const between = `${base} (renaming)${to.name.slice(base.length)}`;
      await this.#move(id, pathOf({ ...to, name: between }), signal);
    }
    return this.#known(await this.#move(id, target, signal), to);
  }

  async #move(id: string, to: string, signal: AbortSignal): Promise<Entry> {
    const { metadata } = await this.#call<{ metadata: Entry }>(
      "move_v2",
      { from_path: id, to_path: to, autorename: false },
      signal,
    );
    return metadata;
  }

  async trash(id: string, rev: string, signal: AbortSignal): Promise<void> {
    let now = await this.#still(id, rev, signal).catch(
      async (error: unknown) => {
        // New bytes after a delete that was cut off halfway: the change wins, and the file gets its name back.
        const kept =
          reasonOf(error) === "changed" &&
          (await this.#get(id, signal))?.path_display;
        if (kept && isMarked(kept))
          await this.#move(id, withoutMark(kept), signal).catch(() => {});
        throw error;
      },
    );
    const from = now.path_display!;
    // Marked already: a delete that was cut off halfway goes on. One that was undone in Dropbox gets a mark of its own.
    const begun =
      isMarked(from) &&
      (await this.#marked(id, withoutMark(from), from, false, signal));
    const to = begun ? from : markedPath(from, now.rev!);
    if (!begun)
      try {
        now = await this.#move(id, to, signal);
      } catch (error) {
        // That name can't be had. It still goes from Dropbox, but the other devices keep their copy.
        if (!summaryOf(error).startsWith("to/")) throw error;
      }
    // Cut off here, the file has its new name, and the next try goes on from it.
    try {
      if (this.#describe(now)?.rev !== rev) throw new CloudError("changed");
      await this.#call("delete_v2", { path: id, parent_rev: now.rev }, signal);
    } catch (error) {
      // New bytes, or a new place, arrived in that moment: the change wins, and it gets its name back.
      const changed =
        reasonOf(error) === "changed" ||
        summaryOf(error).startsWith("path_write/conflict");
      if (!changed) throw error;
      await this.#move(id, begun ? withoutMark(from) : from, signal).catch(
        () => {},
      );
      throw new CloudError("changed");
    }
  }

  async look(id: string, signal: AbortSignal): Promise<CloudFile | null> {
    const now = await this.#get(id, signal);
    return now && this.#describe(now);
  }

  async read(file: CloudFile, signal: AbortSignal): Promise<Blob> {
    const response = await this.#ask(`${CONTENT}files/download`, {
      headers: { "Dropbox-API-Arg": headerJson({ path: file.id }) },
      signal,
    });
    let blob: Blob;
    try {
      blob = await response.blob();
    } catch {
      // Cut off halfway.
      throw new CloudError("offline");
    }
    // Newer bytes than the ones asked for would be kept as the old ones: the next round hears of them first.
    if (file.hash !== null && (await this.hash(blob)) !== file.hash)
      throw new CloudError("failed", `${file.id} came back with other bytes`);
    return blob;
  }

  /** Dropbox's `content_hash`: the checksum of the checksums of each 4 MB. */
  hash(blob: Blob): Promise<string> {
    let hash = this.#hashes.get(blob);
    if (!hash) {
      hash = contentHash(blob);
      this.#hashes.set(blob, hash);
    }
    return hash;
  }
}

/** `work` on every item, a few at the same time. */
async function inTurns<T>(
  items: readonly T[],
  work: (item: T) => Promise<void>,
): Promise<void> {
  for (let at = 0; at < items.length; at += AT_ONCE)
    await Promise.all(items.slice(at, at + AT_ONCE).map(work));
}

async function contentHash(blob: Blob): Promise<string> {
  const sums: ArrayBuffer[] = [];
  for (let at = 0; at < blob.size; at += HASH_BLOCK)
    sums.push(
      await crypto.subtle.digest(
        "SHA-256",
        await blob.slice(at, at + HASH_BLOCK).arrayBuffer(),
      ),
    );
  const all = await crypto.subtle.digest(
    "SHA-256",
    await new Blob(sums).arrayBuffer(),
  );
  return Array.from(new Uint8Array(all), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}
