import type { GenerateRequest } from "@practice-lab/protocol";
import type { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { AppContext, Env } from "../app-context";
import { poolChecked, poolWho } from "../build-pool/run";
import { poolPeriod } from "../build-pool/store";
import { toMicro, type FreeConfig } from "../config";

/** The monthly pool of free builds (docs/plans/ai-and-money/monthly-build-pool.md): whether it's open, and its figures for staff. */

/**
 * Whether a request asks for no more than the pool gives. Somebody on their credits gets it too, unless they chose
 * something it doesn't do: another model, more effort, or the gear's other choices. `made`: a fix of a tool the pool
 * made.
 */
export function mayUsePool(
  config: FreeConfig,
  request: GenerateRequest,
  made: boolean,
) {
  // A fix that names no purse is free when free AI made the tool, and otherwise paid with credits on the model they
  // chose (apps/web ai-payer.ts payWithFor).
  const theirChoice =
    request.payWith === "credits" ||
    (request.payWith === undefined &&
      !made &&
      request.model &&
      !request.autoModel);
  if (!theirChoice) return true;
  const { model, effort } = config.pool.tier;
  const levels = ["low", "medium", "high"];
  const gear =
    request.promptSize ||
    (request.mode === "create" &&
      (request.planModel || request.plan || request.examples));
  return (
    !request.resume &&
    !gear &&
    (request.autoModel || request.model === model) &&
    levels.indexOf(request.effort ?? effort) <= levels.indexOf(effort)
  );
}

export function buildPoolRoutes(app: Hono<Env>, ctx: AppContext) {
  const { deps, config, now, staffOnly } = ctx;

  // Whether this person's next build, or a fix of one the pool made them, would be free now. Never says how much is left.
  // `unchecked`: there is room, but Google's check (App Check) turned this browser away, so no build would start.
  app.post("/free/pool", bodyLimit({ maxSize: 4 * 1024 }), async (c) => {
    c.header("Cache-Control", "no-store");
    const closed = { open: false, fixes: false };
    if (!deps.pool) return c.json(closed);
    const input = (await c.req.json().catch(() => null)) as {
      device?: unknown;
    } | null;
    const who = await poolWho(c, ctx, input?.device);
    const { period } = poolPeriod(config.pool.renewsDay, now());
    if (!who) return c.json(closed);
    const room = await deps.pool.store
      .open(who, period, now().getTime(), config.pool.limits)
      .catch(() => closed);
    if ((room.open || room.fixes) && !(await poolChecked(c, ctx)))
      return c.json({ ...closed, unchecked: true });
    return c.json(room);
  });

  app.get("/free/admin/pool", async (c) => {
    c.header("Cache-Control", "no-store");
    const refused = staffOnly(c);
    if (refused) return refused;
    if (!deps.pool) return c.json({ enabled: false });
    const { limits, renewsDay } = config.pool;
    const { period, resetsAt } = poolPeriod(renewsDay, now());
    return c.json({
      enabled: true,
      since: period,
      resetsAt,
      capMicro: toMicro(limits.capUsd),
      dailyMicro: toMicro(limits.dailyUsd),
      ...(await deps.pool.store.summary(period, now().getTime())),
    });
  });
}
