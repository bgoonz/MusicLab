import { apiFetch } from "@practice-lab/protocol";
import {
  CloudError,
  type ChangePage,
  type CloudChange,
  type CloudFile,
  type CloudReason,
  type CloudService,
  type Place,
  type Upload,
} from "./cloud-service";
import { triesNew } from "../flags";
import { sendWithProgress } from "./send-with-progress";

/**
 * The musician's Google Drive, behind `CloudService` (docs/plans/my-files-sync.md#google-drive-first). The files go
 * straight between this device and Google with a one-hour token from the Worker. The permission (`drive.file`)
 * reaches only what Practice Lab made, so every list here is of our own files.
 *
 * Drive thinks in folder ids and lets two folders share a name, so paths are worked out from the folders' names: two
 * `Recordings` (made by two devices at once) are one folder in My files, and new files go in the one with the lower
 * id. A renamed or trashed folder may not report the files in it, so any change to the folders lists everything again.
 */

const API = "https://www.googleapis.com/drive/v3";
const UPLOAD = "https://www.googleapis.com/upload/drive/v3/files";
const FOLDER = "application/vnd.google-apps.folder";
const NATIVE = "application/vnd.google-apps.";
/** The name of our folder in their Drive. It is found by its mark, so they may rename it. */
export const DRIVE_FOLDER = "Practice Lab";
const MARK = { practiceLab: "my-files" };
/** Google's limit for sending a file in one request. */
const SMALL_BYTES = 5 * 1024 * 1024;
const FIELDS =
  "id,name,mimeType,parents,trashed,explicitlyTrashed,size,modifiedTime,headRevisionId,sha256Checksum,appProperties";
/** How long a file we just made may be missing from Drive's list without that meaning anything. */
const FRESH_MS = 10 * 60_000;

interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  parents?: string[];
  /** In the trash, by itself or with a folder it is in. */
  trashed?: boolean;
  explicitlyTrashed?: boolean;
  size?: string;
  modifiedTime?: string;
  headRevisionId?: string;
  sha256Checksum?: string;
  appProperties?: Record<string, string>;
}

interface Folder {
  id: string;
  name: string;
  parent: string | null;
  top: boolean;
}

/** New bytes sent for a file. */
interface Edit {
  /** The file as it was just before. */
  was: CloudFile;
  modified: number;
  /** The version they became; null while no answer has said so. */
  head: string | null;
}

/** Where the one-hour token comes from. Both throw a CloudError. */
export interface AccessTokens {
  get(signal: AbortSignal): Promise<string>;
  /** Google refused this one: the next `get` asks for another. */
  refuse(token: string): void;
}

/** What Google's error means for the engine. */
function reasonFor(status: number, body: unknown): CloudReason {
  const error = (body as { error?: { errors?: { reason?: string }[] } } | null)
    ?.error;
  const why = error?.errors?.[0]?.reason ?? "";
  if (status === 401 || why === "insufficientPermissions") return "signed-out";
  if (status === 429 || status === 503 || /LimitExceeded$/.test(why))
    return why.startsWith("activeItem") || why.startsWith("numChildren")
      ? "failed"
      : "busy";
  if (why === "storageQuotaExceeded") return "full";
  if (
    status === 404 ||
    why === "appNotAuthorizedToFile" ||
    why === "insufficientFilePermissions"
  )
    return "missing";
  return "failed";
}

/** An answer that wasn't yes, with its status for the few places that care. */
class DriveError extends CloudError {
  constructor(
    reason: CloudReason,
    readonly status: number,
  ) {
    super(reason, `Drive ${status}`);
  }
}
const statusOf = (error: unknown) =>
  error instanceof DriveError ? error.status : 0;

const same = (a: string, b: string) =>
  a.normalize("NFC").toLowerCase() === b.normalize("NFC").toLowerCase();

/** Everything needed to carry on from here: Drive's own token, and the folders the files' paths came from. */
interface Cursor {
  page: string;
  folders: Record<string, string>;
}

