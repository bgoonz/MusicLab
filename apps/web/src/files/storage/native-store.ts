import { Capacitor, registerPlugin } from "@capacitor/core";
import { blobToBase64, CHUNK_BYTES, MAX_BYTES } from "../../native/save-file";
import { t } from "../../i18n";
import {
  FileChangedError,
  checkName,
  ownName,
  checkPath,
  sameBytes,
  samePath,
  type Entry,
  type FileEntry,
  type FileStore,
  type OpenedFile,
} from "../store";

/**
 * Android keeps My files in app-private storage. The iPhone app uses Documents, also shown
 * in the Files app under On My iPhone › Practice Lab (Info.plist's UIFileSharingEnabled). Bytes go
 * in pieces like the share sheet's (native/save-file.ts, M-6 of professionalization pass 3) and come out
 * through the web view's own file address (`Capacitor.convertFileSrc`), so a take plays without its bytes
 * crossing the bridge.
 */

interface NativeEntry {
  name: string;
  path: string[];
  folder: boolean;
  size: number;
  modified: number;
}

interface Written {
  name: string;
  size: number;
  modified: number;
}

export interface FileLibraryPlugin {
  /** A folder's entries, or with `deep` every file under it. */
  list(options: {
    path: string[];
    deep?: boolean;
  }): Promise<{ entries: NativeEntry[] }>;
  /** Starts a file sent in pieces; `finish` puts it in `path` under a free name and returns it. */
  begin(options: { path: string[]; name: string }): Promise<{ id: string }>;
  append(options: { id: string; data: string }): Promise<void>;
  finish(options: { id: string }): Promise<Written>;
  cancel(options: { id: string }): Promise<void>;
  rename(options: {
    path: string[];
    name: string;
    to: string;
  }): Promise<Written>;
  move(options: {
    path: string[];
    name: string;
    to: string[];
  }): Promise<Written>;
  remove(options: { path: string[]; name: string }): Promise<void>;
  /** The file's `file://` address, for `Capacitor.convertFileSrc`. */
  url(options: { path: string[]; name: string }): Promise<{ url: string }>;
  /** The share sheet for the file itself (Save to Files, AirDrop, Mail, another app). */
  share(options: {
    path: string[];
    name: string;
  }): Promise<{ completed: boolean }>;
}

export const FileLibrary = registerPlugin<FileLibraryPlugin>("FileLibrary");

const entry = (path: readonly string[], written: Written): FileEntry => ({
  kind: "file",
  name: written.name,
  path: [...path],
  size: written.size,
  modified: written.modified,
});

export class NativeStore implements FileStore {
  readonly backing = "app" as const;
  readonly label = "My files";

  constructor(
    private readonly plugin: FileLibraryPlugin = FileLibrary,
    private readonly fileSrc: (url: string) => string = (url) =>
      Capacitor.convertFileSrc(url),
  ) {}

  async list(path: readonly string[]): Promise<Entry[]> {
    const { entries } = await this.plugin.list({ path: checkPath(path) });
    return entries.map((item) =>
      item.folder
        ? { kind: "folder", name: item.name, path: [...path] }
        : entry(path, item),
    );
  }

  async all(): Promise<FileEntry[]> {
    const { entries } = await this.plugin.list({ path: [], deep: true });
    return entries
      .filter((item) => !item.folder)
      .map((item) => entry(item.path, item));
  }

  async save(
    path: readonly string[],
    name: string,
    blob: Blob,
  ): Promise<FileEntry> {
    if (blob.size > MAX_BYTES)
      throw new Error(
        t("That file is too big to save from the app (over 512 MB)."),
      );
    const where = checkPath(path);
    const { id } = await this.plugin.begin({
      path: where,
      name: checkName(name),
    });
    try {
      for (let at = 0; at < blob.size; at += CHUNK_BYTES)
        await this.plugin.append({
          id,
          data: await blobToBase64(blob.slice(at, at + CHUNK_BYTES)),
        });
    } catch (error) {
      void this.plugin.cancel({ id }).catch(() => {});
      throw error;
    }
    return entry(where, await this.plugin.finish({ id }));
  }

  async #src(file: FileEntry) {
    const { url } = await this.plugin.url({
      path: checkPath(file.path),
      name: ownName(file.name),
    });
    return this.fileSrc(url);
  }

  async read(file: FileEntry): Promise<Blob> {
    const response = await fetch(await this.#src(file));
    if (!response.ok) throw new Error(t("That file couldn't be read."));
    return response.blob();
  }

  async open(file: FileEntry): Promise<OpenedFile> {
    return { url: await this.#src(file), release: () => {} };
  }

  async rename(file: FileEntry, name: string): Promise<FileEntry> {
    const written = await this.plugin.rename({
      path: checkPath(file.path),
      name: ownName(file.name),
      to: checkName(name),
    });
    return entry(file.path, written);
  }

  async move(file: FileEntry, to: readonly string[]): Promise<FileEntry> {
    if (samePath(file.path, to)) return file;
    const where = checkPath(to);
    const written = await this.plugin.move({
      path: checkPath(file.path),
      name: ownName(file.name),
      to: where,
    });
    return entry(where, written);
  }

  async remove(item: Entry): Promise<void> {
    if (item.kind === "file") {
      const now = (await this.list(item.path)).find(
        (other) => other.kind === "file" && other.name === item.name,
      );
      if (now?.kind === "file" && !sameBytes(now, item))
        throw new FileChangedError(item.name);
    }
    await this.plugin.remove({
      path: checkPath(item.path),
      name: ownName(item.name),
    });
  }

  async share(file: FileEntry): Promise<boolean> {
    const { completed } = await this.plugin.share({
      path: checkPath(file.path),
      name: ownName(file.name),
    });
    return completed;
  }
}

/** True when this build includes the native file library. */
export function hasFileLibrary(): boolean {
  return Capacitor.isPluginAvailable("FileLibrary");
}
