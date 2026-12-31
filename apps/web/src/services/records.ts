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
  /** Apply a change to the current record. A deleted record stays deleted. */
  update(id: string, change: (record: T) => T): Promise<T>;
  patch(id: string, fields: Partial<Omit<T, keyof OwnedRecord>>): Promise<void>;
}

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

  async update(id: string, change: (record: T) => T) {
    const tx = (await this.#db).transaction(this.store, "readwrite");
    const current = (await tx.store.get(id)) as T | undefined;
    if (!current || current.ownerId !== this.ownerId)
      throw new Error("This item is no longer available.");
    const saved = {
      ...change(current),
      id,
      ownerId: this.ownerId,
      updatedAt: Date.now(),
    };
    await tx.store.put(saved);
    await tx.done;
    return saved;
  }

  async patch(id: string, fields: Partial<Omit<T, keyof OwnedRecord>>) {
    await this.update(id, (record) => ({ ...record, ...fields }));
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
