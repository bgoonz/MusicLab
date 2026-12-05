import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { templateImageSrc } from "./practice-routes";
import { PRACTICE_PAGES, practiceImageSrc } from "./seo";

describe("practice page illustrations", () => {
  // The templates list finds a picture without loading the pages' copy (practice-routes.ts).
  it("gives the templates list the same picture as the practice page", () => {
    for (const page of PRACTICE_PAGES) {
      expect(templateImageSrc(page.file), page.slug).toBe(practiceImageSrc(page));
      expect(existsSync(`apps/web/public${practiceImageSrc(page)}`), page.slug).toBe(true);
    }
    expect(templateImageSrc("not-a-template")).toBeNull();
  });
});
