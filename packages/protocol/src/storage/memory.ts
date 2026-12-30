import "../zod-config";
import { z } from "zod";

/**
 * lab.memory: things a tool keeps for the musician between visits, one named list ("shelf") at a
 * time: saved riffs, scores they opened, session logs. Each item has a name, the tool's own data
 * (JSON) and, optionally, one file (bytes).
 *
 * Where it lives is the app's choice, never the tool's: signed in, the names and data go with the
 * account (Firestore) and so reach every device; as a guest they stay on this device. Files stay on
 * the device they were added on (IndexedDB) in both cases. A tool reaches only its own items: the
 * host files them under the tool's storage key (its id, or "community:<published id>"), which the
 * tool can't choose.
 *
 * The rules (limits, what a request may contain, how a request changes what's kept) are here, in
 * one handler, so the app and a downloaded tool file behave the same; each supplies a MemoryBackend.
 */

export const MEMORY_LIMITS = {
  /** One item's data, as JSON. */
  dataBytes: 100_000,
  /** An item's name. */
  nameChars: 120,
  /** One item's file. */
  fileBytes: 10_000_000,
  /** Items a tool may keep, across its shelves. */
  itemsPerTool: 200,
  /** All of a tool's item data together, as JSON. */
  dataBytesPerTool: 5_000_000,
  /** All of a tool's files on this device together. */
  fileBytesPerTool: 50_000_000,
  /** Every tool's files on this device together. */
  fileBytesPerDevice: 500_000_000,
} as const;

/** Bytes of a value as JSON (Infinity when it can't be encoded). */
function jsonBytes(value: unknown): number {
  try {
    const encoded = JSON.stringify(value);
    return encoded === undefined
      ? Infinity
      : new TextEncoder().encode(encoded).length;
  } catch {
    return Infinity;
  }
}

/** A shelf's name: lower-case letters, digits and dashes, like "riffs" or "my-scores". */
export const MemoryShelfSchema = z
  .string()
  .regex(
    /^[a-z0-9][a-z0-9-]{0,39}$/,
    'A shelf name is 1–40 lower-case letters, digits or dashes, like "riffs".',
  );
/** Item ids are made by the app. */
export const MemoryIdSchema = z.string().regex(/^mem-[a-z0-9]{8,40}$/);
export const MemoryNameSchema = z
  .string()
  .trim()
  .min(1, "An item needs a name.")
  .max(
    MEMORY_LIMITS.nameChars,
    `An item's name is at most ${MEMORY_LIMITS.nameChars} characters.`,
  );

const bytes = z.custom<Uint8Array>(
  (value) => Object.prototype.toString.call(value) === "[object Uint8Array]",
  { message: "A file's bytes must be a Uint8Array." },
);

/** A file a tool hands over to keep with an item. */
export const MemoryFileInSchema = z.object({
  name: z.string().trim().min(1).max(MEMORY_LIMITS.nameChars),
  /** A MIME type ("application/vnd.recordare.musicxml"), or "" when unknown. */
  type: z
    .string()
    .max(100)
    .regex(
      /^$|^[\w.+-]+\/[\w.+-]+$/,
      'A file\'s type is a MIME type like "audio/wav", or empty.',
    ),
  bytes: bytes.refine((value) => value.byteLength <= MEMORY_LIMITS.fileBytes, {
    message: `A file is at most ${MEMORY_LIMITS.fileBytes / 1_000_000} MB.`,
  }),
});
export type MemoryFileIn = z.infer<typeof MemoryFileInSchema>;

const data = z
  .unknown()
  .refine(
    (value) =>
      value === undefined || jsonBytes(value) <= MEMORY_LIMITS.dataBytes,
    {
      message: `An item's data must be JSON of at most ${MEMORY_LIMITS.dataBytes / 1000} KB.`,
    },
  )
  .optional();

