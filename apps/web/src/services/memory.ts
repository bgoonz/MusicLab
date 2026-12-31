import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import { sentOrQueued } from "./queued-write";
import { setupKey, type SetupRepository } from "./setups";
import type { MemoryBackend, MemoryRecord } from "@practice-lab/protocol";

/**
 * Where lab.memory keeps tools' items (protocol/memory.ts has the rules every request follows).
 *
 * - Items (name and data): with the account in Firestore (users/{uid}/memory/{id}) when signed in,
 *   in IndexedDB for a guest. Moved into the account from the Library after signing in.
 * - Files: always in IndexedDB on this device, owned by whoever added them (the account takes a
 *   guest's files over when their items move). An item added on another device lists its file with
 *   `here: false`.
 */

/** An item as stored, with its owner. */
export interface StoredMemoryRecord extends MemoryRecord {
  ownerId: string;
}

export interface MemoryRepository {
  /** One tool's items. */
  listFor(tool: string): Promise<StoredMemoryRecord[]>;
  /** Every tool's items (Settings, moving into the account). */
  list(): Promise<StoredMemoryRecord[]>;
  get(id: string): Promise<StoredMemoryRecord | null>;
  save(record: MemoryRecord): Promise<StoredMemoryRecord>;
  remove(id: string): Promise<void>;
}

/** What Settings and a move need to know about a file, without reading its bytes. */
export interface MemoryFileInfo {
  id: string;
  ownerId: string;
  tool: string;
  size: number;
}

interface FileBytes {
  id: string;
  bytes: Uint8Array;
}

interface Schema extends DBSchema {
  items: {
    key: string;
    value: StoredMemoryRecord;
    indexes: { byOwner: string; byOwnerTool: [string, string] };
  };
  fileInfo: {
    key: string;
    value: MemoryFileInfo;
    indexes: { byOwner: string };
  };
  files: { key: string; value: FileBytes };
}

let database: Promise<IDBPDatabase<Schema>> | null = null;
function db() {
  database ??= openDB<Schema>("practice-lab-memory", 1, {
    upgrade(store) {
      const items = store.createObjectStore("items", { keyPath: "id" });
      items.createIndex("byOwner", "ownerId");
      items.createIndex("byOwnerTool", ["ownerId", "tool"]);
      store
        .createObjectStore("fileInfo", { keyPath: "id" })
        .createIndex("byOwner", "ownerId");
      store.createObjectStore("files", { keyPath: "id" });
    },
  });
  // Ask once that the browser keep this site's storage when space runs low (no prompt in most browsers).
  void navigator.storage?.persist?.().catch(() => false);
  return database;
}

/** A guest's items, on this device. */
export class DeviceMemoryRepository implements MemoryRepository {
  constructor(private readonly ownerId: string) {}

  async listFor(tool: string) {
    return (await db()).getAllFromIndex("items", "byOwnerTool", [
      this.ownerId,
      tool,
    ]);
  }

  async list() {
    return (await db()).getAllFromIndex("items", "byOwner", this.ownerId);
  }

  async get(id: string) {
    const record = await (await db()).get("items", id);
    return record && record.ownerId === this.ownerId ? record : null;
  }

  async save(record: MemoryRecord) {
    const saved: StoredMemoryRecord = { ...record, ownerId: this.ownerId };
    await (await db()).put("items", saved);
    return saved;
  }

  async remove(id: string) {
    if (await this.get(id)) await (await db()).delete("items", id);
  }
}

/** Files kept with items, on this device, for one owner (the guest or the signed-in account). */
export class MemoryFileStore {
  constructor(readonly ownerId: string) {}

  async read(id: string) {
    const database = await db();
    const info = await database.get("fileInfo", id);
    if (!info || info.ownerId !== this.ownerId) return null;
    return (await database.get("files", id))?.bytes ?? null;
  }

  async write(id: string, tool: string, bytes: Uint8Array) {
    const tx = (await db()).transaction(["fileInfo", "files"], "readwrite");
    const info = await tx.objectStore("fileInfo").get(id);
    if (info && info.ownerId !== this.ownerId)
      throw new Error("That file belongs to someone else on this device.");
    await tx.objectStore("files").put({ id, bytes });
    await tx
      .objectStore("fileInfo")
      .put({ id, ownerId: this.ownerId, tool, size: bytes.byteLength });
    await tx.done;
  }

  async remove(id: string) {
    const tx = (await db()).transaction(["fileInfo", "files"], "readwrite");
    const info = await tx.objectStore("fileInfo").get(id);
    if (info?.ownerId === this.ownerId) {
      await tx.objectStore("fileInfo").delete(id);
      await tx.objectStore("files").delete(id);
    }
    await tx.done;
  }

  /** This owner's files: sizes and tools, not bytes. */
  async list() {
    return (await db()).getAllFromIndex("fileInfo", "byOwner", this.ownerId);
  }

  /** Hand this owner's files to another (a guest's files to the account they signed in to). */
  async giveTo(ownerId: string, ids?: ReadonlySet<string>) {
    const tx = (await db()).transaction("fileInfo", "readwrite");
    for (const info of await tx.store.index("byOwner").getAll(this.ownerId)) {
      if (!ids || ids.has(info.id)) await tx.store.put({ ...info, ownerId });
    }
    await tx.done;
  }
}

