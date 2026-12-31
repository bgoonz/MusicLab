import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { CommunityToolLoading } from "./src/community/CommunityToolPage";
import {
  communityRead,
  communityToolGone,
  communityToolUnread,
  liveRead,
  UnreadError,
} from "./live-read.ts";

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
    await expect(liveRead("a tool", never, failed, sleep)).rejects.toThrow(
      UnreadError,
    );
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

  it("knows a Community tool's page that is still loading, or was unpublished, from one that shows its tool", () => {
    const gone = "This tool isn't published any more.";
    const loading = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        null,
        createElement(CommunityToolLoading, {
          error: null,
          slow: false,
          onRetry: () => {},
        }),
      ),
    );
    const refused = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        null,
        createElement(CommunityToolLoading, {
          error: new Error("No answer"),
          slow: false,
          onRetry: () => {},
        }),
      ),
    );
    expect(communityToolUnread(loading)).toBe(true);
    expect(communityToolUnread(refused)).toBe(true);
    const page = readFileSync(
      new URL("src/community/CommunityToolPage.tsx", root),
      "utf8",
    );
    expect(page).toContain(gone);
    expect(communityToolGone(`<p>${gone}</p>`)).toBe(true);
    const shown = '<article data-testid="community-entry">Loop</article>';
    expect([communityToolUnread(shown), communityToolGone(shown)]).toEqual([
      false,
      false,
    ]);
    // The page is waited for while it loads, and one that couldn't be read is never taken for unpublished.
    const build = readFileSync(new URL("prerender-snapshots.ts", root), "utf8");
    expect(build).toContain(
      `document.querySelector('[data-testid="community-tool-loading"]')`,
    );
    expect(build).toContain("(s) => communityToolUnread(s.html)");
    expect(build).not.toContain('snap.title === "Practice Lab community"');
  });
});
