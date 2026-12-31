import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { KeptSong } from "../song-work/kept-songs";
import { loadStems, saveStems, type StemSet } from "./stems";
import {
  aLotStored,
  clearStored,
  A_LOT_BYTES,
  deleteStored,
  holdSong,
  nameOfFolder,
  storedSongs,
  takesALot,
} from "./stored-songs";

/** The songs Settings lists and deletes (Bryan, 31 December 2026): the folders Song Studio reads. */
const kept = vi.hoisted(() => ({
  songs: [] as object[],
  forgotten: [] as string[],
}));
vi.mock("../song-work/kept-songs", () => ({ allSongs: async () => kept.songs }));
vi.mock("../song-work/song-work", () => ({
  forgetSong: async (key: string) => void kept.forgotten.push(key),
}));
vi.mock("../../../services/recordings/songs-kept", () => ({
  songsKept: () => kept.songs.length > 0,
}));

const missing = () =>
  Object.assign(new Error("none"), { name: "NotFoundError" });
class Dir {
  kind = "directory" as const;
  inside = new Map<string, Dir | FileEntry>();
  async getDirectoryHandle(name: string, { create = false } = {}) {
    if (!this.inside.has(name) && !create) throw missing();
    if (!this.inside.has(name)) this.inside.set(name, new Dir());
    return this.inside.get(name) as Dir;
  }
  async getFileHandle(name: string, { create = false } = {}) {
    if (!this.inside.has(name) && !create) throw missing();
    if (!this.inside.has(name)) this.inside.set(name, new FileEntry(name));
    return this.inside.get(name) as FileEntry;
  }
  async removeEntry(name: string) {
    if (!this.inside.delete(name)) throw missing();
  }
  async *entries() {
    yield* [...this.inside];
  }
}
class FileEntry {
  kind = "file" as const;
  file: File;
  constructor(readonly name: string) {
    this.file = new File([], name);
  }
  getFile = async () => this.file;
  createWritable = async () => ({
    write: async (data: Blob | string) =>
      void (this.file = new File([data], this.name, { lastModified: 5_000 })),
    close: async () => {},
    abort: async () => {},
  });
}

/** Web Locks, as far as these need them: shared ones together, an exclusive one alone, in turn. */
function locks() {
  const last = new Map<string, Promise<unknown>>();
  return {
    request: (name: string, ...rest: unknown[]) => {
      const work = rest.at(-1) as () => Promise<unknown>;
      const shared = rest.length > 1;
      const before = last.get(name) ?? Promise.resolve();
      const run = shared ? work() : before.then(work);
      last.set(name, Promise.allSettled([before, run]));
      return run;
    },
  };
}

const set = {
  vocals: new Blob(["vocals"]),
  drums: new Blob(["drums"]),
  bass: new Blob(["bass"]),
  other: new Blob(["other"]),
} as StemSet;
const KEY = "file:My song (live).mp3:1234:200";
const FOLDER = "file_My_song_live_.mp3_1234_200";
const settle = () => new Promise((done) => setTimeout(done, 5));
let root: Dir;
let estimate: { quota?: number; usage?: number };
beforeEach(() => {
  root = new Dir();
  estimate = { quota: 10e9, usage: 0 };
  kept.songs = [];
  kept.forgotten = [];
  vi.stubGlobal("navigator", {
    storage: { getDirectory: async () => root, estimate: async () => estimate },
    locks: locks(),
  });
});
afterEach(() => vi.unstubAllGlobals());

it("lists each song by its name, with its date and size, the newest first", async () => {
  expect(await storedSongs()).toEqual([]);
  await saveStems(KEY, set);
  await settle();
  const [song] = await storedSongs();
  expect(song).toMatchObject({
    folder: FOLDER,
    name: "My song (live).mp3",
    bytes: 20,
    waits: false,
  });
  expect(song!.at).toBeGreaterThan(1_700_000_000_000);
});

