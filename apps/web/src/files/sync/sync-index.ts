import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { CloudFile, CloudReason, Place } from "./cloud-service";

/**
 * What this device knows about each synced file: its copy here, the file there, and what is still to be sent.
 * The queue is these records, not a list of jobs: a file in the folder with no record is an upload waiting,
 * so a save is never lost between the disk and the queue.
 */
export interface LocalCopy extends Place {
  size: number;
  modified: number;
}

export interface SyncRecord {
  key: string;
  /** The copy here, as last seen; null when the file is only in the cloud. */
  local: LocalCopy | null;
  /** The file there, as last heard; null until it is uploaded. */
  cloud: CloudFile | null;
  /** The copy here has bytes the cloud hasn't. */
  edited: boolean;
  /** The cloud has newer bytes than the copy here. */
  behind: boolean;
  /** Renamed or moved here: the place the cloud's file still has to get. */
  want: Place | null;
  /** Deleted here: the cloud's file still has to go in its trash. */
  trash: boolean;
  /** Gone from the cloud without a delete we act on: stays here and isn't uploaded again. */
  kept: boolean;
  /** Its copy was taken out of the folder outside Practice Lab: listed, but downloaded only when opened. */
  skip: boolean;
  /** For an upload that has started: what makes a repeat land on the same file, and where it got to. */
  token: string | null;
  session: string | null;
  /** The bytes that upload carries: tells our own lost answer from another device's newer version. */
  sent: { size: number; modified: number } | null;
  tries: number;
  /** Not before this time, in milliseconds. */
  retryAt: number;
  problem: CloudReason | null;
}

export function newRecord(
  parts: Partial<Pick<SyncRecord, "local" | "cloud">>,
): SyncRecord {
  return {
    key: crypto.randomUUID(),
    local: null,
    cloud: null,
    edited: false,
    behind: false,
    want: null,
    trash: false,
    kept: false,
    skip: false,
    token: null,
    session: null,
    sent: null,
    tries: 0,
    retryAt: 0,
    problem: null,
    ...parts,
  };
}

/** One connection's records. Callers change them only inside the engine's change lock. */
export interface SyncIndex {
  all(): Promise<SyncRecord[]>;
  /** Writes and deletes records and moves the cursor, all or nothing. */
  write(change: {
    put?: readonly SyncRecord[];
    drop?: readonly string[];
    cursor?: string | null;
  }): Promise<void>;
  cursor(): Promise<string | null>;
  /** The musician said yes to syncing this device. Lost with the index, so they are asked again then. */
  agreed(): Promise<boolean>;
  agree(): Promise<void>;
  /**
   * Signed out or disconnected: forgets the names of files that aren't on this device and keeps which file here
   * is which there. Without that, signing in again would upload files deleted or renamed elsewhere meanwhile.
   */
  rest(): Promise<void>;
  /** Forgets this connection (the account was deleted). The files stay. */
  clear(): Promise<void>;
}

interface Schema extends DBSchema {
  records: {
    key: [string, string];
    value: SyncRecord & { connection: string };
    indexes: { byConnection: string };
  };
  meta: { key: string; value: string };
}

/**
 * The index in IndexedDB. `connection` names one Practice Lab account with one cloud account, as an opaque id
 * (never an email address: it stays after sign-out).
 */
export class DeviceIndex implements SyncIndex {
  #database: Promise<IDBPDatabase<Schema>> | null = null;

  constructor(
    private readonly connection: string,
    private readonly name = "practice-lab-files-sync",
  ) {}

  #db() {
    this.#database ??= openDB<Schema>(this.name, 1, {
      upgrade(database) {
        database
          .createObjectStore("records", { keyPath: ["connection", "key"] })
          .createIndex("byConnection", "connection");
        database.createObjectStore("meta");
      },
    }).catch((error: unknown) => {
      this.#database = null;
      throw error;
    });
    return this.#database;
  }

  /** The places on this device with records of this connection: `open-cloud-store.ts` names them. */
  static async placesOf(connection: string): Promise<string[]> {
    const db = await new DeviceIndex(connection).#db();
    const from = `${connection}:`;
    const places = new Set<string>();
    const add = (name: string) => {
      if (name.startsWith(from)) places.add(name.slice(from.length));
    };
    const inside = IDBKeyRange.bound([from], [`${from}\uffff`]);
    for (const [name] of await db.getAllKeys("records", inside)) add(name);
    for (const key of await db.getAllKeys("meta"))
      add(key.replace(/^(cursor|agreed):/, ""));
    return [...places];
  }

  get #cursorKey() {
    return `cursor:${this.connection}`;
  }

  get #agreedKey() {
    return `agreed:${this.connection}`;
  }

  async all(): Promise<SyncRecord[]> {
    const rows = await (
      await this.#db()
    ).getAllFromIndex("records", "byConnection", this.connection);
    return rows.map(({ connection: _connection, ...record }) => record);
  }

  async write(change: Parameters<SyncIndex["write"]>[0]): Promise<void> {
    const tx = (await this.#db()).transaction(["records", "meta"], "readwrite");
    const records = tx.objectStore("records");
    const meta = tx.objectStore("meta");
    const work: Promise<unknown>[] = [];
    for (const key of change.drop ?? [])
      work.push(records.delete([this.connection, key]));
    for (const record of change.put ?? [])
      work.push(records.put({ ...record, connection: this.connection }));
    if (change.cursor === null) work.push(meta.delete(this.#cursorKey));
    else if (change.cursor !== undefined)
      work.push(meta.put(change.cursor, this.#cursorKey));
    await Promise.all([...work, tx.done]);
  }

  async cursor(): Promise<string | null> {
    return (await (await this.#db()).get("meta", this.#cursorKey)) ?? null;
  }

  async agreed(): Promise<boolean> {
    return (await (await this.#db()).get("meta", this.#agreedKey)) === "yes";
  }

  async agree(): Promise<void> {
    await (await this.#db()).put("meta", "yes", this.#agreedKey);
  }

  async rest(): Promise<void> {
    const drop = (await this.all())
      .filter((record) => !record.local && !record.trash)
      .map((record) => record.key);
    // From the start next time: a full list finds the forgotten ones again.
    await this.write({ drop, cursor: null });
  }

  async clear(): Promise<void> {
    const drop = (await this.all()).map((record) => record.key);
    await this.write({ drop, cursor: null });
    await (await this.#db()).delete("meta", this.#agreedKey);
  }
}
