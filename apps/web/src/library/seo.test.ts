import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PRACTICE_PAGES, practicePageTitle, relatedPages } from "./seo";

const templates = readdirSync("templates").filter((f) => f.endsWith(".html")).map((f) => f.replace(/\.html$/, ""));

describe("public practice pages", () => {
  it("has exactly one page per built-in tool, with unique readable slugs", () => {
    expect(PRACTICE_PAGES.map((p) => p.file).sort()).toEqual([...templates].sort());
    const slugs = PRACTICE_PAGES.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("keeps branded titles and descriptions concise for search previews", () => {
    for (const page of PRACTICE_PAGES) {
      const title = practicePageTitle(page);
      expect(title, page.slug).toMatch(/ · Practice Lab Music$/);
      expect(title.length, page.slug).toBeLessThanOrEqual(60);
      expect(page.description.length, page.slug).toBeLessThanOrEqual(160);
    }
  });

  it("links every page to related ones", () => {
    for (const page of PRACTICE_PAGES) expect(relatedPages(page).length, page.slug).toBeGreaterThan(0);
  });
});

describe("guides", () => {
  it("every guide is in the pre-render list", async () => {
    const { missingFromSlugs } = await import("../guides/guides");
    expect(missingFromSlugs()).toEqual([]);
  });
});
