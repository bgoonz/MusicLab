import { describe, expect, it } from "vitest";
import type { RunStatus } from "@practice-lab/protocol";
import { SMALL_BODY_BYTES, WEBHOOK_BODY_BYTES } from "../app";
import { readConfig } from "../config";
import { CreditLedger } from "./ledger";
import { PaymentRecords } from "./payments";
import { d1 } from "../test-d1";
import {
  TOOL_REPLY,
  APP,
  setup,
  live,
  BILLING,
  checkoutFetch,
  books,
  webhook,
  paid,
} from "../test-app";

describe("credits endpoint", () => {
  it("answers with the signed-in user's balance and ledger", async () => {
    const ledger = new CreditLedger(d1());
    await ledger.credit({
      uid: "user-1",
      kind: "grant",
      amountMicro: 2_000_000,
      note: "Welcome",
      now: 1,
    });
    const response = await setup({ ledger }).request("/free/credits", {
      user: "user-1",
    });
    const body = (await response.json()) as {
      enabled: boolean;
      availableMicro: number;
      history: { kind: string; note: string }[];
    };
    expect(body.enabled).toBe(true);
    expect(body.availableMicro).toBe(2_000_000);
    expect(body.history[0]).toMatchObject({ kind: "grant", note: "Welcome" });
  });
});

