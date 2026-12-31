import { describe, expect, it, vi } from "vitest";
import { AdminReports } from "../admin/admin-reports";
import { createFreeApp } from "../app";
import { readConfig } from "../config";
import { CreditLedger, HOLD_TIMEOUT_MS } from "./ledger";
import { PaymentRecords } from "./payments";
import { FreeStore } from "../ai/store";
import { stripeSignature } from "./stripe";
import { d1 } from "../test-d1";
import type { ChatModel } from "@practice-lab/generator";

/** Refunds, disputes and their webhooks against a stand-in Stripe, on the real SQL. */

const NOW = new Date("2026-12-05T12:00:00Z");
const APP = "https://practice-lab.example";
/** One $5 pack is 2,500,000 micro of credit, so a cent is 5,000. */
const PACK = 2_500_000;

type RefundAnswer = "ok" | "lost" | "refused" | "unavailable";

/** $5 checkouts (cs_N → pi_N) and refunds, made once per idempotency key as Stripe does. */
function fakeStripe() {
  let sessions = 0;
  const byKey = new Map<string, { pi: string; cents: number }>();
  const keys: string[] = [];
  const answers: RefundAnswer[] = [];
  const refundedOf = (pi: string) =>
    [...byKey.values()]
      .filter((r) => r.pi === pi)
      .reduce((sum, r) => sum + r.cents, 0);
  const fetcher = (async (url: string, init?: RequestInit) => {
    await new Promise((resolve) => setTimeout(resolve, 2));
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
    if (!url.endsWith("/v1/refunds"))
      return new Response("not found", { status: 404 });
    const key = new Headers(init?.headers).get("Idempotency-Key")!;
    keys.push(key);
    const answer = answers.shift() ?? "ok";
    if (answer === "refused")
      return Response.json(
        { error: { message: "Charge is too old to refund" } },
        { status: 400 },
      );
    if (answer === "unavailable")
      return new Response("<html>Bad gateway</html>", { status: 502 });
    const body = new URLSearchParams(String(init?.body));
    byKey.set(key, {
      pi: body.get("payment_intent")!,
      cents: Number(body.get("amount")),
    });
    if (answer === "lost") throw new TypeError("network connection lost");
    return Response.json({ id: `re_${byKey.size}`, status: "succeeded" });
  }) as unknown as typeof fetch;
  return {
    fetcher,
    answers,
    keys,
    refundedOf,
    total: () => [...byKey.values()].reduce((sum, r) => sum + r.cents, 0),
  };
}

