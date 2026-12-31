import { expect, it } from "vitest";
import { KEEP_MS, MOST_FILES, MOST_SONGS, songsToDrop } from "./kept-songs";

it("keeps the newest few songs, fewer with their sound, for a month", () => {
  const now = 1e12;
  const song = (key: string, age: number, status = "opened" as const) => ({
    key,
    at: now - age,
    status,
  });
  const many = Array.from({ length: MOST_SONGS + 2 }, (_, i) =>
    song(`opened-${i}`, i),
  );
  expect(songsToDrop(many, now)).toEqual([
    `opened-${MOST_SONGS}`,
    `opened-${MOST_SONGS + 1}`,
  ]);
  const ready = Array.from({ length: MOST_FILES + 1 }, (_, i) => ({
    ...song(`ready-${i}`, i),
    status: "ready" as const,
  }));
  expect(songsToDrop(ready, now)).toEqual([`ready-${MOST_FILES}`]);
  expect(songsToDrop([song("old", KEEP_MS + 1), song("new", 5)], now)).toEqual([
    "old",
  ]);
});
