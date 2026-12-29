import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import { bucketPeaks } from "./peaks";

/**
 * What the retired "Your audio" page kept on this device (docs/archive/retired-pages/README.md), in
 * IndexedDB, keyed by the reference file's name and size. Nothing adds to it now; it stays readable
 * so nobody loses anything: the media player's saved recordings lists the takes, and Settings →
 * Your data downloads the takes and the saved sections.
 *
 * - loops: named A–B sections with a practice speed and a note;
 * - takes: recordings of the musician playing along.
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
      store
        .createObjectStore("loops", { keyPath: "id" })
        .createIndex("byFile", "fileKey");
      store
        .createObjectStore("takes", { keyPath: "id" })
        .createIndex("byFile", "fileKey");
    },
  });
  return database;
}

/** Every take on this device, for every file (Settings → Your data downloads them). */
export async function allTakes() {
  return (await (await db()).getAll("takes")).sort(
    (a, b) => a.createdAt - b.createdAt,
  );
}
/** Every saved section on this device, for every file (Settings → Your data downloads them). */
export async function allLoops() {
  return (await (await db()).getAll("loops")).sort(
    (a, b) => a.fileKey.localeCompare(b.fileKey) || a.start - b.start,
  );
}

// ---------- pure helpers for the media player and the takes lists ----------

/**
 * The loudest absolute sample in each of `buckets` equal slices of the audio: the waveform drawn
 * behind the loop markers. Channels are combined by taking the louder.
 */
export function waveformPeaks(
  channels: Float32Array[],
  buckets: number,
): number[] {
  return bucketPeaks(channels, buckets, { edges: "whole" });
}

/** Keep a loop sensible: start before end, inside the file, at least a quarter second long. */
export function clampLoop(
  start: number,
  end: number,
  duration: number,
): { start: number; end: number } {
  let a = Math.max(0, Math.min(start, end));
  let b = Math.min(duration, Math.max(start, end));
  if (b - a < 0.25) b = Math.min(duration, a + 0.25);
  if (b - a < 0.25) a = Math.max(0, b - 0.25);
  return { start: a, end: b };
}

export function formatTime(seconds: number) {
  // Round to tenths first, so 59.96 reads 1:00.0, not 0:60.0.
  const s = Math.round(Math.max(0, seconds) * 10) / 10;
  return `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
}
