import { existsSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cardImageSrc } from "../card-art";
import { templateImageSrc } from "./practice-routes";
import { PRACTICE_PAGES, practiceImageSrc } from "./seo";
import { PAGE_ART } from "./site-meta";

const previewUrl = (src: string) => new URL(src, "https://example.test");

describe("practice page previews", () => {
  // The templates list finds a picture without loading the pages' copy (practice-routes.ts).
  it("gives the templates list the same artwork as the share preview", () => {
    expect(
      new Set(PRACTICE_PAGES.map((page) => practiceImageSrc(page))).size,
    ).toBe(PRACTICE_PAGES.length);
    for (const page of PRACTICE_PAGES) {
      expect(templateImageSrc(page.file), page.slug).toBe(
        practiceImageSrc(page),
      );
      const url = previewUrl(practiceImageSrc(page));
      expect(url.searchParams.get("v"), page.slug).toMatch(/^\d+$/);
      expect(existsSync(`apps/web/public${url.pathname}`), page.slug).toBe(
        true,
      );
    }
    expect(templateImageSrc("not-a-template")).toBeNull();
  });

  // The cards show a small WebP copy; a picture without one would show blank (npm run card-thumbs).
  it("has a card-sized copy of every picture", () => {
    for (const page of PRACTICE_PAGES) {
      const card = previewUrl(cardImageSrc(page.file) ?? "");
      expect(card.pathname, page.slug).toBe(`/social/thumbs/${page.slug}.webp`);
      expect(card.search, page.slug).toBe(
        previewUrl(practiceImageSrc(page)).search,
      );
      expect(
        existsSync(`apps/web/public${card.pathname}`),
        `${card.pathname}: run npm run card-thumbs`,
      ).toBe(true);
    }
    for (const jpg of readdirSync("apps/web/public/social").filter((file) =>
      file.endsWith(".jpg"),
    )) {
      const thumb = `apps/web/public/social/thumbs/${jpg.replace(/\.jpg$/, ".webp")}`;
      expect(existsSync(thumb), `${thumb}: run npm run card-thumbs`).toBe(true);
    }
    expect(cardImageSrc("not-a-template")).toBeNull();
  });

  it("has a separate catalog cover made from template screenshots", () => {
    expect(PAGE_ART.templates).toBe("/social/template-catalog.jpg");
    expect(existsSync(`apps/web/public${PAGE_ART.templates}`)).toBe(true);
  });
});
