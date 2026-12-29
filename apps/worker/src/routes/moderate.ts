import { completeUnlessRefused } from "@practice-lab/generator";
import type { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { budgetPeriod, toMicro } from "../config";
import {
  MODERATION_LIMITS,
  SHORT_ANSWER_TOKENS,
  moderationPrompt,
  parseVerdict,
} from "../community/moderation";
import type { Env, AppContext } from "../app-context";

/** The publish-time check of a tool. */

export function moderateRoutes(app: Hono<Env>, ctx: AppContext) {
  const { deps, config, store, now, newId } = ctx;

  // The publish-time check (decision 7): a low-cost model reads a tool before it's published. Paid
  // from the free budget, not the user's allowance; when the budget is spent it says "unchecked"
  // and the app publishes anyway. Past the account's daily limit it answers 429, which every version of
  // the app also takes as "unchecked".
  app.post("/free/moderate", bodyLimit({ maxSize: 64 * 1024 }), async (c) => {
    const input = (await c.req.json().catch(() => null)) as {
      title?: unknown;
      description?: unknown;
      text?: unknown;
    } | null;
    if (!input || typeof input.title !== "string")
      return c.json(
        { error: "Send the tool's title, description and text." },
        400,
      );
    const { period, capMicro } = budgetPeriod(config, now());
    if (!(await store.hasBudget(period, capMicro)))
      return c.json({ verdict: "unchecked", reason: "" });
    const allowed = await deps.moderationUses?.take({
      id: newId(),
      uid: c.get("uid"),
      now: now().getTime(),
      perDay: config.moderationsPerDay,
    });
    if (!allowed)
      return c.json(
        {
          error: "You've checked a lot of tools today. Try again tomorrow.",
          code: "moderation_limit",
        },
        429,
      );
    try {
      // Publishing waits for this with no way to cancel, and carries on unchecked without it: one quick try more.
      const result = await completeUnlessRefused(
        deps.chat,
        {
          model: config.moderation.model,
          effort: config.moderation.effort,
          maxTokens: SHORT_ANSWER_TOKENS,
          messages: moderationPrompt({
            title: input.title.slice(0, MODERATION_LIMITS.title),
            description: String(input.description ?? "").slice(
              0,
              MODERATION_LIMITS.description,
            ),
            text: String(input.text ?? "").slice(0, MODERATION_LIMITS.text),
          }),
        },
        { policy: "once" },
      );
      await store.charge(period, toMicro(result.usage?.cost ?? 0.001));
      return c.json({
        ...parseVerdict(result.text),
        model: config.moderation.model,
      });
    } catch {
      return c.json({ verdict: "unchecked", reason: "" });
    }
  });
}
