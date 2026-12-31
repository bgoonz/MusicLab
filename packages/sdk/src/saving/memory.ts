import {
  withRetry,
  MEMORY_LIMITS,
  MemoryNameSchema,
  MemoryShelfSchema,
  type MemoryItem,
  type MemoryItemWithData,
  type MemoryUsage,
  type RequestMethod,
} from "@practice-lab/protocol";

export type {
  MemoryItem,
  MemoryItemWithData,
  MemoryUsage,
} from "@practice-lab/protocol";

/** A file to keep with an item: a File or Blob (an <input type="file"> pick), bytes, or text. */
export type MemoryFile = Blob | ArrayBuffer | Uint8Array | string;

export interface MemoryAdd<T = unknown> {
  name: string;
  /** Anything JSON, up to 100 KB. */
  data?: T;
  file?: MemoryFile;
  /** The file's name and type when `file` isn't a File (default: the item's name, no type). */
  fileName?: string;
  fileType?: string;
}

export interface MemoryChange<T = unknown> {
  name?: string;
  data?: T;
  /** A new file, or null to take the file away. */
  file?: MemoryFile | null;
  fileName?: string;
  fileType?: string;
}

type ItemRef = string | { id: string };
type Request = (method: RequestMethod, params?: unknown) => Promise<unknown>;

const idOf = (ref: ItemRef) => (typeof ref === "string" ? ref : ref?.id);

/** Turn what the tool gave into { name, type, bytes } for the app. */
async function fileIn(file: MemoryFile, name: string, type?: string) {
  if (typeof Blob !== "undefined" && file instanceof Blob) {
    const fileName = (file as File).name || name;
    return {
      name: fileName,
      type: type ?? file.type ?? "",
      bytes: new Uint8Array(await file.arrayBuffer()),
    };
  }
  if (typeof file === "string")
    return {
      name,
      type: type ?? "text/plain",
      bytes: new TextEncoder().encode(file),
    };
  if (file instanceof ArrayBuffer)
    return { name, type: type ?? "", bytes: new Uint8Array(file.slice(0)) };
  if (file instanceof Uint8Array)
    return { name, type: type ?? "", bytes: file.slice() };
  throw new TypeError(
    "lab.memory: a file is a File, Blob, ArrayBuffer, Uint8Array or text.",
  );
}

function checkFileSize(bytes: Uint8Array) {
  if (bytes.byteLength > MEMORY_LIMITS.fileBytes) {
    throw new RangeError(
      `lab.memory: the file is ${Math.round(bytes.byteLength / 100_000) / 10} MB; the limit is ${MEMORY_LIMITS.fileBytes / 1_000_000} MB`,
    );
  }
}

function checkData(data: unknown) {
  if (data === undefined) return;
  let size: number;
  try {
    const json = JSON.stringify(data);
    size =
      json === undefined ? Infinity : new TextEncoder().encode(json).length;
  } catch {
    size = Infinity;
  }
  if (size === Infinity)
    throw new TypeError("lab.memory: data must be JSON-serializable");
  if (size > MEMORY_LIMITS.dataBytes)
    throw new RangeError(
      `lab.memory: data is ${size} bytes; the limit is ${MEMORY_LIMITS.dataBytes}`,
    );
}

export interface Shelf<T = unknown> {
  /** The shelf's name. */
  readonly name: string;
  /** Its items, most recently changed first, without their data. */
  list(): Promise<MemoryItem[]>;
  /** One item with its data, or null if it's gone. */
  get(item: ItemRef): Promise<(MemoryItemWithData & { data: T }) | null>;
  /** Keep a new item. Resolves to it (with its id). */
  add(item: MemoryAdd<T>): Promise<MemoryItem>;
  /** Change an item's name, data or file. */
  update(item: ItemRef, change: MemoryChange<T>): Promise<MemoryItem>;
  /** Keep `data` under `name`: updates the item with that name, or adds one. */
  put(name: string, data: T, file?: MemoryFile): Promise<MemoryItem>;
  /** Forget an item and its file. Resolves to whether it was there. */
  remove(item: ItemRef): Promise<boolean>;
  /** The item's file (a File, with its name and type), or null when it has none or it was added on another device. */
  file(item: ItemRef): Promise<File | null>;
  /** Forget every item on the shelf. Resolves to how many there were. */
  clear(): Promise<number>;
  /** Called after this tool adds, changes or removes items on the shelf. Returns a function that stops it. */
  onChange(listener: (items: MemoryItem[]) => void): () => void;
}

export interface Memory {
  /** The named list of items ("riffs", "scores"). Lower-case letters, digits and dashes; default "items". */
  <T = unknown>(shelf?: string): Shelf<T>;
  /** How much this tool keeps, its limits, and whether items follow the musician's account. */
  usage(): Promise<MemoryUsage>;
  readonly limits: typeof MEMORY_LIMITS;
}

