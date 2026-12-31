import type { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { PACK_PRICE_IS_TOTAL, verifyStripeSignature } from "../credits/stripe";
import { type Env, type AppContext, WEBHOOK_BODY_BYTES } from "../app-context";
import { refundCredit } from "./billing";

/** Stripe's webhook: the only place a purchase adds credit. */

export function stripeWebhookRoutes(app: Hono<Env>, ctx: AppContext) {
  const { deps, now } = ctx;

  // Stripe tells us about payments here (outside /free/*: no sign-in, it's verified by signature).
  // Each event is applied once: purchases by payment intent, refunds by refund event.
  /**
   * Stripe's webhook (security audit, 1 December). Each verified event is handled once and recorded.
   * Changes to one payment happen one at a time; a refund or dispute that arrives before its
   * purchase is answered "retry later" so Stripe sends it again. Credit that can't be taken back
   * because it was spent is recorded as a shortfall to reconcile.
   */
  // Read before any sign-in, so the body is capped (security audit, 9 December 2026); Stripe's events
  // are a few kilobytes.
  app.post(
    "/stripe/webhook",
    bodyLimit({ maxSize: WEBHOOK_BODY_BYTES }),
    async (c) => {
      if (!deps.ledger || !deps.payments || !deps.stripe?.webhookSecret)
        return c.json({ error: "Billing isn't set up." }, 503);
      const ledger = deps.ledger;
      const payments = deps.payments;
      const payload = await c.req.text();
      const ok = await verifyStripeSignature(
        payload,
        c.req.header("stripe-signature"),
        deps.stripe.webhookSecret,
        Math.floor(now().getTime() / 1000),
      );
      if (!ok) return c.json({ error: "Bad signature." }, 400);
      const event = JSON.parse(payload) as {
        id: string;
        type: string;
        data: { object: Record<string, unknown> };
      };
      if (await payments.processed(event.id))
        return c.json({ received: true, duplicate: true });
      const object = event.data.object;
      const at = now().getTime();
      const pi = object.payment_intent ? String(object.payment_intent) : null;
      const done = async (note?: string) => {
        await payments.markProcessed(
          { id: event.id, type: event.type, paymentIntent: pi, note },
          at,
        );
        return c.json({ received: true });
      };
      const retry = (why: string) => c.json({ error: why, retry: true }, 503);
      if (pi && !(await payments.lock(pi, at)))
        return retry("Another change to this payment is in progress.");
      try {
        if (
          (event.type === "checkout.session.completed" ||
            event.type === "checkout.session.async_payment_succeeded") &&
          object.payment_status === "paid"
        ) {
          const checkout = await payments.checkout(String(object.id));
          if (!checkout)
            return await done("No matching checkout; no credit added.");
          const metadata = object.metadata as
            | Record<string, unknown>
            | null
            | undefined;
          const paidTotal = Number(object.amount_total);
          const packPrice =
            metadata?.[PACK_PRICE_IS_TOTAL] === "true"
              ? paidTotal
              : Number(object.amount_subtotal ?? object.amount_total);
          if (
            packPrice !== checkout.priceCents ||
            String(object.currency ?? "").toLowerCase() !== checkout.currency
          ) {
            return await done(
              `Checkout reported ${packPrice} ${String(object.currency)}, expected ${checkout.priceCents} ${checkout.currency}; no credit added.`,
            );
          }
          const ref = pi ?? checkout.id;
          await ledger.credit({
            uid: checkout.uid,
            kind: "purchase",
            amountMicro: checkout.creditMicro,
            ref,
            note: `${checkout.pack} pack, ${(packPrice / 100).toFixed(2)} ${checkout.currency.toUpperCase()}`,
            now: at,
          });
          await payments.markPaid(checkout.id, ref, at);
          return await done();
        }
        if (
          event.type === "charge.refunded" ||
          event.type === "charge.dispute.created"
        ) {
          if (!pi) return await done("No payment on this event.");
          const purchase = await ledger.purchase(pi);
          if (!purchase)
            return retry("The purchase for this payment isn't recorded yet.");
          const checkout = await payments.checkoutForPayment(pi);
          const dispute = event.type === "charge.dispute.created";
          // A refund carries the cumulative refunded amount; a dispute, the amount disputed.
          const paidCents = dispute
            ? (checkout?.priceCents ?? Number(object.amount))
            : Number(object.amount);
          const backCents = dispute
            ? Number(object.amount)
            : Number(object.amount_refunded);
          if (!(paidCents > 0 && backCents > 0))
            return await done("Nothing refunded.");
          // One dispute a payment: told again, it has nothing more to take. Only what it couldn't take is
          // written up again, in case the first try stopped before that.
          const disputed = dispute
            ? await ledger.refundEntry(`${pi}:dispute`)
            : null;
          if (disputed && (await ledger.refundEntry(`${pi}:dispute-won`)))
            return await done();
          // Its closing notice can come first: decided for us already, so there is nothing to take.
          if (dispute && !disputed && (await payments.disputeEndedForUs(pi)))
            return await done("Already closed for us.");
          const disputeTook = -(disputed?.amountMicro ?? 0);
          // What the dispute has isn't refunded: it goes back if the dispute is closed for us.
          const held = await ledger.disputeHeldMicro(pi);
          const already = (await ledger.refundedFor(pi)) - held;
          const back = refundCredit(
            purchase.amountMicro,
            paidCents,
            Math.min(backCents, paidCents),
          );
          // A dispute comes on top of what was refunded before it, up to the whole purchase.
          const owed = dispute
            ? Math.min(purchase.amountMicro - already, back)
            : back - already;
          let matched = 0;
          const closeRequests = () =>
            ledger.closeRefundRequests({
              matched,
              uid: purchase.uid,
              paymentIntent: pi,
              cents: backCents,
              leeway: Math.ceil(purchase.amountMicro / paidCents),
              now: at,
            });
          if (owed <= 0) {
            if (!dispute) await closeRequests();
            return await done();
          }
          // A refund request already took this credit off the balance to be refunded by hand
          // (ledger.requestRefund), under a ref refundedFor() doesn't count. This is that refund
          // arriving: put the set-aside credit back first, so it is what gets taken below, under the
          // payment's ref. Without this the credit was taken a second time, from granted credit or
          // another purchase, or written up as a shortfall. Paid credit both ways (a positive refund).
          if (!dispute) {
            const setAside = Math.min(
              owed,
              await ledger.setAsideMicro(purchase.uid, at),
            );
            matched = setAside;
            if (setAside > 0)
              await ledger.credit({
                uid: purchase.uid,
                kind: "refund",
                amountMicro: setAside,
                ref: `refund-request:matched:${pi}:${backCents}`,
                note: "Set-aside credit matched to its card refund",
                now: at,
              });
          }
          // An open dispute may have this credit already (a bank's inquiry settled with a refund). What of it doesn't fit
          // beside the refund in the one purchase is the refund's: put back, to be taken below under the refund's ref,
          // so that closing the dispute doesn't give back credit whose money was refunded.
          let overlap = 0;
          if (!dispute) {
            overlap = Math.max(
              0,
              back +
                held +
                (await payments.disputeShortfallMicro(pi)) -
                purchase.amountMicro,
            );
            const returned = Math.min(held, overlap, owed - matched);
            overlap -= returned;
            if (returned > 0)
              await ledger.credit({
                uid: purchase.uid,
                kind: "refund",
                amountMicro: returned,
                ref: `${pi}:dispute-returned:${backCents}`,
                note: "Disputed credit matched to its card refund",
                now: at,
              });
          }
          const { availableMicro } = await ledger.balance(purchase.uid);
          const take = disputed ? disputeTook : Math.min(owed, availableMicro);
          const ref = dispute ? `${pi}:dispute` : `${pi}:${backCents}`;
          const what = dispute
            ? "Dispute"
            : `Refund of ${(backCents / 100).toFixed(2)}`;
          if (take > 0 && !disputed) {
            const taken = await ledger.credit({
              uid: purchase.uid,
              kind: "refund",
              amountMicro: -take,
              ref,
              note: `${what}${take < owed ? " (credit partly used)" : ""}`,
              now: at,
            });
            // A paid hold landed after the balance was read: try again rather than record nothing
            // (bug hunt M). A duplicate means this refund is already taken; carry on.
            if (!taken.ok && taken.reason === "insufficient")
              return retry(
                "The balance changed while taking back refunded credit.",
              );
          }
          if (overlap > 0)
            await payments.lowerDisputeShortfall(pi, overlap, at);
          // Stripe's refunded amount is a running total, so what earlier refunds of this payment left is still in
          // `owed`: only what is new is written up.
          const short =
            owed -
            take -
            (dispute || take >= owed
              ? 0
              : await payments.refundShortfallMicro(pi));
          if (short > 0)
            await payments.recordShortfall(
              {
                id: ref,
                uid: purchase.uid,
                paymentIntent: pi,
                amountMicro: short,
                reason: `${what}: credit already spent`,
              },
              at,
            );
          if (!dispute) await closeRequests();
          return await done();
        }
        // A refund that was made and then couldn't reach the card: the money came back to Stripe, so a person
        // has to send it another way and close the request. The credit stays off. (Older Stripe API versions send the second name.)
        if (
          (event.type === "refund.failed" ||
            event.type === "charge.refund.updated") &&
          object.status === "failed" &&
          pi
        ) {
          const purchase = await ledger.purchase(pi);
          const cents = Number(object.amount);
          // Only while its credit is off the balance: a refund Stripe refused at once was put back.
          if (!purchase || !(cents > 0) || (await ledger.refundedFor(pi)) <= 0)
            return await done("No credit taken for this refund.");
          const checkout = await payments.checkoutForPayment(pi);
          await ledger.requestRefundCheck({
            uid: purchase.uid,
            paymentIntent: pi,
            closesAtCents: null,
            key: String(object.id),
            amountMicro: refundCredit(
              purchase.amountMicro,
              checkout?.priceCents ?? cents,
              cents,
            ),
            reason: `Stripe couldn't deliver the refund of ${(cents / 100).toFixed(2)} on ${pi}: send it another way`,
            now: at,
          });
          return await done();
        }
        if (
          event.type === "charge.dispute.closed" &&
          // "warning_closed": the bank only asked about the charge and took no money.
          (object.status === "won" || object.status === "warning_closed") &&
          pi
        ) {
          // The dispute was decided for us, or never became one: give back the credit it took. A positive refund under the
          // payment's "pi:" prefix, like the ":undo" entries, so refundedFor() nets the dispute to zero
          // and a later refund (dashboard or in-app) can take this credit back.
          // Less what a refund made meanwhile has taken over.
          const taken = await ledger.refundEntry(`${pi}:dispute`);
          const held = await ledger.disputeHeldMicro(pi);
          if (taken && held > 0)
            await ledger.credit({
              uid: taken.uid,
              kind: "refund",
              amountMicro: held,
              ref: `${pi}:dispute-won`,
              note:
                object.status === "won"
                  ? "Dispute won; credit restored"
                  : "Inquiry closed; credit restored",
              now: at,
            });
          // What it couldn't take back, because it was spent, isn't owed any more either.
          await payments.clearDisputeShortfall(pi, at);
          return await done();
        }
        return await done("Not handled.");
      } finally {
        if (pi) await payments.unlock(pi);
      }
    },
  );
}
