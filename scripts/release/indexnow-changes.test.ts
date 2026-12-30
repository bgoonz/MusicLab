import { describe, expect, it, vi } from "vitest";
import { join } from "node:path";
import {
  changedUrls,
  fetchSitemap,
  indexNowKey,
  notifyIndexNow,
  sitemapPages,
} from "./indexnow-changes.mjs";

const SITE = "https://practicelabmusic.com";
const map = (...entries: [string, string?][]) =>
  `<?xml version="1.0"?>\n<urlset>\n${entries.map(([path, day]) => `  <url><loc>${SITE}${path}</loc>${day ? `<lastmod>${day}</lastmod>` : ""}</url>`).join("\n")}\n</urlset>`;

describe("IndexNow after a deploy", () => {
  it("reads a sitemap's pages and dates", () => {
    expect([...sitemapPages(map(["/", "2026-12-07"], ["/about"]))]).toEqual([
      [`${SITE}/`, "2026-12-07"],
      [`${SITE}/about`, ""],
    ]);
  });

  it("sends only pages that were added, removed or re-dated", () => {
    const before = map(
      ["/", "2026-12-06"],
      ["/about", "2026-12-06"],
      ["/community/a-1", "2026-12-01"],
      ["/community/gone", "2026-12-01"],
    );
    const after = map(
      ["/", "2026-12-07"],
      ["/about", "2026-12-06"],
      ["/community/a-1", "2026-12-01"],
      ["/community/new-2", "2026-12-07"],
    );
    expect(changedUrls(before, after, SITE).sort()).toEqual(
      [`${SITE}/`, `${SITE}/community/gone`, `${SITE}/community/new-2`].sort(),
    );
  });

  it("sends nothing when the live sitemap couldn't be read, and never another site's pages", () => {
    expect(changedUrls(null, map(["/"]), SITE)).toEqual([]);
    expect(
      changedUrls(
        map(),
        `<urlset><url><loc>https://elsewhere.example/x</loc></url></urlset>`,
        SITE,
      ),
    ).toEqual([]);
  });

  it("finds the public key in the Worker's settings", () => {
    expect(indexNowKey(join(import.meta.dirname, "../.."))).toMatch(
      /^[0-9a-f]{32}$/,
    );
  });

  it("posts the changed pages with the key's location, and reports failures without throwing", async () => {
    const send = vi.fn(async () => new Response(null, { status: 202 }));
    expect(
      await notifyIndexNow({
        site: SITE,
        key: "abc12345",
        urls: [`${SITE}/x`],
        send,
      }),
    ).toContain("sent 1 new or changed page.");
    const body = JSON.parse(
      (send.mock.calls[0] as unknown as [string, RequestInit])[1]
        .body as string,
    );
    expect(body).toEqual({
      host: "practicelabmusic.com",
      key: "abc12345",
      keyLocation: `${SITE}/abc12345.txt`,
      urlList: [`${SITE}/x`],
    });

    expect(
      await notifyIndexNow({ site: SITE, key: "abc12345", urls: [], send }),
    ).toContain("no new or changed pages");
    expect(send).toHaveBeenCalledTimes(1);
    expect(
      await notifyIndexNow({
        site: SITE,
        key: "abc12345",
        urls: [`${SITE}/x`],
        send: async () => new Response(null, { status: 403 }),
      }),
    ).toContain("answered 403");
    expect(
      await notifyIndexNow({
        site: SITE,
        key: "abc12345",
        urls: [`${SITE}/x`],
        send: async () => {
          throw new Error("offline");
        },
      }),
    ).toContain("couldn't reach it");
  });

  it("treats an unreadable live sitemap as unknown", async () => {
    expect(
      await fetchSitemap(SITE, async () => new Response("no", { status: 404 })),
    ).toBeNull();
    expect(
      await fetchSitemap(SITE, async () => {
        throw new Error("offline");
      }),
    ).toBeNull();
    expect(
      await fetchSitemap(SITE, async () => new Response("<urlset/>")),
    ).toBe("<urlset/>");
  });
});
