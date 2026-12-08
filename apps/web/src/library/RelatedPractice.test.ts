import { describe, expect, it } from "vitest";
import { CATEGORIES } from "@practice-lab/protocol";
import { relatedPracticePages } from "./RelatedPractice";

describe("relatedPracticePages", () => {
  it("finds up to three built-in tools for every community category", () => {
    for (const category of CATEGORIES) {
      const pages = relatedPracticePages(category);
      expect(pages.length, category).toBeGreaterThan(0);
      expect(pages.length).toBeLessThanOrEqual(3);
    }
  });

  it("matches the category's main skill first", () => {
    for (const page of relatedPracticePages("Ear training"))
      expect(page.skills).toContain("ear");
    for (const page of relatedPracticePages("Sight-reading"))
      expect(page.skills).toContain("reading");
  });

  it("prefers tools for the tool's instrument when it has one", () => {
    expect(relatedPracticePages("Theory", "guitar")[0]!.skills).toContain(
      "guitar",
    );
  });
});
