import { cutName } from "../files/cut-name";
import type { DBSchema } from "idb";
import { keptDatabase } from "../kept-database";

/**
 * Lesson recordings kept in the browser, for browsers that can't write into a folder on the
 * computer (Safari, Firefox, phones). Each piece is stored as it's recorded, so closing the tab
 * or a crash loses at most the last few seconds; the pieces become one file when downloaded.
 */

export interface RecordingInfo {
  id: string;
  roomId: string;
  title: string;
  mimeType: string;
  startedAt: number;
  /** Set once the recording stopped normally. Unfinished ones can still be recovered. */
  finishedAt: number | null;
  bytes: number;
  /** When its newest piece was written (recordings from before 30 December 2026 have none). */
  savedAt?: number;
}

interface Schema extends DBSchema {
  recordings: {
    key: string;
    value: RecordingInfo;
    indexes: { byRoom: string };
  };
  chunks: {
    key: number;
    value: { recordingId: string; index: number; blob: Blob };
    indexes: { byRecording: string };
  };
}

const db = keptDatabase<Schema>("practice-lab-recordings", 1, {
  upgrade(store) {
    store
      .createObjectStore("recordings", { keyPath: "id" })
      .createIndex("byRoom", "roomId");
    store
      .createObjectStore("chunks", { autoIncrement: true })
      .createIndex("byRecording", "recordingId");
  },
});

export async function startRecording(
  info: Omit<RecordingInfo, "finishedAt" | "bytes">,
): Promise<RecordingInfo> {
  const record: RecordingInfo = { ...info, finishedAt: null, bytes: 0 };
  await (await db()).put("recordings", record);
  return record;
}

export async function addChunk(recordingId: string, index: number, blob: Blob) {
  const store = await db();
  const tx = store.transaction(["chunks", "recordings"], "readwrite");
  await tx.objectStore("chunks").add({ recordingId, index, blob });
  const info = await tx.objectStore("recordings").get(recordingId);
  if (info)
    await tx
      .objectStore("recordings")
      .put({ ...info, bytes: info.bytes + blob.size, savedAt: Date.now() });
  await tx.done;
}

export async function finishRecording(recordingId: string) {
  const store = await db();
  const info = await store.get("recordings", recordingId);
  if (info) await store.put("recordings", { ...info, finishedAt: Date.now() });
}

/** The recording as one file, its pieces in order, with any `held` that couldn't be stored. */
export async function recordingBlob(
  recordingId: string,
  held: ReadonlyMap<number, Blob> = new Map(),
): Promise<Blob | null> {
  const store = await db();
  const info = await store.get("recordings", recordingId);
  if (!info) return null;
  const chunks = await store.getAllFromIndex(
    "chunks",
    "byRecording",
    recordingId,
  );
  const pieces = new Map([
    ...held,
    ...chunks.map((c) => [c.index, c.blob] as const),
  ]);
  return new Blob(
    [...pieces].sort(([a], [b]) => a - b).map(([, blob]) => blob),
    { type: info.mimeType },
  );
}

export async function recordingsForRoom(
  roomId: string,
): Promise<RecordingInfo[]> {
  const list = await (
    await db()
  ).getAllFromIndex("recordings", "byRoom", roomId);
  return list
    .filter((r) => r.bytes > 0)
    .sort((a, b) => b.startedAt - a.startedAt);
}

/** Two minutes without a new piece (one comes every few seconds): it isn't being recorded any more. */
const CUT_OFF_MS = 2 * 60_000;
const DAY_MS = 24 * 60 * 60_000;

/**
 * Every lesson recording on this device that has stopped (Settings → Your data), also one a crash or a closed tab
 * cut off: its room may be gone, and nowhere else shows it.
 */
export async function finishedRecordings(
  now = Date.now(),
): Promise<RecordingInfo[]> {
  const stopped = (r: RecordingInfo) =>
    r.finishedAt !== null ||
    (r.savedAt ?? r.startedAt + DAY_MS) + CUT_OFF_MS < now;
  return (await (await db()).getAll("recordings"))
    .filter((r) => stopped(r) && r.bytes > 0)
    .sort((a, b) => a.startedAt - b.startedAt);
}

export async function deleteRecording(recordingId: string) {
  const store = await db();
  const tx = store.transaction(["chunks", "recordings"], "readwrite");
  const keys = await tx
    .objectStore("chunks")
    .index("byRecording")
    .getAllKeys(recordingId);
  for (const key of keys) await tx.objectStore("chunks").delete(key);
  await tx.objectStore("recordings").delete(recordingId);
  await tx.done;
}

export function extensionFor(mimeType: string) {
  return mimeType.includes("mp4") ? "mp4" : "webm";
}

/** A name that's safe as a file or folder name on Windows, macOS and Linux. */
export function safeFileName(text: string, max = 80) {
  return (
    cutName(
      text
        .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ")
        .replace(/\s+/g, " ")
        .trim(),
      max,
    ).trim() || "Lesson"
  );
}
