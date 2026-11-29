import { collection, deleteDoc, doc, getDoc, getDocs, setDoc, type Firestore } from "firebase/firestore";
import { openDB, type IDBPDatabase } from "idb";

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

export class IndexedDbRecords<T extends OwnedRecord> implements RecordRepository<T> {
  #db: Promise<IDBPDatabase>;

  constructor(private readonly ownerId: string, private readonly store: string, name = `practice-lab-${store}`) {
    this.#db = openDB(name, 1, {
      upgrade(db) {
        db.createObjectStore(store, { keyPath: "id" }).createIndex("byOwner", "ownerId");
      },
    });
  }

  async list() {
    return (await (await this.#db).getAllFromIndex(this.store, "byOwner", this.ownerId)) as T[];
  }

  async get(id: string) {
    const record = (await (await this.#db).get(this.store, id)) as T | undefined;
    return record && record.ownerId === this.ownerId ? record : null;
  }

  async save(record: T) {
    const saved = { ...record, ownerId: this.ownerId, updatedAt: Date.now() };
    await (await this.#db).put(this.store, saved);
    return saved;
  }

  async remove(id: string) {
    if (await this.get(id)) await (await this.#db).delete(this.store, id);
  }
}

export class FirestoreRecords<T extends OwnedRecord> implements RecordRepository<T> {
  constructor(private readonly db: Firestore, private readonly uid: string, private readonly name: string) {}

  #collection() {
    return collection(this.db, "users", this.uid, this.name);
  }

  async list() {
    return (await getDocs(this.#collection())).docs.map((d) => d.data() as T);
  }

  async get(id: string) {
    const snapshot = await getDoc(doc(this.#collection(), id));
    return snapshot.exists() ? (snapshot.data() as T) : null;
  }

  async save(record: T) {
    const saved = { ...record, ownerId: this.uid, updatedAt: Date.now() };
    await setDoc(doc(this.#collection(), record.id), saved);
    return saved;
  }

  async remove(id: string) {
    await deleteDoc(doc(this.#collection(), id));
  }
}

/** Copy every record from the device into the account, then remove it from the device. */
export async function moveRecords<T extends OwnedRecord>(from: RecordRepository<T>, to: RecordRepository<T>, rewrite: (record: T) => T = (r) => r) {
  const records = await from.list();
  for (const record of records) {
    await to.save(rewrite(record));
    await from.remove(record.id);
  }
  return records.length;
}
