/**
 * The tools the accuracy page (/accuracy) speaks for: the tuner, and every tool that measures or scores
 * timing. One list, used by the page's "Try the tools" section and by the "How accurate is this?" link on
 * those tools' own pages (AccuracyLink).
 */
export const ACCURACY_TOOLS = [
  { file: "chromatic-tuner", name: "Tuner and Drone", measures: "pitch" },
  { file: "gap-click-ramp", name: "Timing Trainer", measures: "timing" },
  { file: "rhythm-reading", name: "Rhythm Reading", measures: "timing" },
  { file: "trade-fours", name: "Trade Fours", measures: "timing" },
  {
    file: "polyrhythm-trainer",
    name: "Polyrhythm Trainer",
    measures: "timing",
  },
  { file: "groove-pads", name: "Groove Pads", measures: "timing" },
  {
    file: "sight-reading-listen",
    name: "Play It as Written",
    measures: "timing",
  },
] as const;

export type AccuracyTool = (typeof ACCURACY_TOOLS)[number];

/** The accuracy page's address. */
export const ACCURACY_PATH = "/accuracy";

/** Whether the accuracy page covers this template. */
export const hasAccuracyNote = (file: string | null | undefined) =>
  ACCURACY_TOOLS.some((tool) => tool.file === file);
