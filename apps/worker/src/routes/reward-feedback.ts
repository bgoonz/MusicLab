import type { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import {
  REWARD_LIMITS,
  REWARD_TOPICS,
  type RewardFeedback,
  type RewardTopic,
} from "../feedback/reward-feedback";
import type { Env, AppContext } from "../app-context";

/** Feedback that can earn credits: the sender's own, and staff's awards. */

export function rewardFeedbackRoutes(app: Hono<Env>, ctx: AppContext) {
  const { deps, config, now, staffOnly, freshStaffOnly } = ctx;

  // Feedback that can earn credits (reward-feedback.ts). The sender sends and reads their own;
  // staff read everyone's and award credits, a ledger grant spent on paid AI (OPENROUTER_PAID_KEY).
  const creditsToMicro = (credits: number) =>
    Math.round((credits / config.billing.creditsPerUsd) * 1_000_000);
  const microToCredits = (micro: number | null) =>
    micro === null
      ? null
      : Math.round((micro / 1_000_000) * config.billing.creditsPerUsd);
  const rewardView = ({
    uid: _uid,
    awardedMicro,
    ...rest
  }: RewardFeedback) => ({
    ...rest,
    awardedCredits: microToCredits(awardedMicro),
  });

  app.post(
    "/free/reward-feedback",
    bodyLimit({ maxSize: 32 * 1024 }),
    async (c) => {
      if (!deps.rewardFeedback)
        return c.json(
          { error: "Feedback rewards aren't set up on the Worker." },
          503,
        );
      const input = (await c.req.json().catch(() => null)) as {
        topic?: unknown;
        message?: unknown;
        page?: unknown;
      } | null;
      const topic = REWARD_TOPICS.find((t) => t === input?.topic) as
        | RewardTopic
        | undefined;
      const message =
        typeof input?.message === "string" ? input.message.trim() : "";
      const page =
        typeof input?.page === "string" &&
        /^\/[\w\-/.]{0,200}$/.test(input.page)
          ? input.page
          : null;
      if (!topic) return c.json({ error: "Unknown feedback topic." }, 400);
      if (!message) return c.json({ error: "Write your feedback first." }, 400);
      if (message.length > REWARD_LIMITS.message)
        return c.json(
          { error: `Keep it under ${REWARD_LIMITS.message} characters.` },
          400,
        );
      const saved = await deps.rewardFeedback.submit({
        uid: c.get("uid"),
        topic,
        message,
        page,
        now: now().getTime(),
      });
      if (!saved)
        return c.json(
          {
            error: `You've sent ${REWARD_LIMITS.perAccountPerDay} messages in the last 24 hours. Send more later.`,
            code: "limit",
          },
          429,
        );
      return c.json({ ok: true, feedback: rewardView(saved) });
    },
  );

  app.get("/free/reward-feedback", async (c) => {
    c.header("Cache-Control", "no-store");
    if (!deps.rewardFeedback) return c.json({ enabled: false, items: [] });
    return c.json({
      enabled: true,
      items: (await deps.rewardFeedback.mine(c.get("uid"))).map(rewardView),
    });
  });

  app.get("/free/admin/reward-feedback", async (c) => {
    c.header("Cache-Control", "no-store");
    const refused = staffOnly(c);
    if (refused) return refused;
    if (!deps.rewardFeedback || !deps.ledger)
      return c.json({ enabled: false, items: [] });
    const status = c.req.query("status");
    const items = await deps.rewardFeedback.list(
      status === "new" || status === "awarded" || status === "declined"
        ? { status }
        : {},
    );
    return c.json({
      enabled: true,
      defaultCredits: 500,
      maxCredits: REWARD_LIMITS.maxAwardCredits,
      items: items.map((item) => ({
        ...item,
        awardedCredits: microToCredits(item.awardedMicro),
      })),
    });
  });

  app.post(
    "/free/admin/reward-feedback/award",
    bodyLimit({ maxSize: 4 * 1024 }),
    async (c) => {
      const refused = freshStaffOnly(c);
      if (refused) return refused;
      if (!deps.rewardFeedback || !deps.ledger)
        return c.json({ error: "Credits aren't set up on the Worker." }, 503);
      const input = (await c.req.json().catch(() => null)) as {
        id?: unknown;
        credits?: unknown;
      } | null;
      const id = typeof input?.id === "string" ? input.id : "";
      const credits = typeof input?.credits === "number" ? input.credits : NaN;
      if (!id) return c.json({ error: "Which feedback?" }, 400);
      if (
        !Number.isInteger(credits) ||
        credits < 1 ||
        credits > REWARD_LIMITS.maxAwardCredits
      ) {
        return c.json(
          {
            error: `Award a whole number of credits from 1 to ${REWARD_LIMITS.maxAwardCredits}.`,
          },
          400,
        );
      }
      const result = await deps.rewardFeedback.award({
        id,
        amountMicro: creditsToMicro(credits),
        by: c.get("uid"),
        now: now().getTime(),
        ledger: deps.ledger,
      });
      if (!result.ok) {
        if (result.reason === "sender_gone")
          return c.json(
            {
              error: "Whoever sent this has deleted their account.",
              code: "sender_gone",
            },
            409,
          );
        return result.reason === "not_found"
          ? c.json(
              {
                error: "That feedback isn't there any more.",
                code: "not_found",
              },
              404,
            )
          : c.json(
              {
                error: "This feedback has already been awarded.",
                code: "already_awarded",
              },
              409,
            );
      }
      const { feedback } = result;
      return c.json({
        ok: true,
        credits,
        feedback: {
          ...feedback,
          awardedCredits: microToCredits(feedback.awardedMicro),
        },
      });
    },
  );

  app.post(
    "/free/admin/reward-feedback/decide",
    bodyLimit({ maxSize: 4 * 1024 }),
    async (c) => {
      const refused = staffOnly(c);
      if (refused) return refused;
      if (!deps.rewardFeedback)
        return c.json(
          { error: "Feedback rewards aren't set up on the Worker." },
          503,
        );
      const input = (await c.req.json().catch(() => null)) as {
        id?: unknown;
        status?: unknown;
      } | null;
      const id = typeof input?.id === "string" ? input.id : "";
      const status =
        input?.status === "declined" || input?.status === "new"
          ? input.status
          : null;
      if (!id || !status)
        return c.json(
          { error: "Say which feedback, and declined or new." },
          400,
        );
      const feedback = await deps.rewardFeedback.decide(
        id,
        status,
        c.get("uid"),
        now().getTime(),
      );
      if (!feedback)
        return c.json(
          { error: "That feedback isn't there any more.", code: "not_found" },
          404,
        );
      return c.json({
        ok: true,
        feedback: {
          ...feedback,
          awardedCredits: microToCredits(feedback.awardedMicro),
        },
      });
    },
  );
}