/**
 * The app answers at most a few requests a second. Keeping things should never fail for that, so a
 * memory request turned away as "Too many requests" waits a moment and goes again (up to ~2 s).
 * <lab-sheet> starts MIDI the same way: opening a score has just used most of that second. So do the
 * looper's requests that open the microphone (looper.ts).
 */
export function askWithRetry<T>(send: () => Promise<T>): Promise<T> {
  return withRetry("busy", send, { temporary: isBusy });
}

/** The app turned a request away because the tool asked too often. */
export const isBusy = (error: unknown) =>
  error instanceof Error && /^Too many requests/.test(error.message);

/**
 * lab.memory: named shelves of items kept between visits. The app decides where: with the
 * musician's account when they're signed in, on this device otherwise; files stay on this device.
 */
export function createMemory(request: Request): Memory {
  const listeners = new Map<string, Set<(items: MemoryItem[]) => void>>();
  const shelves = new Map<string, Shelf>();

  const shelfOf = <T>(name = "items"): Shelf<T> => {
    const parsed = MemoryShelfSchema.safeParse(name);
    if (!parsed.success)
      throw new TypeError(
        `lab.memory("${name}"): ${parsed.error.issues[0]?.message ?? "bad shelf name"}`,
      );
    const known = shelves.get(name);
    if (known) return known as Shelf<T>;
    const ask = (params: Record<string, unknown>) =>
      askWithRetry(() => request("memory", { shelf: name, ...params }));
    const list = () => ask({ action: "list" }) as Promise<MemoryItem[]>;
    let putting: Promise<unknown> = Promise.resolve();
    const changed = async () => {
      const waiting = listeners.get(name);
      if (!waiting?.size) return;
      const items = await list().catch(() => null);
      if (items) for (const listener of waiting) listener(items);
    };
    const named = (value: string) => {
      const parsedName = MemoryNameSchema.safeParse(value);
      if (!parsedName.success)
        throw new TypeError(
          `lab.memory: ${parsedName.error.issues[0]?.message ?? "bad name"}`,
        );
      return parsedName.data;
    };
    const shelf: Shelf<T> = {
      name,
      list,
      async get(item) {
        return (await ask({ action: "get", id: idOf(item) })) as
          | (MemoryItemWithData & { data: T })
          | null;
      },
      async add(item) {
        if (!item || typeof item !== "object")
          throw new TypeError("lab.memory: add({ name, data, file })");
        const itemName = named(item.name);
        checkData(item.data);
        const file =
          item.file === undefined
            ? undefined
            : await fileIn(item.file, item.fileName ?? itemName, item.fileType);
        if (file) checkFileSize(file.bytes);
        const added = (await ask({
          action: "add",
          name: itemName,
          data: item.data ?? null,
          ...(file ? { file } : {}),
        })) as MemoryItem;
        void changed();
        return added;
      },
      async update(item, change) {
        const name = change.name === undefined ? undefined : named(change.name);
        checkData(change.data);
        const file =
          change.file === undefined || change.file === null
            ? change.file
            : await fileIn(
                change.file,
                change.fileName ?? name ?? "file",
                change.fileType,
              );
        if (file) checkFileSize(file.bytes);
        const updated = (await ask({
          action: "update",
          id: idOf(item),
          ...(name === undefined ? {} : { name }),
          ...(change.data === undefined ? {} : { data: change.data }),
          ...(file === undefined ? {} : { file }),
        })) as MemoryItem;
        void changed();
        return updated;
      },
      put(itemName, data, file) {
        const putNow = async () => {
          const existing = (await list()).find(
            (item) => item.name === itemName.trim(),
          );
          return existing
            ? shelf.update(existing, {
                data,
                ...(file === undefined ? {} : { file }),
              })
            : shelf.add({
                name: itemName,
                data,
                ...(file === undefined ? {} : { file }),
              });
        };
        // One after another: two at once would both find the name missing, and add it twice.
        const result = putting.then(putNow);
        putting = result.catch(() => undefined);
        return result;
      },
      async remove(item) {
        const removed = (await ask({
          action: "remove",
          id: idOf(item),
        })) as boolean;
        if (removed) void changed();
        return removed;
      },
      async file(item) {
        const found = (await ask({ action: "file", id: idOf(item) })) as {
          name: string;
          type: string;
          bytes: Uint8Array;
        } | null;
        if (!found) return null;
        return new File([found.bytes as BlobPart], found.name, {
          type: found.type,
        });
      },
      async clear() {
        const count = (await ask({ action: "clear" })) as number;
        void changed();
        return count;
      },
      onChange(listener) {
        let set = listeners.get(name);
        if (!set) listeners.set(name, (set = new Set()));
        set.add(listener);
        return () => set!.delete(listener);
      },
    };
    shelves.set(name, shelf as Shelf);
    return shelf;
  };

  return Object.assign(shelfOf, {
    usage: () =>
      askWithRetry(() =>
        request("memory", { action: "usage" }),
      ) as Promise<MemoryUsage>,
    limits: MEMORY_LIMITS,
  }) as Memory;
}
