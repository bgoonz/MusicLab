import { RETRY_POLICIES } from "@practice-lab/protocol";
import { describe, expect, it, vi } from "vitest";
import {
  CHECKOUT_RELEASE,
  REMEMBER_MS,
  checkoutCreated,
  checkoutFailed,
  failedOutcome,
  measureCheckoutReturn,
  rememberedForTests,
  returnFromAddress,
  withoutOrderDetails,
  type CheckoutMeasurementDeps,
  type OrderAnswer,
} from "./checkout-measurement";
import type { FunnelParams } from "../analytics/funnel";

const ORDER = "6f1c2a9e-1b2c-4d3e-8f4a-5b6c7d8e9f00";
const OTHER = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";

/** A browser's localStorage, which every tab of the browser shares. */
function memoryStorage() {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

function world(
  answers: OrderAnswer[] | ((order: string) => OrderAnswer) = [],
  storage: CheckoutMeasurementDeps["storage"] = memoryStorage(),
) {
  const sent: { event: string; params: FunnelParams }[] = [];
  const lookups: string[] = [];
  const slept: number[] = [];
  let clock = 1_000_000;
  const queue = Array.isArray(answers) ? [...answers] : null;
  const deps: CheckoutMeasurementDeps = {
    storage,
    send: (event, params) => sent.push({ event, params }),
    lookup: async (order) => {
      lookups.push(order);
      if (!queue) return (answers as (o: string) => OrderAnswer)(order);
      return queue.length > 1 ? queue.shift()! : (queue[0] ?? { status: "error" });
    },
    now: () => clock,
    sleep: async (ms) => void slept.push(ms),
  };
  return {
    deps,
    sent,
    lookups,
    slept,
    advance: (ms: number) => (clock += ms),
    purchases: () => sent.filter((s) => s.event === "purchase"),
  };
}

const PAID: OrderAnswer = {
  status: "paid",
  pack: "starter",
  priceCents: 500,
  currency: "usd",
};

const WAITS = RETRY_POLICIES.order.waitsMs;

describe("checkout measurement (investigation 06)", () => {
  it("reads only our return addresses, and keeps a malformed order id out", () => {
    expect(returnFromAddress(`?credits=bought&order=${ORDER}`)).toEqual({
      outcome: "bought",
      order: ORDER,
    });
    expect(returnFromAddress(`?credits=cancelled&order=${ORDER}`)).toEqual({
      outcome: "cancelled",
      order: ORDER,
    });
    expect(returnFromAddress("?credits=bought&order=cs_live_123")).toEqual({
      outcome: "bought",
      order: null,
    });
    expect(returnFromAddress("?credits=other")).toBeNull();
    expect(returnFromAddress("")).toBeNull();
  });

  it("drops the order, pack and price from the address but keeps the notice", () => {
    expect(
      withoutOrderDetails(`?credits=bought&order=${ORDER}&pack=small&cents=500`),
    ).toBe("?credits=bought");
    expect(withoutOrderDetails("?tab=x")).toBe("?tab=x");
  });

  it("session creation fails: checkout_failed with a fixed outcome, nothing remembered", () => {
    const w = world();
    checkoutFailed(w.deps, "starter", "settings", Object.assign(new Error("no"), { status: 403 }));
    checkoutFailed(w.deps, "starter", "settings", new TypeError("Failed to fetch"));
    expect(w.sent).toEqual([
      {
        event: "checkout_failed",
        params: { pack: "starter", placement: "settings", release: CHECKOUT_RELEASE, outcome: "http_403" },
      },
      {
        event: "checkout_failed",
        params: { pack: "starter", placement: "settings", release: CHECKOUT_RELEASE, outcome: "network" },
      },
    ]);
    expect(w.deps.storage!.length).toBe(0);
    expect(failedOutcome(null)).toBe("network");
  });

  it("checkout_created carries coarse values only", () => {
    const w = world();
    checkoutCreated(w.deps, ORDER, "starter", "free_builds_used");
    checkoutCreated(w.deps, "not-an-order", "<b>", "Some Place");
    expect(w.sent.map((s) => s.params)).toEqual([
      { pack: "starter", placement: "free_builds_used", release: CHECKOUT_RELEASE },
      { pack: "unknown", placement: "unknown", release: CHECKOUT_RELEASE },
    ]);
    expect(rememberedForTests(w.deps.storage, ORDER)).toMatchObject({
      pack: "starter",
      placement: "free_builds_used",
    });
    expect(w.deps.storage!.length).toBe(1);
  });

  it("return before the webhook: waits while pending, then one purchase with the order id", async () => {
    const w = world([{ status: "pending" }, { status: "pending" }, PAID]);
    checkoutCreated(w.deps, ORDER, "starter", "settings");
    await measureCheckoutReturn(w.deps, `?credits=bought&order=${ORDER}`, true);
    expect(w.slept).toEqual(WAITS.slice(0, 2));
    expect(w.sent.filter((s) => s.event === "checkout_returned")).toEqual([
      {
        event: "checkout_returned",
        params: { pack: "starter", placement: "settings", outcome: "bought", release: CHECKOUT_RELEASE },
      },
    ]);
    expect(w.purchases()).toEqual([
      {
        event: "purchase",
        params: {
          transaction_id: ORDER,
          currency: "USD",
          value: 5,
          items: [
            { item_id: "starter", item_name: "Credit pack (starter)", item_category: "credits", price: 5, quantity: 1 },
          ],
        },
      },
    ]);
  });

  it("a webhook that never comes (or a price mismatch) sends no purchase, and tries again on a later visit", async () => {
    const w = world([{ status: "pending" }]);
    checkoutCreated(w.deps, ORDER, "starter", "settings");
    await measureCheckoutReturn(w.deps, `?credits=bought&order=${ORDER}`, true);
    expect(w.lookups).toHaveLength(1 + WAITS.length);
    expect(w.purchases()).toEqual([]);
    // Next visit to Plan & billing, no return in the address: one more lookup, still nothing sent.
    await measureCheckoutReturn(w.deps, "", true);
    expect(w.lookups).toHaveLength(2 + WAITS.length);
    expect(w.purchases()).toEqual([]);
    // After 7 days it's forgotten.
    w.advance(REMEMBER_MS + 1);
    await measureCheckoutReturn(w.deps, "", true);
    expect(w.lookups).toHaveLength(2 + WAITS.length);
    expect(w.deps.storage!.length).toBe(0);
  });

  it("paid with no return: confirmed the next time Plan & billing opens", async () => {
    const w = world([PAID]);
    checkoutCreated(w.deps, ORDER, "starter", "free_builds_used");
    await measureCheckoutReturn(w.deps, "", true);
    expect(w.sent.some((s) => s.event === "checkout_returned")).toBe(false);
    expect(w.purchases()).toHaveLength(1);
    expect(w.purchases()[0]!.params.transaction_id).toBe(ORDER);
    await measureCheckoutReturn(w.deps, "", true);
    expect(w.lookups).toHaveLength(1);
  });

  it("cancelled: checkout_returned cancelled, no purchase while the order stays unpaid", async () => {
    const w = world([{ status: "pending" }]);
    checkoutCreated(w.deps, ORDER, "starter", "settings");
    await measureCheckoutReturn(w.deps, `?credits=cancelled&order=${ORDER}`, true);
    expect(w.sent.filter((s) => s.event === "checkout_returned")[0]!.params).toMatchObject({
      outcome: "cancelled",
    });
    // A cancel return isn't waited on.
    expect(w.slept).toEqual([]);
    expect(w.purchases()).toEqual([]);
  });

  it("multiple returns and reloads: one checkout_returned and one purchase", async () => {
    const w = world([PAID]);
    checkoutCreated(w.deps, ORDER, "starter", "settings");
    for (let i = 0; i < 3; i++)
      await measureCheckoutReturn(w.deps, `?credits=bought&order=${ORDER}`, true);
    expect(w.sent.filter((s) => s.event === "checkout_returned")).toHaveLength(1);
    expect(w.purchases()).toHaveLength(1);
  });

  it("the same order in two tabs: the shared storage lets only one send it", async () => {
    const storage = memoryStorage();
    const a = world([PAID], storage);
    const b = world([PAID], storage);
    checkoutCreated(a.deps, ORDER, "starter", "settings");
    await Promise.all([
      measureCheckoutReturn(a.deps, `?credits=bought&order=${ORDER}`, true),
      measureCheckoutReturn(b.deps, `?credits=bought&order=${ORDER}`, true),
    ]);
    expect([...a.purchases(), ...b.purchases()]).toHaveLength(1);
    expect(
      [...a.sent, ...b.sent].filter((s) => s.event === "checkout_returned"),
    ).toHaveLength(1);
  });

  it("another account's order (or an unknown one) is never a purchase and isn't asked about again", async () => {
    const w = world([{ status: "unknown" }]);
    await measureCheckoutReturn(w.deps, `?credits=bought&order=${ORDER}`, true);
    expect(w.purchases()).toEqual([]);
    await measureCheckoutReturn(w.deps, "", true);
    expect(w.lookups).toEqual([ORDER]);
  });

  it("refunded or disputed before it was confirmed: no purchase", async () => {
    const w = world([{ status: "refunded", pack: "starter", priceCents: 500 }]);
    checkoutCreated(w.deps, ORDER, "starter", "settings");
    await measureCheckoutReturn(w.deps, `?credits=bought&order=${ORDER}`, true);
    expect(w.purchases()).toEqual([]);
  });

  it("uses the Worker's pack, price and currency, never the address's", async () => {
    const w = world([{ status: "paid", pack: "larger", priceCents: 1000, currency: "eur" }]);
    await measureCheckoutReturn(
      w.deps,
      `?credits=bought&order=${ORDER}&pack=starter&cents=1`,
      true,
    );
    expect(w.purchases()[0]!.params).toMatchObject({ value: 10, currency: "EUR", transaction_id: ORDER });
  });

  it("a bought return without an order id (an older Worker, or a hand-typed address) sends no purchase", async () => {
    const w = world([PAID]);
    await measureCheckoutReturn(w.deps, "?credits=bought&pack=starter&cents=500", true);
    expect(w.lookups).toEqual([]);
    expect(w.purchases()).toEqual([]);
    expect(w.sent.map((s) => s.event)).toEqual(["checkout_returned"]);
  });

  it("a paid answer with odd values is not sent", async () => {
    const w = world([{ status: "paid", pack: "<x>", priceCents: 500 }]);
    await measureCheckoutReturn(w.deps, `?credits=bought&order=${ORDER}`, true);
    expect(w.purchases()).toEqual([]);
  });

  it("looks up other remembered orders too, at most five, newest first", async () => {
    const w = world(() => PAID);
    const orders = Array.from(
      { length: 7 },
      (_, i) => `${String(i).padStart(8, "0")}-0000-4000-8000-000000000000`,
    );
    for (const order of orders) {
      checkoutCreated(w.deps, order, "starter", "settings");
      w.advance(1);
    }
    await measureCheckoutReturn(w.deps, "", true);
    expect(w.lookups).toEqual(orders.slice(2).reverse());
  });

  it("analytics or storage unavailable: nothing throws and payment isn't touched", async () => {
    const throwing = {
      get length(): number {
        throw new Error("blocked");
      },
      key: () => {
        throw new Error("blocked");
      },
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    };
    const w = world([PAID], throwing);
    const send = vi.fn(() => {
      throw new Error("analytics blocked");
    });
    w.deps.send = send;
    expect(() => checkoutCreated(w.deps, ORDER, "starter", "settings")).not.toThrow();
    expect(() => checkoutFailed(w.deps, "starter", "settings", null)).not.toThrow();
    await expect(
      measureCheckoutReturn(w.deps, `?credits=bought&order=${ORDER}`, true),
    ).resolves.toBeUndefined();
    // No storage: the returned tab still sends once.
    const n = world([PAID], null);
    await measureCheckoutReturn(n.deps, `?credits=bought&order=${ORDER}`, true);
    expect(n.purchases()).toHaveLength(1);
  });

  it("signed out or without the Worker: reports the return, looks nothing up", async () => {
    const w = world([PAID]);
    await measureCheckoutReturn(w.deps, `?credits=bought&order=${OTHER}`, false);
    expect(w.lookups).toEqual([]);
    expect(w.sent.map((s) => s.event)).toEqual(["checkout_returned"]);
  });
});
