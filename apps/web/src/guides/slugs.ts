/**
 * The guides' addresses, kept apart from their content (messages.ts) so the pre-render script and
 * the sitemap can list them without loading React.
 */
export const GUIDE_SLUGS = [
  "build-a-tool",
  "practice-routines",
  "practice-with-a-gap-click",
  "send-a-student-an-exercise",
  "three-against-two",
  "solo-over-your-own-chords",
  "slow-down-and-loop-a-song",
  "save-and-share",
  "lessons-to-routines",
  "your-data",
  "developers",
] as const;
