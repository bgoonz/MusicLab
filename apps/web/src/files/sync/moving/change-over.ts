import type { FileEntry, FileStore } from "../../store";
import { sameBytes } from "../../store";
import {
  atPlace,
  everyChange,
  placeKey,
  safePlace,
  type CloudFile,
  type CloudService,
  type Place,
} from "../clouds/cloud-service";
import type { FolderOwner } from "../folder-owner";
import type { CheckedCopy } from "./move-records";
import { CHANGE, RUN, WIFI_ONLY_BYTES } from "../sync-engine";
import {
  newRecord,
  type LocalCopy,
  type SyncIndex,
  type SyncRecord,
} from "../sync-index";
import type { Locks } from "../sync-locks";

/**
 * The musician uses the other service from now on (docs/plans/product/move-between-clouds.md#use-dropbox-from-now-on). The files
 * on this device stay where they are; only what is known of them changes: which file at the new service each one is. So
 * nothing is asked about, sent or downloaded twice, and what hadn't gone up yet goes to the new one. What must stay true:
 *
 * - No file here is written, moved or deleted by this. The sync does that afterwards, by its own rules.
 * - A copy counts as the same file only by its bytes. When that can't be told, both stay.
 * - Cut off anywhere it is simply done again: the folder belongs to the old connection until its last step.
 */

/** How long it waits for a round, or a save, in another tab. */
const WAIT_MS = 10_000;

export interface ChangeOverOptions {
  local: FileStore;
  owner: FolderOwner;
  locks: Locks;
  from: {
    id: string;
    index: SyncIndex;
    /** Only for its checksum: it may be disconnected by now. */
    hash: CloudService["hash"];
  };
  to: { id: string; index: SyncIndex; service: CloudService };
  /** When the new one was chosen, in milliseconds. */
  chosenAt: number;
  /** The copies this device made, by their original's id: they save reading the files again. */
  copies: ReadonlyMap<string, CheckedCopy>;
  signal: AbortSignal;
  /** The new service has answered, so it goes on: the old one's rounds have to stop. */
  ready(): void;
}

const copyOf = ({ path, name, size, modified }: FileEntry): LocalCopy => ({
  path: [...path],
  name,
  size,
  modified,
});
const placeOf = ({ path, name }: Place): Place => ({ path: [...path], name });
const versionKey = (file: FileEntry) =>
  `${placeKey(file)}\n${file.size}\n${file.modified}`;

/** Throws a CloudError when the new service can't be read, and a LockTimeout when another tab is busy. */
export async function changeOver(options: ChangeOverOptions): Promise<void> {
  const { local, owner, locks, from, to, signal } = options;
  const { latest } = await everyChange(to.service, null, signal);
  const there = [...latest.values()].flatMap((change) =>
    change.type === "file" ? [change.file] : [],
  );
  options.ready();

  const work = new Matching(options, there);
  // What takes long comes first, while saving goes on as usual.
  await work.prove(await from.index.all(), await local.all());

  await locks.hold(
    RUN,
    () =>
      locks.hold(
        CHANGE,
        async () => {
          // Another tab did it meanwhile.
          if ((await owner.read()) !== from.id) return;
          const put = await work.match(
            await from.index.all(),
            await local.all(),
          );
          const drop = (await to.index.all()).map(({ key }) => key);
          await to.index.write({ drop, put, cursor: null });
          await to.index.agree();
          await owner.write(to.id);
          await from.index.clear();
        },
        WAIT_MS,
      ),
    WAIT_MS,
  );
}

class Matching {
  readonly #options: ChangeOverOptions;
  readonly #there: readonly CloudFile[];
  readonly #byId: ReadonlyMap<string, CloudFile>;
  readonly #byPlace = new Map<string, CloudFile>();
  /** The checksum the new service has for a file here; null when it can't be read. */
  readonly #sums = new Map<string, string | null>();
  /** Old records whose version the new service surely has, with the file there. */
  readonly #proven = new Map<string, CloudFile>();
  readonly #claimed = new Set<string>();

