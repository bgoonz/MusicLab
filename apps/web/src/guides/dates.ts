import type { GUIDE_SLUGS } from "./slugs";

type GuideSlug = (typeof GUIDE_SLUGS)[number];

/**
 * When each guide first appeared and when its words last changed in substance (YYYY-MM-DD). The guide's
 * page shows the second; the sitemap and its search data give both. Changed a guide's words?
 * guide-dates.test.ts asks for the day.
 */
export const GUIDE_DATES: Record<
  GuideSlug,
  { published: string; updated: string }
> = {
  "build-a-tool": { published: "2026-12-01", updated: "2026-12-30" },
  "practice-routines": { published: "2026-12-01", updated: "2026-12-18" },
  "practice-with-a-gap-click": {
    published: "2026-12-03",
    updated: "2026-12-30",
  },
  "send-a-student-an-exercise": {
    published: "2026-12-30",
    updated: "2026-12-30",
  },
  "three-against-two": { published: "2026-12-30", updated: "2026-12-30" },
  "solo-over-your-own-chords": {
    published: "2026-12-30",
    updated: "2026-12-30",
  },
  "slow-down-and-loop-a-song": {
    published: "2026-12-30",
    updated: "2026-12-30",
  },
  "save-and-share": { published: "2026-12-01", updated: "2026-12-30" },
  "lessons-to-routines": { published: "2026-12-01", updated: "2026-12-30" },
  "your-data": { published: "2026-12-01", updated: "2026-12-30" },
  developers: { published: "2026-12-01", updated: "2026-12-30" },
};
