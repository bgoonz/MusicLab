import { reportAlert } from "../community/report-alert";
import type { FreeOffer, FreeStatus } from "@practice-lab/protocol";
import type { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { sendWelcome } from "../accounts/welcome-email";
import { budgetPeriod, tierFor, toMicro } from "../config";
import type { Env, AppContext } from "../app-context";

/** What an account gets: the public offer, the welcome email, a reported tool's email and the free allowance's status. */

export function offerRoute(app: Hono<Env>, ctx: AppContext) {
  const { deps, config, purchasesAreOpen } = ctx;

  // What every account gets, for people who haven't signed in yet. Public: it's the same for everyone.
  app.get("/free/offer", (c) => {
    const packs = purchasesAreOpen("")
      ? config.billing.packs.map(({ id, priceCents, creditMicro }) => ({
          id,
          priceCents,
          creditMicro,
        }))
      : [];
    const offer: FreeOffer = {
      limit: config.limits.builds,
      tiers: config.tiers,
      assists: config.assists,
      packs,
      ...(deps.stems
        ? {
            stems: {
              perDay: deps.stems.limits.accountDaily,
              visitorPerDay: deps.stems.limits.visitorDaily,
            },
          }
        : {}),
      ...(deps.notes && deps.notes.limits.monthly > 0
        ? {
            notes: {
              perDay: deps.notes.limits.perDay,
              ...(deps.notes.parts ? { parts: true } : {}),
              ...(deps.notes.limits.takesPiano ? { piano: true } : {}),
            },
          }
        : {}),
      ...(deps.pool
        ? { pool: { perDay: config.pool.limits.personDaily } }
        : {}),
      ...(config.showThinking ? { thinking: true } : {}),
    };
    c.header("Cache-Control", "public, max-age=300");
    return c.json(offer);
  });
}

export function accountRoutes(app: Hono<Env>, ctx: AppContext) {
  const { deps, config, store, now, billingFor, keepAlive } = ctx;

  // The welcome email, asked for by the app right after a sign-in that made a new account. Sent at
  // most once per account (welcome-email.ts); whatever happens, the answer is 200 and the account works.
  // Kept alive: its one send is claimed first, so a page closed at once would lose it for good.
  app.post("/free/welcome", async (c) => {
    if (!deps.welcome)
      return c.json({ status: "skipped", reason: "not_configured" });
    const outcome = await keepAlive(
      sendWelcome(
        {
          store: deps.welcome.store,
          config: deps.welcome.config,
          now: () => now().getTime(),
        },
        c.get("user"),
      ),
    );
    return c.json(outcome.status === "failed" ? { status: "failed" } : outcome);
  });

  // A Community tool was just reported (the app filed it in Firestore): email Bryan now, within limits.
  // The body is an id and a reason of at most 500 characters: anything bigger is refused unread.
  app.post(
    "/free/report-alert",
    bodyLimit({ maxSize: 4 * 1024 }),
    async (c) => {
      if (!deps.reportAlert) return c.json({ status: "skipped" });
      const body: unknown = await c.req.json().catch(() => null);
      const status = await keepAlive(
        reportAlert(deps.reportAlert, c.get("uid"), body, now()),
      );
      if (status === "invalid") return c.json({ status }, 400);
      if (status === "limited") return c.json({ status }, 429);
      return c.json({ status });
    },
  );

  app.get("/free/status", async (c) => {
    const { period, capMicro, resetsAt } = budgetPeriod(config, now());
    const uid = c.get("uid");
    const background = deps.handOver?.on(uid) ?? false;
    const [usage, budget, balance, waiting] = await Promise.all([
      store.usage(uid),
      store.budget(period),
      billingFor(uid) && deps.ledger ? deps.ledger.balance(uid) : null,
      // Builds whose page was closed. Looked up while they are switched off too: one may still wait.
      store.countWaitingBuilds(uid, now().getTime()).catch(() => 0),
    ]);
    // The next tool build's model: its tier while builds are left, then the last tier's (fixes use the model that made the tool).
    const next = tierFor(config.tiers, usage.builds);
    const status: FreeStatus = {
      limit: config.limits.builds,
      used: Math.min(usage.builds, config.limits.builds),
      remaining: Math.max(0, config.limits.builds - usage.builds),
      budgetOpen:
        budget.spentMicro + budget.reservedMicro + toMicro(config.reserveUsd) <=
        capMicro,
      assistsOpen:
        budget.spentMicro +
          budget.reservedMicro +
          toMicro(config.assistReserveUsd) <=
        capMicro,
      paused: usage.failures >= config.limits.failures,
      repairsPerBuild: config.limits.repairsPerBuild,
      repairsRemaining: Math.max(
        0,
        Math.min(usage.builds, config.limits.builds) *
          config.limits.repairsPerBuild -
          usage.repairs,
      ),
      tiers: config.tiers,
      model: next.model,
      effort: next.effort,
      resetsAt,
      assists: {
        limit: config.limits.assists,
        used: Math.min(usage.assists, config.limits.assists),
        remaining: Math.max(0, config.limits.assists - usage.assists),
        model: config.assists.model,
        effort: config.assists.effort,
      },
      // Whether credits can pay once the free allowance is used up: a paid request holds PAID_HOLD_USD.
      ...(balance
        ? {
            credits: {
              ready: balance.availableMicro >= toMicro(config.billing.holdUsd),
            },
          }
        : {}),
      ...(background || waiting
        ? { background: { on: background, waiting } }
        : {}),
    };
    c.header("Cache-Control", "no-store");
    return c.json(status);
  });
}
