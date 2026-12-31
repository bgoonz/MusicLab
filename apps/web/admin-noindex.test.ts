// Admin (and Admin → Docs) is never for search engines: the hosting header, the static page head,
// and the sitemap and llms.txt all keep /admin out. The Worker's /free/admin/* answers carry
// X-Robots-Tag too (apps/worker/src/admin/app-admin.test.ts, "marks every admin answer noindex").
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { headTags, llmsTxt, publicPages } from "./prerender.ts";
import { PRACTICE_PAGES } from "./src/library/practice-pages/seo.ts";

const SITE = "https://practicelabmusic.com";
const root = new URL("../../", import.meta.url);
const firebase = JSON.parse(
  readFileSync(new URL("firebase.json", root), "utf8"),
) as {
  hosting: {
    rewrites: { source: string; destination: string }[];
    headers: { source: string; headers: { key: string; value: string }[] }[];
  };
};

describe("admin is never indexed", () => {
  it("hosting sends X-Robots-Tag: noindex on /admin and every page under it", () => {
    for (const source of ["/admin", "/admin/**"]) {
      const rule = firebase.hosting.headers.find((h) => h.source === source);
      expect(rule?.headers, source).toContainEqual({
        key: "X-Robots-Tag",
        value: "noindex, nofollow",
      });
    }
  });

  it("serves /admin from app.html, whose static head says noindex before any script runs", () => {
    for (const source of ["/admin", "/admin/**"])
      expect(
        firebase.hosting.rewrites.find((r) => r.source === source)?.destination,
        source,
      ).toBe("/app.html");
    // prerender-snapshots.ts writes app.html with shellHead(…, false): an unindexed head.
    const snapshots = readFileSync(
      new URL("prerender-snapshots.ts", import.meta.url),
      "utf8",
    );
    expect(snapshots).toMatch(
      /join\(dist, "app\.html"\),\s*shell\.replace\(PAGE_META, shellHead\("Practice Lab", false\)\)/,
    );
    expect(snapshots).toMatch(/noindex: !index/);
    expect(
      headTags({ title: "Practice Lab", description: "x", noindex: true }),
    ).toMatch(/<meta name="robots" content="noindex[^"]*"/);
  });

  it("keeps /admin out of sitemap.xml, robots' sitemap and llms.txt", () => {
    const dir = mkdtempSync(join(tmpdir(), "admin-noindex-"));
    try {
      (
        publicPages({ templatesDir: "templates", siteUrl: `${SITE}/` })
          .writeBundle as (output: { dir: string }) => void
      )({ dir });
      expect(readFileSync(join(dir, "sitemap.xml"), "utf8")).not.toMatch(
        /\/admin/,
      );
      expect(readFileSync(join(dir, "robots.txt"), "utf8")).not.toMatch(
        /\/admin/,
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
    expect(
      llmsTxt(SITE, { practice: PRACTICE_PAGES, guides: [], community: [] }),
    ).not.toMatch(/\/admin/);
  });
});
