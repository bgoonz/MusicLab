import { sizeText } from "../../../files/size-text";
import { tn } from "../../../i18n";
import { songsKept } from "../../../services/recordings/songs-kept";
import {
  ABOUT_FILE,
  allStems,
  cutFolderName,
  DELETED_FILE,
  isDeleted,
  stemsFolderName,
} from "./stems";

/**
 * The separated songs this device keeps (Bryan, 31 December 2026): what Settings lists and deletes. The same folders
 * Song Studio reads (stems.ts), and only the musician deletes one: nothing goes by itself.
 */
export interface StoredSong {
  /** Its folder, which is what tells songs apart. */
  folder: string;
  name: string;
  /** When it was separated. */
  at: number;
  bytes: number;
  /** Its result waits in the "Your song is ready" notice, or is still being written: opened or saved first. */
  waits: boolean;
}

/**
 * When the songs take "a lot": 500 MB. A song takes about 6 MB a minute (six and a half minutes: 41 MB, measured on 20
 * December 2026), so that is about twenty songs of four minutes: more than most will come back to, and enough to
 * notice on a phone. Browsers would allow far more (Chrome and Safari a good part of the disk, Firefox at most 10 GB).
 */
export const A_LOT_BYTES = 500_000_000;
/** Or when this browser has less than this left for the whole site: about two long songs more. */
export const LITTLE_LEFT_BYTES = 100_000_000;

type Folders = FileSystemDirectoryHandle & {
  entries(): AsyncIterable<[string, FileSystemHandle]>;
};

/** A name from the folder's own, for a song kept before its name was: "file_My_song.mp3_123_240" is "My song.mp3". */
export function nameOfFolder(folder: string): string {
  const name = folder
    .replace(/^file_/, "")
    .replace(/_\d+_\d+$|-[0-9a-f]{20}$/, "")
    .replace(/_+/g, " ")
    .trim();
  return name || folder;
}

const NOT_FOUND = "NotFoundError";

/** Every song kept, the newest first. Throws when the device can't say. */
export async function storedSongs(): Promise<StoredSong[]> {
  if (!globalThis.navigator?.storage?.getDirectory) return [];
  let all: Folders;
  try {
    all = (await allStems(false)) as Folders;
  } catch (error) {
    if ((error as Error)?.name === NOT_FOUND) return [];
    throw error;
  }
  const waiting = await waitingFolders();
  const songs: StoredSong[] = [];
  for await (const [folder, handle] of all.entries()) {
    if (handle.kind !== "directory") continue;
    const dir = handle as Folders;
    if (await isDeleted(dir)) {
      void sweep(folder);
      continue;
    }
    const song = await readSong(folder, dir).catch(() => null);
    if (song?.bytes) songs.push({ ...song, waits: waiting.has(folder) });
  }
  return songs.sort((a, b) => b.at - a.at);
}

async function readSong(folder: string, dir: Folders) {
  let bytes = 0;
  let at = 0;
  let about: { name?: unknown; at?: unknown } = {};
  for await (const [name, handle] of dir.entries()) {
    if (handle.kind !== "file") continue;
    const file = await (handle as FileSystemFileHandle).getFile();
    if (name === ABOUT_FILE)
      about = await file
        .text()
        .then((text) => (JSON.parse(text) ?? {}) as typeof about)
        .catch(() => ({}));
    else {
      bytes += file.size;
      at = Math.max(at, file.lastModified);
    }
  }
  return {
    folder,
    name: typeof about.name === "string" ? about.name : nameOfFolder(folder),
    at: typeof about.at === "number" ? about.at : at,
    bytes,
  };
}

/** The folders of songs whose page was left and whose result the musician hasn't been told of. */
async function waitingFolders(): Promise<Set<string>> {
  if (!songsKept()) return new Set();
  const { allSongs } = await import("../song-work/kept-songs");
  const waiting = (await allSongs()).filter(
    (song) => song.left && !song.told && song.status !== "opened",
  );
  return new Set(
    (await Promise.all(waiting.map(({ key }) => foldersOf(key)))).flat(),
  );
}

