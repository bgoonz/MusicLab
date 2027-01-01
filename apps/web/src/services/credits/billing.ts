import { RefundRefused } from "./refund-outcome";
import { FREE_API } from "../ai/builds/generation";
import type { OrderAnswer } from "./checkout-measurement";
import { workerFetch } from "../worker-request";

export interface RefundResult {
  /** Credit taken off the balance (refunded now, plus any set aside to refund by hand). */
  amountMicro: number;
  /** Money sent back to the card(s) just now, sales tax included. */
  refundedCents: number;
  currency: string;
  /** Credit Stripe couldn't refund automatically, set aside for a person to refund. */
  pendingMicro: number;
}

/**
 * Refund all unused credit you paid for, straight back to the card(s) that paid (decision 13; no
 * approval needed). Null when there was nothing to refund. Throws RefundRefused when the Worker turned it down
 * before it began; any other error leaves open whether it was made (refundOutcome).
 */
export async function requestCreditRefund(
  idToken: string | null,
  reason: "requested" | "account_deleted",
  note = "",
): Promise<RefundResult | null> {
  if (!FREE_API || !idToken) return null;
  const response = await workerFetch("/free/credits/refund", {
    idToken,
    body: { reason, note },
    appCheck: true,
  });
  if (!response.ok) {
    const refused = (await response.json().catch(() => null)) as {
      error?: string;
      code?: string;
    } | null;
    if (response.status === 400 && refused?.code === "nothing") return null;
    const message = refused?.error ?? `Refund: HTTP ${response.status}`;
    // 409: one is being made already. 5xx: it may have stopped part-way.
    throw response.status < 500 && ![408, 409].includes(response.status)
      ? new RefundRefused(message)
      : new Error(message);
  }
  const json = (await response.json()) as Partial<RefundResult>;
  return {
    amountMicro: json.amountMicro ?? 0,
    refundedCents: json.refundedCents ?? 0,
    currency: json.currency ?? "usd",
    pendingMicro: json.pendingMicro ?? 0,
  };
}

/** A checkout the Worker refused: its message, with the HTTP status for measurement. */
export class CheckoutError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/**
 * Start a Stripe checkout for a credit pack: the address to send the buyer to, and the Worker's random
 * analytics order id (absent from Workers before investigation 06). Throws the Worker's message (or
 * `failed(status)`) as a CheckoutError when it refuses, e.g. without a valid App Check token; a network
 * failure throws as it is.
 */
export async function startCheckout(
  idToken: string | null,
  pack: string,
  failed: (status: number) => string,
  placement?: string,
  /** A Workshop page to come back to after paying (a build that ran short of credits). */
  returnTo?: string,
): Promise<{ url: string; order?: string }> {
  const response = await workerFetch("/free/checkout", {
    idToken,
    body: {
      pack,
      ...(placement ? { placement } : {}),
      ...(returnTo ? { returnTo } : {}),
    },
    appCheck: true,
  });
  const json = (await response.json().catch(() => ({}))) as {
    url?: string;
    error?: string;
    order?: string;
  };
  if (!response.ok || !json.url)
    throw new CheckoutError(
      json.error ?? failed(response.status),
      response.status,
    );
  return {
    url: json.url,
    ...(typeof json.order === "string" ? { order: json.order } : {}),
  };
}

/**
 * The signed-in buyer's own order, by the analytics order id (GET /free/checkout/order). "unknown" for
 * an order that isn't theirs or doesn't exist, "error" when the Worker couldn't answer.
 */
export async function lookUpOrder(
  idToken: string | null,
  order: string,
): Promise<OrderAnswer> {
  if (!FREE_API || !idToken) return { status: "error" };
  try {
    const response = await workerFetch(
      `/free/checkout/order?order=${encodeURIComponent(order)}`,
      // measureCheckoutReturn asks again while the order is pending.
      { idToken, appCheck: false, retry: "never" },
    );
    // Only the route's own "no such order" counts: a 404 from a Worker without the route is an error,
    // so the order is asked about again later rather than dropped.
    if (response.status === 404) {
      const refused = (await response.json().catch(() => null)) as {
        code?: unknown;
      } | null;
      return { status: refused?.code === "no_order" ? "unknown" : "error" };
    }
    if (!response.ok) return { status: "error" };
    const json = (await response.json()) as Partial<OrderAnswer>;
    const status = json.status;
    if (status !== "paid" && status !== "pending" && status !== "refunded")
      return { status: "error" };
    return {
      status,
      pack: json.pack,
      priceCents: json.priceCents,
      currency: json.currency,
    };
  } catch {
    return { status: "error" };
  }
}