it("names a song kept before its name was, and notes it when it is next opened", async () => {
  expect(nameOfFolder("file_My_song.mp3_1234_200")).toBe("My song.mp3");
  await saveStems(KEY, set);
  await settle();
  const songs = await root.getDirectoryHandle("stems");
  const dir = await songs.getDirectoryHandle(FOLDER);
  await dir.removeEntry("song.json");
  expect((await storedSongs())[0]).toMatchObject({
    name: "My song live .mp3",
    at: 5_000,
  });
  await loadStems(KEY);
  await settle();
  expect((await storedSongs())[0]).toMatchObject({
    name: "My song (live).mp3",
    at: 5_000,
  });
});

it("deletes a song and only that one; separated again, it is kept as any other", async () => {
  await saveStems(KEY, set);
  await saveStems("file:Other.mp3:9:9", set);
  expect(await deleteStored(FOLDER)).toBe(true);
  expect((await storedSongs()).map((song) => song.name)).toEqual(["Other.mp3"]);
  expect(await loadStems(KEY)).toBeNull();
  await settle();
  expect((await root.getDirectoryHandle("stems")).inside.has(FOLDER)).toBe(
    false,
  );
  await saveStems(KEY, set);
  expect(await loadStems(KEY)).not.toBeNull();
});

it("leaves the files of a song a page has open until it lets go", async () => {
  await saveStems(KEY, set);
  const letGo = holdSong(KEY);
  await settle();
  await deleteStored(FOLDER);
  await settle();
  const all = await root.getDirectoryHandle("stems");
  expect(all.inside.has(FOLDER)).toBe(true);
  // Out of the list, and not opened anew.
  expect(await storedSongs()).toEqual([]);
  expect(await loadStems(KEY)).toBeNull();
  letGo();
  await settle();
  expect(all.inside.has(FOLDER)).toBe(false);
});

it("separated again while the old files wait to go, a song stays", async () => {
  await saveStems(KEY, set);
  const letGo = holdSong(KEY);
  await settle();
  await deleteStored(FOLDER);
  await saveStems(KEY, set);
  letGo();
  await settle();
  expect(await loadStems(KEY)).not.toBeNull();
});

it("keeps a song whose result waits for the musician; one they were told of is forgotten with its parts", async () => {
  await saveStems(KEY, set);
  const song = {
    key: KEY,
    left: true,
    told: false,
    status: "ready",
    separated: true,
  };
  kept.songs = [song as unknown as KeptSong];
  expect((await storedSongs())[0]!.waits).toBe(true);
  expect(await deleteStored(FOLDER)).toBe(false);
  expect(await loadStems(KEY)).not.toBeNull();
  song.told = true;
  expect((await storedSongs())[0]!.waits).toBe(false);
  expect(await deleteStored(FOLDER)).toBe(true);
  expect(kept.forgotten).toEqual([KEY]);
});

it("clears every song with the device, but one whose result waits", async () => {
  await saveStems(KEY, set);
  await saveStems("file:Other.mp3:9:9", set);
  await saveStems("file:Third.mp3:8:8", set);
  kept.songs = [
    { key: KEY, left: true, told: false, status: "working", separated: true },
  ];
  await clearStored();
  await settle();
  expect((await storedSongs()).map((song) => song.folder)).toEqual([FOLDER]);
  expect((await root.getDirectoryHandle("stems")).inside.size).toBe(1);
  kept.songs = [];
  await clearStored();
  expect(await storedSongs()).toEqual([]);
  // Nothing kept at all: nothing to do.
  await clearStored();
});

it("says so when the songs take a lot of room, or little is left", async () => {
  expect(await takesALot([{ bytes: A_LOT_BYTES - 1 }])).toBe(false);
  expect(await takesALot([{ bytes: A_LOT_BYTES - 1 }, { bytes: 1 }])).toBe(
    true,
  );
  await saveStems(KEY, set);
  expect(await aLotStored()).toBeNull();
  estimate = { quota: 1e9, usage: 0.95e9 };
  expect(await aLotStored()).toEqual({ songs: 1, bytes: 20 });
  // Nothing to delete: nothing to say.
  expect(await takesALot([])).toBe(false);
});