function world(options: { paidChat?: ChatModel } = {}) {
  const db = d1();
  const ledger = new CreditLedger(db);
  const payments = new PaymentRecords(db);
  const stripe = fakeStripe();
  const base = readConfig({ FIREBASE_PROJECT_ID: "p", APP_ORIGINS: APP });
  let clock = NOW;
  const running: Promise<unknown>[] = [];
  const app = createFreeApp({
    config: {
      ...base,
      billing: {
        ...base.billing,
        live: true,
        appCheck: false,
        packs: [{ id: "small", priceCents: 500, creditMicro: PACK }],
      },
    },
    store: new FreeStore(db),
    verify: async (token) =>
      token.startsWith("good-") ? { uid: token.slice(5) } : null,
    chat: {
      complete: async () => {
        throw new Error("no model calls here");
      },
    },
    sources: { reference: "", conventions: "", templates: [] },
    ledger,
    payments,
    stripe: {
      secretKey: "sk_test",
      webhookSecret: "whsec_test",
      fetch: stripe.fetcher,
    },
    ...options,
    waitUntil: (work) => void running.push(work),
    now: () => clock,
  });
  const request = (path: string, body?: unknown) =>
    app.request(path, {
      method: body ? "POST" : "GET",
      headers: {
        Origin: APP,
        Authorization: "Bearer good-a",
        "Content-Type": "application/json",
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  let events = 0;
  const webhook = async (type: string, object: Record<string, unknown>) => {
    const payload = JSON.stringify({
      id: `evt_${++events}`,
      type,
      data: { object },
    });
    const t = Math.floor(clock.getTime() / 1000);
    const response = await app.request("/stripe/webhook", {
      method: "POST",
      headers: {
        "stripe-signature": `t=${t},v1=${await stripeSignature(payload, "whsec_test", t)}`,
      },
      body: payload,
    });
    expect(response.status).toBe(200);
  };
  let bought = 0;
  let spent = 0;
  return {
    ledger,
    payments,
    /** What the admin page's Mark refunded does. */
    markRefunded: (id: string) =>
      new AdminReports(db).markRefundDone(id, clock.getTime()),
    stripe,
    webhook,
    request,
    later: (ms: number) => {
      clock = new Date(clock.getTime() + ms);
    },
    /** Everything the Worker carries on with after its answer. */
    settled: () => Promise.all(running),
    hold: (id: string, amountMicro: number) =>
      ledger.hold({ id, uid: "a", amountMicro, now: clock.getTime() }),
    buy: async () => {
      const n = ++bought;
      await request("/free/checkout", { pack: "small" });
      await webhook("checkout.session.completed", {
        id: `cs_${n}`,
        payment_status: "paid",
        payment_intent: `pi_${n}`,
        amount_subtotal: 500,
        amount_total: 500,
        currency: "usd",
        metadata: { pack_price_is_total: "true" },
      });
    },
    grant: (amountMicro: number) =>
      ledger.credit({
        uid: "a",
        kind: "grant",
        amountMicro,
        ref: "gift",
        now: NOW.getTime(),
      }),
    spend: async (amountMicro: number) => {
      const id = `spent-${++spent}`;
      const now = NOW.getTime();
      expect(await ledger.hold({ id, uid: "a", amountMicro, now })).toEqual({
        ok: true,
      });
      await ledger.settle({ id, costMicro: amountMicro, ok: true, now });
    },
    refund: async (reason = "requested") => {
      const response = await request("/free/credits/refund", { reason });
      return {
        status: response.status,
        ...((await response.json()) as {
          refundedCents?: number;
          pendingMicro?: number;
          code?: string;
        }),
      };
    },
    credits: async () =>
      (await (await request("/free/credits")).json()) as {
        reservedMicro: number;
        availableMicro: number;
      },
    refundedInStripe: (pi: string, cents: number) =>
      webhook("charge.refunded", {
        payment_intent: pi,
        amount: 500,
        amount_refunded: cents,
      }),
    balance: async () => (await ledger.balance("a")).balanceMicro,
    /** How many AI results are still stored. */
    madeByAi: async () =>
      (await db
        .prepare("SELECT COUNT(*) AS n FROM run_results")
        .first<{ n: number }>())!.n,
    requests: async () =>
      (
        await db
          .prepare(
            "SELECT id, amount_micro AS amountMicro, reason, status FROM refund_requests ORDER BY rowid",
          )
          .all<{
            id: string;
            amountMicro: number;
            reason: string;
            status: string;
          }>()
      ).results,
  };
}

describe("one refund of an account at a time", () => {
  it("two requests at once send back the unused paid credit once", async () => {
    const w = world();
    await w.buy();
    await w.buy();
    await w.grant(PACK);
    await w.spend(PACK);
    const both = await Promise.all([w.refund(), w.refund()]);
    expect(w.stripe.total()).toBe(500);
    // The gift stays, and nothing is left to be refunded by hand.
    expect(await w.balance()).toBe(PACK);
    expect(await w.requests()).toEqual([]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    // The lock is given back.
    expect((await w.refund()).code).toBe("nothing");
  });
});

describe("a refund whose answer never came", () => {
  it("is asked for again with the same key, so it is one refund", async () => {
    const w = world();
    await w.buy();
    w.stripe.answers.push("lost");
    expect(await w.refund()).toMatchObject({
      status: 200,
      refundedCents: 500,
      pendingMicro: 0,
    });
    expect(w.stripe.keys).toHaveLength(2);
    expect(new Set(w.stripe.keys).size).toBe(1);
    expect(await w.balance()).toBe(0);
    expect(await w.requests()).toEqual([]);
  });

  it.each([
    { name: "Stripe made it", answers: ["lost", "lost"] as RefundAnswer[] },
    {
      name: "Stripe never got it",
      answers: ["unavailable", "unavailable"] as RefundAnswer[],
    },
  ])(
    "stays off the balance to be checked, and Stripe's word closes it ($name)",
    async ({ answers }) => {
      const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
      const w = world();
      await w.buy();
      await w.grant(PACK);
      w.stripe.answers.push(...answers);
      expect(await w.refund()).toMatchObject({
        status: 200,
        refundedCents: 0,
        pendingMicro: PACK,
      });
      expect(await w.balance()).toBe(PACK);
      expect(await w.requests()).toEqual([
        expect.objectContaining({
          amountMicro: PACK,
          status: "open",
          reason: expect.stringMatching(/check .*pi_1.*5\.00/i),
        }),
      ]);
      // Asking again finds nothing more to send.
      expect((await w.refund()).code).toBe("nothing");
      await w.refundedInStripe("pi_1", 500);
      expect(await w.balance()).toBe(PACK);
      expect((await w.requests()).map((r) => r.status)).toEqual(["done"]);
      expect(await w.payments.openShortfalls()).toEqual([]);
      quiet.mockRestore();
    },
  );

  it("a refund Stripe refuses is set aside by hand, and closes once it is refunded there", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    const w = world();
    await w.buy();
    await w.buy();
    w.stripe.answers.push("refused", "refused");
    expect(await w.refund()).toMatchObject({ pendingMicro: 2 * PACK });
    expect(w.stripe.keys).toHaveLength(2);
    await w.refundedInStripe("pi_2", 500);
    expect((await w.requests()).map((r) => r.status)).toEqual(["open"]);
    await w.refundedInStripe("pi_1", 500);
    expect((await w.requests()).map((r) => r.status)).toEqual(["done"]);
    expect(await w.balance()).toBe(0);
    quiet.mockRestore();
  });
});

describe("a refund set aside and marked refunded by hand", () => {
  const setAside = async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    const w = world();
    await w.buy();
    w.stripe.answers.push("refused");
    await w.refund();
    quiet.mockRestore();
    expect(await w.markRefunded((await w.requests())[0]!.id)).toBe(true);
    return w;
  };

  it("is taken once when Stripe tells of it a day late", async () => {
    const w = await setAside();
    w.later(24 * 3_600_000);
    await w.buy();
    await w.refundedInStripe("pi_1", 500);
    expect(await w.balance()).toBe(PACK);
  });

  it("paid back outside Stripe, doesn't cover a later payment's refund", async () => {
    const w = await setAside();
    w.later(30 * 24 * 3_600_000);
    await w.buy();
    await w.refundedInStripe("pi_2", 500);
    expect(await w.balance()).toBe(0);
  });

  it("paid back outside Stripe, doesn't keep a later request open once that one is refunded", async () => {
    const w = await setAside();
    w.later(30 * 24 * 3_600_000);
    await w.buy();
    w.stripe.answers.push("refused", "refused");
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    await w.refund();
    quiet.mockRestore();
    expect((await w.requests()).at(-1)?.status).toBe("open");
    await w.refundedInStripe("pi_2", 500);
    expect((await w.requests()).at(-1)?.status).toBe("done");
    expect(await w.balance()).toBe(0);
  });
});

describe("two refunds set aside by hand", () => {
  /** pi_1 has 1,000,000 set aside, then pi_2 the whole pack. */
  const twoWaiting = async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    const w = world();
    await w.buy();
    await w.spend(1_500_000);
    w.stripe.answers.push("refused");
    await w.refund();
    await w.buy();
    w.stripe.answers.push("refused", "refused");
    await w.refund();
    expect((await w.requests()).map((r) => r.amountMicro)).toEqual([
      1_000_000,
      PACK,
    ]);
    quiet.mockRestore();
    return w;
  };
  const statuses = async (w: Awaited<ReturnType<typeof twoWaiting>>) =>
    (await w.requests()).map((r) => r.status);

  it("closes the one that was refunded, not the oldest", async () => {
    const w = await twoWaiting();
    await w.refundedInStripe("pi_2", 500);
    expect(await statuses(w)).toEqual(["open", "done"]);
    await w.refundedInStripe("pi_1", 200);
    expect(await statuses(w)).toEqual(["done", "done"]);
  });

  it("leaves both open when a partial refund matches neither", async () => {
    const w = await twoWaiting();
    await w.refundedInStripe("pi_2", 300);
    expect(await statuses(w)).toEqual(["open", "open"]);
    await w.refundedInStripe("pi_2", 500);
    expect(await statuses(w)).toEqual(["open", "done"]);
  });
});

describe("a dispute after a partial refund", () => {
  it.each([300, 500])(
    "takes back all the credit left when %i cents are disputed",
    async (disputed) => {
      const w = world();
      await w.buy();
      await w.refundedInStripe("pi_1", 200);
      expect(await w.balance()).toBe(1_500_000);
      const dispute = { payment_intent: "pi_1", amount: disputed };
      await w.webhook("charge.dispute.created", dispute);
      expect(await w.balance()).toBe(0);
      expect(await w.payments.openShortfalls()).toEqual([]);
      // Told twice, it counts once, whatever was bought or given since.
      await w.grant(PACK);
      await w.webhook("charge.dispute.created", dispute);
      expect(await w.balance()).toBe(PACK);
      expect(await w.payments.openShortfalls()).toEqual([]);
    },
  );

  it("takes back only what a partial dispute covers", async () => {
    const w = world();
    await w.buy();
    await w.webhook("charge.dispute.created", {
      payment_intent: "pi_1",
      amount: 200,
    });
    expect(await w.balance()).toBe(1_500_000);
  });
});

describe("what Stripe says later", () => {
  it.each(["refund.failed", "charge.refund.updated"])(
    "asks a person to send a refund that couldn't be delivered another way (%s)",
    async (type) => {
      const w = world();
      await w.buy();
      expect(await w.refund()).toMatchObject({ refundedCents: 500 });
      const failed = {
        id: "re_1",
        payment_intent: "pi_1",
        amount: 500,
        status: "failed",
      };
      await w.webhook(type, failed);
      await w.webhook(type, failed);
      expect(await w.requests()).toEqual([
        expect.objectContaining({ amountMicro: PACK, status: "open" }),
      ]);
      // The credit doesn't come back: the money is still owed to the person.
      expect(await w.balance()).toBe(0);
      // No later refund on the payment shows that this one arrived, so only a person closes it.
      await w.refundedInStripe("pi_1", 500);
      expect((await w.requests()).map((r) => r.status)).toEqual(["open"]);
    },
  );

  it("keeps an undelivered part refund open when the rest is refunded", async () => {
    const w = world();
    await w.buy();
    await w.refundedInStripe("pi_1", 200);
    await w.webhook("refund.failed", {
      id: "re_1",
      payment_intent: "pi_1",
      amount: 200,
      status: "failed",
    });
    await w.refundedInStripe("pi_1", 500);
    expect(await w.requests()).toEqual([
      expect.objectContaining({ amountMicro: 1_000_000, status: "open" }),
    ]);
  });

  it("never sends more to the card than the credit it takes", async () => {
    const w = world();
    await w.buy();
    // 200 cents were taken back here, but Stripe's own total for the payment doesn't count them.
    await w.refundedInStripe("pi_1", 200);
    expect(await w.refund()).toMatchObject({ refundedCents: 300 });
    expect(w.stripe.total()).toBe(300);
  });

  it("writes up what a dispute couldn't take back, though the first try stopped halfway", async () => {
    const w = world();
    await w.buy();
    await w.spend(1_000_000);
    const dispute = { payment_intent: "pi_1", amount: 500 };
    const broken = vi
      .spyOn(w.payments, "recordShortfall")
      .mockRejectedValueOnce(new Error("D1 is down"));
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(
      w.webhook("charge.dispute.created", dispute),
    ).rejects.toThrow();
    expect(await w.payments.openShortfalls()).toEqual([]);
    // Stripe sends it again, twice.
    await w.webhook("charge.dispute.created", dispute);
    await w.webhook("charge.dispute.created", dispute);
    expect(await w.payments.openShortfalls()).toEqual([
      expect.objectContaining({ amountMicro: 1_000_000 }),
    ]);
    expect(await w.balance()).toBe(0);
    // Once it's won, nothing is owed, even if the first notice comes again.
    await w.webhook("charge.dispute.closed", {
      payment_intent: "pi_1",
      status: "won",
    });
    await w.webhook("charge.dispute.created", dispute);
    expect(await w.payments.openShortfalls()).toEqual([]);
    expect(await w.balance()).toBe(1_500_000);
    broken.mockRestore();
    quiet.mockRestore();
  });

  it("asks nothing for a refund whose credit was put back at once", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    const w = world();
    await w.buy();
    w.stripe.answers.push("refused");
    await w.refund();
    await w.webhook("refund.failed", {
      id: "re_1",
      payment_intent: "pi_1",
      amount: 500,
      status: "failed",
    });
    expect(await w.requests()).toHaveLength(1);
    quiet.mockRestore();
  });

  it.each(["won", "warning_closed"])(
    "takes nothing when the notice that it closed (%s) came first",
    async (status) => {
      const w = world();
      await w.buy();
      await w.webhook("charge.dispute.closed", {
        payment_intent: "pi_1",
        status,
      });
      await w.webhook("charge.dispute.created", {
        payment_intent: "pi_1",
        amount: 500,
      });
      expect(await w.balance()).toBe(PACK);
    },
  );

  it("still takes the credit when the notice that came first says it was lost", async () => {
    const w = world();
    await w.buy();
    await w.webhook("charge.dispute.closed", {
      payment_intent: "pi_1",
      status: "lost",
    });
    await w.webhook("charge.dispute.created", {
      payment_intent: "pi_1",
      amount: 500,
    });
    expect(await w.balance()).toBe(0);
  });

  it("a won dispute clears what it couldn't take back", async () => {
    const w = world();
    await w.buy();
    await w.spend(1_000_000);
    await w.webhook("charge.dispute.created", {
      payment_intent: "pi_1",
      amount: 500,
    });
    expect(await w.payments.openShortfalls()).toHaveLength(1);
    await w.webhook("charge.dispute.closed", {
      payment_intent: "pi_1",
      status: "won",
    });
    expect(await w.payments.openShortfalls()).toEqual([]);
    expect(await w.balance()).toBe(1_500_000);
  });
});

