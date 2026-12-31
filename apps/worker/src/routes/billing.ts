import type { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { accountLock, checkoutPlacement } from "../credits/payments";
import {
  RefundUnknownError,
  createCheckoutSession,
  createRefund,
  paymentCharge,
} from "../credits/stripe";
import {
  type Env,
  type AppContext,
  SMALL_BODY_BYTES,
  APP_CHECK_FAILED,
} from "../app-context";

/** Credits: the balance, refunds of unused credit, and Stripe Checkout. The webhook is in stripe-webhook.ts. */

/** The iOS and Android apps' page origins (Capacitor: iOS, then Android). They're in APP_ORIGINS, but never buy. */
export const NATIVE_APP_ORIGINS: readonly string[] = [
  "capacitor://localhost",
  "https://localhost",
];

/** Credit to take back when `refundedCents` of a `paidCents` payment has been refunded. */
export function refundCredit(
  creditMicro: number,
  paidCents: number,
  refundedCents: number,
) {
  if (paidCents <= 0) return 0;
  return Math.round(
    creditMicro * Math.min(1, Math.max(0, refundedCents) / paidCents),
  );
}

/** Workshop pages Stripe Checkout may return to (POST /free/checkout `returnTo`). */
export const WORKSHOP_RETURN =
  /^\/(new|t\/[A-Za-z0-9_-]{1,100}\/edit|templates\/[A-Za-z0-9_-]{1,100}(\.html)?\/edit)$/;

export function billingRoutes(app: Hono<Env>, ctx: AppContext) {
  const {
    deps,
    config,
    store,
    now,
    newId,
    appChecked,
    keepAlive,
    purchasesAreOpen,
  } = ctx;

  // The signed-in user's paid credits, ledger and available packs.
  app.get("/free/credits", async (c) => {
    c.header("Cache-Control", "no-store");
    const purchasesOpen = purchasesAreOpen(c.get("uid"));
    const packs = purchasesOpen ? config.billing.packs : [];
    const catalog = {
      purchasesOpen,
      packs,
      packPricesIncludeTax: true,
      creditsPerUsd: config.billing.creditsPerUsd,
    };
    if (!deps.ledger)
      return c.json({
        enabled: false,
        ...catalog,
        balanceMicro: 0,
        reservedMicro: 0,
        availableMicro: 0,
        history: [],
      });
    const uid = c.get("uid");
    // A request that never ended gives its credit back first, so the balance shown is the real one.
    await deps.ledger.expireStale(now().getTime());
    const [balance, history] = await Promise.all([
      deps.ledger.balance(uid),
      deps.ledger.history(uid, 50),
    ]);
    return c.json({
      enabled: true,
      ...catalog,
      ...balance,
      history: history.map(({ uid: _uid, ...entry }) => entry),
    });
  });

  // Refund unused credit (decision 13): on request, or because the account is being deleted. The
  // credit comes off the balance now; the refund itself is made in Stripe (see refund_requests).
  app.post(
    "/free/credits/refund",
    bodyLimit({ maxSize: SMALL_BODY_BYTES }),
    async (c) => {
      const input = (await c.req.json().catch(() => null)) as {
        reason?: unknown;
        note?: unknown;
      } | null;
      const reason =
        input?.reason === "account_deleted" ? "account_deleted" : "requested";
      // Every build of the app asks this just before an account goes. If this fails, the daily sweep takes them.
      if (reason === "account_deleted")
        await store
          .forgetRunResults(c.get("uid"))
          .catch((error: unknown) =>
            console.error("AI results not removed", error),
          );
      // The privacy policy promises this one, and no sweep would do it later: if it fails, so does the request, and
      // the app keeps the account and asks again.
      if (reason === "account_deleted")
        await deps.rewardFeedback?.forgetSender(c.get("user"));
      if (!deps.ledger) return c.json({ error: "Credits aren't set up." }, 503);
      const note =
        typeof input?.note === "string" ? input.note.trim().slice(0, 200) : "";
      const uid = c.get("uid");
      const why = note ? `${reason}: ${note}` : reason;
      const result = await keepAlive(
        refundUnused(uid, why, reason === "account_deleted"),
      );
      if (result === "held")
        return c.json(
          {
            error:
              "A request of yours is still using your credit. Try again in a minute.",
            code: "busy",
          },
          409,
        );
      if (result === "busy")
        return c.json(
          {
            error: "A refund is already being made. Look again in a minute.",
            code: "busy",
          },
          409,
        );
      if (result === "nothing")
        return c.json(
          { error: "There's no unused credit to refund.", code: "nothing" },
          400,
        );
      const { auto, manual } = result;
      const refundedCents = auto.refunds.reduce((sum, r) => sum + r.cents, 0);
      const pendingMicro = auto.unsureMicro + (manual?.amountMicro ?? 0);
      if (!refundedCents && !pendingMicro)
        return c.json(
          {
            error:
              "There's no paid credit to refund. Credits Practice Lab added for you can't be refunded.",
            code: "nothing",
          },
          400,
        );
      return c.json({
        amountMicro: auto.refundedMicro + pendingMicro,
        refundedMicro: auto.refundedMicro,
        refundedCents,
        currency: auto.refunds[0]?.currency ?? "usd",
        pendingMicro,
      });
    },
  );

  /**
   * Refund an account's unused paid credit, one refund of an account at a time (accountLock).
   *
   * An account being deleted can't ask again for credit a running request holds. So its paid requests are told
   * to stop, what is free is refunded now (app builds from before 29 December delete the account whatever the
   * answer), and "held" keeps the account until the app asks again. A hold nobody ends expires after
   * HOLD_TIMEOUT_MS, so it can't keep an account for longer than that.
   */
  async function refundUnused(uid: string, why: string, deleting: boolean) {
    const ledger = deps.ledger!;
    const at = now().getTime();
    const lock = accountLock(uid);
    if (deps.payments && !(await deps.payments.lock(lock, at))) return "busy";
    try {
      // A request that never ended gives its credit back first, so it is refunded too.
      await ledger.expireStale(at);
      const { availableMicro, reservedMicro } = await ledger.balance(uid);
      // Paid credit is spent first, so with any left, a hold is on it. Given credit isn't money to wait for.
      const held =
        deleting &&
        reservedMicro > 0 &&
        (await ledger.paidCreditMicro(uid)) > 0;
      if (held) await ledger.stopPaidRuns(uid);
      if (availableMicro <= 0) return held ? "held" : "nothing";
      // Automatic: unused purchased credit goes straight back to the cards that paid, no approval needed.
      const auto =
        deps.stripe?.secretKey && deps.payments
          ? await refundToCards(uid, why)
          : { refunds: [], refundedMicro: 0, unsureMicro: 0, failed: true };
      // Anything a card refund couldn't cover (Stripe refused, or the payment was busy) is set aside
      // and refunded by hand (refund_requests). Credit Practice Lab gave away isn't money to refund.
      const manual = auto.failed
        ? await ledger.requestRefund({
            uid,
            reason: `${why} (automatic refund incomplete)`,
            now: now().getTime(),
          })
        : null;
      return held ? "held" : { auto, manual };
    } finally {
      await deps.payments?.unlock(lock);
    }
  }

  /**
   * Refund an account's unused paid credit to the cards that paid for it, newest purchase first, each
   * payment's share of what it charged (sales tax included). Paid credit is spent first (decided 7
   * December), so what's refundable is the paid credit left (ledger.refundableMicro); granted credit
   * is never refunded. The credit comes off first, so it
   * can't be spent while the refund runs; if Stripe refuses, it's put back. If Stripe never says, it stays
   * off and a person checks (requestRefundCheck). Called under the account's lock. The entry is a `refund`
   * under the payment's `pi:` ref prefix, so when Stripe's charge.refunded webhook follows,
   * refundedFor() already counts it and the webhook finds nothing left to take.
   */
  async function refundToCards(uid: string, reason: string) {
    const ledger = deps.ledger!;
    const payments = deps.payments!;
    const send = deps.stripe!.fetch;
    const secretKey = deps.stripe!.secretKey;
    let left = await ledger.refundableMicro(uid);
    const refunds: {
      paymentIntent: string;
      cents: number;
      currency: string;
      micro: number;
    }[] = [];
    let failed = false;
    let unsureMicro = 0;
    for (const purchase of await ledger.purchases(uid)) {
      if (left <= 0) break;
      const pi = purchase.ref;
      if (!pi?.startsWith("pi_")) continue;
      const at = now().getTime();
      if (!(await payments.lock(pi, at))) {
        failed = true;
        continue;
      }
      try {
        await payments.renewLock(accountLock(uid), at);
        // Read again under the lock: a webhook or a new request may have used some since.
        left = Math.min(left, await ledger.refundableMicro(uid));
        const already = await ledger.refundedFor(pi);
        const portion = Math.min(left, purchase.amountMicro - already);
        if (portion <= 0) continue;
        const charge = await paymentCharge({
          fetch: send,
          secretKey,
          paymentIntent: pi,
        });
        // The cumulative refunded cents that give back this much credit (never more).
        let cumulative = Math.min(
          charge.amount,
          Math.floor(
            (charge.amount * (already + portion)) / purchase.amountMicro,
          ),
        );
        let take =
          refundCredit(purchase.amountMicro, charge.amount, cumulative) -
          already;
        while (take > portion && cumulative > charge.amountRefunded)
          take =
            refundCredit(purchase.amountMicro, charge.amount, --cumulative) -
            already;
        // Never more than the credit taken is worth: Stripe's total can lack money taken back here (a dispute,
        // a refund that couldn't be delivered).
        const cents = Math.min(
          cumulative - charge.amountRefunded,
          Math.round((charge.amount * take) / purchase.amountMicro),
        );
        if (cents <= 0 || take <= 0) continue;
        // Unique per attempt, under the payment's "pi:" prefix that refundedFor() sums.
        const ref = `${pi}:${cumulative}:auto-${newId()}`;
        const taken = await ledger.credit({
          uid,
          kind: "refund",
          amountMicro: -take,
          ref,
          note: `Refund of ${(cents / 100).toFixed(2)} to your card`,
          now: at,
        });
        if (!taken.ok) {
          failed = true;
          continue;
        }
        try {
          await createRefund({
            fetch: send,
            secretKey,
            paymentIntent: pi,
            amountCents: cents,
            idempotencyKey: `credit-refund:${ref}`,
            metadata: { uid, reason: reason.slice(0, 200) },
          });
        } catch (error) {
          console.error(
            `Automatic refund of ${pi} failed: ${(error as Error).message}`,
          );
          if (error instanceof RefundUnknownError) {
            // It may have been made: the credit stays off, and Stripe's webhook or a person settles it.
            left -= take;
            unsureMicro += take;
            await ledger.requestRefundCheck({
              uid,
              paymentIntent: pi,
              closesAtCents: cumulative,
              key: newId(),
              amountMicro: take,
              reason: `Stripe didn't answer: check ${pi} for a refund of ${(cents / 100).toFixed(2)}, and refund it there only if it's missing (${reason})`,
              now: now().getTime(),
            });
            continue;
          }
          // The refund didn't happen: cancel the entry above (refundedFor nets the two to zero).
          await ledger.credit({
            uid,
            kind: "refund",
            amountMicro: take,
            ref: `${ref}:undo`,
            note: "Refund didn't go through; credit restored",
            now: now().getTime(),
          });
          failed = true;
          continue;
        }
        refunds.push({
          paymentIntent: pi,
          cents,
          currency: charge.currency,
          micro: take,
        });
        left -= take;
      } catch (error) {
        // Logged for `wrangler tail`; the credit falls back to a refund request for a person.
        console.error(
          `Automatic refund of ${pi} stopped: ${(error as Error).message}`,
        );
        failed = true;
      } finally {
        await payments.unlock(pi);
      }
    }
    return {
      refunds,
      refundedMicro: refunds.reduce((sum, r) => sum + r.micro, 0),
      unsureMicro,
      failed,
    };
  }

  // Start buying a credit pack: a Stripe Checkout page. Credit is added only by the verified webhook.
  app.post(
    "/free/checkout",
    bodyLimit({ maxSize: SMALL_BODY_BYTES }),
    async (c) => {
      // The iOS and Android apps sell nothing (App Store and Play rules): buying credits happens on the website.
      // A server rule, so an app build that somehow showed a Buy button still couldn't start a checkout.
      if (NATIVE_APP_ORIGINS.includes(c.req.header("origin") ?? ""))
        return c.json(
          {
            error: "Buying credits happens on the website.",
            code: "app_purchase",
          },
          403,
        );
      if (!purchasesAreOpen(c.get("uid")))
        return c.json(
          { error: "Buying credits isn't open yet.", code: "billing_off" },
          503,
        );
      // Tax is only set up for the US so far. Cloudflare sets this header itself; none counts as elsewhere.
      const countries = config.billing.sellCountries ?? [];
      if (
        countries.length &&
        !countries.includes(c.req.header("cf-ipcountry")?.toUpperCase() ?? "")
      )
        return c.json(
          {
            error:
              "Credit packs are only sold in the United States for now. Everything free still works where you are.",
            code: "country",
          },
          403,
        );
      const input = (await c.req.json().catch(() => null)) as {
        pack?: unknown;
        returnTo?: unknown;
        placement?: unknown;
      } | null;
      // Bought from a build that ran short of credits: Stripe sends the buyer back to that Workshop
      // page (one of these paths only, so it can't send anyone elsewhere), which offers Continue.
      const back =
        typeof input?.returnTo === "string" &&
        WORKSHOP_RETURN.test(input.returnTo)
          ? input.returnTo
          : null;
      const pack = config.billing.packs.find((p) => p.id === input?.pack);
      if (!(await appChecked(c)))
        return c.json({ error: APP_CHECK_FAILED, code: "app_check" }, 403);
      if (!pack)
        return c.json({ error: "Choose one of the credit packs." }, 400);
      const origin = c.req.header("origin")!;
      // One random analytics order id per checkout (investigation 06): the app looks the order up by it
      // when Stripe sends the buyer back, and sends it as GA4's transaction id once the order is paid.
      // Not a Stripe id; Stripe never sees it.
      const order = crypto.randomUUID();
      try {
        const session = await createCheckoutSession({
          fetch: deps.stripe!.fetch,
          secretKey: deps.stripe!.secretKey,
          uid: c.get("uid"),
          pack,
          automaticTax: config.billing.automaticTax,
          idempotencyKey: `checkout:${order}`,
          // `order` lets the app confirm the order (GET /free/checkout/order) before its GA4 `purchase`
          // event. The pack and price are still there for app builds from before that (purchase-measurement.ts).
          // Bought from a build that ran short of credits: back to that Workshop page instead of Settings.
          successUrl: back
            ? `${origin}${back}?credits=bought&order=${order}&pack=${encodeURIComponent(pack.id)}&cents=${pack.priceCents}`
            : `${origin}/settings?credits=bought&order=${order}&pack=${encodeURIComponent(pack.id)}&cents=${pack.priceCents}#billing`,
          cancelUrl: back
            ? `${origin}${back}?credits=cancelled&order=${order}`
            : `${origin}/settings?credits=cancelled&order=${order}#billing`,
        });
        // What was sold, so the payment can be checked against it when Stripe reports it paid.
        await deps.payments!.recordCheckout(
          {
            id: session.id,
            uid: c.get("uid"),
            pack: pack.id,
            creditMicro: pack.creditMicro,
            priceCents: pack.priceCents,
            currency: "usd",
            analyticsId: order,
            placement: checkoutPlacement(input?.placement),
          },
          now().getTime(),
        );
        return c.json({ url: session.url, order });
      } catch (error) {
        return c.json(
          { error: `Couldn't start the payment: ${(error as Error).message}` },
          502,
        );
      }
    },
  );

  /**
   * The signed-in buyer's own order, by the analytics order id from Stripe's return address
   * (investigation 06). `paid` only once the verified webhook has added the credit; `refunded` when any
   * of it was refunded or disputed since. Someone else's order, or an unknown id, is a 404 either way.
   * No Stripe ids in the answer. The app sends GA4's `purchase` only on `paid`.
   */
  app.get("/free/checkout/order", async (c) => {
    c.header("Cache-Control", "no-store");
    if (!deps.payments || !deps.ledger)
      return c.json(
        { error: "Billing isn't set up.", code: "billing_off" },
        503,
      );
    const found = await deps.payments.buyerOrder(
      c.get("uid"),
      c.req.query("order") ?? "",
    );
    if (!found)
      return c.json({ error: "No such order.", code: "no_order" }, 404);
    let status: "paid" | "pending" | "refunded" = found.status;
    if (found.paymentRef) {
      const credited = await deps.ledger.purchase(found.paymentRef);
      if (!credited) status = "pending";
      else if ((await deps.ledger.refundedFor(found.paymentRef)) > 0)
        status = "refunded";
    }
    return c.json({
      order: found.order,
      status,
      pack: found.pack,
      priceCents: found.priceCents,
      currency: found.currency,
    });
  });
}
