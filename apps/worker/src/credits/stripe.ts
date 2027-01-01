/**
 * The little of Stripe that buying credits needs (phase 19), with fetch and WebCrypto only:
 * creating a Checkout Session and verifying webhook signatures.
 */

import {
  apiFetch,
  isTemporaryStatus,
  retryAfterMs,
  withRetry,
} from "@practice-lab/protocol";

export interface CreditPack {
  id: string;
  /** What the musician pays, in US cents, including applicable tax. */
  priceCents: number;
  /** Credit added, in millionths of a dollar of model cost (see docs/features/app/credits.md). */
  creditMicro: number;
}

/** "id:priceCents:creditMicro,…" → packs. */
export function parsePacks(text: string): CreditPack[] {
  return text
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const [id, price, credit] = part.split(":");
      const priceCents = Number(price);
      const creditMicro = Number(credit);
      if (
        !id ||
        !/^[a-z0-9-]{1,20}$/.test(id) ||
        !Number.isInteger(priceCents) ||
        priceCents < 100 ||
        !Number.isInteger(creditMicro) ||
        creditMicro <= 0
      ) {
        throw new Error(
          `CREDIT_PACKS: "${part}" should be id:priceCents:creditMicro, at least 100 cents`,
        );
      }
      return { id, priceCents, creditMicro };
    });
}

/** Stripe's form encoding, with nested keys like line_items[0][price_data][currency]. */
export function formEncode(values: Record<string, string | number>): string {
  return Object.entries(values)
    .map(
      ([key, value]) =>
        `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`,
    )
    .join("&");
}

// Older Checkout Sessions lack this marker and recorded their pre-tax price.
export const PACK_PRICE_IS_TOTAL = "pack_price_is_total";

export async function createCheckoutSession(options: {
  fetch?: typeof fetch | undefined;
  secretKey: string;
  uid: string;
  pack: CreditPack;
  successUrl: string;
  cancelUrl: string;
  /** Stripe Tax: calculate the tax included in the listed price from the buyer's address. */
  automaticTax?: boolean;
  /** One per press of the button: Stripe answers a repeat with the session it already made. */
  idempotencyKey: string;
}): Promise<{ id: string; url: string }> {
  const { pack, uid } = options;
  const metadata = {
    uid,
    pack: pack.id,
    credit_micro: String(pack.creditMicro),
  };
  const body = formEncode({
    mode: "payment",
    "line_items[0][quantity]": 1,
    "line_items[0][price_data][currency]": "usd",
    "line_items[0][price_data][unit_amount]": pack.priceCents,
    "line_items[0][price_data][product_data][name]": `Practice Lab AI credits (${pack.id})`,
    ...(options.automaticTax
      ? {
          "automatic_tax[enabled]": "true",
          "line_items[0][price_data][tax_behavior]": "inclusive",
          // Stripe's tax code for software and services delivered electronically.
          "line_items[0][price_data][product_data][tax_code]": "txcd_10000000",
          billing_address_collection: "required",
          // Show the pre-tax line price and itemize the tax on the invoice PDF.
          "invoice_creation[enabled]": "true",
          "invoice_creation[invoice_data][rendering_options][amount_tax_display]":
            "exclude_tax",
        }
      : {}),
    client_reference_id: uid,
    success_url: options.successUrl,
    cancel_url: options.cancelUrl,
    [`metadata[${PACK_PRICE_IS_TOTAL}]`]: "true",
    ...Object.fromEntries(
      Object.entries(metadata).map(([k, v]) => [`metadata[${k}]`, v]),
    ),
    ...Object.fromEntries(
      Object.entries(metadata).map(([k, v]) => [
        `payment_intent_data[metadata][${k}]`,
        v,
      ]),
    ),
  });
  const response = await apiFetch(
    "keyed",
    "https://api.stripe.com/v1/checkout/sessions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${options.secretKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
        "Idempotency-Key": options.idempotencyKey,
      },
      body,
    },
    { fetch: options.fetch, timeoutMs: STRIPE_TIMEOUT_MS },
  );
  const json = (await response.json()) as {
    id?: string;
    url?: string;
    error?: { message?: string };
  };
  if (!response.ok || !json.id || !json.url)
    throw new Error(
      json.error?.message ?? `Stripe answered ${response.status}`,
    );
  return { id: json.id, url: json.url };
}

/** What a payment charged and how much of it is already refunded, in cents (tax included). */
export async function paymentCharge(options: {
  fetch?: typeof fetch | undefined;
  secretKey: string;
  paymentIntent: string;
}): Promise<{ amount: number; amountRefunded: number; currency: string }> {
  // The charges list, filtered by payment: it reads the same on every Stripe API version (a payment
  // intent's `latest_charge` only exists from 2022-11-15 on, and accounts can be on older ones).
  const response = await apiFetch(
    "once",
    `https://api.stripe.com/v1/charges?payment_intent=${encodeURIComponent(options.paymentIntent)}&limit=10`,
    { headers: { Authorization: `Bearer ${options.secretKey}` } },
    { fetch: options.fetch, timeoutMs: STRIPE_TIMEOUT_MS },
  );
  type Charge = {
    amount?: number;
    amount_refunded?: number;
    currency?: string;
    paid?: boolean;
    status?: string;
  };
  const json = (await response.json()) as {
    data?: Charge[];
    error?: { message?: string };
  };
  const charge = json.data?.find(
    (c) => c.paid !== false && c.status !== "failed",
  );
  if (!response.ok || !charge || typeof charge.amount !== "number")
    throw new Error(
      json.error?.message ??
        `Stripe answered ${response.status} with no paid charge`,
    );
  return {
    amount: charge.amount,
    amountRefunded: charge.amount_refunded ?? 0,
    currency: charge.currency ?? "usd",
  };
}