  constructor(options: ChangeOverOptions, there: readonly CloudFile[]) {
    this.#options = options;
    this.#there = there;
    this.#byId = new Map(there.map((file) => [file.id, file]));
    // The lowest id first, as the sync does when two have one name.
    for (const file of there.toSorted((a, b) => (a.id < b.id ? -1 : 1)))
      if (!this.#byPlace.has(placeKey(file)))
        this.#byPlace.set(placeKey(file), file);
  }

  /** The copy this device made of the version in this record. */
  #copy({ cloud }: SyncRecord): CheckedCopy | null {
    const copy = cloud && this.#options.copies.get(cloud.id);
    return copy && copy.of === cloud!.rev ? copy : null;
  }

  /** The file there that stands for this record's, whatever it holds now. */
  #counterpart(record: SyncRecord): CloudFile | null {
    const copy = record.cloud && this.#options.copies.get(record.cloud.id);
    const file =
      (copy && this.#byId.get(copy.id)) ??
      (record.cloud && this.#byPlace.get(placeKey(safePlace(record.cloud))));
    return file && !this.#claimed.has(file.id) ? file : null;
  }

  async #sum(record: SyncRecord | null, file: FileEntry) {
    const copy = record && isInStep(record, file) && this.#copy(record);
    if (copy && !record.behind) return copy.hash;
    const key = versionKey(file);
    let sum = this.#sums.get(key);
    if (sum === undefined) {
      const { local, to } = this.#options;
      sum = await local
        .read(file)
        .then((bytes) => to.service.hash(bytes))
        .catch(() => null);
      this.#sums.set(key, sum);
    }
    return sum;
  }

