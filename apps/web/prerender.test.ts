import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GUIDE_DATES } from "./src/guides/dates.ts";
import { GUIDE_SLUGS } from "./src/guides/slugs.ts";
import { TOOL_GUIDES, toolGuidePath } from "./src/guides/tools/tool-guides.ts";
import {
  PAGE_SOURCES,
  isoDay,
  pageChanged,
  SITEMAP_OPEN,
  communityJsonLd,
  fillShell,
  appBannerTag,
  headTags,
  homeJsonLd,
  llmsTxt,
  pageImagePath,
  practiceJsonLd,
  primaryImage,
  publicPages,
  sitemapEntry,
  toolGuideJsonLd,
  type CommunityFacts,
} from "./prerender.ts";
import {
  PAGE_ART,
  PRACTICE_PAGES,
  guideArt,
  practiceImageSrc,
  robotsContent,
} from "./src/library/practice-pages/seo.ts";

const SHELL = `<html><head><title>Practice Lab</title></head><body><div id="root"></div></body></html>`;

/** The built page shell, as the production plugin rewrites it. */
function builtShell(options: { analyticsToken?: string; native?: boolean }) {
  const plugin = publicPages({
    templatesDir: "templates",
    siteUrl: "https://practicelabmusic.com",
    ...options,
  });
  const transform = plugin.transformIndexHtml;
  if (typeof transform !== "function")
    throw new Error("transformIndexHtml should be a function");
  // The hook's second argument is Vite's transform context. This beacon doesn't use it.
  const html = (transform as (html: string) => string).call(plugin, SHELL);
  if (typeof html !== "string") throw new Error("expected a page string");
  return html;
}

describe("Cloudflare Web Analytics beacon", () => {
  it("adds the beacon, and counts in-app navigation, when a token is set", () => {
    const html = builtShell({ analyticsToken: "abc" });
    expect(html).toContain(
      "https://static.cloudflareinsights.com/beacon.min.js",
    );
    expect(html).toContain(
      "data-cf-beacon='{&quot;token&quot;:&quot;abc&quot;,&quot;spa&quot;:true}'",
    );
  });

  it("leaves the beacon out of the phone app, and out when no token is set", () => {
    expect(builtShell({ analyticsToken: "abc", native: true })).not.toContain(
      "cloudflareinsights",
    );
    expect(builtShell({})).not.toContain("cloudflareinsights");
  });
});

describe("fillShell", () => {
  it("links the page's own stylesheets in the head, once each, leaving out the shell's and other origins'", () => {
    const shell = `<head><link rel="stylesheet" crossorigin href="/assets/index-A1.css"><!-- page-meta --><!-- /page-meta --></head><body><div id="root"></div></body>`;
    const meta = /<!-- page-meta -->[\s\S]*?<!-- \/page-meta -->/;
    const out = fillShell(shell, meta, "<title>t</title>", "<main></main>", [
      "/assets/index-A1.css",
      "/assets/PracticePage-B2.css",
      "/assets/PracticePage-B2.css",
      "https://example.com/x.css",
      "/assets/ToolFrame-C3.css",
    ]);
    expect(out).toBe(
      `<head><link rel="stylesheet" crossorigin href="/assets/index-A1.css"><title>t</title>` +
        `<link rel="stylesheet" crossorigin href="/assets/PracticePage-B2.css">` +
        `<link rel="stylesheet" crossorigin href="/assets/ToolFrame-C3.css"></head>` +
        `<body><div id="root"><main></main></div></body>`,
    );
  });

  it("preloads the build's font files the page used", () => {
    const shell = `<head><!-- page-meta --><!-- /page-meta --></head><body><div id="root"></div></body>`;
    const meta = /<!-- page-meta -->[\s\S]*?<!-- \/page-meta -->/;
    const out = fillShell(
      shell,
      meta,
      "",
      "",
      [],
      [
        "/assets/inter-latin-wght-normal-X1.woff2",
        "/assets/inter-latin-wght-normal-X1.woff2",
        "/assets/notes.woff",
      ],
    );
    expect(out).toBe(
      `<head><link rel="preload" as="font" type="font/woff2" crossorigin href="/assets/inter-latin-wght-normal-X1.woff2"></head>` +
        `<body><div id="root"></div></body>`,
    );
  });

  it("puts community text in the page literally, even with $& $` $' patterns (bug hunt)", () => {
    const shell = `<head><!-- page-meta --><title>x</title><!-- /page-meta --></head><body><div id="root"></div></body>`;
    const meta = /<!-- page-meta -->[\s\S]*?<!-- \/page-meta -->/;
    const head = "<title>Price $& $` $' $$ $1 | Practice Lab community</title>";
    const root = "<h1>Tool $& and $` and $' and $$</h1>";
    expect(fillShell(shell, meta, head, root)).toBe(
      `<head>${head}</head><body><div id="root">${root}</div></body>`,
    );
  });
});

