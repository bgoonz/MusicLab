import { extensionOf, markedName, typeFor, uniqueName } from "../layout";
import { sameBytes, samePath, type FileEntry, type FileStore } from "../store";
import type { FolderOwner } from "./folder-owner";
import type { Locks } from "./sync-locks";
import {
  CloudError,
  atPlace,
  placeFor,
  placeKey,
  reasonOf,
  safePlace,
  type CloudChange,
  type CloudFile,
  type CloudReason,
  type CloudService,
  type Place,
} from "./clouds/cloud-service";
import {
  newRecord,
  type LocalCopy,
  type SyncIndex,
  type SyncRecord,
} from "./sync-index";

/**
 * Keeps My files on this device and the musician's cloud folder in step (docs/plans/product/my-files-sync.md). A
 * round looks at the folder, asks the service what changed, sends what is waiting, then downloads small new
 * files. It works from the records (sync-index.ts), never from a list of jobs, so a round cut off anywhere
 * is simply done again. What must stay true:
 *
 * - Bytes that exist in one place only are never overwritten or deleted.
 * - Only a delete in My files (`trash`) or the service's own trash deletes anything elsewhere.
 * - The network is never waited for inside the change lock, so a save never waits for an upload.
 */

/** Files up to this size download without being opened. */
export const AUTO_DOWNLOAD_BYTES = 5 * 1024 * 1024;
/** Files this big go up by themselves only where the connection isn't paid for by the byte (`Network`). */
export const WIFI_ONLY_BYTES = 20 * 1024 * 1024;
/** This many incoming deletes at once, if also over half of the synced files, are not acted on here. */
export const MANY_DELETES = 3;
/** DirectoryStore lists files at most this many folders deep; deeper ones can't be kept here. */
const MAX_DEPTH = 6;
const RETRY_FIRST_MS = 30_000;
const RETRY_MOST_MS = 60 * 60_000;

/** One go of sending files, and how far it is, in whole percents. */
export interface Uploading {
  /** The file on its way, as My files shows it. */
  file: Place;
  percent: number;
  /** Every file of this go, and how far they are together, by size. */
  files: number;
  allPercent: number;
}

export interface SyncStatus {
  state:
    | "idle"
    | "syncing"
    | "offline"
    /** The permission is gone: connect again. */
    | "signed-out"
    /** Waiting for the musician's yes, which says how many files go up: `begin()`. */
    | "not-started"
    /** The same, for a folder last synced with another connection, maybe someone else's. */
    | "other-connection"
    | "error";
  /** Files with something still to send. */
  waiting: number;
  /** What is going up now; null when nothing is, or when the service hasn't said how far it is. */
  uploading: Uploading | null;
  /** Files kept here after they went from the cloud: `uploadKept()`, or delete them in My files. */
  kept: number;
  /** Of those waiting: big ones that go up on Wi-Fi, or with `sendNow()`. */
  held: number;
  /** Names of those the cloud wouldn't take (or that can't be read here): they wait longer and longer, or `retryFailed()`. */
  failed: readonly string[];
  /** The size of the file going up now, in bytes. */
  sending: number | null;
  /** The musician's cloud storage is full; uploads wait. */
  full: boolean;
  /** When a round last finished, in milliseconds. */
  syncedAt: number | null;
  /** The cloud's list has arrived, or the first try for it has ended: what My files shows now is what there is. */
  heard: boolean;
  /** Goes up each time something from the cloud was written down here. */
  news: number;
}

export type SyncEvent =
  /** Both sides changed a file; the copy here is now `kept`, beside the cloud's `name`. */
  | { type: "kept-both"; name: string; kept: string }
  /** Many files went at once in the cloud, so the copies here were kept. */
  | { type: "kept-many"; count: number };

/** What only an app can tell: whether this is mobile data, or a hotspot, or Low Data Mode. */
export interface Network {
  metered(): boolean;
  onChange(listener: () => void): () => void;
}

export interface EngineOptions {
  local: FileStore;
  service: CloudService;
  index: SyncIndex;
  owner: FolderOwner;
  locks: Locks;
  /** This account with this cloud account, as an opaque id. */
  connection: string;
  /** This device for a kept-both name: "Chrome on Mac". */
  device: string;
  /** Left out where the page can't tell: then nothing is held back. */
  network?: Network;
  now?: () => number;
}

const RUN = "practice-lab-files-sync:run";
/** The lock for changing the folder or its records. */
export const CHANGE = "practice-lab-files-sync:change";

const copyOf = (file: FileEntry): LocalCopy => ({
  path: [...file.path],
  name: file.name,
  size: file.size,
  modified: file.modified,
});

export const entryOf = (copy: LocalCopy): FileEntry => ({
  kind: "file",
  ...copy,
});

/** Whether the cloud's file is what this record last sent. Dropbox keeps times in whole seconds. */
const isOurs = ({ sent }: SyncRecord, file: CloudFile) =>
  sent !== null &&
  sent.size === file.size &&
  Math.abs(sent.modified - file.modified) < 1_000;

/** Where the cloud's file is, or will be once what is waiting is sent. */
const cloudPlace = (record: SyncRecord): Place | null =>
  record.want ?? record.cloud;

/** Where My files shows a record: its copy here, else a name this device could hold; null when it doesn't. */
export function shownPlace(record: SyncRecord): Place | null {
  if (record.trash) return null;
  if (record.local) return record.local;
  const place = cloudPlace(record);
  return place && safePlace(place);
}