  /** Reads what has to be read, here and there. */
  async prove(records: readonly SyncRecord[], files: readonly FileEntry[]) {
    const here = new Map(files.map((file) => [placeKey(file), file]));
    for (const record of records) {
      const file = record.local && here.get(placeKey(record.local));
      const sum = file ? await this.#sum(record, file) : null;
      // An edit or a delete that the old service never heard of may be of this very version.
      const waits =
        record.cloud &&
        (record.trash ||
          (file &&
            !isInStep(record, file) &&
            !this.#there.some(({ hash }) => hash !== null && hash === sum)));
      if (waits) await this.#proveOne(record);
    }
  }

  async #proveOne(record: SyncRecord) {
    const { from, to, signal } = this.#options;
    const file = this.#counterpart(record);
    const { size, hash } = record.cloud!;
    if (!file || file.size !== size || hash === null) return;
    const copy = this.#copy(record);
    if (copy) {
      if (file.id === copy.id && file.hash === copy.hash)
        this.#proven.set(record.key, file);
      return;
    }
    // Not worth so much data: then both stay, or the file does.
    if (size > WIFI_ONLY_BYTES) return;
    try {
      const bytes = await to.service.read(file, signal);
      if (bytes.size === size && (await from.hash(bytes)) === hash)
        this.#proven.set(record.key, file);
    } catch (error) {
      if (signal.aborted) throw error;
      console.warn("My files couldn't compare a file", error);
    }
  }

  /** The records for the new service. A file here without one is new to the sync, which sends it. */
  async match(
    records: readonly SyncRecord[],
    files: readonly FileEntry[],
  ): Promise<SyncRecord[]> {
    const here = new Map(files.map((file) => [placeKey(file), file]));
    const put: SyncRecord[] = [];
    const add = (
      parts: Partial<SyncRecord> & Pick<SyncRecord, "local" | "cloud">,
    ) => {
      if (parts.cloud) this.#claimed.add(parts.cloud.id);
      put.push({ ...newRecord({}), ...parts });
    };

    // By their bytes: first those that are where they should be, then what got another name or folder there.
    const open = new Map<SyncRecord, FileEntry>();
    for (const record of records) {
      const file = record.local && here.get(placeKey(record.local));
      if (file && !record.trash) open.set(record, file);
    }
    for (const anywhere of [false, true])
      for (const [record, file] of [...open]) {
        const same = await this.#same(record, file, anywhere);
        if (!same) continue;
        const local = copyOf(file);
        const moved = record.want !== null && !atPlace(same, local);
        add({ local, cloud: same, want: moved ? placeOf(local) : null });
        open.delete(record);
      }

    for (const [record, file] of open) {
      const local = copyOf(file);
      const { cloud } = record;
      const want = record.want && placeOf(local);
      if (!cloud) {
        const kept = record.kept && sameBytes(record.local!, file);
        add({ local, cloud: null, kept });
      } else if (!isInStep(record, file)) {
        const base = this.#proven.get(record.key);
        // Else it goes up as a file of its own, and both stay. So does an edit of an older version.
        if (base && !record.behind && !this.#claimed.has(base.id))
          add({ local, cloud: base, edited: true, want });
        else add({ local, cloud: null });
      } else {
        const older = this.#older(record);
        const newer = older ? null : this.#newer(record);
        if (older) add({ local, cloud: older, edited: true, want });
        else if (newer) add({ local, cloud: newer, behind: true, want });
        // Saved to the old one after the move, on a page that hadn't heard: that one goes along.
        else if (!record.behind && cloud.modified >= this.#options.chosenAt)
          add({ local, cloud: null });
        // Deleted there since, or it couldn't be copied. It stays here, and isn't sent unasked.
        else add({ local, cloud: null, kept: true });
      }
    }

    for (const record of records) {
      if (record.local && !record.trash) continue;
      if (record.trash) {
        const file = this.#proven.get(record.key);
        if (file && !this.#claimed.has(file.id))
          add({ local: null, cloud: file, trash: true });
      } else if (record.want || record.skip) {
        const file = this.#counterpart(record);
        const { want, skip, cloud } = record;
        if (file && file.size === cloud!.size)
          add({
            local: null,
            cloud: file,
            want: want && !atPlace(file, want) ? want : null,
            skip,
          });
      }
    }
    return put;
  }

  /** A file there with the bytes of this one here. */
  async #same(
    record: SyncRecord,
    file: FileEntry,
    anywhere: boolean,
  ): Promise<CloudFile | null> {
    // One that never went up is new: only the very same place tells that it is there already.
    if (anywhere && !record.cloud) return null;
    const sum = await this.#sum(record, file);
    if (sum === null) return null;
    const fits = (one: CloudFile | null | undefined) =>
      one && one.hash === sum && !this.#claimed.has(one.id) ? one : null;
    if (!anywhere)
      return (
        fits(this.#counterpart(record)) ??
        fits(this.#byPlace.get(placeKey(file))) ??
        fits(this.#byPlace.get(placeKey(safePlace(file))))
      );
    return this.#there.find((one) => fits(one)) ?? null;
  }

  /** The copy this device made, still as it was made, when the file here was edited since: the edit is its next version. */
  #older(record: SyncRecord): CloudFile | null {
    const copy = this.#options.copies.get(record.cloud!.id);
    const file = copy && this.#byId.get(copy.id);
    if (!file || record.behind || this.#claimed.has(file.id)) return null;
    const edited =
      copy.of !== record.cloud!.rev &&
      file.hash === copy.hash &&
      // Dropbox keeps whole seconds.
      record.cloud!.modified - file.modified >= 1_000;
    return edited ? file : null;
  }

  /** The file there, when it has a newer version than the copy here. */
  #newer(record: SyncRecord): CloudFile | null {
    const file = this.#counterpart(record);
    if (!file) return null;
    if (this.#options.copies.get(record.cloud!.id)?.id === file.id) return file;
    // Dropbox keeps whole seconds.
    const later = file.modified - record.cloud!.modified;
    return later >= 1_000 || (record.behind && later > -1_000) ? file : null;
  }
}

/** The copy here is one the old service has, or had: nothing in it is only here. */
function isInStep(record: SyncRecord, file: FileEntry): boolean {
  return (
    record.cloud !== null && !record.edited && sameBytes(record.local!, file)
  );
}
