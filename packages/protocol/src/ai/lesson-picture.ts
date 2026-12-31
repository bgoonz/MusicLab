import "../zod-config";
import { z } from "zod";

/**
 * Lesson notes from a picture: the shape an AI's reading of one page comes back in, and the `blocks` a lesson would
 * keep (docs/investigations/lesson-notes-from-a-picture.md). Only the shape. Whether a reading can be right is
 * decided in packages/sdk/src/lesson-picture. Nothing uses this yet, so index.ts leaves it out.
 *
 * Two rules of writing, both the SDK's own: `frets` starts at the lowest string, and tab is `fret@string` with
 * string 1 the highest. Every key is always there (null when empty), as fixed answer shapes and Firestore want it,
 * and no list holds a list, which Firestore refuses.
 */

export const LESSON_PICTURE_LIMITS = {
  pictures: 4,
  blocks: 120,
  text: 2_000,
  /** A heading, a label, one item of a list, one chord name, what is unclear. */
  line: 300,
  items: 60,
  bars: 64,
  /** Letters in one tab or scale. */
  notes: 1_500,
  others: 4,
} as const;

const L = LESSON_PICTURE_LIMITS;
const line = z.string().trim().max(L.line);
const written = line.min(1);
/** Thousandths of the page. */
const part = z.number().min(0).max(1_000);

const base = {
  /** Which picture of the lesson, from 1. */
  picture: z.number().int().min(1).max(L.pictures),
  /** Place on the page: left, top, width, height, in thousandths of the page as it was sent. */
  at: z.tuple([part, part, part, part]),
  /** False: the reader isn't certain. Such a block is always shown with its cut-out, marked. */
  sure: z.boolean(),
  /** What is unclear, and other ways to read it, each written the way the block itself writes it. */
  doubt: z
    .object({ what: written, others: z.array(written).max(L.others) })
    .nullable()
    .default(null),
};

export const LessonBlockSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("heading"), ...base, text: written }),
  z.object({
    kind: z.literal("text"),
    ...base,
    text: z.string().trim().min(1).max(L.text),
  }),
  z.object({
    kind: z.literal("list"),
    ...base,
    items: z.array(written).min(1).max(L.items),
  }),
  z.object({
    kind: z.literal("chords"),
    ...base,
    /** One text a bar, names as written on the page: "Cm7", "Dm7 G7", "%" for a repeat, "H7" on a German page. */
    bars: z.array(written).min(1).max(L.bars),
  }),
  z.object({
    kind: z.literal("grid"),
    ...base,
    /** As written, or null when the grid has no name. */
    name: written.nullable(),
    /** Lowest string first, counted from the nut: a fret, 0 open, null not played. */
    frets: z.array(z.number().int().min(0).max(24).nullable()).min(4).max(8),
  }),
  z.object({
    kind: z.literal("tab"),
    ...base,
    label: line.nullable(),
    /** As <lab-tab> reads it: "5@3h 7@3 | 3@5+2@4". */
    notes: z.string().trim().min(1).max(L.notes),
    /** The page writes the note lengths out, so `notes` has them ("5@3:2"). */
    rhythm: z.boolean(),
  }),
  z.object({
    kind: z.literal("scale"),
    ...base,
    /** As written ("A minor pentatonic"), or null. */
    name: written.nullable(),
    /** The marked places on the neck, written as in tab, in any order. */
    notes: z.string().trim().min(1).max(L.notes),
  }),
  z.object({
    kind: z.literal("crop"),
    ...base,
    /** What the cut-out shows: staff notation, a drawing, anything we don't redraw. */
    label: line.nullable(),
  }),
]);
export type LessonBlock = z.infer<typeof LessonBlockSchema>;
export type LessonBlockKind = LessonBlock["kind"];

/** One page as it was read. A page with nothing readable on it is a normal answer with no blocks, not a failure. */
export const LessonReadingSchema = z.object({
  title: line.max(120).nullable(),
  /** YYYY-MM-DD, only when the page has a whole date. */
  lessonDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable(),
  blocks: z.array(LessonBlockSchema).max(L.blocks),
});
export type LessonReading = z.infer<typeof LessonReadingSchema>;
