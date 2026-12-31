import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { communityRead, liveRead } from "./live-read.ts";

const root = new URL("./", import.meta.url);

describe("a live read the build needs", () => {
  const failed = (value: string | null) => value === null;
  const sleep = async () => {};

  it("is tried again, then stops the build", async () => {
    const later = vi
      .fn<() => Promise<string | null>>()
      .mockResolvedValueOnce(null)
      .mockResolvedValue("read");
    expect(await liveRead("it", later, failed, sleep)).toBe("read");
    expect(later).toHaveBeenCalledTimes(2);
    const never = vi.fn(async () => null);
    await expect(liveRead("the list", never, failed, sleep)).rejects.toThrow(
      "Couldn't read the list",
    );
    expect(never).toHaveBeenCalledTimes(4);
  });

  it("knows a Community page that was read from one that wasn't", () => {
    const page = readFileSync(
      new URL("src/community/CommunityPage.tsx", root),
      "utf8",
    );
    const none = "Nobody has published a tool yet.";
    expect(page).toContain(none);
    expect(communityRead(`<p>${none} Open one of</p>`)).toBe(true);
    expect(communityRead('<a href="/community/abc-1">Loop</a>')).toBe(true);
    expect(communityRead('<a href="/community">Community</a> 0 tools')).toBe(
      false,
    );
  });
});
