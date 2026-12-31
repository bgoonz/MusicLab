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