const SITE = "https://practicelabmusic.com";
const tool = (extra: Partial<CommunityFacts> = {}): CommunityFacts => ({
  path: "/community/sam-drill-1",
  title: "Swing Drill",
  description: "Practice swung eighths against a ride pattern.",
  indexable: true,
  category: "Rhythm",
  instrument: "drums and percussion",
  level: "beginner",
  version: "3",
  published: "2026-11-30",
  updated: "2026-12-07",
  ratingAverage: "",
  ratingCount: "0",
  owner: "Sam",
  ...extra,
});
type Graph = { "@graph": Record<string, unknown>[] };

describe("communityJsonLd", () => {
  it("describes the tool with its category, audience, dates, publisher and breadcrumb", () => {
    const [app, crumbs] = (communityJsonLd(tool(), SITE) as Graph)["@graph"];
    expect(app).toMatchObject({
      "@type": "WebApplication",
      name: "Swing Drill",
      url: `${SITE}/community/sam-drill-1`,
      applicationSubCategory: "Rhythm",
      softwareVersion: "3",
      datePublished: "2026-11-30",
      dateModified: "2026-12-07",
      audience: { audienceType: "drums and percussion, beginner" },
    });
    expect(app).toMatchObject({ author: { "@type": "Person", name: "Sam" } });
    expect(app).not.toHaveProperty("aggregateRating");
    expect(
      (crumbs!.itemListElement as { item: string }[]).map((i) => i.item),
    ).toEqual([
      `${SITE}/`,
      `${SITE}/community`,
      `${SITE}/community/sam-drill-1`,
    ]);
  });

  it("adds the average rating only with at least three real ratings", () => {
    const rating = (average: string, count: string) =>
      (
        communityJsonLd(
          tool({ ratingAverage: average, ratingCount: count }),
          SITE,
        ) as Graph
      )["@graph"][0]!.aggregateRating;
    expect(rating("9", "2")).toBeUndefined();
    expect(rating("", "5")).toBeUndefined();
    expect(rating("11", "5")).toBeUndefined();
    expect(rating("8.666", "3")).toEqual({
      "@type": "AggregateRating",
      ratingValue: 8.7,
      ratingCount: 3,
      bestRating: 10,
      worstRating: 1,
    });
  });

  it("leaves out dates and versions it can't trust", () => {
    const [app] = (
      communityJsonLd(
        tool({
          published: "",
          updated: "soon",
          version: "x",
          instrument: "",
          level: "",
          owner: " ",
        }),
        SITE,
      ) as Graph
    )["@graph"];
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
    community: [
      tool(),
      tool({
        path: "/community/thin-1",
        title: "Thin [one]",
        indexable: false,
      }),
    ],
  });

  it("starts with the site name and summary, as llmstxt.org lays it out", () => {
    expect(text).toMatch(/^# Practice Lab Music\n\n> /);
  });

  it("lists every free practice page and guide with full addresses", () => {
    for (const page of PRACTICE_PAGES)
      expect(text).toContain(`(${SITE}/practice/${page.slug})`);
    expect(text).toContain(`- [Build a tool](${SITE}/guides/build-a-tool)`);
  });

  it("lists indexable community tools only", () => {
    expect(text).toContain(
      `- [Swing Drill](${SITE}/community/sam-drill-1): Practice swung eighths against a ride pattern.`,
    );
    expect(text).not.toContain("thin-1");
  });
});

const robots = (html: string) =>
  [...html.matchAll(/<meta name="robots" content="([^"]*)" \/>/g)].map(
    (m) => m[1],
  );

