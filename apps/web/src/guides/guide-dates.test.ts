import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { GUIDE_DATES } from "./dates";
import { GUIDES } from "./guides";

/** The words each guide had on its `updated` day. */
const WORDS: Record<string, string> = {
  "build-a-tool": "e6944af1",
  "practice-routines": "c7049bf4",
  "practice-with-a-gap-click": "fbee28c8",
  "send-a-student-an-exercise": "7c02c397",
  "three-against-two": "3944a992",
  "solo-over-your-own-chords": "5c1df1c6",
  "slow-down-and-loop-a-song": "9e60fe24",
  "save-and-share": "8a3c4685",
  "lessons-to-routines": "ded265de",
  "your-data": "33ed3a34",
  developers: "16308263",
};

const words = (guide: (typeof GUIDES)[number]) =>
  createHash("sha256")
    .update(JSON.stringify([guide.title, guide.summary, guide.body]))
    .digest("hex")
    .slice(0, 8);

describe("guide dates", () => {
  // A changed guide needs its day in dates.ts and its new words here. For a comma or a spelling, only the words.
  it.each(GUIDES)("$slug says when its words last changed", (guide) => {
    expect(words(guide), "Set `updated` in dates.ts, then WORDS here").toBe(
      WORDS[guide.slug],
    );
  });

  it("are real days, in order", () => {
    for (const [slug, { published, updated }] of Object.entries(GUIDE_DATES)) {
      for (const day of [published, updated])
        expect(new Date(day).toISOString().slice(0, 10), slug).toBe(day);
      expect(published <= updated, slug).toBe(true);
    }
    expect(Object.keys(GUIDE_DATES).sort()).toEqual(
      GUIDES.map((guide) => guide.slug).sort(),
    );
  });
});
