import { describe, expect, it } from "vitest";
import {
  createCheckoutSession,
  formEncode,
  parsePacks,
  stripeSignature,
  verifyStripeSignature,
} from "./stripe";

describe("parsePacks", () => {
  it("reads id:priceCents:creditMicro and rejects bad packs", () => {
    expect(parsePacks("small:500:2500000, large:2500:15000000")).toEqual([
      { id: "small", priceCents: 500, creditMicro: 2_500_000 },
      { id: "large", priceCents: 2500, creditMicro: 15_000_000 },
    ]);
    expect(() => parsePacks("tiny:50:100")).toThrow(/at least 100 cents/);
  });
});

describe("verifyStripeSignature", () => {
  const secret = "whsec_test";
  const payload = '{"id":"evt_1"}';

  it("accepts a fresh signature and rejects a wrong, stale or missing one", async () => {
    const t = 1_700_000_000;
    const good = await stripeSignature(payload, secret, t);
    expect(
      await verifyStripeSignature(payload, `t=${t},v1=${good}`, secret, t + 10),
    ).toBe(true);
    expect(
      await verifyStripeSignature(
        payload,
        `t=${t},v1=bad,v1=${good}`,
        secret,
        t,
      ),
    ).toBe(true);
    expect(
      await verifyStripeSignature(
        `${payload} `,
        `t=${t},v1=${good}`,
        secret,
        t,
      ),
    ).toBe(false);
    expect(
      await verifyStripeSignature(
        payload,
        `t=${t},v1=${good}`,
        secret,
        t + 301,
      ),
    ).toBe(false);
    expect(await verifyStripeSignature(payload, null, secret, t)).toBe(false);
    expect(
      await verifyStripeSignature(payload, `t=${t},v1=${good}`, "", t),
    ).toBe(false);
  });
});

describe("createCheckoutSession", () => {
  it.each([false, true])(
    "sends the pack's total and the account (automatic tax: %s)",
    async (automaticTax) => {
      let sent = "";
      const fake = (async (_url: string, init: RequestInit) => {
        sent = String(init.body);
        return Response.json({
          id: "cs_1",
          url: "https://checkout.stripe.com/x",
        });
      }) as unknown as typeof fetch;
      const session = await createCheckoutSession({
        fetch: fake,
        secretKey: "sk",
        uid: "u1",
        pack: { id: "small", priceCents: 500, creditMicro: 2_500_000 },
        successUrl: "https://a/s",
        cancelUrl: "https://a/c",
        idempotencyKey: "checkout:1",
        automaticTax,
      });
      expect(session).toEqual({
        id: "cs_1",
        url: "https://checkout.stripe.com/x",
      });
      expect(sent).toContain(
        formEncode({ "line_items[0][price_data][unit_amount]": 500 }),
      );
      expect(sent).toContain(formEncode({ "metadata[uid]": "u1" }));
      expect(sent).toContain(
        formEncode({
          "payment_intent_data[metadata][credit_micro]": "2500000",
        }),
      );
      const params = new URLSearchParams(sent);
      expect(params.get("metadata[pack_price_is_total]")).toBe("true");
      expect(params.get("automatic_tax[enabled]")).toBe(
        automaticTax ? "true" : null,
      );
      expect(params.get("line_items[0][price_data][tax_behavior]")).toBe(
        automaticTax ? "inclusive" : null,
      );
      expect(params.get("invoice_creation[enabled]")).toBe(
        automaticTax ? "true" : null,
      );
      expect(
        params.get(
          "invoice_creation[invoice_data][rendering_options][amount_tax_display]",
        ),
      ).toBe(automaticTax ? "exclude_tax" : null);
    },
  );

  it("calls fetch on its own, as the Workers runtime requires", async () => {
    // Workers throw "Illegal invocation" when fetch runs with `this` set to another object.
    const strictFetch = async function (this: unknown) {
      if (this !== undefined && this !== globalThis)
        throw new TypeError("Illegal invocation");
      return Response.json({
        id: "cs_1",
        url: "https://checkout.stripe.com/x",
      });
    } as unknown as typeof fetch;
    await expect(
      createCheckoutSession({
        fetch: strictFetch,
        secretKey: "sk",
        uid: "u1",
        pack: { id: "small", priceCents: 500, creditMicro: 2_500_000 },
        successUrl: "https://a/s",
        cancelUrl: "https://a/c",
        idempotencyKey: "checkout:1",
      }),
    ).resolves.toEqual({ id: "cs_1", url: "https://checkout.stripe.com/x" });
  });
});
