import { describe, expect, it } from "vitest";
import { LISTED_PRACTICE_PAGES, pageBySlug } from "../practice-pages/seo";
import { listedPracticeCount } from "../practice-pages/practice-routes";
import { popularPages } from "./popular-pages";

describe("the popular tools' cards", () => {
  it("say what the practice pages say: change the words in seo.ts and here together", () => {
    expect(popularPages()).toHaveLength(6);
    for (const card of popularPages()) {
      const page = pageBySlug(card.slug);
      expect(card, card.file).toEqual({
        file: page?.file,
        slug: page?.slug,
        title: page?.searchTitle ?? page?.title,
        description: page?.description,
      });
    }
  });

  it("stand beside the right number of free tools", () => {
    expect(listedPracticeCount()).toBe(LISTED_PRACTICE_PAGES.length);
  });
});