describe("robots meta (thumbnails in search)", () => {
  it("allows large image previews on indexable pages and says noindex otherwise", () => {
    expect(robotsContent(true)).toBe("max-image-preview:large");
    expect(robotsContent(false)).toBe("noindex");
  });

  it("puts exactly one robots tag in a page's head", () => {
    expect(robots(headTags({ title: "T", description: "D" }))).toEqual([
      "max-image-preview:large",
    ]);
    expect(
      robots(headTags({ title: "T", description: "D", noindex: true })),
    ).toEqual(["noindex"]);
  });

  it("a pre-rendered community tool carries max-image-preview when indexable, and only noindex when thin or under review", () => {
    const shell = `<head><!-- page-meta --><title>x</title><!-- /page-meta --></head><body><div id="root"></div></body>`;
    const meta = /<!-- page-meta -->[\s\S]*?<!-- \/page-meta -->/;
    // As prerender-snapshots.ts writes a community tool's page: noindex when not indexable.
    const render = (facts: CommunityFacts) =>
      fillShell(
        shell,
        meta,
        headTags({
          title: facts.title,
          description: facts.description,
          url: `${SITE}${facts.path}`,
          jsonLd: communityJsonLd(facts, SITE),
          noindex: !facts.indexable,
        }),
        "<h1>x</h1>",
      );
    const indexable = render(tool());
    expect(robots(indexable)).toEqual(["max-image-preview:large"]);
    const hidden = render(tool({ indexable: false }));
    expect(robots(hidden)).toEqual(["noindex"]);
    expect(hidden).not.toContain("max-image-preview");
  });
});

