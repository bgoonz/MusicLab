import { openDB, type DBSchema, type IDBPDatabase } from "idb";

/**
 * Practicing with your own audio (phase 16). The musician opens a local file; it never leaves the
 * device and isn't stored. What is stored, in IndexedDB, keyed by the file's name and size:
 *
 * - loops: named A–B sections with a practice speed and a note;
 * - takes: recordings of the musician playing along, each tied to where in the reference it
 *   started and at what speed, so it can be lined up with the reference and with other takes.
 */

export interface SavedLoop {
  id: string;
  fileKey: string;
  name: string;
  start: number;
  end: number;
  /** Playback rate, 0.25–1. */
  rate: number;
  note: string;
  createdAt: number;
}

export interface Take {
  id: string;
  fileKey: string;
  /** Reference position (seconds) when the take's audio starts. */
  refStart: number;
  /** Reference playback rate while recording. */
  rate: number;
  /** Seconds of microphone delay already removed from the start of the take. */
  latencyCut: number;
  duration: number;
  blob: Blob;
  note: string;
  createdAt: number;
}

interface Schema extends DBSchema {
  loops: { key: string; value: SavedLoop; indexes: { byFile: string } };
  takes: { key: string; value: Take; indexes: { byFile: string } };
}

let database: Promise<IDBPDatabase<Schema>> | null = null;
function db() {
  database ??= openDB<Schema>("practice-lab-takes", 1, {
    upgrade(store) {
      store.createObjectStore("loops", { keyPath: "id" }).createIndex("byFile", "fileKey");
      store.createObjectStore("takes", { keyPath: "id" }).createIndex("byFile", "fileKey");
    },
  });
  return database;
}

export const newId = (prefix: string) => `${prefix}-${crypto.randomUUID().slice(0, 10)}`;

/** Identifies a file across visits without reading it: name, size and last-modified time. */
export function fileKey(file: { name: string; size: number; lastModified: number }) {
  return `${file.name}::${file.size}::${file.lastModified}`;
}

export async function listLoops(key: string) {
  return (await (await db()).getAllFromIndex("loops", "byFile", key)).sort((a, b) => a.start - b.start);
}
export async function saveLoop(loop: SavedLoop) {
  await (await db()).put("loops", loop);
}
export async function deleteLoop(id: string) {
  await (await db()).delete("loops", id);
}
export async function listTakes(key: string) {
  return (await (await db()).getAllFromIndex("takes", "byFile", key)).sort((a, b) => a.createdAt - b.createdAt);
}
export async function saveTake(take: Take) {
  await (await db()).put("takes", take);
}
export async function deleteTake(id: string) {
  await (await db()).delete("takes", id);
}

// ---------- alignment (pure) ----------

/** Where in the take the reference position `refTime` falls (seconds into the take audio). */
export function takeTimeFor(refTime: number, take: Pick<Take, "refStart" | "rate">): number {
  return (refTime - take.refStart) / take.rate;
}

/** The reference position for a moment `takeTime` seconds into a take. */
export function refTimeFor(takeTime: number, take: Pick<Take, "refStart" | "rate">): number {
  return take.refStart + takeTime * take.rate;
}

/** Whether a take covers a reference position. */
export function takeCovers(refTime: number, take: Pick<Take, "refStart" | "rate" | "duration">): boolean {
  const t = takeTimeFor(refTime, take);
  return t >= 0 && t <= take.duration;
}

/**
 * The loudest absolute sample in each of `buckets` equal slices of the audio: the waveform drawn
 * behind the loop markers. Channels are combined by taking the louder.
 */
export function waveformPeaks(channels: Float32Array[], buckets: number): number[] {
  const length = channels[0]?.length ?? 0;
  if (!length || buckets <= 0) return [];
  const size = Math.max(1, Math.floor(length / buckets));
  const peaks: number[] = [];
  for (let b = 0; b < buckets; b++) {
    const from = b * size;
    if (from >= length) break;
    const to = Math.min(length, from + size);
    let peak = 0;
    for (const channel of channels) {
      for (let i = from; i < to; i++) {
        const v = Math.abs(channel[i]!);
        if (v > peak) peak = v;
      }
    }
    peaks.push(peak);
  }
  return peaks;
}

/** Keep a loop sensible: start before end, inside the file, at least a quarter second long. */
export function clampLoop(start: number, end: number, duration: number): { start: number; end: number } {
  let a = Math.max(0, Math.min(start, end));
  let b = Math.min(duration, Math.max(start, end));
  if (b - a < 0.25) b = Math.min(duration, a + 0.25);
  if (b - a < 0.25) a = Math.max(0, b - 0.25);
  return { start: a, end: b };
}

export function formatTime(seconds: number) {
  const s = Math.max(0, seconds);
  return `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
}