export function isWaiting(record: SyncRecord): boolean {
  if (record.kept) return false;
  return Boolean(
    record.trash ||
    record.want ||
    record.edited ||
    (record.local && !record.cloud),
  );
}

/** Its last try failed for a reason of its own, not the connection's. A delete has nothing left to show. */
const isRefused = (record: SyncRecord): boolean =>
  isWaiting(record) && !record.trash && record.problem === "failed";

/** The size of what this record has to upload; null when it is a delete, a new place or nothing. */
const toUpload = (record: SyncRecord): number | null =>
  isWaiting(record) &&
  !record.trash &&
  record.local &&
  (!record.cloud || record.edited)
    ? record.local.size
    : null;

export class SyncEngine {
  readonly #options: EngineOptions;
  readonly #now: () => number;
  readonly #stop = new AbortController();
  readonly #downloads = new Map<string, Promise<Blob>>();
  readonly #statusListeners = new Set<(status: SyncStatus) => void>();
  readonly #eventListeners = new Set<(event: SyncEvent) => void>();
  #running: Promise<void> | null = null;
  #again = false;
  #full = false;
  /** Big files the musician sends over mobile data after all. */
  readonly #anyway = new Set<string>();
  /** This go of sending bytes: how many files, their size together, and what the files before this one were. */
  #going = { files: 0, bytes: 0, before: 0 };
  #status: SyncStatus = {
    state: "idle",
    waiting: 0,
    uploading: null,
    kept: 0,
    held: 0,
    failed: [],
    sending: null,
    full: false,
    syncedAt: null,
    heard: false,
    news: 0,
  };

  constructor(options: EngineOptions) {
    this.#options = options;
    this.#now = options.now ?? (() => Date.now());
  }

  get status(): SyncStatus {
    return this.#status;
  }

  onStatus(listener: (status: SyncStatus) => void): () => void {
    this.#statusListeners.add(listener);
    return () => this.#statusListeners.delete(listener);
  }

  onEvent(listener: (event: SyncEvent) => void): () => void {
    this.#eventListeners.add(listener);
    return () => this.#eventListeners.delete(listener);
  }

  /** Stops for good (disconnect, sign-out): what is on its way is dropped and nothing more starts. */
  stop() {
    this.#stop.abort();
  }

  /** Runs `work` with the folder and the index to itself. Never wait for the network in it. */
  change<T>(work: () => Promise<T>, waitMs?: number): Promise<T> {
    return this.#options.locks.hold(CHANGE, work, waitMs);
  }

  /** One round, or one more after the round that is running. Never throws: see `status`. */
  sync(): Promise<void> {
    if (this.#running) {
      this.#again = true;
      return this.#running;
    }
    this.#running = (async () => {
      do {
        this.#again = false;
        await this.#options.locks.hold(RUN, () => this.#round());
      } while (this.#again && !this.#stop.signal.aborted);
    })()
      .catch(() => this.#set({ state: "error", heard: true }))
      .finally(() => {
        this.#running = null;
      });
    return this.#running;
  }

  /** The musician said yes: this folder's files may go to this connection's cloud. */
  async begin(): Promise<void> {
    const { index, owner, connection } = this.#options;
    await this.change(async () => {
      await owner.write(connection);
      await index.agree();
    });
    await this.sync();
  }

  /** The musician wants the kept files back in the cloud. */
  async uploadKept(): Promise<void> {
    const { index } = this.#options;
    await this.change(async () => {
      const kept = (await index.all()).filter((record) => record.kept);
      await index.write({
        put: kept.map((record) => ({ ...record, kept: false })),
      });
    });
    await this.sync();
  }

  /** The musician doesn't want to wait for Wi-Fi with the big files that wait now. */
  async sendNow(): Promise<void> {
    for (const record of await this.#options.index.all())
      if (this.#isHeld(record)) this.#anyway.add(record.key);
    await this.sync();
  }

  /** Tries the files the cloud wouldn't take again now, not once their wait is over. */
  async retryFailed(): Promise<void> {
    const { index } = this.#options;
    this.#set({ failed: [] });
    await this.change(async () => {
      const failed = (await index.all()).filter(isRefused);
      await index.write({
        put: failed.map((record) => ({ ...record, retryAt: 0 })),
      });
    });
    await this.sync();
  }

  #isHeld(record: SyncRecord): boolean {
    return (
      (toUpload(record) ?? 0) >= WIFI_ONLY_BYTES &&
      !this.#anyway.has(record.key) &&
      Boolean(this.#options.network?.metered())
    );
  }

  /**
   * Uploads one file. A big one stops where Wi-Fi does, without an error: it is waiting again, and goes on from
   * there later.
   */
  async #upload(
    record: SyncRecord,
    send: (signal: AbortSignal) => Promise<void>,
  ): Promise<void> {
    const stop = this.#stop.signal;
    const pause = new AbortController();
    let paused = false;
    const end = () => pause.abort();
    const look = () => {
      if (!this.#isHeld(record)) return;
      paused = true;
      end();
    };
    if (stop.aborted) end();
    stop.addEventListener("abort", end);
    const off = this.#options.network?.onChange(look);
    this.#set({ sending: record.local!.size });
    try {
      look();
      if (!paused) await send(pause.signal);
    } catch (error) {
      if (!paused || stop.aborted) throw error;
    } finally {
      off?.();
      stop.removeEventListener("abort", end);
      this.#set({ sending: null });
    }
  }

  #set(change: Partial<SyncStatus>) {
    this.#status = { ...this.#status, ...change };
    for (const listener of this.#statusListeners) listener(this.#status);
  }

  /** `bytes` of this file have gone up. Told only when a percent changes. Null: it is sent in a way that can't say. */
  #progress(copy: LocalCopy, bytes: number | null) {
    if (bytes === null) return this.#set({ uploading: null });
    if (this.#stop.signal.aborted) return;
    const { files, bytes: all, before } = this.#going;
    // 100 only once the service has said yes, and then nothing is uploading any more.
    const percent = (part: number, whole: number) =>
      Math.min(99, Math.floor((100 * part) / Math.max(1, whole)));
    const next: Uploading = {
      file: { path: copy.path, name: copy.name },
      percent: percent(bytes, copy.size),
      files,
      allPercent: percent(before + bytes, all),
    };
    const was = this.#status.uploading;
    if (
      was?.percent === next.percent &&
      was.allPercent === next.allPercent &&
      was.files === files &&
      atPlace(was.file, next.file)
    )
      return;
    this.#set({ uploading: next });
  }

  #tell(event: SyncEvent) {
    for (const listener of this.#eventListeners) listener(event);
  }

  /** Changes one record as it is now, not as it was before a wait. Null from `edit` drops it. */
  #edit(key: string, edit: (record: SyncRecord) => SyncRecord | null) {
    return this.change(async () => {
      const { index } = this.#options;
      const record = (await index.all()).find((item) => item.key === key);
      if (!record) return;
      const next = edit({ ...record });
      await index.write(next ? { put: [next] } : { drop: [key] });
    });
  }

  async #count(): Promise<void> {
    const waiting = (await this.#options.index.all()).filter(isWaiting).length;
    if (waiting !== this.#status.waiting) this.#set({ waiting });
  }

  async #round(): Promise<void> {
    const { index, owner, connection } = this.#options;
    if (this.#stop.signal.aborted) return;
    const last = await owner.read();
    if (last !== connection || !(await index.agreed())) {
      const others = last !== null && last !== connection;
      this.#set({
        state: others ? "other-connection" : "not-started",
        heard: true,
      });
      return;
    }
    this.#set({ state: "syncing" });
    this.#full = false;
    let state: SyncStatus["state"] = "idle";
    try {
      await this.#scan();
      // Now, not only at the end: a long upload is when it matters that files wait (DriveBar.tsx).
      await this.#count();
      await this.#pull();
      // Shown now, not only once the small files have been downloaded too.
      if (!this.#status.heard) this.#set({ heard: true });
      // Something there wasn't as we thought: hear what changed, and send the rest against that.
      if (await this.#push()) {
        await this.#pull();
        await this.#push();
      }
      await this.#count();
      await this.#fetchSmall();
      this.#set({ syncedAt: this.#now() });
    } catch (error) {
      if (this.#stop.signal.aborted) return;
      const reason = reasonOf(error);
      state =
        reason === "offline" || reason === "signed-out" ? reason : "error";
      if (state === "error")
        console.warn("My files couldn't finish syncing", error);
    }
    const records = await index.all();
    this.#set({
      state,
      uploading: null,
      waiting: records.filter(isWaiting).length,
      kept: records.filter((record) => record.kept).length,
      held: records.filter((record) => this.#isHeld(record)).length,
      failed: records
        .filter(isRefused)
        .map((record) => shownPlace(record)?.name ?? "")
        .filter(Boolean),
      full: this.#full,
      heard: true,
    });
  }

  /** What the folder says: new files, files edited or moved outside Practice Lab, files no longer there. */
  #scan(): Promise<void> {
    const { local, index } = this.#options;
    return this.change(async () => {
      const records = await index.all();
      const files = await this.#apart(await local.all(), records);
      const found = new Map(files.map((file) => [placeKey(file), file]));
      const put = new Map<string, SyncRecord>();
      const drop: string[] = [];
      const lost: SyncRecord[] = [];
      for (const record of records) {
        if (!record.local) continue;
        const file = found.get(placeKey(record.local));
        if (!file) {
          lost.push(record);
          continue;
        }
        found.delete(placeKey(record.local));
        // Edited, then moved in My files before a round saw it, while newer bytes wait in the cloud.
        const twoSides = record.edited && record.behind;
        if (sameBytes(record.local, file) && !twoSides) {
          if (atPlace(record.local, file)) continue;
          // Only the name's case changed.
          put.set(record.key, this.#movedHere(record, copyOf(file)));
          continue;
        }
        const edited = {
          ...record,
          local: copyOf(file),
          session: null,
          kept: false,
        };
        if (record.cloud) edited.edited = true;
        if (edited.behind) {
          // Old bytes edited here while newer ones wait in the cloud.
          for (const item of await this.#keepBoth(edited))
            put.set(item.key, item);
        } else put.set(record.key, edited);
      }
      for (const record of lost) {
        const was = record.local!;
        const fits = (item: LocalCopy) =>
          sameBytes(was, item) &&
          extensionOf(item.name) === extensionOf(was.name);
        const here = [...found.values()].filter(fits);
        const alike = lost.filter((other) => fits(other.local!));
        if (here.length === 1 && alike.length === 1) {
          found.delete(placeKey(here[0]!));
          put.set(record.key, this.#movedHere(record, copyOf(here[0]!)));
        } else if (record.cloud) {
          // Taken out of the folder, or the folder is another one now: still in the cloud, never deleted there.
          put.set(record.key, {
            ...record,
            local: null,
            edited: false,
            behind: false,
            session: null,
            skip: true,
          });
        } else drop.push(record.key);
      }
      const cloudOnly = new Map<string, SyncRecord>();
      const absent = records.filter(
        (record) => record.cloud && !record.local && !record.trash,
      );
      for (const record of absent)
        cloudOnly.set(placeKey(shownPlace(record)!), record);
      // Under the cloud's own name too, which a file that comes back here may have, safe for every disk or not.
      for (const record of absent)
        cloudOnly.set(placeKey(cloudPlace(record)!), record);
      for (const file of found.values()) {
        const copy = copyOf(file);
        // A download cut off before it was written down, or a file put back: the same one, not a new one.
        const same = cloudOnly.get(placeKey(file));
        if (same && (await this.#holds(copy, same.cloud!)))
          put.set(same.key, { ...same, local: copy, skip: false });
        else {
          const record = newRecord({ local: copy });
          put.set(record.key, record);
        }
      }
      if (put.size || drop.length)
        await index.write({ put: [...put.values()], drop });
    });
  }

  /**
   * The cloud has one place for "Takes/a.mid" and "takes/a.mid", and some disks here have two. Taken for one file, the
   * one would go up over the other, so the one no round has seen gets a free name.
   */
  async #apart(files: FileEntry[], records: readonly SyncRecord[]) {
    const byPlace = new Map<string, FileEntry[]>();
    for (const file of files) {
      const key = placeKey(file);
      byPlace.set(key, [...(byPlace.get(key) ?? []), file]);
    }
    if (byPlace.size === files.length) return files;
    const out: FileEntry[] = [];
    for (const [key, alike] of byPlace) {
      const known = records.find(
        ({ local }) => local && placeKey(local) === key,
      )?.local;
      const first =
        (known && alike.find((file) => atPlace(known, file))) ??
        (known && alike.find((file) => sameBytes(known, file))) ??
        alike[0]!;
      out.push(first);
      for (const file of alike) {
        if (file === first) continue;
        const taken = [...files, ...out]
          .filter((other) => samePath(other.path, file.path))
          .map((other) => other.name);
        for (const record of records) {
          const place = shownPlace(record);
          if (place && samePath(place.path, file.path)) taken.push(place.name);
        }
        const free = uniqueName(file.name, taken);
        try {
          out.push(await this.#options.local.rename(file, free));
        } catch (error) {
          // It stays here, not sent, rather than hold up the others.
          console.warn(
            "My files couldn't give a file a name of its own",
            error,
          );
        }
      }
    }
    return out;
  }

  /** A record whose copy here is now at `to`; the cloud's file still has to follow. */
  #movedHere(record: SyncRecord, to: LocalCopy): SyncRecord {
    return {
      ...record,
      local: to,
      want: record.cloud ? { path: to.path, name: to.name } : null,
    };
  }

  /**
   * Both sides have bytes of their own: the copy here takes a new name and becomes a new file to upload, and the
   * record is left with the cloud's. Inside the change lock.
   */
  async #keepBoth(record: SyncRecord): Promise<[SyncRecord, SyncRecord]> {
    const { device } = this.#options;
    const copy = record.local!;
    const ext = extensionOf(copy.name);
    const base = ext ? copy.name.slice(0, -ext.length - 1) : copy.name;
    const mark = ` (from ${device.replace(/[\\/:*?"<>|]+/g, " ")})`;
    const wanted = base.endsWith(mark)
      ? copy.name
      : markedName(base, mark, ext);
    const kept = await this.#renameHere(copy, wanted);
    this.#tell({ type: "kept-both", name: copy.name, kept: kept.name });
    return [
      {
        ...record,
        local: null,
        edited: false,
        behind: false,
        session: null,
        skip: false,
      },
      newRecord({ local: kept }),
    ];
  }

  /** Renames a copy here to `name`, or the next free one, in the folder and in the cloud's list. */
  async #renameHere(copy: LocalCopy, name: string): Promise<LocalCopy> {
    const { local, index } = this.#options;
    const taken = await this.#namesHere(copy.path);
    for (const record of await index.all()) {
      const place = shownPlace(record);
      if (place && samePath(place.path, copy.path)) taken.push(place.name);
    }
    return copyOf(await local.rename(entryOf(copy), uniqueName(name, taken)));
  }

  async #namesHere(path: readonly string[]): Promise<string[]> {
    return (await this.#options.local.list(path)).map((entry) => entry.name);
  }

  /** Whether the copy here is still the one we last saw. */
  async #unchanged(copy: LocalCopy): Promise<boolean> {
    const there = (await this.#options.local.list(copy.path)).find(
      (entry) => entry.kind === "file" && placeKey(entry) === placeKey(copy),
    );
    return there?.kind === "file" && sameBytes(copy, there);
  }

  async #changes() {
    const { service, index } = this.#options;
    const signal = this.#stop.signal;
    const latest = new Map<string, CloudChange>();
    const read = async (from: string | null) => {
      latest.clear();
      for (let cursor = from; ; ) {
        const page = await service.changes(cursor, signal);
        for (const change of page.changes)
          latest.set(
            change.type === "file" ? change.file.id : change.id,
            change,
          );
        if (!page.more) return page.cursor;
        cursor = page.cursor;
      }
    };
    let cursor = await index.cursor();
    let whole = cursor === null;
    try {
      cursor = await read(cursor);
    } catch (error) {
      if (whole || reasonOf(error) !== "reset") throw error;
      whole = true;
      cursor = await read(null);
    }
    return { latest, cursor, whole };
  }

  /** What the cloud says, settled with what is waiting here. */
  async #pull(): Promise<void> {
    const { index } = this.#options;
    const { latest, cursor, whole } = await this.#changes();
    const news = await this.change(async () => {
      const records = new Map(
        (await index.all()).map((record) => [record.key, record]),
      );
      const before = new Map(records);
      const byId = new Map<string, SyncRecord>();
      for (const record of records.values())
        if (record.cloud) byId.set(record.cloud.id, record);
      // A full list has no "gone": what it leaves out is out of reach, which deletes nothing here.
      if (whole)
        for (const id of byId.keys())
          if (!latest.has(id))
            latest.set(id, { type: "gone", id, trashed: false });

      const synced = [...byId.values()].filter((record) => record.local);
      const going = synced.filter((record) => {
        const change = latest.get(record.cloud!.id);
        return change?.type === "gone" && change.trashed && !record.edited;
      });
      const tooMany =
        going.length >= MANY_DELETES && going.length > synced.length / 2;
      if (tooMany) this.#tell({ type: "kept-many", count: going.length });

      // What went is settled last: its copy here may turn out to be another file's (`#twin`).
      const inOrder = [...latest.values()].sort(
        (a, b) => Number(a.type === "gone") - Number(b.type === "gone"),
      );
      for (const change of inOrder) {
        const id = change.type === "file" ? change.file.id : change.id;
        const record = byId.get(id);
        let next: (SyncRecord | null)[];
        if (change.type === "gone") {
          if (!record) continue;
          const twin = this.#twin(record, records.values());
          if (twin) {
            records.set(twin.key, { ...twin, local: record.local });
            records.delete(record.key);
            continue;
          }
          next = [await this.#gone(record, change.trashed && !tooMany)];
        } else if (record) next = await this.#changed(record, change.file);
        else {
          if (change.file.path.length > MAX_DEPTH) continue;
          next = [await this.#appeared(change.file, records.values())];
        }
        if (record && next[0]?.key !== record.key) records.delete(record.key);
        for (const item of next) if (item) records.set(item.key, item);
      }
      await this.#settleNames(records);
      await this.#lineUp(records);
      const put = [...records.values()].filter(
        (record) => before.get(record.key) !== record,
      );
      const drop = [...before.keys()].filter((key) => !records.has(key));
      await index.write({ put, drop, cursor });
      return put.length + drop.length > 0;
    });
    // Shown now: what comes next may be an upload of many minutes. The first time, `heard` says it.
    if (news && this.#status.heard) this.#set({ news: this.#status.news + 1 });
  }

  /** A file we hadn't heard of: the same one is already here, or it is only in the cloud so far. */
  async #appeared(
    file: CloudFile,
    records: Iterable<SyncRecord>,
  ): Promise<SyncRecord> {
    // Here it may have the cloud's own name, or the safe one.
    const keys = [placeKey(file), placeKey(safePlace(file))];
    for (const record of records) {
      if (record.cloud || !record.local || record.trash) continue;
      if (!keys.includes(placeKey(record.local))) continue;
      if (await this.#holds(record.local, file))
        return { ...record, cloud: file, kept: false, ...DONE };
    }
    return newRecord({ cloud: file });
  }

  /** Whether the copy here has the cloud file's bytes. Unsure counts as no, which keeps both. */
  async #holds(copy: LocalCopy, file: CloudFile): Promise<boolean> {
    if (file.hash === null || copy.size !== file.size) return false;
    const { local, service } = this.#options;
    try {
      const bytes = await local.read(entryOf(copy));
      return (await service.hash(bytes)) === file.hash;
    } catch {
      return false;
    }
  }

  /** The cloud's file has new bytes, a new place, or only the news of what we sent ourselves. */
  async #changed(record: SyncRecord, file: CloudFile): Promise<SyncRecord[]> {
    const was = record.cloud!;
    const newBytes = file.rev !== was.rev;
    let next: SyncRecord = { ...record, cloud: file };
    // Deleted here, but changed there since: the change wins.
    if (record.trash) return [newBytes ? { ...next, trash: false } : next];
    const extra: SyncRecord[] = [];
    if (newBytes && next.local) {
      if (await this.#holds(next.local, file))
        next = { ...next, edited: false, behind: false, session: null };
      else if (next.edited && isOurs(next, file)) {
        // Our own upload, whose answer got lost, and edited again since: that still has to be sent.
      } else if (next.edited) {
        const [cloudOnly, kept] = await this.#keepBoth(next);
        next = cloudOnly;
        extra.push(kept);
      } else next = { ...next, behind: true };
    }
    if (!atPlace(was, file)) {
      if (next.want) {
        // Renamed on both sides: ours is sent later, so it wins.
      } else if (next.local)
        next = { ...next, local: await this.#follow(next.local, file) };
    }
    return [next, ...extra];
  }

  /** Moves the copy here to where the cloud's file went; it stays put if that can't be done. */
  async #follow(copy: LocalCopy, place: Place): Promise<LocalCopy> {
    const { local } = this.#options;
    const to = placeFor(copy, place);
    let at = copy;
    // Edited since the folder was looked at: moving it now would hide that from the next look.
    if (!(await this.#unchanged(copy))) return copy;
    try {
      if (!samePath(at.path, to.path)) {
        at = copyOf(await local.move(entryOf(at), to.path));
        await this.#emptied(copy.path);
      }
      if (at.name !== to.name)
        at = copyOf(await local.rename(entryOf(at), to.name));
    } catch {
      // Another name here than in the cloud does no harm: they are matched by id.
    }
    return at;
  }

  /** The last file went from a folder because it did in the cloud: the folder is gone there too. */
  async #emptied(path: readonly string[]) {
    // One that stays does no harm.
    await this.#options.local.dropIfEmpty?.(path).catch(() => {});
  }

  /** The same file under another id, only in the cloud, when two browsers uploaded one copy. */
  #twin(
    record: SyncRecord,
    records: Iterable<SyncRecord>,
  ): SyncRecord | undefined {
    const { local, cloud } = record;
    if (!local || !cloud || cloud.hash === null || record.edited) return;
    for (const other of records)
      if (
        other.cloud &&
        !other.local &&
        !other.trash &&
        other.cloud.id !== cloud.id &&
        other.cloud.hash === cloud.hash &&
        placeKey(cloudPlace(other)!) === placeKey(cloudPlace(record)!)
      )
        return other;
    return undefined;
  }

  async #gone(
    record: SyncRecord,
    trashed: boolean,
  ): Promise<SyncRecord | null> {
    if (record.trash || !record.local) return null;
    const alone = newRecord({ local: record.local });
    // Changed here since: that is the only copy of it, so it goes up as a new file.
    if (record.edited) return alone;
    if (trashed) {
      try {
        if (!(await this.#unchanged(record.local))) return alone;
        await this.#options.local.remove(entryOf(record.local));
        await this.#emptied(record.local.path);
        return null;
      } catch {
        // Couldn't be deleted: kept.
      }
    }
    return { ...alone, kept: true };
  }

  /**
   * Two files in the cloud with one name: every device keeps the name for the same one, the lower id. The same
   * bytes twice are one file that two browsers uploaded, so the other goes in the trash; other bytes (two
   * devices saved at once) get a new name, the same one on every device.
   */
  async #settleNames(records: Map<string, SyncRecord>) {
    const live = [...records.values()]
      .filter((record) => record.cloud && !record.trash)
      .sort((a, b) => (a.cloud!.id < b.cloud!.id ? -1 : 1));
    const first = new Map<string, string>();
    const twice: SyncRecord[] = [];
    for (const record of live) {
      const key = placeKey(cloudPlace(record)!);
      const holder = records.get(first.get(key) ?? "");
      if (!holder) first.set(key, record.key);
      else if (
        holder.cloud!.hash !== null &&
        holder.cloud!.hash === record.cloud!.hash &&
        !(holder.local && record.local) &&
        !holder.edited &&
        !record.edited
      ) {
        if (record.local)
          records.set(holder.key, { ...holder, local: record.local });
        records.set(record.key, { ...record, local: null, trash: true });
      } else twice.push(record);
    }
    for (const record of twice) {
      const place = cloudPlace(record)!;
      const names = live
        .map((other) => cloudPlace(records.get(other.key)!)!)
        .filter((other) => samePath(other.path, place.path))
        .map((other) => other.name);
      const want = { path: place.path, name: uniqueName(place.name, names) };
      records.set(record.key, {
        ...record,
        want,
        local: record.local && (await this.#follow(record.local, want)),
      });
    }
  }

  /** A copy that couldn't take its cloud name (two files swapping names) takes it once it is free. */
  async #lineUp(records: Map<string, SyncRecord>) {
    for (const record of records.values()) {
      if (!record.local || !record.cloud || record.want || record.trash)
        continue;
      const to = placeFor(record.local, record.cloud);
      if (placeKey(to) === placeKey(record.local)) continue;
      const taken =
        [...records.values()].some((other) => {
          const place = other !== record && shownPlace(other);
          return place && placeKey(place) === placeKey(to);
        }) ||
        (await this.#namesHere(to.path)).some(
          (name) => placeKey({ path: to.path, name }) === placeKey(to),
        );
      if (taken) continue;
      const local = await this.#follow(record.local, record.cloud);
      records.set(record.key, { ...record, local });
    }
  }

  /**
   * Sends what is waiting: deletes, then renames, then new bytes, small files first. True when something there
   * wasn't as we thought, so it is worth asking what changed and trying again at once.
   */
  async #push(): Promise<boolean> {
    const now = this.#now();
    const ready = (await this.#options.index.all())
      .filter(isWaiting)
      // Later than any wait is a time from a clock that was wrong.
      .filter(({ retryAt }) => retryAt <= now || retryAt > now + RETRY_MOST_MS)
      .sort((a, b) => (a.local?.size ?? 0) - (b.local?.size ?? 0));
    let surprised = false;
    const attempt = async (
      record: SyncRecord,
      send: (key: string) => Promise<void>,
    ): Promise<CloudReason | null> => {
      try {
        await send(record.key);
        return null;
      } catch (error) {
        const reason = reasonOf(error);
        if (
          this.#stop.signal.aborted ||
          ["offline", "signed-out", "busy"].includes(reason)
        )
          throw error;
        const soon = ["changed", "taken", "missing"].includes(reason);
        surprised ||= soon;
        await this.#edit(record.key, (current) => {
          const tries = current.tries + 1;
          // Full isn't this file's fault: it is tried again with the next round.
          const wait =
            reason === "full" || (soon && tries === 1)
              ? 0
              : Math.min(RETRY_MOST_MS, RETRY_FIRST_MS * 2 ** (tries - 1));
          return {
            ...current,
            tries: reason === "full" ? current.tries : tries,
            retryAt: this.#now() + wait,
            problem: reason,
          };
        });
        return reason;
      }
    };
    for (const record of ready)
      if (record.trash) await attempt(record, (key) => this.#sendDelete(key));
    for (const record of ready)
      if (!record.trash && record.want)
        await attempt(record, (key) => this.#sendPlace(key));
    const going = ready.filter(
      (record) => toUpload(record) !== null && !this.#isHeld(record),
    );
    this.#going = {
      files: going.length,
      bytes: going.reduce((sum, record) => sum + record.local!.size, 0),
      before: 0,
    };
    for (const record of going) {
      // Off Wi-Fi since.
      if (this.#isHeld(record)) continue;
      const failed = await attempt(record, (key) =>
        this.#upload(record, (signal) =>
          record.cloud
            ? this.#sendEdit(key, signal)
            : this.#sendNew(key, signal),
        ),
      );
      if (failed === "full") {
        this.#full = true;
        break;
      }
      this.#going.before += record.local!.size;
    }
    if (this.#status.uploading) this.#set({ uploading: null });
    return surprised;
  }

  async #get(key: string): Promise<SyncRecord | undefined> {
    return (await this.#options.index.all()).find((item) => item.key === key);
  }

  async #sendDelete(key: string): Promise<void> {
    const { service } = this.#options;
    const signal = this.#stop.signal;
    const record = await this.#get(key);
    if (!record?.trash) return;
    let file = record.cloud;
    if (!file && record.token) {
      // Deleted while its upload was under way: it may have arrived. If another device has changed it since,
      // the change wins, and the file is one like any other in the cloud.
      const made = await service.created(record.token, signal);
      if (made && isOurs(record, made)) file = made;
    }
    if (file)
      try {
        await service.trash(file.id, file.rev, signal);
      } catch (error) {
        if (reasonOf(error) !== "missing") throw error;
      }
    await this.#edit(key, () => null);
  }

  /** Gives the cloud's file the place it has here, or the next free name when another file there has it. */
  async #sendPlace(key: string): Promise<void> {
    const { service, index } = this.#options;
    const target = await this.change(async () => {
      const all = await index.all();
      const record = all.find((item) => item.key === key);
      if (!record?.want || !record.cloud || record.trash) return null;
      const want = record.want;
      const free = uniqueName(want.name, this.#cloudNames(all, record, want));
      if (free === want.name) return { file: record.cloud, want };
      const next = { ...record, want: { ...want, name: free } };
      if (record.local && atPlace(record.local, want)) {
        next.local = await this.#renameHere(record.local, free);
        next.edited ||= !sameBytes(record.local, next.local);
        next.want = { path: next.local.path, name: next.local.name };
      }
      await index.write({ put: [next] });
      return { file: record.cloud, want: next.want };
    });
    if (!target) return;
    const file = atPlace(target.file, target.want)
      ? target.file
      : await service.relocate(target.file.id, target.want, this.#stop.signal);
    await this.#edit(key, (record) => ({
      ...record,
      // Only the place is news; new bytes are for the next pull to settle.
      cloud: record.cloud && {
        ...record.cloud,
        path: file.path,
        name: file.name,
      },
      // Moved again meanwhile: that one still has to be sent.
      want:
        record.want && atPlace(record.want, target.want) ? null : record.want,
      ...DONE,
    }));
  }

  /** The names other cloud files have, or are about to have, in a folder. */
  #cloudNames(
    records: readonly SyncRecord[],
    except: SyncRecord,
    place: Place,
  ): string[] {
    return records.flatMap((record) => {
      if (record.key === except.key || !record.cloud || record.trash) return [];
      return [record.cloud, record.want].flatMap((other) =>
        other && samePath(other.path, place.path) ? [other.name] : [],
      );
    });
  }

  async #sendNew(key: string, signal: AbortSignal): Promise<void> {
    const { local, service, index } = this.#options;
    const ready = await this.change(async () => {
      const all = await index.all();
      const record = all.find((item) => item.key === key);
      if (!record?.local || record.cloud || record.trash || record.kept)
        return null;
      const names = this.#cloudNames(all, record, record.local);
      const free = uniqueName(record.local.name, names);
      if (free === record.local.name) return record;
      const next = {
        ...record,
        local: await this.#renameHere(record.local, free),
      };
      await index.write({ put: [next] });
      return next;
    });
    if (!ready) return;
    const copy = ready.local!;
    const blob = await local.read(entryOf(copy));
    const { path, name, modified } = copy;
    const token =
      ready.token ??
      (await service.reserve(signal, { path, name, blob, modified }));
    // A repeat may find the first try's file, so what that one carried is kept.
    const sent = ready.sent ?? { size: copy.size, modified: copy.modified };
    await this.#edit(key, (record) => ({ ...record, token, sent }));
    // Deleted while the service was asked: it isn't sent, or the next look would bring it back everywhere.
    const still = await this.#get(key);
    if (!still || still.trash) return;
    const { file, existed } = await service
      .create(token, {
        path: copy.path,
        name: copy.name,
        blob,
        modified: copy.modified,
        session: ready.session,
        onSession: (session) =>
          this.#edit(key, (record) => ({ ...record, session })),
        onProgress: (bytes) => this.#progress(copy, bytes),
        signal,
      })
      .catch(async (error: unknown) => {
        // An earlier try had arrived, and the file was deleted there since: not sent again unasked, unless
        // it was edited here.
        if (reasonOf(error) === "missing")
          await this.#edit(key, (record) => ({
            ...record,
            ...DONE,
            kept: Boolean(record.local && sameBytes(sent, record.local)),
          }));
        throw error;
      });
    await this.change(async () => {
      const all = await index.all();
      let record = all.find((item) => item.key === key);
      if (!record) return;
      const put: SyncRecord[] = [];
      if (existed && record.local && !isOurs(record, file)) {
        // An earlier try had arrived, and another device has changed the file since.
        if (!(await this.#holds(record.local, file))) {
          const [cloudOnly, kept] = await this.#keepBoth(record);
          record = cloudOnly;
          put.push(kept);
        }
      } else if (record.local)
        record = {
          ...record,
          edited: !sameBytes(existed ? sent : copy, record.local),
        };
      const here = record.local;
      const moved = here && !atPlace(here, file);
      put.push({
        ...record,
        cloud: file,
        want: moved ? { path: here.path, name: here.name } : null,
        ...DONE,
      });
      await index.write({
        put,
        // It was heard of as someone else's when the answer to an earlier try got lost.
        drop: all
          .filter((item) => item.key !== key && item.cloud?.id === file.id)
          .map((item) => item.key),
      });
    });
  }

  async #sendEdit(key: string, signal: AbortSignal): Promise<void> {
    const { local, service } = this.#options;
    const record = await this.#get(key);
    if (!record?.cloud || !record.local || !record.edited || record.trash)
      return;
    // The cloud has newer bytes: the next look at the folder keeps both.
    if (record.behind) return;
    const copy = record.local;
    const blob = await local.read(entryOf(copy));
    const sent = { size: copy.size, modified: copy.modified };
    await this.#edit(key, (current) => ({ ...current, sent }));
    const file = await service.update(record.cloud.id, record.cloud.rev, {
      path: record.cloud.path,
      name: record.cloud.name,
      blob,
      modified: copy.modified,
      session: record.session,
      onSession: (session) =>
        this.#edit(key, (current) => ({ ...current, session })),
      onProgress: (bytes) => this.#progress(copy, bytes),
      signal,
    });
    await this.#edit(key, (current) => ({
      ...current,
      cloud: file,
      edited: Boolean(current.local) && !sameBytes(copy, current.local!),
      ...DONE,
    }));
  }

  /** Brings small files here without being asked. One that fails is left for the next round. */
  async #fetchSmall(): Promise<void> {
    for (const record of await this.#options.index.all()) {
      const { cloud, local } = record;
      if (!cloud || record.trash || cloud.size > AUTO_DOWNLOAD_BYTES) continue;
      if (local ? !record.behind : record.skip) continue;
      try {
        await this.download(record);
      } catch (error) {
        const reason = reasonOf(error);
        if (this.#stop.signal.aborted || reason !== "failed") {
          if (reason === "missing") continue;
          throw error;
        }
      }
    }
  }

  /**
   * The cloud's bytes of a file, kept here too when there is room. Asking twice at once downloads once.
   */
  download(record: SyncRecord): Promise<Blob> {
    const cloud = record.cloud;
    if (!cloud) return Promise.reject(new CloudError("missing"));
    const id = `${cloud.id}:${cloud.rev}`;
    const running = this.#downloads.get(id);
    if (running) return running;
    const work = this.#download(record.key, cloud).finally(() =>
      this.#downloads.delete(id),
    );
    this.#downloads.set(id, work);
    return work;
  }

  async #download(key: string, cloud: CloudFile): Promise<Blob> {
    const { local, service, index } = this.#options;
    const raw = await service.read(cloud, this.#stop.signal);
    if (raw.size !== cloud.size)
      throw new CloudError("failed", `${cloud.id} came back cut short`);
    const blob = new Blob([raw], { type: typeFor(cloud.name) });
    await this.change(async () => {
      if (this.#stop.signal.aborted) return;
      const record = (await index.all()).find((item) => item.key === key);
      if (!record || record.trash || record.cloud?.rev !== cloud.rev) return;
      if (record.local) {
        // Old bytes here, replaced only if they are still the ones the cloud had.
        if (!record.behind || record.edited) return;
        if (!(await this.#unchanged(record.local))) return;
        await local.remove(entryOf(record.local));
      }
      const place = record.local ?? shownPlace(record)!;
      let saved: FileEntry | null = null;
      try {
        saved = await local.save(place.path, place.name, blob);
      } catch (error) {
        // No room here: listed as in the cloud, and this time opened from memory.
        console.warn("My files couldn't keep a downloaded file", error);
      }
      await index.write({
        put: [
          {
            ...record,
            local: saved && copyOf(saved),
            behind: false,
            skip: !saved,
          },
        ],
      });
    });
    return blob;
  }
}

/** What a finished send clears. */
const DONE = {
  token: null,
  session: null,
  sent: null,
  tries: 0,
  retryAt: 0,
  problem: null,
} as const;
