import { z } from "zod";
import type { GenerateUsage } from "./generate";

/**
 * Page help: a chat behind each page's "?" that answers questions about the page the musician is on
 * (docs/plans/page-help-chat.md). Paid credits only. The Worker owns the instructions and the site
 * guide; the app sends the question, the last few turns, the path and a text outline of the page.
 */

/**
 * Pages of unfinished features, hidden until their flag is on (apps/web/src/app/features.ts
 * UNFINISHED; a web test keeps the two in step). Page help leaves them out of its site guide.
 */
export const HELP_HIDDEN_PATHS: readonly string[] = [
  "/discover",
  "/u",
  "/profile",
  "/posts",
  "/audio",
];

/** The most turns of conversation sent with a question, the newest last. */
export const HELP_MAX_TURNS = 10;
/** The longest single message. */
export const HELP_MAX_MESSAGE = 2000;
/** The longest page outline. */
export const HELP_MAX_PAGE = 16_000;

export const HelpRequestSchema = z.object({
  /** The conversation so far, oldest first; the last message is the musician's new question. */
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        text: z.string().trim().min(1).max(HELP_MAX_MESSAGE),
      }),
    )
    .min(1)
    .max(HELP_MAX_TURNS)
    .refine(
      (m) => m.at(-1)?.role === "user",
      "The last message must be the question.",
    ),
  /** The page's path, e.g. "/calendar". The Worker looks up the page's tip from it. */
  path: z
    .string()
    .max(300)
    .regex(/^\/[^\s]*$/, "A site path starting with /"),
  /** A text outline of what's on the page now, made by the app's page reader. Untrusted. */
  page: z.string().max(HELP_MAX_PAGE),
  /** Whether the musician has No AI on, is signed in: shapes which tips apply. */
  aiOff: z.boolean().optional(),
});
export type HelpRequest = z.infer<typeof HelpRequestSchema>;

export type HelpEvent =
  | { type: "status"; message: string }
  | { type: "progress"; chars: number }
  | { type: "answer"; text: string; usage?: GenerateUsage }
  | { type: "error"; message: string; code?: string };
