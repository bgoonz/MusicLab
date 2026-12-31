import type { IDBPDatabase } from "idb";
import { keptDatabase } from "./kept-database";

/**
 * Simple owner-scoped document storage for routines and practice sessions: IndexedDB for the
 * guest, Firestore (users/{uid}/{collection}/{id}) when signed in.
 */
export interface OwnedRecord {
  id: string;
  ownerId: string;
  updatedAt: number;
}

export interface RecordRepository<T extends OwnedRecord> {
  list(): Promise<T[]>;
  get(id: string): Promise<T | null>;
  /** Create or replace; sets ownerId and updatedAt. */
  save(record: T): Promise<T>;
  remove(id: string): Promise<void>;
}

export interface EditableRecords<
  T extends OwnedRecord,
> extends RecordRepository<T> {
  /** Apply a change to the current record. A deleted record stays deleted, unless `fresh` is there to be saved instead. */
  update(id: string, change: (record: T) => T, fresh?: T): Promise<T>;
  /** Write these fields only. Of a field in `entries` (a map), only the entries named: the others stay as stored. */
  patch(
    id: string,
    fields: Partial<Omit<T, keyof OwnedRecord>>,
    entries?: MapEntries,
  ): Promise<void>;
  /**
   * Save a record nobody had when it was last looked for. One made elsewhere meanwhile isn't replaced: its lists
   * are added to, and of its maps only the entries named change.
   */
  add(record: T, entries: MapEntries): Promise<void>;
}

/** Entries of a record's maps: field, then key, then the new value. */
export type MapEntries = Record<string, Record<string, unknown>>;

type Fields = Record<string, unknown>;

/** The maps of `record` that `entries` changes, with those entries in them. */
const withEntries = (record: object, entries: MapEntries): Fields =>
  Object.fromEntries(
    Object.entries(entries).map(([field, changed]) => [
      field,
      { ...((record as Fields)[field] as Fields), ...changed },
    ]),
  );

export class IndexedDbRecords<
  T extends OwnedRecord,
> implements EditableRecords<T> {
  readonly #open: () => Promise<IDBPDatabase>;

  constructor(
    private readonly ownerId: string,
    private readonly store: string,
    name = `practice-lab-${store}`,
  ) {
    this.#open = keptDatabase(name, 1, {
      upgrade(db) {
        db.createObjectStore(store, { keyPath: "id" }).createIndex(
          "byOwner",
          "ownerId",
        );
      },
    });
  }

  get #db() {
    return this.#open();
  }

  async list() {
    return (await (
      await this.#db
    ).getAllFromIndex(this.store, "byOwner", this.ownerId)) as T[];
  }

  async get(id: string) {
    const record = (await (await this.#db).get(this.store, id)) as
      | T
      | undefined;
    return record && record.ownerId === this.ownerId ? record : null;
  }

  async save(record: T) {
    const saved = { ...record, ownerId: this.ownerId, updatedAt: Date.now() };
    await (await this.#db).put(this.store, saved);
    return saved;
  }

  async update(id: string, change: (record: T) => T, fresh?: T) {
    const tx = (await this.#db).transaction(this.store, "readwrite");
    const stored = (await tx.store.get(id)) as T | undefined;
    const current = stored?.ownerId === this.ownerId ? stored : undefined;
    if (!current && !fresh)
      throw new Error("This item is no longer available.");
    const saved = {
      ...(current ? change(current) : fresh!),
      id,
      ownerId: this.ownerId,
      updatedAt: Date.now(),
    };
    await tx.store.put(saved);
    await tx.done;
    return saved;
  }

  async patch(
    id: string,
    fields: Partial<Omit<T, keyof OwnedRecord>>,
    entries: MapEntries = {},
  ) {
    await this.update(id, (record) => ({
      ...record,
      ...fields,
      ...withEntries(record, entries),
    }));
  }

  async add(record: T, entries: MapEntries) {
    await this.update(
      record.id,
      (stored) => ({
        ...stored,
        ...Object.fromEntries(
          Object.entries(record).flatMap(([key, value]) =>
            Array.isArray(value)
              ? [[key, [...((stored as Fields)[key] as []), ...value]]]
              : [],
          ),
        ),
        ...withEntries(stored, entries),
      }),
      record,
    );
  }

  async remove(id: string) {
    if (await this.get(id)) await (await this.#db).delete(this.store, id);
  }
}

/**
 * Copy every record from the device into the account, then remove it from the device. One the account
 * already has (an earlier, interrupted move, or a backup imported as a guest) is kept as the account has it.
 */
export async function moveRecords<T extends OwnedRecord>(
  from: RecordRepository<T>,
  to: RecordRepository<T>,
  rewrite: (record: T) => T = (r) => r,
) {
  const records = await from.list();
  for (const record of records) {
    if (!(await to.get(record.id))) await to.save(rewrite(record));
    await from.remove(record.id);
  }
  return records.length;
}
