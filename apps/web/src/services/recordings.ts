import { openDB, type DBSchema, type IDBPDatabase } from "idb";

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

let database: Promise<IDBPDatabase<Schema>> | null = null;

function db() {
  database ??= openDB<Schema>("practice-lab-recordings", 1, {
    upgrade(store) {
      store
        .createObjectStore("recordings", { keyPath: "id" })
        .createIndex("byRoom", "roomId");
      store
        .createObjectStore("chunks", { autoIncrement: true })
        .createIndex("byRecording", "recordingId");
    },
  });
  return database;
}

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
      .put({ ...info, bytes: info.bytes + blob.size });
  await tx.done;
}

export async function finishRecording(recordingId: string) {
  const store = await db();
  const info = await store.get("recordings", recordingId);
  if (info) await store.put("recordings", { ...info, finishedAt: Date.now() });
}

/** The recording as one file, its pieces in order. */
export async function recordingBlob(recordingId: string): Promise<Blob | null> {
  const store = await db();
  const info = await store.get("recordings", recordingId);
  if (!info) return null;
  const chunks = await store.getAllFromIndex(
    "chunks",
    "byRecording",
    recordingId,
  );
  chunks.sort((a, b) => a.index - b.index);
  return new Blob(
    chunks.map((c) => c.blob),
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

/** Every lesson recording on this device that stopped normally (Settings → Your data). */
export async function finishedRecordings(): Promise<RecordingInfo[]> {
  return (await (await db()).getAll("recordings"))
    .filter((r) => r.finishedAt !== null && r.bytes > 0)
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
    text
      .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, max)
      .trim() || "Lesson"
  );
}
