import type { CarryOn } from "@practice-lab/protocol";
import { keptDatabase } from "../../../services/kept-database";
import { markSongsKept } from "../../../services/recordings/songs-kept";

/**
 * Songs the app goes on with after Song Studio's page was left, kept on this device (IndexedDB) until they are opened:
 * the song itself, what has been heard of it, and the service's jobs still to ask after. Nothing here leaves the device.
 * Every call fails soft: where the browser keeps nothing, the work still goes on as long as the page is open.
 */
export interface KeptSong {
  /** mediaMarkerKey: the file's name, size and length. */
  key: string;
  name: string;
  duration: number;
  plan: CarryOn;
  /** "opened": Song Studio has shown it; only what was heard stays, so opening the song again costs nothing. */
  status: "working" | "ready" | "failed" | "opened";
  /** Why it failed, or what went wrong on the way to a page that is ready all the same. */
  why: string;
  /** Its page was left, or closed, before it was done: the app went on with it. */
  left: boolean;
  /** The notice was answered or closed. */
  told: boolean;
  separated: boolean;
  /** The full score, as MusicXML. */
  score: string | null;
  /** What was heard, by what was asked for (song-work.ts). */
  answers: Record<string, unknown>;
  /** The note service's jobs still running (hosted-parts.ts). */
  jobs: Record<string, string>;
  at: number;
}

const DAY = 24 * 60 * 60 * 1000;
export const KEEP_MS = 30 * DAY;
/** Songs kept with their sound, and in all: the oldest go first. */
export const MOST_FILES = 3;
export const MOST_SONGS = 10;

const database = keptDatabase("practice-lab-songs", 1, {
  upgrade(db) {
    db.createObjectStore("songs", { keyPath: "key" });
    db.createObjectStore("files");
  },
});

/** Which songs go to make room: past their time, or older than the newest few. */
export function songsToDrop(
  songs: readonly Pick<KeptSong, "key" | "at" | "status">[],
  now = Date.now(),
): string[] {
  const newest = [...songs].sort((a, b) => b.at - a.at);
  const withFile = newest.filter((song) => song.status !== "opened");
  return newest
    .filter(
      (song, i) =>
        now - song.at > KEEP_MS ||
        i >= MOST_SONGS ||
        withFile.indexOf(song) >= MOST_FILES,
    )
    .map((song) => song.key);
}

export async function allSongs(): Promise<KeptSong[]> {
  try {
    const db = await database();
    const songs = (await db.getAll("songs")) as KeptSong[];
    const drop = new Set(songsToDrop(songs));
    for (const key of drop) await dropSong(key);
    const left = songs.filter((song) => !drop.has(song.key));
    markSongsKept(left.some((song) => song.status !== "opened"));
    return left;
  } catch {
    return [];
  }
}

/** Keeps a song as it stands. With `file`, its sound too (once: it doesn't change). */
export async function keepSong(song: KeptSong, file?: Blob): Promise<void> {
  try {
    const db = await database();
    const tx = db.transaction(["songs", "files"], "readwrite");
    if (file) void tx.objectStore("files").put(file, song.key);
    // Shown: the sound is the musician's own file again, and takes no more room here.
    else if (song.status === "opened")
      void tx.objectStore("files").delete(song.key);
    void tx.objectStore("songs").put(song);
    await tx.done;
    if (song.status !== "opened") markSongsKept(true);
  } catch {
    // Full or blocked storage: it goes on in memory.
  }
}

export async function dropSong(key: string): Promise<void> {
  try {
    const db = await database();
    const tx = db.transaction(["songs", "files"], "readwrite");
    void tx.objectStore("songs").delete(key);
    void tx.objectStore("files").delete(key);
    await tx.done;
  } catch {
    // Nothing was kept.
  }
}

export async function songFile(
  key: string,
  name: string,
): Promise<File | null> {
  try {
    const blob = (await (await database()).get("files", key)) as
      | Blob
      | undefined;
    return blob ? new File([blob], name, { type: blob.type }) : null;
  } catch {
    return null;
  }
}
