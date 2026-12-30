import { readFileSync } from "node:fs";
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

describe("what floats above the tab bar", () => {
  const css = (file: string) =>
    readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

  it("clears it at every size that shows it", () => {
    expect(css("app/TabBar.module.css")).toContain(
      "@media (max-width: 960px), (max-height: 500px) {\n  .tab-bar {",
    );
    // Dropped to the bottom of the screen only where there is no tab bar.
    for (const [file, name] of [
      ["app/UndoMessage.module.css", "undo-region"],
      ["files/SavedToast.module.css", "saved-toast"],
    ])
      expect(css(file!), file).toContain(
        `@media (min-width: 961px) and (min-height: 501px) {\n  :global(html.native-app) .${name} {`,
      );
    expect(css("app/SettingsPage.module.css")).toMatch(
      /@media \(max-width: 960px\), \(max-height: 500px\) \{\s*:global\(html\.native-app\) \.settings-status \{\s*bottom: calc\(\s*var\(--tab-bar-height\)/,
    );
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
