import {
  makePicture,
  PICTURE_HOLD_PREFIX,
  pictureRequest,
  type PictureRequest,
  type PictureStep,
} from "../pictures/picture";
import type { RunCost } from "@practice-lab/protocol";
import type { Context, Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { toMicro } from "../config";
import type { FreeAppDeps, Env, AppContext } from "../app-context";
import { isRunCost } from "../ai/run-engine";

/** Drawn pictures of the tools people build. */

/** The charge of a finished build paid with credits, from its own record; null when credits weren't charged. */
function chargedBuild(
  run: { status: string; paid: number; result: string | null } | null,
): { ref: string; chargedMicro: number } | null {
  if (!run?.paid || run.status !== "done" || !run.result) return null;
  try {
    const { cost } = JSON.parse(run.result) as { cost?: unknown };
    // Finished by our free budget: from there on nothing is the person's to pay.
    return isRunCost(cost) &&
      cost.paid &&
      !cost.finishedFree &&
      cost.ref &&
      cost.chargedMicro > 0
      ? { ref: cost.ref, chargedMicro: cost.chargedMicro }
      : null;
  } catch {
    return null;
  }
}

export function pictureRoutes(app: Hono<Env>, ctx: AppContext) {
  const { deps, config, store, now, appChecked, keepAlive, billingFor } = ctx;

  // A drawing of a tool someone built, in the site's own style (picture.ts). It is part of what the tool cost: a
  // tool built with credits pays for it in credits, anything else is the owners', inside its own monthly cap.
  // "none" is a normal answer: the card keeps the drawing of its category.
  app.post("/free/picture", bodyLimit({ maxSize: 420 * 1024 }), async (c) => {
    c.header("Cache-Control", "no-store");
    const limits = config.pictures;
    if (!deps.pictures || limits.monthlyUsd <= 0)
      return c.json({ status: "none", reason: "off" });
    if (!(await appChecked(c)))
      return c.json({ status: "none", reason: "app_check" }, 403);
    const request = pictureRequest(await c.req.json().catch(() => null));
    if (!request) return c.json({ error: "Send the tool's title." }, 400);
    // Kept going if the app leaves, so the drawing is always settled (never a hold left open).
    return keepAlive(drawPicture(c, deps.pictures, request));
  });

  async function drawPicture(
    c: Context<Env>,
    pictures: NonNullable<FreeAppDeps["pictures"]>,
    request: PictureRequest,
  ): Promise<Response> {
    const limits = config.pictures;
    /** Whoever pays for the drawing pays for the check and the choice before it. */
    const make = (paid: boolean) =>
      makePicture(request, {
        chat: (paid && deps.paidChat) || deps.chat,
        text: config.moderation,
        draw: (prompt) => pictures.draw(prompt, paid),
      });
    const none = (drawn: { blocked?: boolean; step?: PictureStep }) =>
      c.json({
        status: "none",
        reason: drawn.blocked ? "blocked" : "failed",
        ...(drawn.step ? { step: drawn.step } : {}),
      });
    const uid = c.get("uid");
    const id = crypto.randomUUID();
    // Who paid for the build is read from its own record, never taken from the app.
    const run =
      request.run && deps.ledger && billingFor(uid)
        ? await store.runResult(uid, request.run)
        : null;
    const build = chargedBuild(run);
    const holdId = build && `${PICTURE_HOLD_PREFIX}${build.ref}`;
    const before = holdId ? await deps.ledger!.holdState(holdId) : null;
    // One picture a build: never charged twice. One that failed, or never reached the app (the tab was
    // closed), is drawn again at the owners' cost.
    if (before === "open") return c.json({ status: "none", reason: "limit" });
    if (build && holdId && before === null && deps.ledger) {
      const at = now().getTime();
      if (
        (await deps.ledger.countHolds(
          uid,
          PICTURE_HOLD_PREFIX,
          at - 24 * 60 * 60 * 1000,
        )) >= limits.paidPerDay
      )
        return c.json({ status: "none", reason: "limit" });
      const paid = await deps.ledger
        .hold({
          id: holdId,
          uid,
          amountMicro: toMicro(limits.reserveUsd),
          now: at,
        })
        // Asked twice at once: the other one has it.
        .catch(() => ({ ok: false }));
      if (!paid.ok) return c.json({ status: "none", reason: "credits" });
      const drawn = await make(true);
      // Charged only for a picture they get, and only what OpenRouter says it cost.
      const settled = await deps.ledger.settle({
        id: holdId,
        costMicro: drawn.ok ? toMicro(drawn.costUsd ?? 0) : 0,
        ok: drawn.ok,
        now: now().getTime(),
        late: true,
      });
      if (!drawn.ok) return none(drawn);
      // What the build cost in all, for the app's one cost line.
      const chargedMicro = build.chargedMicro + (settled?.chargedMicro ?? 0);
      const balance = await deps.ledger.balance(uid).catch(() => null);
      const credits = (micro: number) =>
        Math.round((micro / 1_000_000) * config.billing.creditsPerUsd);
      return c.json({
        status: "drawn",
        image: drawn.image,
        cost: {
          paid: true,
          credits: credits(chargedMicro),
          chargedMicro,
          ...(balance
            ? { balanceCredits: credits(Math.max(0, balance.availableMicro)) }
            : {}),
          ref: build.ref,
        } satisfies RunCost,
      });
    }
    const held = await pictures.uses.begin({
      id,
      uid,
      now: now(),
      reserveMicro: toMicro(limits.reserveUsd),
      monthlyMicro: toMicro(limits.monthlyUsd),
      perDay: deps.staff?.includes(uid) ? limits.staffPerDay : limits.perDay,
    });
    if (!held) return c.json({ status: "none", reason: "limit" });
    const drawn = await make(false);
    if (drawn.costUsd !== undefined)
      await pictures.uses.settle(id, toMicro(drawn.costUsd));
    if (!drawn.ok) return none(drawn);
    return c.json({ status: "drawn", image: drawn.image });
  }
}
