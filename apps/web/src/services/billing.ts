import { appCheckHeaders } from "./app-check";
import { FREE_API } from "./generation";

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
 * approval needed). Null when there was nothing to refund or the request failed.
 */
export async function requestCreditRefund(idToken: string | null, reason: "requested" | "account_deleted", note = ""): Promise<RefundResult | null> {
  if (!FREE_API || !idToken) return null;
  const response = await fetch(`${FREE_API}/free/credits/refund`, {
    method: "POST",
    headers: { Authorization: `Bearer ${idToken}`, "Content-Type": "application/json", ...(await appCheckHeaders()) },
    body: JSON.stringify({ reason, note }),
  });
  if (!response.ok) return null;
  const json = (await response.json()) as Partial<RefundResult>;
  return { amountMicro: json.amountMicro ?? 0, refundedCents: json.refundedCents ?? 0, currency: json.currency ?? "usd", pendingMicro: json.pendingMicro ?? 0 };
}

/**
 * Start a Stripe checkout for a credit pack: the address to send the buyer to. Throws the Worker's
 * message (or `failed(status)`) when it refuses, e.g. without a valid App Check token.
 */
export async function startCheckout(idToken: string | null, pack: string, failed: (status: number) => string): Promise<string> {
  const response = await fetch(`${FREE_API}/free/checkout`, {
    method: "POST",
    headers: { Authorization: `Bearer ${idToken}`, "Content-Type": "application/json", ...(await appCheckHeaders()) },
    body: JSON.stringify({ pack }),
  });
  const json = (await response.json()) as { url?: string; error?: string };
  if (!response.ok || !json.url) throw new Error(json.error ?? failed(response.status));
  return json.url;
}
