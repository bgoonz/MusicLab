import type { ChatMessage } from "@practice-lab/generator";
import { z } from "zod";

/**
 * The admin chat (POST /free/admin/chat): staff ask questions about the website, its code and its
 * integrations, and a model answers with the docs bundle (admin-context.ts) as its system prompt.
 */

export const ADMIN_CHAT_LIMITS = {
  messages: 40,
  messageChars: 12_000,
} as const;

export const AdminChatRequestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        text: z.string().min(1).max(ADMIN_CHAT_LIMITS.messageChars),
      }),
    )
    .min(1)
    .max(ADMIN_CHAT_LIMITS.messages)
    .refine(
      (messages) => messages.at(-1)?.role === "user",
      "The last message must be the question.",
    ),
  model: z.string().max(120).optional(),
});
export type AdminChatRequest = z.infer<typeof AdminChatRequestSchema>;

export type AdminChatEvent =
  | { type: "progress"; chars: number }
  | {
      type: "answer";
      text: string;
      model: string;
      usage?: {
        promptTokens: number;
        completionTokens: number;
        cachedTokens: number;
        cost?: number;
      };
      monthSpentUsd: number;
    }
  | { type: "error"; message: string; code?: string };

export const ADMIN_CHAT_SYSTEM_PROMPT = `You are the admin assistant for Practice Lab (https://practicelabmusic.com), a website where musicians practice with small interactive tools that AI can build. You are talking to the site's owner or another admin, on the admin page.

Answer questions about the website: how the code is organised, how a feature works, what each integration does (Firebase Hosting, Auth and Firestore; the Cloudflare Worker and its D1 database; the Cloudflare Pages sandbox; OpenRouter; Stripe; GitHub; analytics), what's deployed, what's in progress, and where to make a change.

How to answer:
- Use the docs below, which were bundled from the repository when the Worker was last deployed. Cite file paths (e.g. \`apps/worker/src/app.ts\`) so the admin can look things up.
- The docs may be behind the code. When the answer depends on something they don't cover, or on live data (balances, user counts, what's deployed right now), say so and say where to check (a file, a dashboard on the admin page, a command).
- Never invent file names, routes, settings or numbers. "The docs don't say" is a good answer.
- Never ask for or repeat keys, passwords or personal data. Secrets are set with \`npx wrangler secret put\` by the owner; say that rather than handling them.
- Be direct and concise. Use Markdown: short paragraphs, lists, and code blocks for commands and code.`;

/** The model call's messages: the cached system prompt with the docs, then the conversation. */
export function adminChatMessages(
  context: string,
  request: AdminChatRequest,
): ChatMessage[] {
  return [
    {
      role: "system",
      content: [
        {
          type: "text",
          text: `${ADMIN_CHAT_SYSTEM_PROMPT}\n\n# The docs\n\n${context}`,
          cache_control: { type: "ephemeral", ttl: "1h" },
        },
      ],
    },
    ...request.messages.map((m): ChatMessage => ({
      role: m.role,
      content: m.text,
    })),
  ];
}

/** The budget row for a month's admin chat spending (free_budget, apart from the free AI's). */
export const adminChatPeriod = (now: Date) =>
  `admin-chat:${now.toISOString().slice(0, 7)}`;