describe("buying and spending credits", () => {
  it("lists the packs on sale in the public offer, for the pricing page", async () => {
    const t = live(books().ledger);
    const offer = (await (await t.request("/free/offer")).json()) as {
      packs: unknown[];
    };
    expect(offer.packs).toEqual([
      { id: "small", priceCents: 500, creditMicro: 2_500_000 },
    ]);
  });

  it("won't sell credits while billing is off", async () => {
    const response = await setup({ ledger: new CreditLedger(d1()) }).request(
      "/free/checkout",
      { user: "a", body: { pack: "small" } },
    );
    expect(response.status).toBe(503);
  });

  it.each(["capacitor://localhost", "https://localhost"])(
    "won't start a checkout from the iOS or Android app (%s)",
    async (app) => {
      const ledger = new CreditLedger(d1());
      const t = setup({
        ledger,
        payments: new PaymentRecords(d1()),
        config: { appOrigins: [APP, app], billing: BILLING },
        stripe: {
          secretKey: "sk_test",
          webhookSecret: "whsec_test",
          fetch: checkoutFetch,
        },
      });
      const response = await t.request("/free/checkout", {
        user: "a",
        body: { pack: "small" },
        origin: app,
      });
      expect(response.status).toBe(403);
      expect(await response.json()).toMatchObject({ code: "app_purchase" });
      // The same request from the website still works.
      expect(
        await (
          await t.request("/free/checkout", {
            user: "a",
            body: { pack: "small" },
          })
        ).json(),
      ).toMatchObject({ url: "https://checkout.stripe.com/pay" });
    },
  );

  it("sells packs only in the countries set, by Cloudflare's country code", async () => {
    const { ledger, payments } = books();
    const { app } = setup({
      ledger,
      payments,
      config: { billing: { ...BILLING, sellCountries: ["US"] } },
      stripe: {
        secretKey: "sk_test",
        webhookSecret: "whsec_test",
        fetch: checkoutFetch,
      },
    });
    const buy = async (country?: string) =>
      (
        await app.request("/free/checkout", {
          method: "POST",
          headers: {
            origin: APP,
            authorization: "Bearer good-a",
            "content-type": "application/json",
            ...(country ? { "cf-ipcountry": country } : {}),
          },
          body: JSON.stringify({ pack: "small" }),
        })
      ).status;
    expect(await buy("US")).toBe(200);
    expect(await buy("GB")).toBe(403);
    expect(await buy()).toBe(403);
  });

  it("starts a Stripe Checkout for a known pack", async () => {
    const t = live(new CreditLedger(d1()), checkoutFetch);
    const credits = await t.request("/free/credits", { user: "a" });
    expect(await credits.json()).toMatchObject({
      packPricesIncludeTax: true,
      packs: [{ id: "small", priceCents: 500 }],
    });
    const response = await t.request("/free/checkout", {
      user: "a",
      body: { pack: "small" },
    });
    expect(await response.json()).toMatchObject({
      url: "https://checkout.stripe.com/pay",
    });
  });

  it("sends the buyer back to a Workshop page only when asked, and never elsewhere", async () => {
    const forms: string[] = [];
    const fetcher = (async (_url: string, init?: RequestInit) => {
      forms.push(String(init?.body));
      return Response.json({
        id: "cs_1",
        url: "https://checkout.stripe.com/pay",
      });
    }) as unknown as typeof fetch;
    const t = live(new CreditLedger(d1()), fetcher);
    for (const returnTo of [
      "/t/abc123/edit",
      "/templates/looper/edit",
      "https://evil.example/",
      "//evil.example",
      "/settings",
    ])
      await t.request("/free/checkout", {
        user: "a",
        body: { pack: "small", returnTo },
      });
    // Each carries its own analytics order id (investigation 06); the rest of the address is fixed.
    const success = forms.map((f) =>
      (new URLSearchParams(f).get("success_url") ?? "").replace(
        /order=[0-9a-f-]{36}&/,
        "order=ID&",
      ),
    );
    expect(success[0]).toBe(
      `${APP}/t/abc123/edit?credits=bought&order=ID&pack=small&cents=500`,
    );
    expect(success[1]).toBe(
      `${APP}/templates/looper/edit?credits=bought&order=ID&pack=small&cents=500`,
    );
    for (const url of success.slice(2))
      expect(url).toBe(
        `${APP}/settings?credits=bought&order=ID&pack=small&cents=500#billing`,
      );
  });

  it("pauses a paid build that runs short of credit partway, charges what it cost, keeps its draft, and resumes it charging only the rest", async () => {
    const ledger = new CreditLedger(d1());
    // $0.60 of credit: the build holds all of it (less than the $2 a build may hold), so it stops at $0.30.
    await ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 600_000,
      now: 1,
    });
    const t = setup({
      ledger,
      config: { billing: { ...BILLING, holdUsd: 0.5 } },
      cost: 0.35,
      // The first answer can't be used; the correction is what makes the tool.
      reply: (request) =>
        JSON.stringify(request.messages).includes("can't be used yet")
          ? TOOL_REPLY
          : "Here it is, without a file.",
    });
    // No free build left to finish it with (finish-free.test.ts has the rest).
    const begin = async () => ({
      ok: false as const,
      reason: "used_up" as const,
    });
    Object.assign(t.store, { begin });
    const body = {
      mode: "create",
      prompt: "a drone",
      payWith: "credits",
      runId: "run-short-1",
    };
    const stopped = await t.build("a", body);
    expect(stopped.status).toBe(200);
    expect(stopped.events?.at(-1)).toMatchObject({
      type: "error",
      code: "credits_short",
      resumable: true,
    });
    expect(t.calls).toHaveLength(1);
    // The stopped part is charged what it cost (bug hunt A-2); the run says it can carry on.
    expect((await ledger.balance("a")).balanceMicro).toBe(250_000);
    const status = await (
      await t.request("/free/run/run-short-1", { user: "a" })
    ).json();
    expect(status).toMatchObject({
      status: "failed",
      code: "credits_short",
      resumable: true,
    });
    expect(JSON.stringify(status)).not.toContain("without a file");

    // Someone else can't resume it: their build starts from scratch (a first call, then a correction).
    await ledger.credit({
      uid: "b",
      kind: "grant",
      amountMicro: 9_000_000,
      now: 1,
    });
    const callsBefore = t.calls.length;
    const other = await t.build("b", {
      ...body,
      resume: "run-short-1",
      runId: "run-other-1",
    });
    expect(other.events?.at(-1)).toMatchObject({ type: "tool" });
    expect(t.calls.length - callsBefore).toBe(2);

    // A top-up, then the musician carries on from the draft.
    await ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 600_000,
      now: 2,
    });
    const before = t.calls.length;
    const resumed = await t.build("a", {
      ...body,
      runId: "run-short-2",
      resume: "run-short-1",
    });
    expect(resumed.events?.at(-1)).toMatchObject({
      type: "tool",
      cost: { paid: true, chargedMicro: 350_000 },
    });
    expect(t.calls.length - before).toBe(1);
    expect(JSON.stringify(t.calls.at(-1)?.messages)).toContain(
      "Here it is, without a file.",
    );
    expect((await ledger.balance("a")).balanceMicro).toBe(500_000);
  });

  it("carries on from the draft when credits end up paying for a Continue sent as free", async () => {
    const ledger = new CreditLedger(d1());
    const credit = (amountMicro: number, now: number) =>
      ledger.credit({ uid: "a", kind: "grant", amountMicro, now });
    await credit(600_000, 1);
    const t = setup({
      ledger,
      config: { billing: { ...BILLING, holdUsd: 0.5 } },
      cost: 0.35,
      reply: (request) =>
        JSON.stringify(request.messages).includes("can't be used yet")
          ? TOOL_REPLY
          : "Here it is, without a file.",
    });
    // The free builds are used up: none to finish the first with, and credits pay for the one sent as free.
    Object.assign(t.store, {
      begin: async () => ({ ok: false as const, reason: "used_up" as const }),
    });
    const body = { mode: "create", prompt: "a drone" };
    await t.build("a", { ...body, payWith: "credits", runId: "run-free-1" });
    await credit(600_000, 2);
    const before = t.calls.length;
    const resumed = await t.build("a", {
      ...body,
      payWith: "free",
      runId: "run-free-2",
      resume: "run-free-1",
    });
    expect(resumed.events?.at(-1)).toMatchObject({
      type: "tool",
      cost: { paid: true, chargedMicro: 350_000 },
    });
    expect(t.calls.length - before).toBe(1);
  });

  it("says a cost limit, not credits, when the build held all it may", async () => {
    const ledger = new CreditLedger(d1());
    await ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 9_000_000,
      now: 1,
    });
    const t = setup({
      ledger,
      config: { billing: BILLING },
      cost: 1.5,
      reply: () => "No file here.",
    });
    const stopped = await t.build("a", {
      mode: "create",
      prompt: "a drone",
      payWith: "credits",
    });
    expect(stopped.events?.at(-1)).toMatchObject({ type: "error" });
    expect(stopped.events?.at(-1)).not.toMatchObject({ code: "credits_short" });
  });

  it("adds credit for a recorded checkout exactly once, and ignores bad signatures", async () => {
    const { ledger, payments } = books();
    const t = live(ledger, checkoutFetch, payments);
    await t.request("/free/checkout", { user: "a", body: { pack: "small" } });
    expect((await webhook(t.app, paid(), "t=1,v1=nope")).status).toBe(400);
    const payment = paid("evt_1", { subtotal: 469, total: 500 });
    expect((await webhook(t.app, payment)).status).toBe(200);
    expect((await webhook(t.app, payment)).status).toBe(200);
    expect((await ledger.balance("a")).balanceMicro).toBe(2_500_000);
  });

  it("adds no credit for a checkout it didn't start, or for the wrong amount", async () => {
    const { ledger, payments } = books();
    const t = live(ledger, checkoutFetch, payments);
    expect((await webhook(t.app, paid())).status).toBe(200);
    expect((await ledger.balance("a")).balanceMicro).toBe(0);
    await t.request("/free/checkout", { user: "a", body: { pack: "small" } });
    expect(
      (await webhook(t.app, paid("evt_2", { subtotal: 500, total: 533 })))
        .status,
    ).toBe(200);
    expect((await ledger.balance("a")).balanceMicro).toBe(0);
  });

  describe("confirmed orders for Analytics (investigation 06)", () => {
    const UUID =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
    /** Stripe as checkoutFetch, remembering the return addresses the Worker asked for. */
    const recordingStripe = () => {
      const sent: URLSearchParams[] = [];
      const fetcher = (async (_url: string, init?: RequestInit) => {
        sent.push(new URLSearchParams(String(init?.body)));
        return Response.json({
          id: "cs_1",
          url: "https://checkout.stripe.com/pay",
        });
      }) as unknown as typeof fetch;
      return { sent, fetcher };
    };
    const start = async (
      t: ReturnType<typeof live>,
      user = "a",
      placement: unknown = "free_builds_used",
    ) =>
      (await (
        await t.request("/free/checkout", {
          user,
          body: { pack: "small", placement },
        })
      ).json()) as { url: string; order: string };
    const lookup = async (
      t: ReturnType<typeof live>,
      order: string,
      user = "a",
    ) => {
      const response = await t.request(
        `/free/checkout/order?order=${encodeURIComponent(order)}`,
        { user },
      );
      return {
        status: response.status,
        text: await response.text(),
        cache: response.headers.get("cache-control"),
      };
    };
    const body = (r: { text: string }) =>
      JSON.parse(r.text) as Record<string, unknown>;

    it("gives each checkout one random order id, in both return addresses and the private record", async () => {
      const { ledger, payments } = books();
      const stripe = recordingStripe();
      const t = live(ledger, stripe.fetcher, payments);
      const { order } = await start(t);
      expect(order).toMatch(UUID);
      const sentToStripe = stripe.sent[0]!;
      expect(sentToStripe.get("success_url")).toContain(`order=${order}`);
      expect(sentToStripe.get("cancel_url")).toContain(`order=${order}`);
      // Stripe doesn't get the order id anywhere else, and Analytics never gets a Stripe id.
      expect(
        [...sentToStripe.entries()]
          .filter(([, v]) => v.includes(order))
          .map(([k]) => k),
      ).toEqual(["success_url", "cancel_url"]);
      // A second checkout gets another id.
      expect((await start(t)).order).not.toBe(order);
    });

    it("stores only known placements", async () => {
      const db = d1();
      const ledger = new CreditLedger(db);
      const payments = new PaymentRecords(db);
      const ids = ["cs_1", "cs_2", "cs_3"];
      const fetcher = (async () =>
        Response.json({
          id: ids.shift(),
          url: "https://checkout.stripe.com/pay",
        })) as unknown as typeof fetch;
      const t = live(ledger, fetcher, payments);
      await start(t, "a", "settings");
      await start(t, "a", "<script>");
      await start(t, "a", null);
      const rows = await db
        .prepare("SELECT id, placement FROM stripe_checkouts ORDER BY id")
        .all<{ id: string; placement: string }>();
      expect(rows.results.map((r) => r.placement)).toEqual([
        "settings",
        "other",
        "other",
      ]);
    });

    it("records no order when Stripe refuses to create the session", async () => {
      const db = d1();
      const t = live(
        new CreditLedger(db),
        (async () =>
          Response.json(
            { error: { message: "down" } },
            { status: 500 },
          )) as unknown as typeof fetch,
        new PaymentRecords(db),
      );
      const response = await t.request("/free/checkout", {
        user: "a",
        body: { pack: "small", placement: "settings" },
      });
      expect(response.status).toBe(502);
      expect(await response.json()).not.toHaveProperty("order");
      const rows = await db
        .prepare("SELECT COUNT(*) AS n FROM stripe_checkouts")
        .first<{ n: number }>();
      expect(rows?.n).toBe(0);
    });

    it("says pending until the webhook settles it (a return before the webhook, or no return), then paid", async () => {
      const { ledger, payments } = books();
      const t = live(ledger, checkoutFetch, payments);
      const { order } = await start(t);
      const before = await lookup(t, order);
      expect(before.status).toBe(200);
      expect(before.cache).toBe("no-store");
      expect(body(before)).toEqual({
        order,
        status: "pending",
        pack: "small",
        priceCents: 500,
        currency: "usd",
      });
      await webhook(t.app, paid());
      const after = await lookup(t, order);
      expect(body(after)).toMatchObject({
        order,
        status: "paid",
        pack: "small",
        priceCents: 500,
      });
      // Never a Stripe id.
      expect(after.text).not.toMatch(/cs_|pi_/);
    });

    it("a cancelled or expired checkout stays pending and adds no credit", async () => {
      const { ledger, payments } = books();
      const t = live(ledger, checkoutFetch, payments);
      const { order } = await start(t);
      const expired = {
        id: "evt_x",
        type: "checkout.session.expired",
        data: { object: { id: "cs_1", payment_status: "unpaid" } },
      };
      expect((await webhook(t.app, expired)).status).toBe(200);
      expect(body(await lookup(t, order)).status).toBe("pending");
      expect((await ledger.balance("a")).balanceMicro).toBe(0);
    });

    it("duplicate webhooks and repeated returns: credit once, the same order id every time", async () => {
      const { ledger, payments } = books();
      const t = live(ledger, checkoutFetch, payments);
      const { order } = await start(t);
      await webhook(t.app, paid("evt_1"));
      await webhook(t.app, paid("evt_1"));
      // Stripe may send both events for one session; a second event id is still one purchase.
      await webhook(t.app, {
        ...paid("evt_2"),
        type: "checkout.session.async_payment_succeeded",
      });
      const answers = await Promise.all([
        lookup(t, order),
        lookup(t, order),
        lookup(t, order),
      ]);
      for (const answer of answers)
        expect(body(answer)).toMatchObject({ order, status: "paid" });
      expect((await ledger.balance("a")).balanceMicro).toBe(2_500_000);
    });

    it("never shows one account's order to another, and an unknown or malformed id looks the same", async () => {
      const { ledger, payments } = books();
      const t = live(ledger, checkoutFetch, payments);
      const { order } = await start(t, "a");
      await webhook(t.app, paid());
      const other = await lookup(t, order, "b");
      const unknown = await lookup(
        t,
        "00000000-0000-4000-8000-000000000000",
        "a",
      );
      const malformed = await lookup(t, "cs_1", "a");
      const empty = await lookup(t, "", "a");
      for (const r of [other, unknown, malformed, empty]) {
        expect(r.status).toBe(404);
        expect(r.text).toBe(other.text);
      }
      // Signed out: refused before any lookup.
      const signedOut = await t.request(`/free/checkout/order?order=${order}`);
      expect(signedOut.status).toBe(401);
    });

    it("a price or currency mismatch never becomes paid", async () => {
      const { ledger, payments } = books();
      const t = live(ledger, checkoutFetch, payments);
      const { order } = await start(t);
      await webhook(t.app, paid("evt_1", { subtotal: 400, total: 400 }));
      const eur = paid("evt_2");
      (eur.data.object as Record<string, unknown>).currency = "eur";
      await webhook(t.app, eur);
      expect(body(await lookup(t, order)).status).toBe("pending");
      expect((await ledger.balance("a")).balanceMicro).toBe(0);
    });

    it("says refunded after a refund or a dispute, and paid again when a dispute is won", async () => {
      const { ledger, payments } = books();
      const t = live(ledger, checkoutFetch, payments);
      const { order } = await start(t);
      await webhook(t.app, paid());
      await webhook(t.app, {
        id: "evt_d",
        type: "charge.dispute.created",
        data: { object: { payment_intent: "pi_1", amount: 500 } },
      });
      expect(body(await lookup(t, order)).status).toBe("refunded");
      await webhook(t.app, {
        id: "evt_w",
        type: "charge.dispute.closed",
        data: { object: { payment_intent: "pi_1", status: "won" } },
      });
      expect(body(await lookup(t, order)).status).toBe("paid");
      await webhook(t.app, {
        id: "evt_r",
        type: "charge.refunded",
        data: {
          object: { payment_intent: "pi_1", amount: 500, amount_refunded: 500 },
        },
      });
      expect(body(await lookup(t, order)).status).toBe("refunded");
    });

    it("answers billing_off without payment records", async () => {
      const response = await setup({ ledger: new CreditLedger(d1()) }).request(
        "/free/checkout/order?order=00000000-0000-4000-8000-000000000000",
        { user: "a" },
      );
      expect(response.status).toBe(503);
    });
  });

  it("runs on credit once the free allowance is used up, and refuses without enough", async () => {
    const ledger = new CreditLedger(d1());
    const s = live(ledger);
    const noFree = {
      ...s.store,
      begin: async () => ({ ok: false as const, reason: "used_up" as const }),
    };
    Object.assign(s.store, noFree);
    const refused = await s.build("a");
    expect(refused.status).toBe(402);
    await ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 2_000_000,
      now: 1,
    });
    const paid = await s.build("a");
    expect(paid.status).toBe(200);
    expect((await ledger.balance("a")).balanceMicro).toBe(2_000_000 - 100_000);
  });

  it("charges credits when asked, and leaves the free allowance unused", async () => {
    const ledger = new CreditLedger(d1());
    await ledger.credit({
      uid: "ann",
      kind: "grant",
      amountMicro: 2_000_000,
      now: 1,
    });
    const t = setup({
      ledger,
      config: {
        billing: {
          live: true,
          holdUsd: 1,
          buildHoldUsd: 2,
          finishFree: true,
          automaticTax: false,
          appCheck: false,
          turnHourUsd: 1,
          turnDailyHours: 4,
          turnServiceDailyHours: 100,
          paidModels: ["anthropic/claude-opus-5.5", "openai/gpt-6.2-sol"],
          paidMaxTokens: 32_000,
          upstreamLowUsd: 20,
          upstreamStopUsd: 5,
          packs: [{ id: "small", priceCents: 500, creditMicro: 2_500_000 }],
          creditsPerUsd: 200,
        },
      },
    });
    const paid = await t.build("ann", {
      mode: "create",
      prompt: "a drone",
      model: "anthropic/claude-opus-5.5",
      effort: "high",
      payWith: "credits",
    });
    expect(paid.status).toBe(200);
    expect(t.calls.at(-1)).toMatchObject({
      model: "anthropic/claude-opus-5.5",
      effort: "high",
    });
    expect(await t.status("ann")).toMatchObject({ used: 0, remaining: 12 });
    expect((await ledger.balance("ann")).balanceMicro).toBe(
      2_000_000 - 100_000,
    );
    // The tool arrives after the hold settled, with the real charge and the balance, in credits.
    const tool = paid.events?.find((e) => e.type === "tool");
    expect(tool).toMatchObject({
      cost: {
        paid: true,
        credits: 20,
        chargedMicro: 100_000,
        balanceCredits: 380,
      },
    });
    expect(paid.events?.at(-1)?.type).toBe("tool");
  });

  it("says how many free builds are left once a free build has settled", async () => {
    const t = setup();
    const first = await t.build("a");
    expect(first.events?.find((e) => e.type === "tool")).toMatchObject({
      cost: { paid: false, kind: "build", buildsLeft: 11 },
    });
  });

  it("still sends the tool, without a cost, when settling the charge fails", async () => {
    const ledger = new CreditLedger(d1());
    await ledger.credit({
      uid: "ann",
      kind: "grant",
      amountMicro: 2_000_000,
      now: 1,
    });
    ledger.settle = async () => {
      throw new Error("D1 hiccup");
    };
    const t = setup({
      ledger,
      config: {
        billing: {
          live: true,
          holdUsd: 1,
          buildHoldUsd: 2,
          finishFree: true,
          automaticTax: false,
          appCheck: false,
          turnHourUsd: 1,
          turnDailyHours: 4,
          turnServiceDailyHours: 100,
          paidModels: ["anthropic/claude-opus-5.5", "openai/gpt-6.2-sol"],
          paidMaxTokens: 32_000,
          upstreamLowUsd: 20,
          upstreamStopUsd: 5,
          packs: [{ id: "small", priceCents: 500, creditMicro: 2_500_000 }],
          creditsPerUsd: 200,
        },
      },
    });
    const paid = await t
      .build("ann", {
        mode: "create",
        prompt: "a drone",
        model: "anthropic/claude-opus-5.5",
        effort: "high",
        payWith: "credits",
      })
      .catch(() => null);
    const tool = paid?.events?.find((e) => e.type === "tool");
    expect(tool).toBeTruthy();
    expect(tool).not.toHaveProperty("cost");
  });

  it("keeps a run collectable when settling fails after its stream broke", async () => {
    const ledger = new CreditLedger(d1());
    await ledger.credit({
      uid: "ann",
      kind: "grant",
      amountMicro: 5_000_000,
      now: 1,
    });
    ledger.settle = async () => {
      throw new Error("D1 hiccup");
    };
    const pending: Promise<unknown>[] = [];
    const runId = "run-settle-fails-1";
    const t = setup({
      ledger,
      paidChat: {
        complete: async (request) => {
          await new Promise((resolve) => setTimeout(resolve, 30));
          return {
            text: TOOL_REPLY,
            finishReason: "stop",
            usage: {
              model: request.model,
              promptTokens: 10,
              completionTokens: 20,
              cachedTokens: 0,
              cost: 0.1,
            },
          };
        },
      },
      waitUntil: (p) => void pending.push(p.catch(() => {})),
      config: {
        billing: {
          ...readConfig({ FIREBASE_PROJECT_ID: "p" }).billing,
          live: true,
          holdUsd: 1,
          paidModels: ["openai/gpt-6.2-sol"],
          paidMaxTokens: 32_000,
        },
      },
    });
    const response = await t.request("/free/generate", {
      user: "ann",
      body: { mode: "create", prompt: "a drone", payWith: "credits", runId },
    });
    await response.body!.cancel();
    await Promise.all(pending);
    const status = (await (
      await t.request(`/free/run/${runId}`, { user: "ann" })
    ).json()) as RunStatus;
    expect(status).toMatchObject({ status: "done", charged: false });
    expect(
      (status.event as { tool: { manifest: { title: string } } }).tool.manifest
        .title,
    ).toBe("Drone Lab");
  });

  it("goes on with credits when the musician chose free AI and it is used up (Bryan, 30 December)", async () => {
    const ledger = new CreditLedger(d1());
    await ledger.credit({
      uid: "a",
      kind: "grant",
      amountMicro: 2_000_000,
      now: 1,
    });
    const t = live(ledger);
    Object.assign(t.store, {
      begin: async () => ({ ok: false as const, reason: "used_up" as const }),
    });
    const built = await t.build("a", {
      mode: "create",
      prompt: "a drone",
      payWith: "free",
    });
    expect(built.status).toBe(200);
    expect((await ledger.balance("a")).balanceMicro).toBeLessThan(2_000_000);
  });
  it("refuses an oversized webhook or checkout body before reading it (security audit, 9 December)", async () => {
    const { ledger, payments } = books();
    const t = live(ledger, checkoutFetch, payments);
    const response = await t.app.request("/stripe/webhook", {
      method: "POST",
      headers: {
        "stripe-signature": "t=1,v1=00",
        "content-type": "application/json",
      },
      body: "x".repeat(WEBHOOK_BODY_BYTES + 1),
    });
    expect(response.status).toBe(413);
    const checkout = await t.request("/free/checkout", {
      user: "a",
      body: { pack: "small", padding: "x".repeat(SMALL_BODY_BYTES) },
    });
    expect(checkout.status).toBe(413);
    // An ordinary checkout and its signed event still go through.
    expect(
      (
        await t.request("/free/checkout", {
          user: "a",
          body: { pack: "small" },
        })
      ).status,
    ).toBe(200);
    expect((await webhook(t.app, paid())).status).toBe(200);
    expect((await ledger.balance("a")).availableMicro).toBe(2_500_000);
  });
});

describe("testing payments on the live site", () => {
  it("lets only staff buy credit while billing is off", async () => {
    const db = d1();
    const fetcher = (async () =>
      Response.json({
        id: "cs_1",
        url: "https://checkout.stripe.com/pay",
      })) as unknown as typeof fetch;
    const t = setup({
      ledger: new CreditLedger(db),
      payments: new PaymentRecords(db),
      staff: ["bryan"],
      stripe: {
        secretKey: "sk_test",
        webhookSecret: "whsec_test",
        fetch: fetcher,
      },
    });
    expect(
      (
        await t.request("/free/checkout", {
          user: "someone",
          body: { pack: "small" },
        })
      ).status,
    ).toBe(503);
    expect(
      (
        await t.request("/free/checkout", {
          user: "bryan",
          body: { pack: "small" },
        })
      ).status,
    ).toBe(200);
    expect(
      (
        (await (
          await t.request("/free/credits", { user: "someone" })
        ).json()) as { purchasesOpen: boolean }
      ).purchasesOpen,
    ).toBe(false);
  });
});