describe("spent credit refunded in parts from the Stripe dashboard", () => {
  const missing = async (w: ReturnType<typeof world>) =>
    (await w.payments.openShortfalls())
      .map((s) => s.amountMicro)
      .sort((a, b) => a - b);

  it("writes up each part once, though Stripe reports the running total", async () => {
    const w = world();
    await w.buy();
    await w.spend(PACK);
    await w.refundedInStripe("pi_1", 100);
    expect(await missing(w)).toEqual([500_000]);
    await w.refundedInStripe("pi_1", 200);
    expect(await missing(w)).toEqual([500_000, 500_000]);
    await w.refundedInStripe("pi_1", 500);
    expect(await missing(w)).toEqual([500_000, 500_000, 1_500_000]);
    expect(await w.balance()).toBe(0);
  });

  it("writes up only what the credit left didn't cover", async () => {
    const w = world();
    await w.buy();
    await w.spend(PACK - 600_000);
    await w.refundedInStripe("pi_1", 100);
    expect(await missing(w)).toEqual([]);
    await w.refundedInStripe("pi_1", 200);
    await w.refundedInStripe("pi_1", 300);
    expect(await missing(w)).toEqual([400_000, 500_000]);
    expect(await w.balance()).toBe(0);
  });

  it("adds up with rows from before, counted twice or not", async () => {
    const w = world();
    await w.buy();
    await w.buy();
    await w.spend(2 * PACK);
    const before = (paymentIntent: string, cents: number) =>
      w.payments.recordShortfall(
        {
          uid: "a",
          paymentIntent,
          amountMicro: cents * 5_000,
          reason: `Refund of ${(cents / 100).toFixed(2)}: credit already spent`,
        },
        NOW.getTime(),
      );
    // $1 back, then $2 in all: written up as 100 and 200 cents, 100 too many.
    await before("pi_1", 100);
    await before("pi_1", 200);
    await w.refundedInStripe("pi_1", 300);
    expect(await missing(w)).toEqual([500_000, 1_000_000]);
    await w.refundedInStripe("pi_1", 500);
    expect(await missing(w)).toEqual([500_000, 1_000_000, 1_000_000]);
    // Another payment's rows are its own; one already dealt with isn't owed again.
    await before("pi_2", 100);
    await w.refundedInStripe("pi_2", 200);
    expect(await missing(w)).toEqual([
      ...[500_000, 500_000, 500_000],
      ...[1_000_000, 1_000_000],
    ]);
  });

  it("is written up once when Stripe repeats an event that failed halfway", async () => {
    const w = world();
    await w.buy();
    await w.spend(1_000_000);
    const broken = vi
      .spyOn(w.payments, "markProcessed")
      .mockRejectedValueOnce(new Error("D1 is down"));
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(w.refundedInStripe("pi_1", 500)).rejects.toThrow();
    await w.refundedInStripe("pi_1", 500);
    expect(await missing(w)).toEqual([1_000_000]);
    expect(await w.balance()).toBe(0);
    broken.mockRestore();
    quiet.mockRestore();
  });

  it("leaves what a dispute adds on top alone", async () => {
    const w = world();
    await w.buy();
    await w.spend(PACK);
    await w.refundedInStripe("pi_1", 100);
    await w.webhook("charge.dispute.created", {
      payment_intent: "pi_1",
      amount: 400,
    });
    expect(await missing(w)).toEqual([500_000, 2_000_000]);
  });
});