/** Every file on this device, whoever added it, in bytes (the device-wide limit counts them all). */
async function allFileBytes() {
  return (await (await db()).getAll("fileInfo")).reduce(
    (total, info) => total + info.size,
    0,
  );
}

/**
 * A tool's requests run one after another and each has 10 seconds, so a write offline holds the next up only this
 * long; it is on the device at once.
 */
const MEMORY_WAIT_MS = 1_000;

/** The backend lab.memory requests run against for one person: their items and this device's files. */
export function memoryBackend(
  records: MemoryRepository,
  files: MemoryFileStore,
  synced: boolean,
): MemoryBackend {
  return {
    synced,
    list: (tool) => records.listFor(tool),
    get: (id) => records.get(id),
    put: async (record) => {
      await sentOrQueued(records.save(record), MEMORY_WAIT_MS);
    },
    remove: async (id) => {
      await sentOrQueued(records.remove(id), MEMORY_WAIT_MS);
    },
    readFile: (id) => files.read(id),
    writeFile: (id, tool, bytes) => files.write(id, tool, bytes),
    removeFile: (id) => files.remove(id),
    async filesHere(ids) {
      if (!ids.length) return new Set();
      const mine = new Set((await files.list()).map((info) => info.id));
      return new Set(ids.filter((id) => mine.has(id)));
    },
    async fileBytes(tool) {
      if (tool === undefined) return allFileBytes();
      return (await files.list())
        .filter((info) => info.tool === tool)
        .reduce((total, info) => total + info.size, 0);
    },
  };
}

/**
 * After signing in: copy the guest's items into the account, hand their files to the account, and
 * remove the items from the device. `renamed` maps guest tool ids that got new ids in the account.
 * Safe to run again after a failure. Returns how many items moved.
 */
export async function moveDeviceMemory(
  from: { records: MemoryRepository; files: MemoryFileStore },
  to: { records: MemoryRepository; files: MemoryFileStore },
  renamed: ReadonlyMap<string, string> = new Map(),
): Promise<number> {
  const records = await from.records.list();
  const withFiles = new Set<string>();
  for (const record of records) {
    const tool = renamed.get(record.tool) ?? record.tool;
    if (!(await to.records.get(record.id))) {
      const { ownerId: _owner, ...rest } = record;
      await to.records.save({ ...rest, tool });
    }
    if (record.file) withFiles.add(record.id);
  }
  // Files first go to the account, then the guest's items leave the device.
  await from.files.giveTo(to.files.ownerId, withFiles);
  // A moved file keeps the tool it was filed under; rename it with the tool.
  if (renamed.size) {
    const database = await db();
    for (const info of await database.getAllFromIndex(
      "fileInfo",
      "byOwner",
      to.files.ownerId,
    )) {
      const tool = renamed.get(info.tool);
      if (tool && withFiles.has(info.id))
        await database.put("fileInfo", { ...info, tool });
    }
  }
  for (const record of records) await from.records.remove(record.id);
  return records.length;
}

/**
 * Everything a tool saved, to clear when the tool is deleted for good: its progress (lab.save),
 * what it kept with lab.memory, files included, and its setups. Each part fails soft: the tool is already gone.
 * Deleting for good used to clear only the progress, so the tool's items stayed in the account and
 * its files kept counting toward the device's limit (bug hunt, 10 December).
 */
export function savedByTool({
  progress,
  memory,
  memoryFiles,
  setups,
}: {
  progress: { clear(toolId: string): Promise<void> };
  memory: MemoryRepository;
  memoryFiles: MemoryFileStore;
  setups: Pick<SetupRepository, "list" | "remove">;
}) {
  return {
    async clear(toolId: string) {
      await progress.clear(toolId).catch(() => {});
      await forgetToolMemory(memory, memoryFiles, toolId).catch(() => {});
      await forgetToolSetups(setups, progress, toolId).catch(() => {});
    },
  };
}

/** A tool's setups with their state: once it is gone nothing lists them. */
async function forgetToolSetups(
  setups: Pick<SetupRepository, "list" | "remove">,
  progress: { clear(toolId: string): Promise<void> },
  tool: string,
) {
  const kept = (await setups.list()).filter(
    (setup) => setup.tool.kind === "saved" && setup.tool.id === tool,
  );
  await sentOrQueued(Promise.all(kept.map(({ id }) => setups.remove(id))));
  for (const { id } of kept) await progress.clear(setupKey(id));
}

/** Remove every item and file a tool keeps (Settings, and deleting a tool for good). */
export async function forgetToolMemory(
  records: MemoryRepository,
  files: MemoryFileStore,
  tool: string,
) {
  const kept = await records.listFor(tool);
  await sentOrQueued(Promise.all(kept.map(({ id }) => records.remove(id))));
  for (const record of kept) if (record.file) await files.remove(record.id);
  // Files whose items were removed on another device.
  for (const info of await files.list())
    if (info.tool === tool) await files.remove(info.id);
}
