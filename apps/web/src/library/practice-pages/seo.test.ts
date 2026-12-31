import { isTemplateAvailable } from "../../../../../templates/feature-flags";
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GLOSSARY } from "@practice-lab/protocol";
import { GUIDE_SLUGS } from "../../guides/slugs";
import {
  ABOUT_DETAIL,
  COMMUNITY_DETAIL,
  GUIDES_DETAIL,
  HOME_DETAIL,
  PRIVACY_DETAIL,
  TEMPLATES_DETAIL,
  TERMS_DETAIL,
  guideDetail,
  practiceDetail,
} from "./search-details";
import {
  LISTED_PRACTICE_PAGES,
  PRACTICE_PAGES,
  practicePageTitle,
  relatedPages,
} from "./seo";
import { homeJsonLd, practiceJsonLd } from "../../../prerender.ts";

const templates = readdirSync("templates")
  .filter((f) => f.endsWith(".html"))
  .map((f) => f.replace(/\.html$/, ""))
  .filter(isTemplateAvailable);

describe("public practice pages", () => {
  it("has exactly one page per built-in tool, with unique readable slugs", () => {
    expect(PRACTICE_PAGES.map((p) => p.file).sort()).toEqual(
      [...templates].sort(),
    );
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
      expect(
        practiceDetail(page.file).length,
        page.slug,
      ).toBeGreaterThanOrEqual(550);
      expect(practiceDetail(page.file).length, page.slug).toBeLessThanOrEqual(
        1200,
      );
      expect(practiceDetail(page.file), page.slug).not.toBe(page.description);
    }
    expect(
      new Set(PRACTICE_PAGES.map((page) => practiceDetail(page.file))).size,
    ).toBe(PRACTICE_PAGES.length);
  });

  it("puts the longer description in structured data and keeps the snippet short", () => {
    const site = "https://practicelabmusic.com";
    for (const page of PRACTICE_PAGES) {
      const data = practiceJsonLd(page, site) as {
        "@graph": { "@type": string; description: string; abstract: string }[];
      };
      const app = data["@graph"].find(
        (node) => node["@type"] === "WebApplication",
      );
      expect(app?.description, page.slug).toBe(practiceDetail(page.file));
      expect(app?.abstract, page.slug).toBe(page.description);
    }
    const home = homeJsonLd(site) as {
      "@graph": { "@type": string; description: string; abstract?: string }[];
    };
    const node = (type: string) =>
      home["@graph"].find((n) => n["@type"] === type);
    expect(node("WebSite")?.description).toBe(HOME_DETAIL);
    expect(node("WebSite")?.abstract).toBeDefined();
    expect(node("WebApplication")?.description).toBe(HOME_DETAIL);
  });

  it("links every page to related ones", () => {
    for (const page of PRACTICE_PAGES)
      expect(relatedPages(page).length, page.slug).toBeGreaterThan(0);
  });

  it("gives every listed page at least two links from other pages", () => {
    const links = new Map(LISTED_PRACTICE_PAGES.map((p) => [p.file, 0]));
    for (const page of LISTED_PRACTICE_PAGES)
      for (const { file } of relatedPages(page))
        links.set(file, (links.get(file) ?? 0) + 1);
    expect([...links].filter(([, count]) => count < 2)).toEqual([]);
  });

  it("leaves templates an admin hid or deleted out of related pages", () => {
    const page = PRACTICE_PAGES[0]!;
    const first = relatedPages(page)[0]!;
    const related = relatedPages(page, 3, (file) => file !== first.file);
    expect(related.map((p) => p.file)).not.toContain(first.file);
    expect(related.length).toBe(3);
  });
});

describe("public page search details", () => {
  it("gives every indexable page a unique longer description", () => {
    const pages = [
      HOME_DETAIL,
      ABOUT_DETAIL,
      GUIDES_DETAIL,
      TEMPLATES_DETAIL,
      COMMUNITY_DETAIL,
      TERMS_DETAIL,
      PRIVACY_DETAIL,
      ...GUIDE_SLUGS.map((slug) => guideDetail(slug)),
    ];
    for (const detail of pages) {
      expect(detail.length).toBeGreaterThanOrEqual(550);
      expect(detail.length).toBeLessThanOrEqual(1200);
    }
    expect(new Set(pages).size).toBe(pages.length);
  });
});

describe("Song Studio's example", () => {
  it("says to turn Loop on before pressing a section, which on its own only goes there", () => {
    const { example } = PRACTICE_PAGES.find((p) => p.file === "song-studio")!;
    expect(example).toContain(
      "Under Loop choose This section, then press Chorus",
    );
    const tool = readFileSync("templates/song-studio.html", "utf8");
    expect(tool).toMatch(/>Loop\s*<select id="loop">/);
    expect(tool).toContain('<option value="section">This section</option>');
  });
});

describe("guides", () => {
  it("the Guides page's search text names the words the glossary has", () => {
    const named = /A short glossary defines ([^.]+)\./.exec(GUIDES_DETAIL)![1]!;
    expect(named.split(/, (?:and )?/)).toEqual(
      GLOSSARY.map(({ term }) => term.toLowerCase()),
    );
  });

  it("every guide is in the pre-render list", async () => {
    const { missingFromSlugs } = await import("../../guides/guides");
    expect(missingFromSlugs()).toEqual([]);
  });
});
