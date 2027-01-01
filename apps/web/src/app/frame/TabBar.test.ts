import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TAB_PATHS, labelFit, tabFor, tabTap } from "./TabBar";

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

  it("has My files between Templates and Settings, lit on the pages under it", () => {
    expect(TAB_PATHS).toEqual([
      "/",
      "/community",
      "/templates",
      "/files",
      "/settings",
    ]);
    expect(tabFor("/files")).toBe("/files");
    expect(tabFor("/files/connect")).toBe("/files");
    expect(tabTap("/files", "/files")).toBe("scroll-top");
    expect(tabTap("/files/connect", "/files")).toBe("first-page");
  });

  it("puts My files under Library in a build without the file library", () => {
    expect(tabFor("/files", false)).toBe("/");
  });

  it("matches whole path segments only", () => {
    expect(tabFor("/filesystem")).toBe("/");
    expect(tabFor("/templates-old")).toBe("/");
    expect(tabFor("/aboutface")).toBe("/");
  });
});

describe("what floats above the tab bar", () => {
  const css = (file: string) =>
    readFileSync(new URL(`../../${file}`, import.meta.url), "utf8");

  it("clears it at every size that shows it", () => {
    expect(css("app/frame/TabBar.module.css")).toContain(
      "@media (max-width: 960px), (max-width: 1020px) and (max-height: 500px) {\n  .tab-bar {",
    );
    // Dropped to the bottom of the screen only where there is no tab bar.
    for (const [file, name] of [
      ["app/interaction/undo-and-retry/UndoMessage.module.css", "undo-region"],
      ["files/saving/SavedToast.module.css", "saved-toast"],
    ])
      expect(css(file!), file).toContain(
        `@media (min-width: 1021px), (min-width: 961px) and (min-height: 501px) {\n  :global(html.native-app) .${name} {`,
      );
    expect(css("app/settings/SettingsPage.module.css")).toMatch(
      /@media \(max-width: 960px\), \(max-width: 1020px\) and \(max-height: 500px\) \{\s*:global\(html\.native-app\) \.settings-status \{\s*bottom: calc\(\s*var\(--tab-bar-height\)/,
    );
  });
});

it("an iPad held sideways keeps its layout while the keyboard is up, which leaves it as low as a phone", () => {
  const src = new URL("../../", import.meta.url);
  const byHeightAlone = readdirSync(src, { recursive: true, encoding: "utf8" })
    .filter((file) => /\.(css|tsx?)$/.test(file) && !file.includes(".test."))
    .flatMap((file) =>
      [
        ...readFileSync(new URL(file, src), "utf8").matchAll(
          /[^,\n]*\((?:max-height: 500|min-height: 501)px\)[^,\n]*/g,
        ),
      ].map((match) => `${file}: ${match[0].trim()}`),
    )
    .filter((query) => !/\((?:max|min)-width: \d+px\)/.test(query));
  // A dialog only has to fit the height there is.
  expect(byHeightAlone).toEqual(["global.css: @media (max-height: 500px) {"]);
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

describe("the tabs' labels", () => {
  it("keep their size where they fit, with room between them", () => {
    expect(labelFit([40, 60, 50, 40, 50], 304)).toBe(1);
  });
  it("shrink alike to stay whole on a narrow phone", () => {
    const widths = [74, 81, 64, 57, 99];
    const fit = labelFit(widths, 304);
    expect(fit).toBeLessThan(1);
    const used = widths.reduce((sum, width) => sum + width * fit, 0);
    expect(used + 5 * 6).toBeCloseTo(304);
  });
  it("stay as they are before the bar has a size", () => {
    expect(labelFit([0, 0], 0)).toBe(1);
  });
});