function readCursor(text: string): Cursor {
  try {
    const cursor = JSON.parse(text) as Partial<Cursor>;
    if (typeof cursor.page === "string" && cursor.folders)
      return cursor as Cursor;
  } catch {
    // Written by another version.
  }
  throw new CloudError("reset");
}

/** A fetch for a file's bytes that says how far it is. */
type Sender = (onProgress: (share: number) => void) => typeof fetch;

export class GoogleDrive implements CloudService {
  readonly #tokens: AccessTokens;
  readonly #fetch: typeof fetch | undefined;
  /** The new way to send a file's bytes; null sends them with fetch, as everything else. */
  readonly #sender: () => Sender | null;
  /** The new way failed where fetch worked: this page goes on with fetch. */
  #plain = false;
  readonly #now: () => number;
  /** Our folders by id, without trashed ones; null until listed. */
  #folders: Map<string, Folder> | null = null;
  /** Folders made here: no news when the next look finds them. */
  readonly #made = new Set<string>();
  /** Files sent lately, by id, with when. */
  readonly #fresh = new Map<string, number>();
  /** Our own edits, until it is known that they replaced nothing of another device's (`#rescue`). */
  #edits: Edit[] = [];
  #making: Promise<unknown> = Promise.resolve();

  constructor(
    tokens: AccessTokens,
    options: {
      fetch?: typeof fetch;
      /** A fetch for a file's bytes that says how far it is. */
      sender?: Sender;
      now?: () => number;
    } = {},
  ) {
    this.#tokens = tokens;
    this.#fetch = options.fetch;
    const { fetch: given } = options;
    this.#sender = () =>
      options.sender ?? (!given && triesNew() ? sendWithProgress : null);
    this.#now = options.now ?? (() => Date.now());
  }