describe("sitemap images", () => {
  it("adds an <image:image> per picture, with site paths made absolute", () => {
    expect(
      sitemapEntry(SITE, "/about", "2026-12-07", ["/social/about.jpg"]),
    ).toBe(
      `  <url><loc>${SITE}/about</loc><lastmod>2026-12-07</lastmod><image:image><image:loc>${SITE}/social/about.jpg</image:loc></image:image></url>`,
    );
    expect(
      sitemapEntry(SITE, "/community/sam-drill-1", undefined, [
        "https://api.example.com/community-image/sam-drill-1.jpg?v=2&x=1",
      ]),
    ).toContain(
      "<image:image><image:loc>https://api.example.com/community-image/sam-drill-1.jpg?v=2&amp;x=1</image:loc></image:image>",
    );
    expect(sitemapEntry(SITE, "/terms")).toBe(
      `  <url><loc>${SITE}/terms</loc></url>`,
    );
  });

  it("uses each page's own og:image picture", () => {
    expect(pageImagePath("/")).toBe(PAGE_ART.home);
    expect(pageImagePath("/guides")).toBe(PAGE_ART.guides);
    expect(pageImagePath("/templates")).toBe(PAGE_ART.templates);
    for (const slug of GUIDE_SLUGS)
      expect(pageImagePath(`/guides/${slug}`)).toBe(guideArt(slug));
    for (const page of PRACTICE_PAGES)
      expect(pageImagePath(`/practice/${page.slug}`)).toBe(
        practiceImageSrc(page),
      );
    expect(pageImagePath("/accuracy")).toBe(PAGE_ART.accuracy);
    expect(pageImagePath("/pricing")).toBe(PAGE_ART.pricing);
    for (const path of [
      "/terms",
      "/privacy",
      "/practice/no-such-tool",
      "/community/sam-drill-1",
    ])
      expect(pageImagePath(path)).toBeUndefined();
  });

  it("the build's sitemap declares the image namespace and lists the pages' pictures", () => {
    const dir = mkdtempSync(join(tmpdir(), "sitemap-"));
    try {
      const plugin = publicPages({
        templatesDir: "templates",
        siteUrl: `${SITE}/`,
      });
      (plugin.writeBundle as (output: { dir: string }) => void)({ dir });
      const xml = readFileSync(join(dir, "sitemap.xml"), "utf8");
      expect(xml).toContain(SITEMAP_OPEN);
      expect(SITEMAP_OPEN).toContain(
        'xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"',
      );
      expect(xml).toMatch(
        new RegExp(
          `<loc>${SITE}/guides</loc>(<lastmod>[^<]+</lastmod>)?<image:image><image:loc>${SITE}${PAGE_ART.guides}</image:loc></image:image></url>`,
        ),
      );
      const first = PRACTICE_PAGES[0]!;
      expect(xml).toContain(
        `<image:loc>${SITE}${practiceImageSrc(first)}</image:loc>`,
      );
      expect(xml).toMatch(
        new RegExp(
          `<loc>${SITE}/terms</loc><lastmod>\\d{4}-\\d{2}-\\d{2}</lastmod></url>`,
        ),
      );
      expect(xml.match(/<image:image>/g)!.length).toBe(
        7 + GUIDE_SLUGS.length + TOOL_GUIDES.length + PRACTICE_PAGES.length,
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("a tool's guide in search", () => {
  const guide = TOOL_GUIDES[0]!;
  const practice = PRACTICE_PAGES.find((page) => page.file === guide.file)!;

  it("has the tool's own picture, and the day its words changed", () => {
    expect(pageImagePath(toolGuidePath(guide))).toBe(
      practiceImageSrc(practice),
    );
    expect(pageChanged(toolGuidePath(guide))).toBe(guide.updated);
  });

  it("is an article about the tool on its practice page, not a second page for the tool", () => {
    const [article, crumbs] = toolGuideJsonLd(guide, SITE)["@graph"] as Record<
      string,
      unknown
    >[];
    expect(article).toMatchObject({
      "@type": "TechArticle",
      headline: guide.title,
      url: `${SITE}/guides/${practice.slug}-guide`,
      about: { "@id": `${SITE}/practice/${practice.slug}#app` },
    });
    expect(JSON.stringify(practiceJsonLd(practice, SITE))).toContain(
      `"@id":"${SITE}/practice/${practice.slug}#app"`,
    );
    expect(crumbs).toMatchObject({ "@type": "BreadcrumbList" });
  });
});

describe("primaryImageOfPage (the page's preferred thumbnail in structured data)", () => {
  type Node = Record<string, unknown> & { "@type": string };
  const graph = (data: object) => (data as { "@graph": Node[] })["@graph"];
  const webPage = (data: object) =>
    graph(data).find((node) => node["@type"] === "WebPage");

  it("describes a picture with its size: 1200 × 630 for the site's art, 800 × 420 for a community picture", () => {
    expect(primaryImage(`${SITE}/social/home.jpg`, "Home")).toEqual({
      "@type": "ImageObject",
      url: `${SITE}/social/home.jpg`,
      contentUrl: `${SITE}/social/home.jpg`,
      width: 1200,
      height: 630,
      caption: "Home",
    });
    expect(
      primaryImage("https://worker.example/community-image/a.jpg"),
    ).toMatchObject({ width: 800, height: 420 });
  });

  it("the home page's WebPage points at its og:image and its app", () => {
    const page = webPage(homeJsonLd(SITE))!;
    expect(page).toMatchObject({
      "@id": `${SITE}/#webpage`,
      url: `${SITE}/`,
      primaryImageOfPage: { url: `${SITE}${PAGE_ART.home}` },
      mainEntity: { "@id": `${SITE}/#app` },
    });
    expect(
      graph(homeJsonLd(SITE)).some(
        (node) =>
          node["@id"] === `${SITE}/#app` && node["@type"] === "WebApplication",
      ),
    ).toBe(true);
  });

  it("every practice page's WebPage uses its own picture", () => {
    for (const page of PRACTICE_PAGES) {
      expect(
        webPage(practiceJsonLd(page, SITE))!.primaryImageOfPage,
        page.slug,
      ).toMatchObject({
        url: `${SITE}${practiceImageSrc(page)}`,
        width: 1200,
        height: 630,
      });
    }
  });

  it("a community tool gets one only when it has a picture", () => {
    const image = "https://worker.example/community-image/sam-drill-1.jpg";
    expect(webPage(communityJsonLd(tool({ image }), SITE))).toMatchObject({
      primaryImageOfPage: { url: image, width: 800, height: 420 },
      mainEntity: { "@id": `${SITE}/community/sam-drill-1#app` },
    });
    expect(webPage(communityJsonLd(tool(), SITE))).toBeUndefined();
  });
});

describe("Smart App Banner (phone app plan M16)", () => {
  it("names the app and opens the same page in it", () => {
    expect(appBannerTag("https://practicelabmusic.com/about", "123")).toBe(
      '<meta name="apple-itunes-app" content="app-id=123, app-argument=https://practicelabmusic.com/about" />',
    );
  });

  it("is left out with no App Store listing, and on pages kept out of search", () => {
    expect(appBannerTag("https://practicelabmusic.com/", null)).toBe("");
    expect(
      headTags({ title: "T", description: "D", noindex: true }),
    ).not.toContain("apple-itunes-app");
  });
});

describe("page dates", () => {
  it("come from files that exist, so a moved one is noticed", () => {
    for (const path of Object.values(PAGE_SOURCES).flat())
      expect(existsSync(path), path).toBe(true);
  });

  it("find every tool's own entry", () => {
    const copy = readFileSync("apps/web/src/library/practice-pages/seo.ts", "utf8");
    for (const page of PRACTICE_PAGES)
      expect(copy, page.file).toContain(`...practiceRoute("${page.file}"),`);
  });

  it("are a guide's and a legal page's own stated dates", () => {
    expect(pageChanged("/guides/practice-routines")).toBe(
      GUIDE_DATES["practice-routines"].updated,
    );
    expect(pageChanged("/terms")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(pageChanged("/privacy")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(isoDay("28 December 2026")).toBe("2026-12-28");
    expect(isoDay(undefined)).toBeUndefined();
    expect(pageChanged("/community/sam-drill-1")).toBeUndefined();
  });
});
