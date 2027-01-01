import { describe, expect, it } from "vitest";
import { live, checkoutFetch, books, webhook, paid } from "../test-app";

describe("buying and spending credits", () => {
  it("asks Stripe to retry a refund that arrives before its purchase", async () => {
    const { ledger, payments } = books();
    const t = live(ledger, checkoutFetch, payments);
    const refund = {
      id: "evt_r",
      type: "charge.refunded",
      data: {
        object: { payment_intent: "pi_1", amount: 500, amount_refunded: 500 },
      },
    };
    expect((await webhook(t.app, refund)).status).toBe(503);
    await t.request("/free/checkout", { user: "a", body: { pack: "small" } });
    await webhook(t.app, paid());
    expect((await webhook(t.app, refund)).status).toBe(200);
    expect((await ledger.balance("a")).balanceMicro).toBe(0);
  });

  it("asks Stripe to retry a refund when the credit can't be taken back yet", async () => {
    const { ledger, payments } = books();
    const t = live(ledger, checkoutFetch, payments);
    await t.request("/free/checkout", { user: "a", body: { pack: "small" } });
    await webhook(t.app, paid());
    const refund = {
      id: "evt_r2",
      type: "charge.refunded",
      data: {
        object: { payment_intent: "pi_1", amount: 500, amount_refunded: 500 },
      },
    };
    // A paid hold landed between the balance read and the credit.
    const credit = ledger.credit.bind(ledger);
    let refusals = 1;
    ledger.credit = async (entry) =>
      entry.kind === "refund" && refusals-- > 0
        ? { ok: false, reason: "insufficient" }
        : credit(entry);
    expect((await webhook(t.app, refund)).status).toBe(503);
    expect((await ledger.balance("a")).balanceMicro).toBe(2_500_000);
    expect((await webhook(t.app, refund)).status).toBe(200);
    expect((await ledger.balance("a")).balanceMicro).toBe(0);
  });

  /** Stripe for refunds: refunds succeed unless `refuse`. */
  const stripeWithRefunds = (refuse = false, charge = 500) => {
    const refunded: { amount: number; key: string | null }[] = [];
    const fetcher = (async (url: string, init?: RequestInit) => {
      if (url.includes("/checkout/sessions"))
        return Response.json({
          id: "cs_1",
          url: "https://checkout.stripe.com/pay",
        });
      if (url.includes("/v1/charges?payment_intent=pi_1"))
        return Response.json({
          data: [
            {
              amount: charge,
              amount_refunded: refunded.reduce((s, r) => s + r.amount, 0),
              currency: "usd",
              paid: true,
              status: "succeeded",
            },
          ],
        });
      if (url.endsWith("/v1/refunds")) {
        if (refuse)
          return Response.json(
            { error: { message: "Charge is too old to refund" } },
            { status: 400 },
          );
        const amount = Number(
          new URLSearchParams(String(init?.body)).get("amount"),
        );
        refunded.push({
          amount,
          key: new Headers(init?.headers).get("Idempotency-Key"),
        });
        return Response.json({
          id: `re_${refunded.length}`,
          status: "succeeded",
        });
      }
      return new Response("not found", { status: 404 });
    }) as unknown as typeof fetch;
    return { fetcher, refunded };
  };

  it.each([
    { subtotal: 469, total: 500, legacy: false, refundCents: 300 },
    { subtotal: 500, total: 530, legacy: true, refundCents: 318 },
  ])(
    "refunds against the original $total-cent charge (legacy: $legacy)",
    async ({ subtotal, total, legacy, refundCents }) => {
      const { ledger, payments } = books();
      const stripe = stripeWithRefunds(false, total);
      const t = live(ledger, stripe.fetcher, payments);
      await t.request("/free/checkout", { user: "a", body: { pack: "small" } });
      await webhook(t.app, paid("evt_1", { subtotal, total, legacy }));
      // 1,000,000 of 2,500,000 spent, so 60% of the charge comes back.
      await ledger.hold({ id: "h", uid: "a", amountMicro: 1_000_000, now: 1 });
      await ledger.settle({ id: "h", costMicro: 1_000_000, ok: true, now: 2 });
      const response = await t.request("/free/credits/refund", {
        user: "a",
        body: { reason: "requested" },
      });
      expect(await response.json()).toMatchObject({
        refundedCents: refundCents,
        refundedMicro: 1_500_000,
        pendingMicro: 0,
      });
      expect(stripe.refunded).toEqual([
        {
          amount: refundCents,
          key: expect.stringMatching(
            `^credit-refund:pi_1:${refundCents}:auto-`,
          ),
        },
      ]);
      expect((await ledger.balance("a")).availableMicro).toBe(0);
      // Stripe's charge.refunded notification for that refund changes nothing.
      const notice = {
        id: "evt_r",
        type: "charge.refunded",
        data: {
          object: {
            payment_intent: "pi_1",
            amount: total,
            amount_refunded: refundCents,
          },
        },
      };
      expect((await webhook(t.app, notice)).status).toBe(200);
      expect((await ledger.balance("a")).balanceMicro).toBe(0);
      expect(await payments.openShortfalls()).toEqual([]);
      // Nothing left to refund.
      expect(
        (
          await t.request("/free/credits/refund", {
            user: "a",
            body: { reason: "requested" },
          })
        ).status,
      ).toBe(400);
    },
  );

  it("puts the credit back and sets it aside to refund by hand when Stripe refuses", async () => {
    const { ledger, payments } = books();
    const t = live(ledger, stripeWithRefunds(true).fetcher, payments);
    await t.request("/free/checkout", { user: "a", body: { pack: "small" } });
    await webhook(t.app, paid());
    const response = await t.request("/free/credits/refund", {
      user: "a",
      body: { reason: "requested" },
    });
    expect(await response.json()).toMatchObject({
      refundedCents: 0,
      pendingMicro: 2_500_000,
    });
    expect(await ledger.refundedFor("pi_1")).toBe(0);
    expect((await ledger.balance("a")).balanceMicro).toBe(0);
  });

  it("takes the credit once when a refund set aside by hand is then refunded in Stripe", async () => {
    const { ledger, payments } = books();
    const t = live(ledger, stripeWithRefunds(true).fetcher, payments);
    // Credit Practice Lab gave: not money, so never part of a refund.
    await ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 1_000_000,
      ref: "gift",
      now: 1,
    });
    await t.request("/free/checkout", { user: "a", body: { pack: "small" } });
    await webhook(t.app, paid());
    // Stripe refuses the automatic refund, so the paid credit is set aside to refund by hand.
    await t.request("/free/credits/refund", {
      user: "a",
      body: { reason: "requested" },
    });
    expect(await ledger.setAsideMicro("a", Date.now())).toBe(2_500_000);
    expect((await ledger.balance("a")).balanceMicro).toBe(1_000_000);
    // The owner refunds the payment in Stripe, as the steps in docs/features/app/credits.md say.
    const refund = {
      id: "evt_hand",
      type: "charge.refunded",
      data: {
        object: { payment_intent: "pi_1", amount: 500, amount_refunded: 500 },
      },
    };
    expect((await webhook(t.app, refund)).status).toBe(200);
    // The gift is untouched, nothing is owed, and the payment's credit is accounted for once.
    expect((await ledger.balance("a")).balanceMicro).toBe(1_000_000);
    expect(await payments.openShortfalls()).toEqual([]);
    expect(await ledger.refundedFor("pi_1")).toBe(2_500_000);
    expect(await ledger.setAsideMicro("a", Date.now())).toBe(0);
    expect(await ledger.refundableMicro("a")).toBe(0);
    // Stripe sending the same refund again (another event id) changes nothing.
    expect((await webhook(t.app, { ...refund, id: "evt_hand2" })).status).toBe(
      200,
    );
    expect((await ledger.balance("a")).balanceMicro).toBe(1_000_000);
  });

  it("takes credit back for a dispute, records what was already spent, and restores it if won", async () => {
    const { ledger, payments } = books();
    const t = live(ledger, checkoutFetch, payments);
    await t.request("/free/checkout", { user: "a", body: { pack: "small" } });
    await webhook(t.app, paid());
    await ledger.hold({ id: "h", uid: "a", amountMicro: 1_000_000, now: 1 });
    await ledger.settle({ id: "h", costMicro: 1_000_000, ok: true, now: 2 });
    const dispute = {
      id: "evt_d",
      type: "charge.dispute.created",
      data: { object: { payment_intent: "pi_1", amount: 500 } },
    };
    expect((await webhook(t.app, dispute)).status).toBe(200);
    expect((await ledger.balance("a")).balanceMicro).toBe(0);
    expect(await payments.openShortfalls()).toEqual([
      expect.objectContaining({
        uid: "a",
        paymentIntent: "pi_1",
        amountMicro: 1_000_000,
      }),
    ]);
    const won = {
      id: "evt_w",
      type: "charge.dispute.closed",
      data: { object: { payment_intent: "pi_1", status: "won" } },
    };
    expect((await webhook(t.app, won)).status).toBe(200);
    expect((await ledger.balance("a")).balanceMicro).toBe(1_500_000);
  });

  it("gives the credit back when a bank's inquiry closes without a dispute", async () => {
    const { ledger, payments } = books();
    const t = live(ledger, checkoutFetch, payments);
    await t.request("/free/checkout", { user: "a", body: { pack: "small" } });
    await webhook(t.app, paid());
    const before = (await ledger.balance("a")).balanceMicro;
    const event = (id: string, type: string, status: string) => ({
      id,
      type,
      data: { object: { payment_intent: "pi_1", amount: 500, status } },
    });
    await webhook(
      t.app,
      event("evt_i", "charge.dispute.created", "warning_needs_response"),
    );
    const closed = event("evt_c", "charge.dispute.closed", "warning_closed");
    expect((await webhook(t.app, closed)).status).toBe(200);
    expect((await webhook(t.app, { ...closed, id: "evt_c2" })).status).toBe(
      200,
    );
    expect((await ledger.balance("a")).balanceMicro).toBe(before);
  });

  describe("a payment refunded while its dispute or inquiry is open", () => {
    const PACK = 2_500_000;
    async function disputed({ spent = 0, disputedCents = 500 } = {}) {
      const { ledger, payments } = books();
      const t = live(ledger, checkoutFetch, payments);
      await t.request("/free/checkout", { user: "a", body: { pack: "small" } });
      await webhook(t.app, paid());
      if (spent) {
        await ledger.hold({ id: "h", uid: "a", amountMicro: spent, now: 1 });
        await ledger.settle({ id: "h", costMicro: spent, ok: true, now: 2 });
      }
      let n = 0;
      const send = async (type: string, object: object) => {
        const event = {
          id: `evt_x${++n}`,
          type,
          data: { object: { payment_intent: "pi_1", ...object } },
        };
        expect((await webhook(t.app, event)).status).toBe(200);
      };
      const open = () =>
        send("charge.dispute.created", {
          amount: disputedCents,
          status: "warning_needs_response",
        });
      const refund = (cents: number) =>
        send("charge.refunded", { amount: 500, amount_refunded: cents });
      const close = (status = "warning_closed") =>
        send("charge.dispute.closed", { amount: disputedCents, status });
      const left = async () => (await ledger.balance("a")).balanceMicro;
      const owed = async () =>
        (await payments.openShortfalls()).reduce(
          (sum, s) => sum + s.amountMicro,
          0,
        );
      await open();
      return { ledger, open, refund, close, left, owed };
    }

    it("a full refund isn't given back as credit when the inquiry closes", async () => {
      const { ledger, open, refund, close, left, owed } = await disputed();
      expect(await left()).toBe(0);
      await refund(500);
      await refund(500);
      await open();
      expect(await left()).toBe(0);
      await close();
      await close();
      expect(await left()).toBe(0);
      expect(await owed()).toBe(0);
      expect(await ledger.refundedFor("pi_1")).toBe(PACK);
      expect(await ledger.refundableMicro("a")).toBe(0);
    });

    it("part refunds leave the rest to come back", async () => {
      const { ledger, refund, close, left } = await disputed();
      await refund(100);
      await refund(200);
      expect(await left()).toBe(0);
      await close("won");
      expect(await left()).toBe((PACK * 3) / 5);
      expect(await ledger.refundableMicro("a")).toBe((PACK * 3) / 5);
      expect(await ledger.refundedFor("pi_1")).toBe((PACK * 2) / 5);
    });

    it("comes out the same when the inquiry closed first", async () => {
      const { refund, close, left } = await disputed();
      await close();
      await refund(200);
      expect(await left()).toBe((PACK * 3) / 5);
    });

    it("credit already spent stays owed for what was refunded, once", async () => {
      const { refund, close, left, owed } = await disputed({
        spent: 1_000_000,
      });
      expect(await owed()).toBe(1_000_000);
      await refund(500);
      expect(await owed()).toBe(1_000_000);
      await close();
      expect(await left()).toBe(0);
      expect(await owed()).toBe(1_000_000);
    });

    it("a pack spent whole is owed once, before and after the inquiry closes", async () => {
      const { refund, close, left, owed } = await disputed({ spent: PACK });
      expect(await owed()).toBe(PACK);
      await refund(200);
      expect(await owed()).toBe(PACK);
      await close();
      expect(await left()).toBe(0);
      expect(await owed()).toBe((PACK * 2) / 5);
    });

    it("a refund of the part nobody disputed is taken on top", async () => {
      const { refund, close, left } = await disputed({ disputedCents: 200 });
      expect(await left()).toBe((PACK * 3) / 5);
      await refund(200);
      expect(await left()).toBe(PACK / 5);
      await close("won");
      expect(await left()).toBe((PACK * 3) / 5);
    });

    it("gives granted credit back as granted, not as money to refund", async () => {
      const { ledger, refund, close, left } = await disputed({
        spent: 1_000_000,
      });
      await ledger.credit({
        uid: "a",
        kind: "grant",
        amountMicro: 500_000,
        ref: "gift",
        now: 3,
      });
      await refund(100);
      await close();
      expect(await left()).toBe(1_500_000);
      expect(await ledger.refundableMicro("a")).toBe(1_000_000);
    });
  });

  describe("refunds pay back only purchased credit; paid credit is spent first (bug hunt A, B)", () => {
    /** Stripe with any number of $5 checkouts (cs_N → pi_N) and refunds that succeed unless `refuse`. */
    const stripe = (refuse = false) => {
      let sessions = 0;
      const refunds: { pi: string; cents: number }[] = [];
      const refundedOf = (pi: string) =>
        refunds.filter((r) => r.pi === pi).reduce((s, r) => s + r.cents, 0);
      const fetcher = (async (url: string, init?: RequestInit) => {
        if (url.includes("/checkout/sessions"))
          return Response.json({
            id: `cs_${++sessions}`,
            url: "https://checkout.stripe.com/pay",
          });
        const charge = /\/v1\/charges\?payment_intent=([^&]+)/.exec(url);
        if (charge)
          return Response.json({
            data: [
              {
                amount: 500,
                amount_refunded: refundedOf(charge[1]!),
                currency: "usd",
                paid: true,
                status: "succeeded",
              },
            ],
          });
        if (url.endsWith("/v1/refunds")) {
          if (refuse)
            return Response.json(
              { error: { message: "Charge is too old to refund" } },
              { status: 400 },
            );
          const body = new URLSearchParams(String(init?.body));
          refunds.push({
            pi: body.get("payment_intent")!,
            cents: Number(body.get("amount")),
          });
          return Response.json({
            id: `re_${refunds.length}`,
            status: "succeeded",
          });
        }
        return new Response("not found", { status: 404 });
      }) as unknown as typeof fetch;
      return { fetcher, refunds, refundedOf };
    };
    const world = (refuse = false) => {
      const { ledger, payments } = books();
      const s = stripe(refuse);
      const t = live(ledger, s.fetcher, payments);
      let n = 0;
      let at = 1_000;
      const buy = async () => {
        n += 1;
        await t.request("/free/checkout", {
          user: "a",
          body: { pack: "small" },
        });
        const event = {
          id: `evt_p${n}`,
          type: "checkout.session.completed",
          data: {
            object: {
              id: `cs_${n}`,
              payment_status: "paid",
              payment_intent: `pi_${n}`,
              amount_subtotal: 500,
              amount_total: 500,
              currency: "usd",
              metadata: { pack_price_is_total: "true" },
            },
          },
        };
        expect((await webhook(t.app, event)).status).toBe(200);
      };
      const grant = async (amountMicro: number) => {
        await ledger.credit({
          uid: "a",
          kind: "grant",
          amountMicro,
          ref: `feedback:${++at}`,
          now: at,
        });
      };
      const spend = async (amountMicro: number) => {
        const id = `h${++at}`;
        expect(
          await ledger.hold({ id, uid: "a", amountMicro, now: at }),
        ).toEqual({ ok: true });
        await ledger.settle({ id, costMicro: amountMicro, ok: true, now: at });
      };
      const refund = async () => {
        const response = await t.request("/free/credits/refund", {
          user: "a",
          body: { reason: "requested" },
        });
        return {
          status: response.status,
          body: (await response.json()) as Record<string, unknown>,
        };
      };
      const balance = async () => (await ledger.balance("a")).balanceMicro;
      return {
        t,
        ledger,
        payments,
        stripe: s,
        buy,
        grant,
        spend,
        refund,
        balance,
      };
    };

    it("after partial spending, refunds the unspent purchased credit", async () => {
      const w = world();
      await w.buy();
      await w.spend(1_000_000);
      expect((await w.refund()).body).toMatchObject({
        refundedMicro: 1_500_000,
        refundedCents: 300,
      });
      expect(await w.balance()).toBe(0);
    });

    it("a purchase plus a grant: spending uses the purchase first, and the grant is never refunded", async () => {
      const w = world();
      await w.buy();
      await w.grant(2_500_000);
      await w.spend(2_500_000);
      const r = await w.refund();
      expect(r.status).toBe(400);
      expect(w.stripe.refunds).toEqual([]);
      expect(await w.balance()).toBe(2_500_000);
    });

    it("a purchase plus a grant after partial spending: refunds only what's left of the purchase", async () => {
      const w = world();
      await w.grant(2_500_000);
      await w.buy();
      await w.spend(1_000_000);
      expect((await w.refund()).body).toMatchObject({
        refundedMicro: 1_500_000,
        refundedCents: 300,
        pendingMicro: 0,
      });
      expect(await w.balance()).toBe(2_500_000);
      // Asking again finds no paid credit.
      expect((await w.refund()).status).toBe(400);
    });

    it("grant credit spent before anything was bought doesn't reduce a later purchase's refund", async () => {
      const w = world();
      await w.grant(1_000_000);
      await w.spend(1_000_000);
      await w.buy();
      expect((await w.refund()).body).toMatchObject({
        refundedMicro: 2_500_000,
        refundedCents: 500,
      });
    });

    it("two purchases: spending uses paid credit first, the refund comes from the newest payment", async () => {
      const w = world();
      await w.buy();
      await w.grant(1_000_000);
      await w.buy();
      await w.spend(3_000_000);
      expect((await w.refund()).body).toMatchObject({
        refundedMicro: 2_000_000,
        refundedCents: 400,
      });
      expect(w.stripe.refunds).toEqual([{ pi: "pi_2", cents: 400 }]);
      expect(await w.balance()).toBe(1_000_000);
    });

    it("a refund that falls back to a person sets aside only purchased credit", async () => {
      const w = world(true);
      await w.buy();
      await w.grant(2_500_000);
      await w.spend(1_000_000);
      expect((await w.refund()).body).toMatchObject({
        refundedCents: 0,
        pendingMicro: 1_500_000,
      });
      expect(await w.balance()).toBe(2_500_000);
    });

    const disputeWon = async (w: ReturnType<typeof world>) => {
      await webhook(w.t.app, {
        id: "evt_d",
        type: "charge.dispute.created",
        data: { object: { payment_intent: "pi_1", amount: 500 } },
      });
      expect(await w.balance()).toBe(0);
      await webhook(w.t.app, {
        id: "evt_w",
        type: "charge.dispute.closed",
        data: { object: { payment_intent: "pi_1", status: "won" } },
      });
      expect(await w.balance()).toBe(2_500_000);
      expect(await w.ledger.refundedFor("pi_1")).toBe(0);
    };

    it("a won dispute, then a full refund from the Stripe dashboard, takes the credit back", async () => {
      const w = world();
      await w.buy();
      await disputeWon(w);
      await webhook(w.t.app, {
        id: "evt_r",
        type: "charge.refunded",
        data: {
          object: { payment_intent: "pi_1", amount: 500, amount_refunded: 500 },
        },
      });
      expect(await w.balance()).toBe(0);
      expect(await w.payments.openShortfalls()).toEqual([]);
    });

    it("a won dispute, then an in-app refund request, refunds the purchase", async () => {
      const w = world();
      await w.buy();
      await disputeWon(w);
      expect((await w.refund()).body).toMatchObject({
        refundedMicro: 2_500_000,
        refundedCents: 500,
      });
      expect(w.stripe.refunds).toEqual([{ pi: "pi_1", cents: 500 }]);
      expect(await w.balance()).toBe(0);
    });
  });
});
