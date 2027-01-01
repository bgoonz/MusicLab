import type { ServiceId } from "../connect/cloud-name";
import { typeFor, uniqueName } from "../layout";
import {
  checkName,
  FileChangedError,
  checkPath,
  sameBytes,
  samePath,
  type Entry,
  type FileEntry,
  type FileStore,
  type OpenedFile,
} from "../store";
import { SyncEngine, entryOf, shownPlace } from "./sync-engine";
import { LockTimeout } from "./sync-locks";
import { atPlace, placeKey, type Place } from "./clouds/cloud-service";
import {
  newRecord,
  type LocalCopy,
  type SyncIndex,
  type SyncRecord,
} from "./sync-index";

/**
 * My files with sync: the store on this device, plus the files that are only in the musician's cloud so far
 * (docs/plans/product/my-files-sync.md). Everything is done to the copy here first and written down for the engine to
 * send, so it works the same offline. If the index can't be read, the files on this device still work.
 */

/** How long a save waits for its turn. It never fails because of sync: after this it just saves. */
const SAVE_WAIT_MS = 5_000;

const contains = (path: readonly string[], place: Place) =>
  place.path.length >= path.length &&
  samePath(place.path.slice(0, path.length), path);

export class CloudStore implements FileStore {
  readonly makeFolder?: FileStore["makeFolder"];
  readonly share?: FileStore["share"];

  constructor(
    private readonly local: FileStore,
    private readonly index: SyncIndex,
    readonly engine: SyncEngine,
    readonly cloud: ServiceId = "google-drive",
  ) {
    if (local.makeFolder) this.makeFolder = (path) => local.makeFolder!(path);
    if (local.share)
      this.share = async (file) => local.share!(await this.#here(file));
  }

  get backing() {
    return this.local.backing;
  }

  get label() {
    return this.local.label;
  }

  get synced() {
    return !["not-started", "other-connection"].includes(
      this.engine.status.state,
    );
  }

  onChange(listener: () => void): () => void {
    let { heard, news } = this.engine.status;
    return this.engine.onStatus((status) => {
      if (
        status.state !== "syncing" ||
        status.heard !== heard ||
        status.news !== news
      )
        listener();
      ({ heard, news } = status);
    });
  }

  get waiting() {
    return !this.engine.status.heard;
  }

  async #records(): Promise<SyncRecord[]> {
    try {
      return await this.index.all();
    } catch (error) {
      console.warn("My files' sync index couldn't be read", error);
      return [];
    }
  }