export const MemoryRequestSchema = z.discriminatedUnion("action", [
  /** The shelf's items, newest change first, without their data. */
  z.object({ action: z.literal("list"), shelf: MemoryShelfSchema }),
  /** One item with its data, or null. */
  z.object({
    action: z.literal("get"),
    shelf: MemoryShelfSchema,
    id: MemoryIdSchema,
  }),
  z.object({
    action: z.literal("add"),
    shelf: MemoryShelfSchema,
    name: MemoryNameSchema,
    data,
    file: MemoryFileInSchema.optional(),
  }),
  /** Change what's given; `file: null` takes the file away. */
  z.object({
    action: z.literal("update"),
    shelf: MemoryShelfSchema,
    id: MemoryIdSchema,
    name: MemoryNameSchema.optional(),
    data,
    file: MemoryFileInSchema.nullable().optional(),
  }),
  z.object({
    action: z.literal("remove"),
    shelf: MemoryShelfSchema,
    id: MemoryIdSchema,
  }),
  /** The item's file as { name, type, bytes }, or null when it has none or it's on another device. */
  z.object({
    action: z.literal("file"),
    shelf: MemoryShelfSchema,
    id: MemoryIdSchema,
  }),
  /** Remove every item on the shelf. */
  z.object({ action: z.literal("clear"), shelf: MemoryShelfSchema }),
  /** How much the tool keeps, its limits, and whether it follows the musician's account. */
  z.object({ action: z.literal("usage") }),
]);
export type MemoryRequest = z.infer<typeof MemoryRequestSchema>;

/** A file kept with an item, as stored and as a tool sees it. */
export interface MemoryFileInfo {
  name: string;
  type: string;
  size: number;
}

/** What is stored for one item. `json` is the data as JSON text (Firestore can't hold nested arrays). */
export interface MemoryRecord {
  id: string;
  /** The tool's storage key, set by the app. */
  tool: string;
  shelf: string;
  name: string;
  json: string;
  /** Bytes of `json`. */
  size: number;
  file: MemoryFileInfo | null;
  createdAt: number;
  updatedAt: number;
}

/** An item as a tool sees it in a list. `file.here` says the file is on this device. */
export interface MemoryItem {
  id: string;
  shelf: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  /** Bytes of the item's data. */
  size: number;
  file: (MemoryFileInfo & { here: boolean }) | null;
}

export interface MemoryItemWithData extends MemoryItem {
  data: unknown;
}

export interface MemoryUsage {
  items: number;
  dataBytes: number;
  /** This tool's files on this device. */
  fileBytes: number;
  /** True when items follow the musician's account to other devices (signed in); files never do. */
  synced: boolean;
  limits: typeof MEMORY_LIMITS;
}

/** Where the app (or a downloaded tool file) keeps items and files. */
export interface MemoryBackend {
  /** Items follow the musician's account (true) or stay on this device (false). */
  readonly synced: boolean;
  /** Every item of one tool. */
  list(tool: string): Promise<MemoryRecord[]>;
  get(id: string): Promise<MemoryRecord | null>;
  put(record: MemoryRecord): Promise<void>;
  remove(id: string): Promise<void>;
  /** A file on this device, or null. */
  readFile(id: string): Promise<Uint8Array | null>;
  writeFile(id: string, tool: string, bytes: Uint8Array): Promise<void>;
  removeFile(id: string): Promise<void>;
  /** Which of these items' files are on this device. */
  filesHere(ids: readonly string[]): Promise<Set<string>>;
  /** Bytes of every file on this device: all tools, or one. */
  fileBytes(tool?: string): Promise<number>;
}

export function newMemoryId(): string {
  return `mem-${crypto.randomUUID().replace(/-/g, "")}`;
}

function summary(record: MemoryRecord, here: Set<string>): MemoryItem {
  return {
    id: record.id,
    shelf: record.shelf,
    name: record.name,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    size: record.size,
    file: record.file ? { ...record.file, here: here.has(record.id) } : null,
  };
}

function encode(value: unknown): { json: string; size: number } {
  const json = JSON.stringify(value === undefined ? null : value);
  return { json, size: new TextEncoder().encode(json).length };
}

