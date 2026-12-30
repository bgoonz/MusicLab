import type { Hono } from "hono";
import { budgetPeriod } from "../config";
import { ACCOUNT_UNKNOWN_MESSAGE } from "../ai/upstream";
import type { Env, AppContext } from "../app-context";

/** The shared money: whether the OpenRouter credit is fine, and the free pool's figures (staff only). */

export function poolRoutes(app: Hono<Env>, ctx: AppContext) {
  const { deps, config, store, now, staffOnly } = ctx;

  // The shared budget for this period (for the admin dashboard's alert; it holds no personal data).
  // Whether the platform's OpenRouter credit is fine, low or out (the admin page warns on low).
  app.get("/free/upstream", async (c) => {
    c.header("Cache-Control", "no-store");
    const credit = deps.upstream ? await deps.upstream() : null;
    // The amount is business information: staff see it, everyone else only whether it's fine.
    const staff = Boolean(deps.staff?.includes(c.get("uid")));
    // Staff also see whether the account's balance is visible at all (it needs the management key).
    const account = staff
      ? {
          account: credit?.account ?? "unknown",
          ...(credit?.account === "known"
            ? {}
            : { accountNote: ACCOUNT_UNKNOWN_MESSAGE }),
        }
      : {};
    return c.json({
      level: credit?.level ?? "unknown",
      remainingUsd: staff ? (credit?.remainingUsd ?? null) : null,
      ...account,
      lowUsd: config.billing.upstreamLowUsd,
      stopUsd: config.billing.upstreamStopUsd,
    });
  });

  // The shared pool's exact figures: staff only, like /free/upstream (security audit, 9 December 2026).
  // Nothing in the app reads it; people see only budgetOpen, in /free/status.
  app.get("/free/budget", async (c) => {
    c.header("Cache-Control", "no-store");
    const refused = staffOnly(c);
    if (refused) return refused;
    const { period, capMicro, resetsAt } = budgetPeriod(config, now());
    const budget = await store.budget(period);
    c.header("Cache-Control", "no-store");
    return c.json({ period, capMicro, resetsAt, ...budget });
  });
}
