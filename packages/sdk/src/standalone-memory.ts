import {
  createMemoryBackendInPage,
  type MemoryBackend,
  type MemoryRecord,
} from "@practice-lab/protocol";

/**
 * lab.memory in a downloaded tool file: items and files in this browser's IndexedDB for the page's
 * origin, as the app keeps a guest's. Falls back to the page's memory where IndexedDB is missing
 * (some file:// pages), so the tool still works for the visit.
 */
export function createStandaloneMemory(): MemoryBackend {
  if (typeof indexedDB === "undefined") return createMemoryBackendInPage();
  let opened: Promise<IDBDatabase> | null = null;
  const open = () =>
    (opened ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("practice-lab-tool-memory", 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        db.createObjectStore("items", { keyPath: "id" }).createIndex(
          "byTool",
          "tool",
        );
        db.createObjectStore("files", { keyPath: "id" }).createIndex(
          "byTool",
          "tool",
        );
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => {
        // Forget the failure, so the next call tries again instead of failing for the whole visit.
        opened = null;
        reject(
          request.error ?? new Error("Couldn't open this browser's storage."),
        );
      };
    }));
  const run = async <T>(
    store: "items" | "files",
    mode: IDBTransactionMode,
    work: (store: IDBObjectStore) => IDBRequest<T>,
  ) => {
    const db = await open();
    return new Promise<T>((resolve, reject) => {
      const tx = db.transaction(store, mode);
      const request = work(tx.objectStore(store));
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = () => reject(tx.error ?? new Error("Storage failed."));
      // A full disk aborts the transaction with no error event: without this the call never settles.
      tx.onabort = () => reject(tx.error ?? new Error("Storage failed."));
    });
  };
  type FileRow = { id: string; tool: string; bytes: Uint8Array };
  const files = (tool?: string) =>
    run<FileRow[]>(
      "files",
      "readonly",
      (store) =>
        (tool === undefined
          ? store.getAll()
          : store.index("byTool").getAll(tool)) as IDBRequest<FileRow[]>,
    );
  return {
    synced: false,
    list: (tool) =>
      run<MemoryRecord[]>(
        "items",
        "readonly",
        (store) =>
          store.index("byTool").getAll(tool) as IDBRequest<MemoryRecord[]>,
      ),
    get: async (id) =>
      (await run<MemoryRecord | undefined>(
        "items",
        "readonly",
        (store) => store.get(id) as IDBRequest<MemoryRecord | undefined>,
      )) ?? null,
    put: async (record) => {
      await run("items", "readwrite", (store) => store.put(record));
    },
    remove: async (id) => {
      await run("items", "readwrite", (store) => store.delete(id));
    },
    readFile: async (id) =>
      (
        await run<FileRow | undefined>(
          "files",
          "readonly",
          (store) => store.get(id) as IDBRequest<FileRow | undefined>,
        )
      )?.bytes ?? null,
    writeFile: async (id, tool, bytes) => {
      await run("files", "readwrite", (store) =>
        store.put({ id, tool, bytes }),
      );
    },
    removeFile: async (id) => {
      await run("files", "readwrite", (store) => store.delete(id));
    },
    filesHere: async (ids) => {
      const keys = new Set(
        await run<IDBValidKey[]>("files", "readonly", (store) =>
          store.getAllKeys(),
        ),
      );
      return new Set(ids.filter((id) => keys.has(id)));
    },
    fileBytes: async (tool) =>
      (await files(tool)).reduce(
        (total, row) => total + row.bytes.byteLength,
        0,
      ),
  };
}