function parse(json: string): unknown {
  try {
    return JSON.parse(json) as unknown;
  } catch {
    return null;
  }
}

/** The request each backend is working on: requests run one at a time, so two changes can't undo each other. */
const queues = new WeakMap<MemoryBackend, Promise<unknown>>();

/**
 * Carry out one lab.memory request for the tool with storage key `tool`. Throws an Error whose
 * message is for the tool's author when the request can't be done (limits, a missing item).
 * Requests to one backend run in the order they arrive, each after the last has finished.
 */
export function handleMemoryRequest(
  backend: MemoryBackend,
  tool: string,
  request: MemoryRequest,
  now: () => number = Date.now,
): Promise<unknown> {
  const before = queues.get(backend) ?? Promise.resolve();
  const result = before
    .catch(() => {})
    .then(() => runMemoryRequest(backend, tool, request, now));
  queues.set(
    backend,
    result.catch(() => {}),
  );
  return result;
}

async function runMemoryRequest(
  backend: MemoryBackend,
  tool: string,
  request: MemoryRequest,
  now: () => number,
): Promise<unknown> {
  // Only this tool's items on this shelf exist, as far as the request is concerned.
  const find = async (shelf: string, id: string) => {
    const record = await backend.get(id);
    return record && record.tool === tool && record.shelf === shelf
      ? record
      : null;
  };
  const mustFind = async (shelf: string, id: string) => {
    const record = await find(shelf, id);
    if (!record)
      throw new Error("That item isn't in this tool's memory any more.");
    return record;
  };
  /** Refuse a change that would take the tool past its limits. `replacing` is the item being changed. */
  const checkRoom = async (
    adding: { size: number; fileSize: number },
    replacing: MemoryRecord | null,
  ) => {
    const records = (await backend.list(tool)).filter(
      (record) => record.id !== replacing?.id,
    );
    if (!replacing && records.length + 1 > MEMORY_LIMITS.itemsPerTool) {
      throw new Error(
        `This tool keeps at most ${MEMORY_LIMITS.itemsPerTool} items. Remove some first.`,
      );
    }
    const data = records.reduce(
      (total, record) => total + record.size,
      adding.size,
    );
    if (data > MEMORY_LIMITS.dataBytesPerTool)
      throw new Error("This tool's memory is full. Remove some items first.");
    if (adding.fileSize) {
      // The replaced file frees space only if it is on this device: synced items can have
      // their file on another one (bug hunt U).
      const kept =
        replacing?.file &&
        (await backend.filesHere([replacing.id])).has(replacing.id)
          ? replacing.file.size
          : 0;
      const toolFiles =
        (await backend.fileBytes(tool)) - kept + adding.fileSize;
      if (toolFiles > MEMORY_LIMITS.fileBytesPerTool)
        throw new Error(
          `This tool keeps at most ${MEMORY_LIMITS.fileBytesPerTool / 1_000_000} MB of files. Remove some first.`,
        );
      const allFiles = (await backend.fileBytes()) - kept + adding.fileSize;
      if (allFiles > MEMORY_LIMITS.fileBytesPerDevice)
        throw new Error(
          "Files kept by tools have filled the space on this device. Remove some in Settings.",
        );
    }
  };

  switch (request.action) {
    case "list": {
      const records = (await backend.list(tool)).filter(
        (record) => record.shelf === request.shelf,
      );
      records.sort(
        (a, b) => b.updatedAt - a.updatedAt || b.createdAt - a.createdAt,
      );
      const here = await backend.filesHere(
        records.filter((record) => record.file).map((record) => record.id),
      );
      return records.map((record) => summary(record, here));
    }
    case "get": {
      const record = await find(request.shelf, request.id);
      if (!record) return null;
      const here = record.file
        ? await backend.filesHere([record.id])
        : new Set<string>();
      return {
        ...summary(record, here),
        data: parse(record.json),
      } satisfies MemoryItemWithData;
    }
    case "add": {
      const { json, size } = encode(request.data);
      const file = request.file;
      await checkRoom({ size, fileSize: file?.bytes.byteLength ?? 0 }, null);
      const at = now();
      const record: MemoryRecord = {
        id: newMemoryId(),
        tool,
        shelf: request.shelf,
        name: request.name,
        json,
        size,
        file: file
          ? { name: file.name, type: file.type, size: file.bytes.byteLength }
          : null,
        createdAt: at,
        updatedAt: at,
      };
      // The file first: an item never points at a file that wasn't kept.
      if (file) await backend.writeFile(record.id, tool, file.bytes);
      try {
        await backend.put(record);
      } catch (error) {
        if (file) await backend.removeFile(record.id).catch(() => {});
        throw error;
      }
      return summary(record, new Set(file ? [record.id] : []));
    }
    case "update": {
      const current = await mustFind(request.shelf, request.id);
      const encoded =
        request.data === undefined
          ? { json: current.json, size: current.size }
          : encode(request.data);
      const file = request.file;
      await checkRoom(
        { size: encoded.size, fileSize: file?.bytes.byteLength ?? 0 },
        current,
      );
      const record: MemoryRecord = {
        ...current,
        name: request.name ?? current.name,
        ...encoded,
        file:
          file === undefined
            ? current.file
            : file === null
              ? null
              : {
                  name: file.name,
                  type: file.type,
                  size: file.bytes.byteLength,
                },
        updatedAt: Math.max(now(), current.updatedAt + 1),
      };
      if (file) await backend.writeFile(record.id, tool, file.bytes);
      await backend.put(record);
      if (file === null && current.file) await backend.removeFile(record.id);
      const here = record.file
        ? await backend.filesHere([record.id])
        : new Set<string>();
      return summary(record, here);
    }
    case "remove": {
      const record = await find(request.shelf, request.id);
      if (!record) return false;
      await backend.remove(record.id);
      if (record.file) await backend.removeFile(record.id);
      return true;
    }
    case "file": {
      const record = await find(request.shelf, request.id);
      if (!record?.file) return null;
      const stored = await backend.readFile(record.id);
      return stored
        ? { name: record.file.name, type: record.file.type, bytes: stored }
        : null;
    }
    case "clear": {
      const records = (await backend.list(tool)).filter(
        (record) => record.shelf === request.shelf,
      );
      for (const record of records) {
        await backend.remove(record.id);
        if (record.file) await backend.removeFile(record.id);
      }
      return records.length;
    }
    case "usage": {
      const records = await backend.list(tool);
      return {
        items: records.length,
        dataBytes: records.reduce((total, record) => total + record.size, 0),
        fileBytes: await backend.fileBytes(tool),
        synced: backend.synced,
        limits: MEMORY_LIMITS,
      } satisfies MemoryUsage;
    }
  }
}

/** A backend that keeps everything in this page's memory: tests, and the builder's preview. */
export function createMemoryBackendInPage(synced = false): MemoryBackend {
  const records = new Map<string, MemoryRecord>();
  const files = new Map<string, { tool: string; bytes: Uint8Array }>();
  return {
    synced,
    async list(tool) {
      return [...records.values()]
        .filter((record) => record.tool === tool)
        .map((record) => ({ ...record }));
    },
    async get(id) {
      const record = records.get(id);
      return record ? { ...record } : null;
    },
    async put(record) {
      records.set(record.id, { ...record });
    },
    async remove(id) {
      records.delete(id);
    },
    async readFile(id) {
      return files.get(id)?.bytes.slice() ?? null;
    },
    async writeFile(id, tool, bytes) {
      files.set(id, { tool, bytes: bytes.slice() });
    },
    async removeFile(id) {
      files.delete(id);
    },
    async filesHere(ids) {
      return new Set(ids.filter((id) => files.has(id)));
    },
    async fileBytes(tool) {
      return [...files.values()]
        .filter((file) => tool === undefined || file.tool === tool)
        .reduce((total, file) => total + file.bytes.byteLength, 0);
    },
  };
}