/** The folder a song is in, and the one it may be in from before 31 December 2026. */
async function foldersOf(key: string): Promise<string[]> {
  const cut = cutFolderName(key);
  return [await stemsFolderName(key), ...(cut ? [cut.name] : [])];
}

export const totalBytes = (songs: readonly { bytes: number }[]) =>
  songs.reduce((sum, song) => sum + song.bytes, 0);

/** Whether to say that the songs take a lot of room: they do, or little is left for anything else. */
export async function takesALot(
  songs: readonly { bytes: number }[],
): Promise<boolean> {
  if (!songs.length) return false;
  if (totalBytes(songs) >= A_LOT_BYTES) return true;
  const { quota, usage } =
    (await navigator.storage?.estimate?.().catch(() => null)) ?? {};
  return quota !== undefined && quota - (usage ?? 0) < LITTLE_LEFT_BYTES;
}

/** What Song Studio says before another song is separated, or null while they don't take a lot. */
export async function aLotStored(): Promise<{
  songs: number;
  bytes: number;
} | null> {
  try {
    const songs = await storedSongs();
    return (await takesALot(songs))
      ? { songs: songs.length, bytes: totalBytes(songs) }
      : null;
  } catch {
    return null;
  }
}

export const aLotWords = ({ songs, bytes }: { songs: number; bytes: number }) =>
  tn(
    songs,
    "{count} separated song takes {size} on this device.",
    "{count} separated songs take {size} on this device.",
    { size: sizeText(bytes) },
  );

const lockOf = (folder: string) => `practice-lab:stems-open:${folder}`;

/**
 * While a page has a song's parts open it reads them from their files as it plays. Held, a song deleted in Settings
 * (another tab) keeps its files until the page lets go. Answers how to let go.
 */
export function holdSong(key: string): () => void {
  let release = () => {};
  const held = new Promise<void>((done) => (release = done));
  const locks = globalThis.navigator?.locks;
  if (locks)
    void foldersOf(key).then((folders) =>
      Promise.all(
        folders.map((folder) =>
          locks.request(lockOf(folder), { mode: "shared" }, () => held),
        ),
      ).catch(() => {}),
    );
  return release;
}

/** Takes a deleted song's files away, as soon as no page has them open. Not finished: the next list tries again. */
async function sweep(folder: string): Promise<void> {
  const remove = async () => {
    const all = await allStems(false);
    // Separated again meanwhile: it is a song like any other.
    if (await isDeleted(await all.getDirectoryHandle(folder)))
      await all.removeEntry(folder, { recursive: true });
  };
  try {
    const locks = globalThis.navigator?.locks;
    await (locks ? locks.request(lockOf(folder), remove) : remove());
  } catch {
    // Already gone, or in use: it stays out of the list either way.
  }
}

/**
 * Deletes a song's parts for good. False when its result has come to wait for the musician since the list was drawn:
 * it stays. A page that plays it now plays on, and its files go when that page lets go of them.
 */
export async function deleteStored(folder: string): Promise<boolean> {
  if ((await waitingFolders()).has(folder)) return false;
  const all = await allStems(false);
  const dir = await all.getDirectoryHandle(folder);
  await dir.getFileHandle(DELETED_FILE, { create: true });
  await forgetResult(folder);
  void sweep(folder);
  return true;
}

/** Settings → Clear this device: every song but those whose result waits for the musician. */
export async function clearStored(): Promise<void> {
  for (const { folder, waits } of await storedSongs())
    if (!waits) await deleteStored(folder);
}

/** A result the musician was told of and never opened was written from these parts: Song Studio doesn't open it now. */
async function forgetResult(folder: string): Promise<void> {
  if (!songsKept()) return;
  const { allSongs } = await import("../song-work/kept-songs");
  for (const { key, status, separated } of await allSongs())
    if (
      separated &&
      (status === "ready" || status === "failed") &&
      (await foldersOf(key)).includes(folder)
    )
      await (await import("../song-work/song-work")).forgetSong(key);
}
