import { safeFileName, safeName } from "../../layout";

/**
 * What My files sync needs from the musician's own cloud storage (docs/plans/product/my-files-sync.md). Google Drive
 * and Dropbox each become one class behind this; the queue, the index and the conflict rules (sync-engine.ts)
 * never know which one it is. Paths are names from the top of the Practice Lab folder there, as in
 * `FileStore`: a service that thinks in folder ids (Drive) keeps that map to itself.
 */

/** Where a file is: its folders from the top of My files, and its name. */
export interface Place {
  path: readonly string[];
  name: string;
}

/** A file as the service last described it. */
export interface CloudFile extends Place {
  /** The service's own id: stays the same through renames and moves. */
  id: string;
  /** Changes when the file's bytes change, and only then. */
  rev: string;
  size: number;
  /** When the bytes were last written, in milliseconds. */
  modified: number;
  /** The service's checksum of the bytes, comparable with `hash()`; null when it has none. */
  hash: string | null;
}

export type CloudChange =
  | { type: "file"; file: CloudFile }
  /**
   * `trashed`: someone deleted it and the service still has it in its trash. Otherwise it is out of reach (deleted
   * for good, access lost), which is never a reason to delete a copy here.
   */
  | { type: "gone"; id: string; trashed: boolean };

export interface ChangePage {
  changes: CloudChange[];
  /** Ask again from here. */
  cursor: string;
  /** More pages are waiting now. */
  more: boolean;
}

export interface Upload extends Place {
  blob: Blob;
  modified: number;
  /** Where an interrupted upload of these same bytes got to (what `onSession` was given), or null. */
  session: string | null;
  /** Called when an upload that can be resumed starts; kept until it finishes. */
  onSession(session: string): Promise<void>;
  /** How many of the bytes have gone up, now and then while they do; null once that can't be told. */
  onProgress?(bytes: number | null): void;
  signal: AbortSignal;
}

export interface CloudService {
  /**
   * What changed since `cursor`; from null, every file there now. Folders are left out. Never describes a file
   * as older than an earlier call did. Throws `reset` when the cursor is no longer good.
   */
  changes(cursor: string | null, signal: AbortSignal): Promise<ChangePage>;
  /**
   * A token for one new file, kept before its upload starts, so a repeat can't make a second copy. `first`: what
   * that upload will hold, by which Dropbox finds it again.
   */
  reserve(
    signal: AbortSignal,
    first: Pick<Upload, "path" | "name" | "blob" | "modified">,
  ): Promise<string>;
  /**
   * Makes a file, and its folders. With a token whose upload already finished it returns that file, `existed`
   * true, whatever `upload` holds, or throws `missing` when that file has gone since (only then: a missing
   * folder is made again). May throw `taken` where two files can't share a name (Dropbox).
   */
  create(
    token: string,
    upload: Upload,
  ): Promise<{ file: CloudFile; existed: boolean }>;
  /** The file `token` made, or null when its upload never finished or the file has gone since. */
  created(token: string, signal: AbortSignal): Promise<CloudFile | null>;
  /** New bytes for a file still at `rev`; throws `changed` when it isn't. */
  update(id: string, rev: string, upload: Upload): Promise<CloudFile>;
  relocate(id: string, to: Place, signal: AbortSignal): Promise<CloudFile>;
  /** Puts a file still at `rev` in the service's trash; throws `changed` when it isn't. */
  trash(id: string, rev: string, signal: AbortSignal): Promise<void>;
  /**
   * After a `trash` whose answer was lost, for a service that can't refuse one for newer bytes: a file in the trash that
   * isn't at `rev` any more comes back out, and it throws `changed`.
   */
  settle?(id: string, rev: string, signal: AbortSignal): Promise<void>;
  /** The file as it is now; null when it is in the trash, moved out of our folder or gone. */
  look(id: string, signal: AbortSignal): Promise<CloudFile | null>;
  read(file: CloudFile, signal: AbortSignal): Promise<Blob>;
  /** The checksum the service would give these bytes. */
  hash(blob: Blob): Promise<string>;
}

export type CloudReason =
  /** No connection. */
  | "offline"
  /** The musician took the permission back, or it ran out: connect again. */
  | "signed-out"
  /** The musician's storage there is full. */
  | "full"
  /** Too many requests: later. */
  | "busy"
  /** The file there isn't the version we thought. */
  | "changed"
  /** Another file there has that name. */
  | "taken"
  | "missing"
  /** The cursor is no longer good: list everything again. */
  | "reset"
  | "failed";

/** What a service throws. The page words each reason (step 2); `message` is for the console. */
export class CloudError extends Error {
  constructor(
    readonly reason: CloudReason,
    message: string = reason,
    /** How long the service asked to wait ("busy"), in milliseconds. */
    readonly retryAfterMs?: number,
  ) {
    super(message);
    this.name = "CloudError";
  }
}

export function reasonOf(error: unknown): CloudReason {
  return error instanceof CloudError ? error.reason : "failed";
}

/** What changed since `cursor`, each file once, as it is now. `whole`: everything there, because of no or an old cursor. */
export async function everyChange(
  service: CloudService,
  cursor: string | null,
  signal: AbortSignal,
) {
  const latest = new Map<string, CloudChange>();
  const read = async (from: string | null) => {
    latest.clear();
    for (let at = from; ; ) {
      const page = await service.changes(at, signal);
      for (const change of page.changes)
        latest.set(change.type === "file" ? change.file.id : change.id, change);
      if (!page.more) return page.cursor;
      at = page.cursor;
    }
  };
  try {
    return { latest, cursor: await read(cursor), whole: cursor === null };
  } catch (error) {
    if (cursor === null || reasonOf(error) !== "reset") throw error;
    return { latest, cursor: await read(null), whole: true };
  }
}

/**
 * One key per place, for "is that name taken": case and the two ways of writing é don't count, since the
 * disks the files land on mostly ignore both.
 */
export function placeKey(place: Place): string {
  return [...place.path, place.name].join("/").normalize("NFC").toLowerCase();
}

/** Exactly the same place, where a change of case is a rename. */
export function atPlace(a: Place, b: Place): boolean {
  const text = (place: Place) =>
    [...place.path, place.name].join("/").normalize("NFC");
  return text(a) === text(b);
}

/** Where a file from the service goes here: Drive allows names no disk does ("a/b?.mid", ".hidden"). */
export function safePlace(place: Place): Place {
  return {
    path: place.path.map((part) => safeName(part, "Folder")),
    name: safeFileName(place.name),
  };
}

/**
 * The same for a file that has a copy here. A name the copy has exactly as the cloud does is the musician's own, from
 * this device: it stays, also when another disk couldn't hold it.
 */
export function placeFor(copy: Place, place: Place): Place {
  const safe = safePlace(place);
  const keep = (own: string | undefined, theirs: string, other: string) =>
    own?.normalize("NFC") === theirs.normalize("NFC") ? own : other;
  return {
    path: place.path.map((part, i) => keep(copy.path[i], part, safe.path[i]!)),
    name: keep(copy.name, place.name, safe.name),
  };
}
