import { describe, expect, it } from "vitest";
import { TAB_PATHS, tabFor } from "./TabBar";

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
