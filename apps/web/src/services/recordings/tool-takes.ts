import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { TakeSummary } from "@practice-lab/protocol";

/**
 * Takes recorded for tools (lab.takes), kept in this browser's IndexedDB and nowhere else. A take
 * belongs to the musician: the tool that recorded it ("owner", the tool's storage key) can rename,
 * note and remove it; other tools may list and play it, except community tools, which see only
 * their own. The retired /audio page's takes are still apart, in services/recordings/takes.ts.
 */
export interface StoredTake {
  id: string;
  /** The recording tool's storage key (its id, or "community:<id>" for a community tool). */
  owner: string;
  /** The recording tool's title, for the list. */
  tool: string;
  name: string;
  note: string;
  createdAt: number;
  /** Seconds of music (from the take's start, after any count-in). */
  duration: number;
  startBar: number | null;
  bpm: number | null;
  /** Reference speed while recording (1 without a reference). */
  rate: number;
  /** Where in the reference recording the take started, or null. */
  refStart: number | null;
  /** Seconds into the audio where the take's music begins (count-in and microphone delay). */
  offset: number;
  mime: string;
  bytes: number;
  blob: Blob;
  /** Loudness 0–1 in TAKES_LIMITS.peaks slices. */
  peaks: number[];
  /**
   * Make-up gain for playing a quiet take (services/recordings/makeup-gain.ts): its loudest moment plays at
   * -6 dBFS, by at most +30 dB. The file itself stays as recorded. Missing on older takes (1).
   */
  gain?: number;
  /** The tool's own data (lab.takes.setData). */
  data: unknown;
}

export interface TakeStore {
  all(): Promise<StoredTake[]>;
  get(id: string): Promise<StoredTake | undefined>;
  put(take: StoredTake): Promise<void>;
  delete(id: string): Promise<void>;
}

interface Schema extends DBSchema {
  takes: { key: string; value: StoredTake; indexes: { byOwner: string } };
}

let database: Promise<IDBPDatabase<Schema>> | null = null;
function db() {
  database ??= openDB<Schema>("practice-lab-tool-takes", 1, {
    upgrade(store) {
      store
        .createObjectStore("takes", { keyPath: "id" })
        .createIndex("byOwner", "owner");
    },
  });
  return database;
}

/** The device's take store (IndexedDB). */
export const deviceTakeStore: TakeStore = {
  async all() {
    return (await (await db()).getAll("takes")).sort(
      (a, b) => a.createdAt - b.createdAt,
    );
  },
  async get(id) {
    return (await db()).get("takes", id);
  },
  async put(take) {
    await (await db()).put("takes", take);
  },
  async delete(id) {
    await (await db()).delete("takes", id);
  },
};

/** A store in memory, for tests. */
export function memoryTakeStore(initial: StoredTake[] = []): TakeStore {
  const takes = new Map(initial.map((take) => [take.id, take]));
  return {
    all: async () =>
      [...takes.values()].sort((a, b) => a.createdAt - b.createdAt),
    get: async (id) => takes.get(id),
    put: async (take) => {
      takes.set(take.id, take);
    },
    delete: async (id) => {
      takes.delete(id);
    },
  };
}

/** What a tool may know about a take: never the audio. */
export function summarizeTake(take: StoredTake, owner: string): TakeSummary {
  return {
    id: take.id,
    name: take.name,
    note: take.note,
    createdAt: take.createdAt,
    duration: take.duration,
    startBar: take.startBar,
    bpm: take.bpm,
    rate: take.rate,
    refStart: take.refStart,
    tool: take.tool.slice(0, 80),
    mine: take.owner === owner,
  };
}
