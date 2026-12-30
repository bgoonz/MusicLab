import { describe, expect, it } from "vitest";
import { TAB_PATHS, tabFor, tabTap } from "./TabBar";

describe("the app's tab bar", () => {
  it("lights each tab on its own page", () => {
    for (const path of TAB_PATHS) expect(tabFor(path)).toBe(path);
  });

  it("keeps a tab lit on the pages under it", () => {
    expect(tabFor("/templates/looper")).toBe("/templates");
    expect(tabFor("/practice/interval-ear-training")).toBe("/templates");
    expect(tabFor("/community/abc123")).toBe("/community");
    expect(tabFor("/u/someone")).toBe("/community");
    expect(tabFor("/guides/how-to-practice")).toBe("/settings");
    expect(tabFor("/about")).toBe("/settings");
  });

  it("puts your own things, and anything else, under Library", () => {
    for (const path of [
      "/t/abc",
      "/tools",
      "/calendar",
      "/lessons/new",
      "/nope",
    ])
      expect(tabFor(path)).toBe("/");
  });

  it("matches whole path segments only", () => {
    expect(tabFor("/templates-old")).toBe("/");
    expect(tabFor("/aboutface")).toBe("/");
  });
});

describe("tapping a tab", () => {
  it("scrolls to the top when you are on that tab's first page", () => {
    for (const path of TAB_PATHS) expect(tabTap(path, path)).toBe("scroll-top");
  });

  it("goes back to the first page from a page under the lit tab", () => {
    expect(tabTap("/templates/looper", "/templates")).toBe("first-page");
    expect(tabTap("/practice/interval-ear-training", "/templates")).toBe(
      "first-page",
    );
    expect(tabTap("/privacy", "/settings")).toBe("first-page");
    expect(tabTap("/t/abc", "/")).toBe("first-page");
  });

  it("opens another tab at its first page", () => {
    expect(tabTap("/", "/templates")).toBe("open");
    expect(tabTap("/templates/looper", "/")).toBe("open");
    expect(tabTap("/community/abc", "/settings")).toBe("open");
  });
});
