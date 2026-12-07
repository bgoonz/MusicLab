import { describe, expect, it } from "vitest";
import { communityJsonLd, fillShell, llmsTxt, type CommunityFacts } from "./prerender.ts";
import { PRACTICE_PAGES } from "./src/library/seo.ts";

describe("fillShell", () => {
  it("puts community text in the page literally, even with $& $` $' patterns (bug hunt)", () => {
    const shell = `<head><!-- page-meta --><title>x</title><!-- /page-meta --></head><body><div id="root"></div></body>`;
    const meta = /<!-- page-meta -->[\s\S]*?<!-- \/page-meta -->/;
    const head = "<title>Price $& $` $' $$ $1 | Practice Lab community</title>";
    const root = "<h1>Tool $& and $` and $' and $$</h1>";
    expect(fillShell(shell, meta, head, root)).toBe(`<head>${head}</head><body><div id="root">${root}</div></body>`);
  });
});

const SITE = "https://practicelabmusic.com";
const tool = (extra: Partial<CommunityFacts> = {}): CommunityFacts => ({
  path: "/community/sam-drill-1", title: "Swing Drill", description: "Practice swung eighths against a ride pattern.", indexable: true,
  category: "Rhythm", instrument: "drums and percussion", level: "beginner", version: "3", published: "2026-11-30", updated: "2026-12-07",
  ratingAverage: "", ratingCount: "0", owner: "Sam", ...extra,
});
type Graph = { "@graph": Record<string, unknown>[] };

describe("communityJsonLd", () => {
  it("describes the tool with its category, audience, dates, publisher and breadcrumb", () => {
    const [app, crumbs] = (communityJsonLd(tool(), SITE) as Graph)["@graph"];
    expect(app).toMatchObject({
      "@type": "WebApplication", name: "Swing Drill", url: `${SITE}/community/sam-drill-1`, applicationSubCategory: "Rhythm",
      softwareVersion: "3", datePublished: "2026-11-30", dateModified: "2026-12-07", audience: { audienceType: "drums and percussion, beginner" },
    });
    expect(app).toMatchObject({ author: { "@type": "Person", name: "Sam" } });
    expect(app).not.toHaveProperty("aggregateRating");
    expect((crumbs!.itemListElement as { item: string }[]).map((i) => i.item)).toEqual([`${SITE}/`, `${SITE}/community`, `${SITE}/community/sam-drill-1`]);
  });

  it("adds the average rating only with at least three real ratings", () => {
    const rating = (average: string, count: string) => (communityJsonLd(tool({ ratingAverage: average, ratingCount: count }), SITE) as Graph)["@graph"][0]!.aggregateRating;
    expect(rating("9", "2")).toBeUndefined();
    expect(rating("", "5")).toBeUndefined();
    expect(rating("11", "5")).toBeUndefined();
    expect(rating("8.666", "3")).toEqual({ "@type": "AggregateRating", ratingValue: 8.7, ratingCount: 3, bestRating: 10, worstRating: 1 });
  });

  it("leaves out dates and versions it can't trust", () => {
    const [app] = (communityJsonLd(tool({ published: "", updated: "soon", version: "x", instrument: "", level: "", owner: " " }), SITE) as Graph)["@graph"];
    expect(app).not.toHaveProperty("datePublished");
    expect(app).not.toHaveProperty("dateModified");
    expect(app).not.toHaveProperty("softwareVersion");
    expect(app).not.toHaveProperty("audience");
    expect(app).not.toHaveProperty("author");
  });
});

describe("llmsTxt", () => {
  const text = llmsTxt(SITE, {
    practice: PRACTICE_PAGES,
    guides: [{ path: "/guides/build-a-tool", title: "Build a tool" }],
    community: [tool(), tool({ path: "/community/thin-1", title: "Thin [one]", indexable: false })],
  });

  it("starts with the site name and summary, as llmstxt.org lays it out", () => {
    expect(text).toMatch(/^# Practice Lab Music\n\n> /);
  });

  it("lists every free practice page and guide with full addresses", () => {
    for (const page of PRACTICE_PAGES) expect(text).toContain(`(${SITE}/practice/${page.slug})`);
    expect(text).toContain(`- [Build a tool](${SITE}/guides/build-a-tool)`);
  });

  it("lists indexable community tools only", () => {
    expect(text).toContain(`- [Swing Drill](${SITE}/community/sam-drill-1): Practice swung eighths against a ride pattern.`);
    expect(text).not.toContain("thin-1");
  });
});
