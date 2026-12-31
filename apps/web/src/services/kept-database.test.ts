import "fake-indexeddb/auto";
import { forceCloseDatabase } from "fake-indexeddb";
import { unwrap } from "idb";
import { expect, it, vi } from "vitest";
import { keptDatabase } from "./kept-database";

const upgrade = (db: { createObjectStore(name: string): unknown }) =>
  void db.createObjectStore("notes");

it("keeps one connection, and opens another once the browser has closed it", async () => {
  const db = keptDatabase("closed", 1, { upgrade });
  const first = await db();
  await first.put("notes", "kept", "a");
  expect(await db()).toBe(first);
  // As Safari does to a page in the background: no close() of ours, and a "close" event.
  forceCloseDatabase(
    unwrap(first) as unknown as Parameters<typeof forceCloseDatabase>[0],
  );
  await vi.waitFor(async () => expect(await db()).not.toBe(first));
  expect(await (await db()).get("notes", "a")).toBe("kept");
});

it("tries again after a connection that couldn't be opened", async () => {
  const db = keptDatabase("refused", 1, { upgrade });
  const open = vi.spyOn(indexedDB, "open").mockImplementationOnce(() => {
    throw new Error("Connection to Indexed Database server lost");
  });
  const refused = (async () => db())();
  await expect(refused).rejects.toThrow("server lost");
  open.mockRestore();
  await (await db()).put("notes", "kept", "a");
});
