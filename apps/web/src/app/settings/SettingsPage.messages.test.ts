import { expect, it } from "vitest";
import { SETTINGS } from "./SettingsPage.messages";

const counts = {
  tools: 1,
  lessons: 1,
  routines: 2,
  sessions: 0,
  weeks: 1,
  videos: 1,
  playlists: 1,
  passages: 1,
  setups: 1,
  skipped: 0,
};

it("Clear this device names the separated songs that go, and those that stay", () => {
  const { clearSongs, clearBody } = SETTINGS.data;
  expect(clearBody).toContain("the songs you separated in Song Studio");
  expect(clearSongs(0, 0, "0 bytes")).toEqual([]);
  expect(clearSongs(2, 1, "50.0 MB")).toEqual([
    "2 separated songs (50.0 MB) go too, whenever you separated them. To hear their parts again, they have to be separated again.",
    "1 separated song stays: its result is waiting for you.",
  ]);
});

it("counts one of a thing as one, and an import's setups too", () => {
  const { imported, clearConfirm } = SETTINGS.data;
  const said = imported(counts);
  expect(said).toContain("1 tool,");
  expect(said).toContain("2 routines,");
  expect(said).toContain("1 setup.");
  expect(imported({ ...counts, skipped: 3 })).toContain(
    "(3 already here, skipped)",
  );
  expect(clearConfirm.body(counts)).toContain("1 lesson,");
  const items = SETTINGS.danger.accountConfirm.items(counts);
  expect(items[0]).toBe("1 tool with all its versions and saved progress");
  expect(items[1]).toContain("1 lesson,");
  expect(items[2]).toBe("1 saved YouTube video and 1 playlist");
});