/** How long one try may take: a payment's charge and its refund, tried twice each, fit inside its lock (LOCK_MS). */
export const STRIPE_TIMEOUT_MS = 15_000;

/** Stripe never said whether it made a refund: it may have, so it must not be made again another way. */
export class RefundUnknownError extends Error {}

/** Stripe's answer to one try at a refund that may still come good: worth asking again with the same key. */
class RefundNotYet extends Error {
  readonly transient = true;
  constructor(
    message: string,
    readonly retryAfterMs?: number,
  ) {
    super(message);
  }
}

/**
 * Refund part of a payment to the card that paid. An answer that never came, or a fault on Stripe's side,
 * is asked for once more with the same idempotency key, so it is still one refund. Throws
 * RefundUnknownError when Stripe still hasn't said, and an ordinary Error when it refused.
 */
export async function createRefund(options: {
  fetch?: typeof fetch | undefined;
  secretKey: string;
  paymentIntent: string;
  amountCents: number;
  idempotencyKey: string;
  metadata: Record<string, string>;
  /** For tests: the pause before the second try. */
  sleep?: (ms: number) => Promise<void>;
}): Promise<{ id: string }> {
  let unsure = false;
  const attempt = async () => {
    let response: Response;
    let json: { id?: string; status?: string; error?: { message?: string } };
    try {
      response = await apiFetch(
        "never", // withRetry below repeats it, the reading of the answer included.
        "https://api.stripe.com/v1/refunds",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${options.secretKey}`,
            "Content-Type": "application/x-www-form-urlencoded",
            "Idempotency-Key": options.idempotencyKey,
          },
          body: formEncode({
            payment_intent: options.paymentIntent,
            amount: options.amountCents,
            reason: "requested_by_customer",
            ...Object.fromEntries(
              Object.entries(options.metadata).map(([k, v]) => [
                `metadata[${k}]`,
                v,
              ]),
            ),
          }),
        },
        { fetch: options.fetch, timeoutMs: STRIPE_TIMEOUT_MS },
      );
      json = (await response.json()) as typeof json;
    } catch (error) {
      unsure = true;
      throw new RefundNotYet((error as Error).message);
    }
    const why = json.error?.message ?? `Stripe answered ${response.status}`;
    // 409: the first try is still being worked on. 429: this try wasn't looked at.
    if (response.status >= 500 || response.status === 409) unsure = true;
    if (response.status === 409 || isTemporaryStatus(response.status))
      throw new RefundNotYet(why, retryAfterMs(response.headers));
    if (
      !response.ok ||
      !json.id ||
      json.status === "failed" ||
      json.status === "canceled"
    )
      throw new Error(why);
    return { id: json.id };
  };
  try {
    return await withRetry("keyed", attempt, {
      temporary: (error) => error instanceof RefundNotYet,
      ...(options.sleep ? { sleep: options.sleep } : {}),
    });
  } catch (error) {
    if (unsure && error instanceof RefundNotYet)
      throw new RefundUnknownError(error.message);
    throw error;
  }
}

const hex = (buffer: ArrayBuffer) =>
  [...new Uint8Array(buffer)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

function equalTime(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function stripeSignature(
  payload: string,
  secret: string,
  timestamp: number,
) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return hex(
    await crypto.subtle.sign(
      "HMAC",
      key,
      new TextEncoder().encode(`${timestamp}.${payload}`),
    ),
  );
}

/**
 * Check a Stripe-Signature header ("t=…,v1=…,v1=…") against the raw body: an HMAC-SHA256 of
 * "t.body" with the endpoint's signing secret, made within `toleranceSeconds` of now.
 */
export async function verifyStripeSignature(
  payload: string,
  header: string | null | undefined,
  secret: string,
  nowSeconds: number,
  toleranceSeconds = 300,
): Promise<boolean> {
  if (!header || !secret) return false;
  const parts = header.split(",").map((p) => p.trim().split("="));
  const timestamp = Number(parts.find(([k]) => k === "t")?.[1]);
  const signatures = parts.filter(([k]) => k === "v1").map(([, v]) => v ?? "");
  if (!Number.isFinite(timestamp) || !signatures.length) return false;
  if (Math.abs(nowSeconds - timestamp) > toleranceSeconds) return false;
  const expected = await stripeSignature(payload, secret, timestamp);
  return signatures.some((signature) => equalTime(signature, expected));
}
