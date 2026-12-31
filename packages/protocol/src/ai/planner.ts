import "../zod-config";
import { z } from "zod";
import {
  EFFORTS,
  ModelIdSchema,
  RunIdSchema,
  type GenerateUsage,
  type ModelPick,
} from "./generate";
import { SettingValuesSchema } from "../settings";

/**
 * The practice planner (phase 12): a chat on the calendar page. The model reads a summary of the
 * musician's routines, sessions, lessons and calendar, answers, and proposes changes as actions the
 * musician accepts or skips. Nothing changes until they accept.
 */

const DATE = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "dates are YYYY-MM-DD");
const ID = z.string().min(1).max(120);

export const PlannerDrillSchema = z.object({
  /** A built-in template's file name, or one of the musician's tool ids. Exactly one. */
  template: z.string().max(80).optional(),
  toolId: ID.optional(),
  minutes: z.number().int().min(1).max(120),
  goal: z.string().max(300).default(""),
  settings: SettingValuesSchema.optional(),
});

export const PlannerActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("schedule"), date: DATE, routineId: ID }),
  z.object({ type: z.literal("unschedule"), date: DATE, routineId: ID }),
  z.object({ type: z.literal("move"), from: DATE, to: DATE, routineId: ID }),
  z.object({
    type: z.literal("rest"),
    date: DATE,
    rest: z.boolean().default(true),
  }),
  z.object({ type: z.literal("note"), date: DATE, text: z.string().max(500) }),
  z.object({
    type: z.literal("create_routine"),
    title: z.string().trim().min(1).max(120),
    drills: z.array(PlannerDrillSchema).min(1).max(12),
    /** Days to schedule the new routine on. */
    dates: z.array(DATE).max(31).default([]),
  }),
  z.object({
    type: z.literal("adjust_drill"),
    routineId: ID,
    drillId: ID,
    minutes: z.number().int().min(1).max(120).optional(),
    goal: z.string().max(300).optional(),
    settings: SettingValuesSchema.optional(),
  }),
  z.object({
    type: z.literal("build_tool"),
    prompt: z.string().trim().min(1).max(1000),
  }),
]);
export type PlannerAction = z.infer<typeof PlannerActionSchema>;

export const PlannerReplySchema = z.object({
  /** What the planner says, in plain language (shown in the chat). */
  reply: z.string().trim().min(1).max(4000),
  /** Proposed changes, each shown as a card to accept or skip. */
  actions: z.array(PlannerActionSchema).max(30).default([]),
});
export type PlannerReply = z.infer<typeof PlannerReplySchema>;

/** The longest summary of someone's practice the planner takes, in characters. */
export const PLANNER_CONTEXT_MAX_CHARS = 80_000;

export const PlannerRequestSchema = z.object({
  /** The conversation so far, oldest first; the last message is the musician's new one. */
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        text: z.string().max(4000),
      }),
    )
    .min(1)
    .max(50),
  /** A JSON summary of the musician's practice data, built by the app. */
  context: z.string().max(PLANNER_CONTEXT_MAX_CHARS),
  model: ModelIdSchema.optional(),
  effort: z.enum(EFFORTS).optional(),
  /** "credits": only paid credits. "free", or omitted: free AI first, then credits when it can't pay. */
  payWith: z.enum(["free", "credits"]).optional(),
  /** They have an OpenRouter key of their own in the app: when free AI can't pay, say so instead of using credits. */
  ownKey: z.boolean().optional(),
  /** No model chosen ("Auto"): a short call picks one first. */
  autoModel: z.boolean().optional(),
  runId: RunIdSchema.optional(),
});
export type PlannerRequest = z.infer<typeof PlannerRequestSchema>;

export type PlannerEvent =
  | { type: "status"; message: string }
  | { type: "progress"; chars: number }
  | { type: "model"; pick: ModelPick }
  | { type: "plan"; plan: PlannerReply; usage?: GenerateUsage }
  | { type: "error"; message: string };

/** The planner's own default: a lower-cost model, since it schedules rather than writes code. */
export const DEFAULT_PLANNER_MODEL = "anthropic/claude-haiku-5.5";
/** The planner's effort until the musician chooses one: planning is a short job. Tool builds default higher. */
export const DEFAULT_PLANNER_EFFORT = "low" as const;
