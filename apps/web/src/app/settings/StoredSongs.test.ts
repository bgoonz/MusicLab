import { expect, it, vi } from "vitest";
import { find, mount } from "../../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../../testing/mini-react")).hooks,
}));
const disk = vi.hoisted(() => ({
  songs: [] as { folder: string; name: string }[],
  readings: [] as (() => void)[],
}));
vi.mock("../../sandbox/media/stems/stored-songs", () => ({
  // What is on the device as the reading starts, told when the test lets it end.
  storedSongs: () => {
    const found = disk.songs.map((song) => ({ ...song, at: 1, bytes: 1 }));
    return new Promise((done) => disk.readings.push(() => done(found)));
  },
  deleteStored: async (folder: string) => {
    disk.songs = disk.songs.filter((song) => song.folder !== folder);
    return true;
  },
  takesALot: async () => false,
  totalBytes: () => 1,
}));

import { dismissUndo } from "../interaction/undo-and-retry/undo";
import { StoredSongs } from "./StoredSongs";

it("keeps a deleted song off the list when an older reading of the device ends last", async () => {
  disk.songs = [{ folder: "a", name: "a.mp3" }];
  const page = mount(() => StoredSongs());
  const shows = (id: string) =>
    Boolean(find(page.result, (one) => one.props["data-testid"] === id));
  disk.readings.shift()!();
  await page.settle();
  expect(shows("songs-row")).toBe(true);

  const press = find(
    page.result,
    (one) => one.props["aria-label"] === 'Delete "a.mp3"',
  )!.props.onClick as () => void;
  press();
  dismissUndo();
  await page.settle();
  const [before, after] = disk.readings;
  after!();
  await page.settle();
  before!();
  await page.settle();
  expect(shows("songs-row")).toBe(false);
  expect(shows("songs-empty")).toBe(true);
});