  /** One request, with a new token and one more try when Google says the token is over. */
  async #ask(
    url: string,
    init: RequestInit & { signal: AbortSignal },
    accept: (status: number) => boolean = (status) =>
      status >= 200 && status < 300,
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
          { ...init, headers },
          { fetch: send },
        );
      } catch {
        // No connection, or stopped; fetch doesn't say more.
        throw new CloudError("offline");
      }
      if (accept(response.status)) return response;
      if (response.status === 401) {
        this.#tokens.refuse(token);
        if (attempt === 0) continue;
      }
      const body: unknown = await response.json().catch(() => null);
      throw new DriveError(reasonFor(response.status, body), response.status);
    }
  }

  async #json<T>(
    url: string,
    init: RequestInit & { signal: AbortSignal },
    send = this.#fetch,
  ): Promise<T> {
    const response = await this.#ask(url, init, undefined, send);
    try {
      return (await response.json()) as T;
    } catch {
      throw new CloudError("offline");
    }
  }

  #get(id: string, signal: AbortSignal): Promise<DriveFile> {
    return this.#json<DriveFile>(
      `${API}/files/${encodeURIComponent(id)}?${query({ fields: FIELDS })}`,
      { signal },
    );
  }

  async #getOr404(id: string, signal: AbortSignal): Promise<DriveFile | null> {
    try {
      return await this.#get(id, signal);
    } catch (error) {
      if (statusOf(error) === 404) return null;
      throw error;
    }
  }

  async #list(q: string, signal: AbortSignal): Promise<DriveFile[]> {
    const files: DriveFile[] = [];
    let pageToken = "";
    do {
      const page = await this.#json<{
        files?: DriveFile[];
        nextPageToken?: string;
      }>(
        `${API}/files?${query({
          q,
          spaces: "drive",
          pageSize: "1000",
          fields: `nextPageToken,files(${FIELDS})`,
          ...(pageToken ? { pageToken } : {}),
        })}`,
        { signal },
      );
      files.push(...(page.files ?? []));
      pageToken = page.nextPageToken ?? "";
    } while (pageToken);
    return files;
  }

  // Folders.

  async #listFolders(signal: AbortSignal): Promise<Map<string, Folder>> {
    const found = await this.#list(
      `mimeType = '${FOLDER}' and trashed = false`,
      signal,
    );
    const folders = new Map(found.map((file) => [file.id, folderOf(file)]));
    // One made a moment ago may not be listed yet, or may be gone again.
    for (const id of this.#made) {
      if (folders.has(id) || !this.#isFresh(id)) continue;
      const file = await this.#getOr404(id, signal);
      if (file && !file.trashed) folders.set(id, folderOf(file));
    }
    this.#folders = folders;
    return folders;
  }

  #isFresh(id: string) {
    return this.#now() - (this.#fresh.get(id) ?? -Infinity) < FRESH_MS;
  }

  /** A folder's path from the top of ours; null when it isn't in there (or is in the trash). */
  #path(id: string | null | undefined): string[] | null {
    const path: string[] = [];
    for (let depth = 0; depth < 50; depth++) {
      const folder = id ? this.#folders?.get(id) : undefined;
      if (!folder) return null;
      if (folder.top) return path;
      path.unshift(folder.name);
      id = folder.parent;
    }
    return null;
  }

  /** Every folder of ours with its path, for telling whether any was renamed, moved or trashed. */
  #paths(): Record<string, string> {
    return Object.fromEntries(
      [...(this.#folders?.keys() ?? [])]
        .map((id) => [id, this.#path(id)?.join("\n")] as const)
        .filter((entry): entry is [string, string] => entry[1] !== undefined),
    );
  }

  /** The folder at `path`, made with the ones it is in where it isn't there. One at a time. */
  #folderAt(path: readonly string[], signal: AbortSignal): Promise<string> {
    const work = async () => {
      const folders = this.#folders ?? (await this.#listFolders(signal));
      const lowest = (fits: (folder: Folder) => boolean) =>
        [...folders.values()]
          .filter(fits)
          .sort((a, b) => (a.id < b.id ? -1 : 1))[0]?.id;
      let id =
        lowest((folder) => folder.top) ??
        (await this.#makeFolder(DRIVE_FOLDER, null, signal));
      for (const [depth, name] of path.entries())
        id =
          lowest((folder) => {
            const at = folder.top ? null : this.#path(folder.id);
            return (
              at !== null &&
              at.length === depth + 1 &&
              at.every((part, i) => same(part, path[i]!))
            );
          }) ?? (await this.#makeFolder(name, id, signal));
      return id;
    };
    const next = this.#making.then(work, work);
    this.#making = next.catch(() => {});
    return next;
  }

  async #makeFolder(name: string, parent: string | null, signal: AbortSignal) {
    const file = await this.#json<DriveFile>(
      `${API}/files?${query({ fields: FIELDS })}`,
      {
        method: "POST",
        headers: JSON_TYPE,
        body: JSON.stringify({
          name,
          mimeType: FOLDER,
          ...(parent ? { parents: [parent] } : { appProperties: MARK }),
        }),
        signal,
      },
    );
    this.#made.add(file.id);
    this.#fresh.set(file.id, this.#now());
    this.#folders!.set(file.id, folderOf(file));
    return file.id;
  }

  // What is there.

  /** The file as the engine knows it; null when it isn't in our folder. */
  #describe(file: DriveFile): CloudFile | null {
    const path = this.#path(file.parents?.[0]);
    if (!path || file.mimeType.startsWith(NATIVE)) return null;
    return {
      id: file.id,
      path,
      name: file.name,
      rev:
        file.headRevisionId ?? file.sha256Checksum ?? file.modifiedTime ?? "",
      size: Number(file.size ?? 0),
      modified: Date.parse(file.modifiedTime ?? "") || 0,
      hash: file.sha256Checksum ?? null,
    };
  }

  #change(file: DriveFile): CloudChange {
    if (file.trashed) return { type: "gone", id: file.id, trashed: true };
    const known = this.#describe(file);
    // Moved out of our folder in Drive: theirs to keep, and the copy here stays.
    return known
      ? { type: "file", file: known }
      : { type: "gone", id: file.id, trashed: false };
  }

  async changes(
    cursor: string | null,
    signal: AbortSignal,
  ): Promise<ChangePage> {
    if (this.#edits.length) await this.#rescue(signal);
    if (cursor === null) return this.#everything(signal);
    const from = readCursor(cursor);
    if (!this.#folders) await this.#listFolders(signal);
    let page: {
      changes?: {
        changeType?: string;
        fileId?: string;
        removed?: boolean;
        file?: DriveFile;
      }[];
      nextPageToken?: string;
      newStartPageToken?: string;
    };
    try {
      page = await this.#json(
        `${API}/changes?${query({
          pageToken: from.page,
          pageSize: "1000",
          spaces: "drive",
          includeRemoved: "true",
          fields: `nextPageToken,newStartPageToken,changes(changeType,fileId,removed,file(${FIELDS}))`,
        })}`,
        { signal },
      );
    } catch (error) {
      // Google says these don't run out; if one is refused all the same, list everything.
      if ([400, 404, 410].includes(statusOf(error)))
        throw new CloudError("reset");
      throw error;
    }
    const news = (page.changes ?? []).filter(
      (change) => change.fileId && (change.changeType ?? "file") === "file",
    );
    const files = news.filter((change) => change.file?.mimeType !== FOLDER);
    const isNews = ({ fileId, file, removed }: (typeof news)[number]) =>
      file?.mimeType === FOLDER || (removed && this.#folders!.has(fileId!));
    // A folder changed, or a file is in one we haven't heard of.
    if (
      news.some(isNews) ||
      files.some(
        ({ file }) => file && !this.#folders!.has(file.parents?.[0] ?? ""),
      )
    )
      await this.#listFolders(signal);
    const now = this.#paths();
    for (const id of new Set([
      ...Object.keys(from.folders),
      ...Object.keys(now),
    ]))
      if (from.folders[id] !== now[id] && !this.#justMade(id, from.folders))
        throw new CloudError("reset");
    const next = page.nextPageToken ?? page.newStartPageToken ?? from.page;
    return {
      changes: files.map(({ file, fileId, removed }) =>
        file && !removed
          ? this.#change(file)
          : { type: "gone", id: fileId!, trashed: false },
      ),
      cursor: JSON.stringify({ page: next, folders: now } satisfies Cursor),
      more: Boolean(page.nextPageToken),
    };
  }

  /** A folder this device made since the cursor was written, rather than one that changed. */
  #justMade(id: string, before: Record<string, string>) {
    return !(id in before) && this.#made.has(id);
  }

  /** Every file, from a place taken before the list, so that nothing falls in between. */
  async #everything(signal: AbortSignal): Promise<ChangePage> {
    const { startPageToken } = await this.#json<{ startPageToken: string }>(
      `${API}/changes/startPageToken`,
      { signal },
    );
    // Together, to save a wait: what changes between the two is after the token, so the next page has it.
    const [files] = await Promise.all([
      // Trashed ones too: that is how a file in a trashed folder is told from one out of reach.
      this.#list(`mimeType != '${FOLDER}'`, signal),
      this.#listFolders(signal),
    ]);
    const listed = new Set(files.map((file) => file.id));
    for (const id of this.#fresh.keys()) {
      if (listed.has(id) || !this.#isFresh(id) || this.#made.has(id)) continue;
      const file = await this.#getOr404(id, signal);
      if (file) files.push(file);
    }
    return {
      changes: files.map((file) => this.#change(file)),
      cursor: JSON.stringify({
        page: startPageToken,
        folders: this.#paths(),
      } satisfies Cursor),
      more: false,
    };
  }

  // Sending.

  async reserve(signal: AbortSignal): Promise<string> {
    const { ids } = await this.#json<{ ids: string[] }>(
      `${API}/files/generateIds?${query({ count: "1", space: "drive", type: "files" })}`,
      { signal },
    );
    return ids[0]!;
  }

  async created(token: string, signal: AbortSignal): Promise<CloudFile | null> {
    const file = await this.#getOr404(token, signal);
    return file && !file.trashed ? this.#known(file, signal) : null;
  }

  /** `#describe`, looking at the folders again when its own isn't one we know. */
  async #known(
    file: DriveFile,
    signal: AbortSignal,
  ): Promise<CloudFile | null> {
    if (!this.#folders?.has(file.parents?.[0] ?? ""))
      await this.#listFolders(signal);
    return this.#describe(file);
  }

  create(token: string, upload: Upload) {
    return this.#orPlainly(upload, (up) => this.#create(token, up));
  }

  update(id: string, rev: string, upload: Upload): Promise<CloudFile> {
    return this.#orPlainly(upload, (up) => this.#update(id, rev, up));
  }

  #sending(onProgress: (share: number) => void): typeof fetch | undefined {
    return (this.#plain ? null : this.#sender())?.(onProgress) ?? this.#fetch;
  }

  /**
   * Sends in the new way, and when that fails once more with fetch. The second try is the one the sync engine would
   * make in its next round: the same file id, and the same upload where one had started, so it can't make a second file.
   */
  async #orPlainly<T>(
    upload: Upload,
    send: (upload: Upload) => Promise<T>,
  ): Promise<T> {
    if (this.#plain || !this.#sender()) return send(upload);
    let { session } = upload;
    const noted: Upload = {
      ...upload,
      onSession: async (started) => {
        session = started;
        await upload.onSession(started);
      },
    };
    // What another way of sending could change; not a full Drive, a limit or a file changed elsewhere.
    const might = (error: unknown) =>
      !(error instanceof CloudError) ||
      ["offline", "failed"].includes(error.reason);
    try {
      return await send(noted);
    } catch (error) {
      if (upload.signal.aborted || !might(error)) throw error;
    }
    this.#plain = true;
    upload.onProgress?.(null);
    try {
      return await send({ ...noted, session });
    } catch (error) {
      // Not the new way's fault: there is no connection, or Google refuses the file.
      if (might(error)) this.#plain = false;
      throw error;
    }
  }

  async #create(token: string, upload: Upload) {
    const { signal } = upload;
    const existing = async () => {
      const file = await this.created(token, signal);
      if (!file) throw new CloudError("missing");
      return { file, existed: true };
    };
    if (upload.session) {
      const done = await this.#resume(upload.session, upload);
      // Finished then or now; the engine checks whether these are still the bytes it sent.
      if (done) return existing();
    }
    for (let attempt = 0; ; attempt++) {
      const parent = await this.#folderAt(upload.path, signal);
      let made: DriveFile;
      try {
        made = await this.#upload("POST", UPLOAD, upload, {
          id: token,
          name: upload.name,
          parents: [parent],
        });
      } catch (error) {
        if (statusOf(error) === 409) return existing();
        // The folder went since we looked: make it again.
        if (statusOf(error) !== 404 || attempt > 0) throw error;
        await this.#listFolders(signal);
        continue;
      }
      this.#fresh.set(token, this.#now());
      let file = made.trashed ? null : await this.#known(made, signal);
      if (!file) {
        // It landed in a folder that was put in the trash meanwhile.
        await this.#listFolders(signal);
        file = await this.relocate(token, upload, signal);
      }
      return { file, existed: false };
    }
  }

  async #update(id: string, rev: string, upload: Upload): Promise<CloudFile> {
    const { signal } = upload;
    // Drive has no "only if unchanged": look just before, and again after (`#saveOverwritten`).
    const now = await this.#still(id, rev, signal);
    const at = `${UPLOAD}/${encodeURIComponent(id)}`;
    const edit: Edit = { was: now, modified: upload.modified, head: null };
    this.#edits.push(edit);
    let sent =
      (upload.session && (await this.#resume(upload.session, upload))) ||
      (await this.#upload("PATCH", at, upload, {}));
    edit.head = sent.headRevisionId ?? null;
    // Deleted in that moment: the change wins.
    if (sent.explicitlyTrashed)
      sent = await this.#setTrashed(id, false, signal);
    await this.#rescue(signal);
    const file = await this.#known(sent, signal);
    return file ?? { ...now, rev: sent.headRevisionId ?? now.rev };
  }

  /**
   * Another device's new bytes that arrived between our look and our own upload are only among the file's older
   * versions now. They become a file again, under the same name; the next round gives one of the two another name.
   * What can't be done now is tried again with the next round. (If the page closes first, Drive still has them.)
   */
  async #rescue(signal: AbortSignal): Promise<void> {
    for (const edit of [...this.#edits])
      try {
        await this.#bringBack(edit, signal);
        this.#edits = this.#edits.filter((item) => item !== edit);
      } catch (error) {
        if (statusOf(error) !== 404) return;
        this.#edits = this.#edits.filter((item) => item !== edit);
      }
  }

  async #bringBack({ was, modified, head }: Edit, signal: AbortSignal) {
    const at = `${API}/files/${encodeURIComponent(was.id)}/revisions`;
    const { revisions = [] } = await this.#json<{
      revisions?: { id: string; modifiedTime?: string }[];
    }>(
      `${at}?${query({ pageSize: "1000", fields: "revisions(id,modifiedTime)" })}`,
      { signal },
    );
    const before = revisions.findIndex(({ id }) => id === was.rev);
    const ours = revisions.findIndex(({ id, modifiedTime }, index) =>
      head
        ? id === head
        : index > before && Date.parse(modifiedTime ?? "") === modified,
    );
    if (before < 0 || ours < 0) return;
    for (const revision of revisions.slice(before + 1, ours)) {
      const response = await this.#ask(
        `${at}/${encodeURIComponent(revision.id)}?alt=media`,
        { signal },
      );
      const blob = await response.blob();
      await this.create(await this.reserve(signal), {
        path: was.path,
        name: was.name,
        blob,
        modified: Date.parse(revision.modifiedTime ?? "") || this.#now(),
        session: null,
        onSession: async () => {},
        signal,
      });
    }
  }

  #setTrashed(id: string, trashed: boolean, signal: AbortSignal) {
    return this.#json<DriveFile>(
      `${API}/files/${encodeURIComponent(id)}?${query({ fields: FIELDS })}`,
      {
        method: "PATCH",
        headers: JSON_TYPE,
        body: JSON.stringify({ trashed }),
        signal,
      },
    );
  }

  /** The file while it is live and has the bytes of `rev`. */
  async #still(
    id: string,
    rev: string,
    signal: AbortSignal,
  ): Promise<CloudFile> {
    const file = await this.#get(id, signal);
    const known = file.trashed ? null : await this.#known(file, signal);
    if (!known) throw new CloudError("missing");
    if (known.rev !== rev) throw new CloudError("changed");
    return known;
  }

  async #upload(
    method: "POST" | "PATCH",
    url: string,
    upload: Upload,
    about: Record<string, unknown>,
  ): Promise<DriveFile> {
    const { blob, signal } = upload;
    const type = blob.type || "application/octet-stream";
    const meta = JSON.stringify({
      ...about,
      modifiedTime: new Date(upload.modified).toISOString(),
      mimeType: type,
    });
    if (blob.size <= SMALL_BYTES) {
      const edge = `practice-lab-${crypto.randomUUID()}`;
      return this.#json<DriveFile>(
        `${url}?${query({ uploadType: "multipart", fields: FIELDS })}`,
        {
          method,
          headers: { "Content-Type": `multipart/related; boundary=${edge}` },
          body: new Blob([
            `--${edge}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n`,
            `--${edge}\r\nContent-Type: ${type}\r\n\r\n`,
            blob,
            `\r\n--${edge}--`,
          ]),
          signal,
        },
        this.#sending((share) => upload.onProgress?.(share * blob.size)),
      );
    }
    const started = await this.#ask(
      `${url}?${query({ uploadType: "resumable", fields: FIELDS })}`,
      {
        method,
        headers: {
          ...JSON_TYPE,
          "X-Upload-Content-Type": type,
          "X-Upload-Content-Length": String(blob.size),
        },
        body: meta,
        signal,
      },
    );
    const session = started.headers.get("Location");
    if (!session)
      throw new CloudError("failed", "Drive gave no upload address");
    await upload.onSession(session);
    const file = await this.#sendFrom(session, upload, 0);
    if (!file) throw new CloudError("failed", "Drive stopped the upload");
    return file;
  }

  /** The rest of an upload, from `start`. Null when Google wants it started again. */
  async #sendFrom(
    session: string,
    { blob, signal, onProgress }: Upload,
    start: number,
  ): Promise<DriveFile | null> {
    const response = await this.#ask(
      session,
      {
        method: "PUT",
        ...(start
          ? {
              headers: {
                "Content-Range": `bytes ${start}-${blob.size - 1}/${blob.size}`,
              },
            }
          : {}),
        body: start ? blob.slice(start) : blob,
        signal,
      },
      // 404: the address ran out, after a week.
      (status) => status === 200 || status === 201 || status === 404,
      this.#sending((share) =>
        onProgress?.(start + share * (blob.size - start)),
      ),
    );
    if (response.status === 404) return null;
    return (await response.json()) as DriveFile;
  }

  /** Carries on with an upload that was cut off; null when it has to start again. */
  async #resume(session: string, upload: Upload): Promise<DriveFile | null> {
    let response: Response;
    try {
      response = await this.#ask(
        session,
        {
          method: "PUT",
          headers: { "Content-Range": `bytes */${upload.blob.size}` },
          signal: upload.signal,
        },
        (status) => status === 200 || status === 201 || status === 308,
      );
    } catch (error) {
      // Any 4xx but a limit: start again (Google's advice).
      const status = statusOf(error);
      const { reason } = error as CloudError;
      if (
        status >= 400 &&
        status < 500 &&
        !["busy", "signed-out", "full"].includes(reason)
      )
        return null;
      throw error;
    }
    if (response.status !== 308) return (await response.json()) as DriveFile;
    const got = /-(\d+)$/.exec(response.headers.get("Range") ?? "")?.[1];
    return this.#sendFrom(session, upload, got ? Number(got) + 1 : 0);
  }

  async relocate(
    id: string,
    to: Place,
    signal: AbortSignal,
  ): Promise<CloudFile> {
    for (let attempt = 0; ; attempt++) {
      const file = await this.#get(id, signal);
      // In the trash with its folder only: moving it out of there brings it back.
      if (file.explicitlyTrashed) throw new CloudError("missing");
      const parent = await this.#folderAt(to.path, signal);
      const from = file.parents?.[0];
      const moved = await this.#json<DriveFile>(
        `${API}/files/${encodeURIComponent(id)}?${query({
          fields: FIELDS,
          ...(from !== parent
            ? { addParents: parent, ...(from ? { removeParents: from } : {}) }
            : {}),
        })}`,
        {
          method: "PATCH",
          headers: JSON_TYPE,
          body: JSON.stringify({ name: to.name }),
          signal,
        },
      );
      const known = moved.trashed ? null : await this.#known(moved, signal);
      if (known) return known;
      if (attempt > 0) throw new CloudError("missing");
      await this.#listFolders(signal);
    }
  }

  async trash(id: string, rev: string, signal: AbortSignal): Promise<void> {
    await this.#still(id, rev, signal);
    const file = await this.#setTrashed(id, true, signal);
    if (file.headRevisionId === undefined || file.headRevisionId === rev)
      return;
    // New bytes arrived in that moment: the change wins.
    await this.#setTrashed(id, false, signal);
    throw new CloudError("changed");
  }

  async read(file: CloudFile, signal: AbortSignal): Promise<Blob> {
    const response = await this.#ask(
      `${API}/files/${encodeURIComponent(file.id)}?alt=media`,
      { signal },
    );
    try {
      return await response.blob();
    } catch {
      // Cut off halfway.
      throw new CloudError("offline");
    }
  }

  async hash(blob: Blob): Promise<string> {
    const digest = await crypto.subtle.digest(
      "SHA-256",
      await blob.arrayBuffer(),
    );
    return Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
  }
}

const JSON_TYPE = { "Content-Type": "application/json; charset=UTF-8" };

const query = (values: Record<string, string>) =>
  new URLSearchParams(values).toString();

function folderOf(file: DriveFile): Folder {
  return {
    id: file.id,
    name: file.name,
    parent: file.parents?.[0] ?? null,
    top: file.appProperties?.practiceLab === MARK.practiceLab,
  };
}