  /**
   * The record My files shows as this file: the one with a copy here before one that is only in the cloud. None
   * for a file on this device that no round has seen yet, even when one only in the cloud has the same name.
   */
  async #record(file: FileEntry): Promise<SyncRecord | undefined> {
    const key = placeKey(file);
    const fits = (await this.#records()).filter((record) => {
      const place = shownPlace(record);
      return place && placeKey(place) === key;
    });
    const here = fits.find((record) => record.local);
    if (here || !fits[0]) return here;
    return (await this.#isOnDisk(file)) ? undefined : fits[0];
  }

  /** Whether the folder here has this very file, not only one of its name. */
  async #isOnDisk(file: FileEntry): Promise<boolean> {
    return (await this.local.list(file.path)).some(
      (item) =>
        item.kind === "file" &&
        placeKey(item) === placeKey(file) &&
        sameBytes(item, file),
    );
  }

  /** Files that are in the cloud and not here, as My files lists them. */
  #cloudOnly(records: readonly SyncRecord[]): FileEntry[] {
    return records.flatMap((record) => {
      const place = !record.local && shownPlace(record);
      return place && record.cloud
        ? [
            {
              kind: "file" as const,
              name: place.name,
              path: [...place.path],
              size: record.cloud.size,
              modified: record.cloud.modified,
              away: true,
            },
          ]
        : [];
    });
  }

  /**
   * A downloaded copy shows when the music was saved, not when it was downloaded. One the cloud doesn't have so
   * (new, edited, or kept after it went there) is marked `unsent`.
   */
  #dated(files: FileEntry[], records: readonly SyncRecord[]): FileEntry[] {
    const synced = new Map(
      records.flatMap((record) =>
        record.local && record.cloud && !record.edited
          ? [[placeKey(record.local), record] as const]
          : [],
      ),
    );
    const kept = new Set(
      records.flatMap(({ local, kept }) =>
        local && kept ? [placeKey(local)] : [],
      ),
    );
    return files.map((file) => {
      const record = synced.get(placeKey(file));
      if (!record || !sameBytes(record.local!, file))
        return {
          ...file,
          unsent: true,
          ...(kept.has(placeKey(file)) ? { kept: true } : {}),
        };
      return record.behind
        ? file
        : { ...file, modified: record.cloud!.modified };
    });
  }

  async all(): Promise<FileEntry[]> {
    const [files, records] = await Promise.all([
      this.local.all(),
      this.#records(),
    ]);
    return [...this.#dated(files, records), ...this.#cloudOnly(records)];
  }

  async list(path: readonly string[]): Promise<Entry[]> {
    const [here, records] = await Promise.all([
      this.local.list(path),
      this.#records(),
    ]);
    const files = here.filter((entry) => entry.kind === "file");
    const folders = here.filter((entry) => entry.kind === "folder");
    const cloud = this.#cloudOnly(records).filter((file) =>
      contains(path, file),
    );
    for (const file of cloud) {
      const name = file.path[path.length];
      if (
        name !== undefined &&
        !folders.some((folder) => samePath([folder.name], [name]))
      )
        folders.push({ kind: "folder", name, path: [...path] });
    }
    return [
      ...folders,
      ...this.#dated(files, records),
      ...cloud.filter((file) => file.path.length === path.length),
    ];
  }

  async #names(path: readonly string[], except?: Place): Promise<string[]> {
    return (await this.list(path))
      .filter((entry) => !except || placeKey(entry) !== placeKey(except))
      .map((entry) => entry.name);
  }

  /** Sends what just changed, without holding anything up. */
  #kick() {
    void this.engine.sync();
  }

  async save(
    path: readonly string[],
    name: string,
    blob: Blob,
  ): Promise<FileEntry> {
    let file: FileEntry;
    try {
      file = await this.engine.change(async () => {
        // Not the name of a file that is only in the cloud, either.
        const free = uniqueName(checkName(name), await this.#names(path));
        return this.local.save(path, free, blob);
      }, SAVE_WAIT_MS);
    } catch (error) {
      if (!(error instanceof LockTimeout)) throw error;
      file = await this.local.save(path, name, blob);
    }
    this.#kick();
    return file;
  }

  /** The file with its copy here, downloaded first when there is none. Throws a CloudError offline. */
  async #here(file: FileEntry): Promise<FileEntry> {
    const record = await this.#record(file);
    if (!record || record.local) return file;
    await this.engine.download(record);
    const now = await this.#record(file);
    if (!now?.local) throw new Error("That file couldn't be kept here.");
    return entryOf(now.local);
  }

  async read(file: FileEntry): Promise<Blob> {
    const record = await this.#record(file);
    if (record && !record.local) return this.engine.download(record);
    if (record?.behind)
      try {
        return await this.engine.download(record);
      } catch {
        // Offline: the older copy here is better than none.
      }
    return this.local.read(file);
  }

  async open(file: FileEntry): Promise<OpenedFile> {
    const record = await this.#record(file);
    if (!record || (record.local && !record.behind))
      return this.local.open(file);
    const blob = await this.read(file);
    const now = await this.#record(file);
    if (now?.local) return this.local.open(entryOf(now.local));
    const url = URL.createObjectURL(blob);
    return { url, release: () => URL.revokeObjectURL(url) };
  }

  async rename(file: FileEntry, name: string): Promise<FileEntry> {
    const moved = await this.engine.change(async () => {
      const free = uniqueName(
        checkName(name),
        await this.#names(file.path, file),
      );
      return this.#relocate(file, { path: file.path, name: free });
    });
    this.#kick();
    return moved;
  }

  async move(file: FileEntry, to: readonly string[]): Promise<FileEntry> {
    if (samePath(file.path, to)) return file;
    const path = checkPath(to);
    const moved = await this.engine.change(async () => {
      const free = uniqueName(file.name, await this.#names(path));
      return this.#relocate(file, { path, name: free });
    });
    this.#kick();
    return moved;
  }

  /** Moves the copy here, if there is one, and notes where the cloud's file has to go. */
  async #relocate(file: FileEntry, to: Place): Promise<FileEntry> {
    const record = await this.#record(file);
    if (atPlace(file, to)) return file;
    if (record && !record.local) {
      const want = { path: [...to.path], name: to.name };
      await this.index.write({ put: [{ ...record, want }] });
      return { ...file, ...want };
    }
    // Edited in another app and not noticed yet: the new place must not hide that.
    const before = (await this.local.list(file.path)).find(
      (entry) => entry.kind === "file" && entry.name === file.name,
    );
    let moved = file;
    if (!samePath(file.path, to.path))
      moved = await this.local.move(moved, to.path);
    if (moved.name !== to.name) moved = await this.local.rename(moved, to.name);
    if (record) {
      const changed =
        before?.kind === "file" && !sameBytes(record.local!, before);
      const local: LocalCopy = {
        path: [...moved.path],
        name: moved.name,
        size: moved.size,
        modified: moved.modified,
      };
      const want = { path: local.path, name: local.name };
      await this.index.write({
        put: [
          {
            ...record,
            local,
            want: record.cloud ? want : null,
            edited: record.edited || (Boolean(record.cloud) && changed),
            // An upload part way up has the bytes from before: carried on, the file would be half of each.
            session: changed ? null : record.session,
          },
        ],
      });
    }
    return moved;
  }

  /**
   * Whether the file at this place is the one that was listed. A round may have put another one, or a newer
   * version, there since, and that one nobody asked to delete.
   */
  async #isStill(file: FileEntry, record: SyncRecord): Promise<boolean> {
    const known = [record.local, record.cloud];
    if (known.some((copy) => copy && sameBytes(copy, file))) return true;
    return this.#isOnDisk(file);
  }

  async removeKept(file: FileEntry): Promise<() => Promise<void>> {
    // Its bytes, not the file: Chrome can't read a File once it is deleted.
    const bytes = await (await this.local.read(file)).arrayBuffer();
    await this.remove(file);
    return async () => {
      await this.engine.change(async () => {
        const name = uniqueName(file.name, await this.#names(file.path));
        const { path, size, modified, ...back } = await this.local.save(
          file.path,
          name,
          new Blob([bytes], { type: typeFor(name) }),
        );
        const local = { path: [...path], name: back.name, size, modified };
        await this.index.write({
          put: [{ ...newRecord({ local }), kept: true }],
        });
      });
      this.#kick();
    };
  }

  async remove(entry: Entry): Promise<void> {
    await this.engine.change(async () => {
      const inside = [...entry.path, entry.name];
      const gone =
        entry.kind === "file"
          ? [await this.#record(entry)]
          : (await this.#records()).filter((record) => {
              const place = shownPlace(record);
              return place && contains(inside, place);
            });
      const only = gone[0];
      if (entry.kind === "file" && only && !(await this.#isStill(entry, only)))
        throw new FileChangedError(entry.name);
      if (entry.kind === "folder" || !only) await this.local.remove(entry);
      else if (only.local)
        // The list shows the cloud's time for a copy in step with it; the folder knows that copy by its own time. Edited
        // in another app and not noticed yet, it is neither, and the folder refuses.
        await this.local.remove(
          (await this.#isOnDisk(entry)) ? entry : entryOf(only.local),
        );
      const put: SyncRecord[] = [];
      const drop: string[] = [];
      for (const record of gone) {
        if (!record) continue;
        // An upload that has started may arrive yet, and then has to go too.
        if (record.cloud || record.token)
          put.push({
            ...record,
            local: null,
            edited: false,
            behind: false,
            want: null,
            trash: true,
            retryAt: 0,
          });
        else drop.push(record.key);
      }
      await this.index.write({ put, drop });
      // It stayed when its folder went from the cloud, so an empty folder goes with it. One that stays does no harm.
      if (entry.kind === "file" && only?.kept)
        await this.local.dropIfEmpty?.(entry.path).catch(() => {});
    });
    this.#kick();
  }
}
