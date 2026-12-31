import "../zod-config";
import { z } from "zod";
import {
  EFFORTS,
  ModelIdSchema,
  RunIdSchema,
  type GenerateUsage,
  type ModelPick,
} from "./generate";

/**
 * Lessons: a transcript or notes from a music lesson, cleaned up by AI into organized notes and
 * a practice plan. The plan's items can each become a practice tool.
 */

export const LESSON_LIMITS = {
  /** About two hours of speech-to-text. */
  transcript: 120_000,
  notes: 40_000,
  planItems: 20,
} as const;

/** One thing to practice, as the AI proposes it. */
export const LessonPlanSuggestionSchema = z.object({
  title: z.string().trim().min(1).max(120),
  details: z.string().max(1_000).default(""),
  minutes: z.number().int().min(1).max(240).nullable().default(null),
  /** A request for the tool generator: what a practice tool for this item should do. */
  toolIdea: z.string().max(800).default(""),
  /** File name of a built-in template that already fits, if one does. */
  template: z.string().max(80).nullable().default(null),
});
export type LessonPlanSuggestion = z.infer<typeof LessonPlanSuggestionSchema>;

/** What the AI returns for a lesson. */
export const LessonDigestSchema = z.object({
  title: z.string().trim().min(1).max(120),
  summary: z.string().max(1_500).default(""),
  topics: z.array(z.string().trim().min(1).max(60)).max(12).default([]),
  /** Organized notes in light Markdown: "## " headings, "- " bullets, **bold**. */
  notes: z.string().max(LESSON_LIMITS.notes),
  plan: z.array(LessonPlanSuggestionSchema).max(12).default([]),
});
export type LessonDigest = z.infer<typeof LessonDigestSchema>;

export const DigestLessonRequestSchema = z.object({
  transcript: z.string().trim().min(1).max(LESSON_LIMITS.transcript),
  model: ModelIdSchema.optional(),
  effort: z.enum(EFFORTS).optional(),
  /** About the musician (instrument, level), from their settings. */
  about: z.string().max(600).optional(),
  /** "credits": only paid credits. "free", or omitted: free AI first, then credits when it can't pay. */
  payWith: z.enum(["free", "credits"]).optional(),
  /** They have an OpenRouter key of their own in the app: when free AI can't pay, say so instead of using credits. */
  ownKey: z.boolean().optional(),
  /** No model chosen ("Auto"): a short call picks one first. */
  autoModel: z.boolean().optional(),
  runId: RunIdSchema.optional(),
});
export type DigestLessonRequest = z.infer<typeof DigestLessonRequestSchema>;

/** POST /api/lesson streams newline-delimited JSON events, like /api/generate. */
export type DigestLessonEvent =
  | { type: "status"; message: string }
  | { type: "progress"; chars: number }
  | { type: "model"; pick: ModelPick }
  | { type: "lesson"; digest: LessonDigest; usage?: GenerateUsage }
  | { type: "error"; message: string };