describe("deleting an account while a paid request is running", () => {
  const remove = (w: ReturnType<typeof world>) => w.refund("account_deleted");

  it("keeps the account, stops the request, and refunds everything when asked again", async () => {
    const w = world({
      paidChat: {
        // Never answers: it only ends when it is told to stop.
        complete: (request) =>
          new Promise((_resolve, reject) => {
            request.signal?.addEventListener("abort", () =>
              reject(new DOMException("Aborted", "AbortError")),
            );
          }),
      },
    });
    await w.buy();
    const build = await w.request("/free/generate", {
      mode: "create",
      prompt: "a drone",
      payWith: "credits",
      runId: "run-0123456789abcdef",
    });
    expect(build.status).toBe(200);
    await build.body!.cancel();
    const { reservedMicro } = await w.credits();
    expect(reservedMicro).toBeGreaterThan(0);
    // What isn't held goes back at once: older apps delete the account whatever the answer.
    expect(await remove(w)).toMatchObject({ status: 409, code: "busy" });
    expect(await w.balance()).toBe(reservedMicro);
    await w.settled();
    expect(await w.madeByAi()).toBe(1);
    expect(await remove(w)).toMatchObject({ status: 200 });
    expect(await w.madeByAi()).toBe(0);
    expect(w.stripe.total()).toBe(500);
    expect(await w.balance()).toBe(0);
    expect(await w.requests()).toEqual([]);
    expect((await remove(w)).code).toBe("nothing");
  });

  it("waits when all the credit is held, and for at most 15 minutes", async () => {
    const w = world();
    await w.buy();
    await w.hold("stuck", PACK);
    expect(await remove(w)).toMatchObject({ status: 409, code: "busy" });
    w.later(HOLD_TIMEOUT_MS);
    expect((await remove(w)).status).toBe(409);
    expect(w.stripe.total()).toBe(0);
    w.later(1);
    expect(await remove(w)).toMatchObject({ status: 200, refundedCents: 500 });
    expect(await w.balance()).toBe(0);
  });

  it("doesn't wait for credit that was a gift", async () => {
    const w = world();
    await w.grant(PACK);
    await w.hold("running", 1_000_000);
    expect(await remove(w)).toMatchObject({ status: 400, code: "nothing" });
  });

  it("is refunded at once with nothing running, and has nothing to refund without credit", async () => {
    const w = world();
    expect(await remove(w)).toMatchObject({ status: 400, code: "nothing" });
    await w.buy();
    await w.spend(1_000_000);
    expect(await remove(w)).toMatchObject({ status: 200, refundedCents: 300 });
    expect(await w.balance()).toBe(0);
  });

  it("changes nothing for a refund someone asks for: the request goes on, and the rest is refunded", async () => {
    const w = world();
    const stop = vi.spyOn(w.ledger, "stopPaidRuns");
    await w.buy();
    await w.hold("running", 1_000_000);
    expect(await w.refund()).toMatchObject({ status: 200, refundedCents: 300 });
    expect(await w.refund()).toMatchObject({ status: 400, code: "nothing" });
    expect(await w.balance()).toBe(1_000_000);
    expect(stop).not.toHaveBeenCalled();
  });
});

describe("credit held by a request that never ended", () => {
  const abandoned = async () => {
    const w = world();
    await w.buy();
    await w.ledger.hold({
      id: "abandoned",
      uid: "a",
      amountMicro: 1_000_000,
      now: NOW.getTime() - HOLD_TIMEOUT_MS - 1,
    });
    return w;
  };

  it("is back in the balance people see", async () => {
    const w = await abandoned();
    expect(await w.credits()).toMatchObject({
      reservedMicro: 0,
      availableMicro: PACK,
    });
  });

  it("is part of a refund", async () => {
    const w = await abandoned();
    expect(await w.refund()).toMatchObject({ refundedCents: 500 });
    expect(await w.balance()).toBe(0);
  });
});
