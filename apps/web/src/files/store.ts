import { t } from "../i18n";
import type { ServiceId } from "./connect/cloud-name";

/**
 * My files' storage, whatever backs it (docs/plans/product/my-files.md#where-the-files-live): the app's Documents
 * folder (native-store.ts) or a folder the musician picked on the website (directory-store.ts). Paths are
 * lists of folder names from the top of My files; names are checked by every store (`checkName`).
 */

export interface FileEntry {
  kind: "file";
  name: string;
  /** The folders it is in, from the top of My files. */
  path: readonly string[];
  size: number;
  /** When it was last written, in milliseconds. */
  modified: number;
  /** In the musician's cloud and not on this device yet: opening it downloads it. */
  away?: boolean;
  /** With sync: the musician's cloud doesn't have it as it is here, so deleting it here can't be undone. */
  unsent?: boolean;
  /** It went from the musician's cloud, and this copy stayed. */
  kept?: boolean;
}

export interface FolderEntry {
  kind: "folder";
  name: string;
  path: readonly string[];
}

export type Entry = FileEntry | FolderEntry;

/** A way to show or play a file: a URL, and the function that lets it go. */
export interface OpenedFile {
  url: string;
  release(): void;
}

export interface FileStore {
  /** "app": the app's own folder (also in the Files app). "folder": a folder picked on the website. */
  readonly backing: "app" | "folder";
  /** The folder's name, for the website ("Practice Lab"); "My files" in the app. */
  readonly label: string;
  /** A folder's folders and files (not deeper). A folder that isn't there lists as empty. */
  list(path: readonly string[]): Promise<Entry[]>;
  /** Every file in My files, at any depth. */
  all(): Promise<FileEntry[]>;
  /** Writes `blob` as `name` in `path`, making the folders; a name already taken gets " (2)". */
  save(path: readonly string[], name: string, blob: Blob): Promise<FileEntry>;
  read(file: FileEntry): Promise<Blob>;
  /** A URL to play or show the file in the page. */
  open(file: FileEntry): Promise<OpenedFile>;
  /** A new name in the same folder (its extension is the caller's to keep). */
  rename(file: FileEntry, name: string): Promise<FileEntry>;
  move(file: FileEntry, to: readonly string[]): Promise<FileEntry>;
  /**
   * Makes a folder (and the folders it is in); one already there is fine. Missing where the store can't
   * hold an empty folder (the phone apps' plugin), and the page then offers no New folder.
   */
  makeFolder?(path: readonly string[]): Promise<void>;
  /** Removes a folder only while nothing at all is in it, and then the empty ones it was in. Missing like makeFolder. */
  dropIfEmpty?(path: readonly string[]): Promise<void>;
  /**
   * Puts these bytes in place of the file's own, all at once: until they are all there, the old ones are. Throws when the file
   * isn't the one given any more. Missing where files can't be replaced like that.
   */
  replace?(file: FileEntry, blob: Blob): Promise<FileEntry>;
  /** Deletes a file, or a folder with everything in it. A file that changed since it was listed stays (FileChangedError). */
  remove(entry: Entry): Promise<void>;
  /** Deletes a `kept` file and returns what puts it back, still kept. It is read into memory first. */
  removeKept?(file: FileEntry): Promise<() => Promise<void>>;
  /** Files here are also in the musician's cloud, so a delete reaches it (sync/cloud-store.ts). */
  readonly synced?: boolean;
  /** Which cloud that is. */
  readonly cloud?: ServiceId;
  /** The first list from the cloud is still on its way: there may be more files than `all()` knows. */
  readonly waiting?: boolean;
  /** Tells when files changed by themselves. */
  onChange?(listener: () => void): () => void;
  /** The app's share sheet for the file; true when it was sent or saved. Missing on the website. */
  share?(file: FileEntry): Promise<boolean>;
}

/** Whether a file is still as it was: any change writes a new time. */
export const sameBytes = (
  a: { size: number; modified: number },
  b: { size: number; modified: number },
) => a.size === b.size && a.modified === b.modified;

/**
 * Thrown instead of deleting a file that isn't as it was listed any more: another app may have written to it since,
 * and nobody asked to delete that. The message is the musician's to read.
 */
export class FileChangedError extends Error {
  constructor(name: string) {
    super(
      t(
        "“{name}” has changed since it was listed, so it wasn't deleted. Look at it first, then delete it again.",
        { name },
      ),
    );
  }
}

/** Thrown for a name no store accepts; the message is the musician's to read. */
export class NameError extends Error {}

/**
 * The name of something already in My files, exactly as it is there: a file from another program may begin or end
 * with a space, and " Take.m4a" isn't "Take.m4a". Refused when it is empty, "." or "..", or has slashes or control
 * characters. The stores call it (or checkName) on every name and folder they're given, so a path can never leave
 * My files.
 */
export function ownName(name: string): string {
  const trimmed = name.trim();
  if (
    !trimmed ||
    trimmed === "." ||
    trimmed === ".." ||
    /[\\/:\u0000-\u001f\u007f]/.test(trimmed)
  )
    throw new NameError(t("“{name}” can't be used as a name.", { name }));
  return name;
}

/** A name a store will write: as ownName, without spaces around it. */
export function checkName(name: string): string {
  return ownName(name).trim();
}

export function checkPath(path: readonly string[]): string[] {
  return path.map(ownName);
}

/** A folder's name for finding it again: case and the two ways of writing é don't count, as for samePath. */
export const partKey = (part: string): string =>
  part.normalize("NFC").toLowerCase();

/** Same folder path, ignoring case and the two ways of writing é (both disks the app writes to ignore them). */
export function samePath(a: readonly string[], b: readonly string[]): boolean {
  return (
    a.length === b.length &&
    a.every((part, i) => partKey(part) === partKey(b[i]!))
  );
}

/** Newest first, then by name. */
export function byNewest(a: FileEntry, b: FileEntry): number {
  return b.modified - a.modified || a.name.localeCompare(b.name);
}
