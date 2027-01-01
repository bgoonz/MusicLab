import { beforeAll, describe, expect, it } from "vitest";
import type { MemoryItem } from "../../../saving/memory";

let shelfDetails: typeof import("./shelf").shelfDetails;
beforeAll(async () => {
  (globalThis as { HTMLElement?: unknown }).HTMLElement ??= class {};
  ({ shelfDetails } = await import("./shelf"));
});

const now = new Date(2026, 11, 19, 12).getTime();
const item = (here: boolean) =>
  ({
    updatedAt: now,
    file: { name: "a.gz", size: 3_000, here },
  }) as unknown as MemoryItem;

describe("the small line under a shelf item's name", () => {
  it("says the date and the file size", () => {
    expect(shelfDetails(item(true), now)).toBe("Today · 3 KB");
  });
  it("leaves the size out with no-size, but never that the file is elsewhere", () => {
    expect(shelfDetails(item(true), now, false)).toBe("Today");
    expect(shelfDetails(item(false), now, false)).toBe(
      "Today · file on another device",
    );
  });
});
