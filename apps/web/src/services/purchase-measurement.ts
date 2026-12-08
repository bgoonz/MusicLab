/**
 * The Google Analytics `purchase` event for a credit pack, sent once when Stripe Checkout returns the
 * buyer to /settings?credits=bought&pack=…&cents=… (the Worker's success URL). It is imported into Google
 * Ads as a conversion. Only the pack id and its price go to Analytics: no account, email, Stripe or
 * payment ids.
 */
export interface PurchaseReturn {
  pack: string;
  cents: number;
}

const PACK_ID = /^[a-z0-9_-]{1,32}$/;

/** The pack bought, from the return URL's query string; null unless it is a well-formed purchase return. */
export function purchaseFromReturn(search: string): PurchaseReturn | null {
  const params = new URLSearchParams(search);
  if (params.get("credits") !== "bought") return null;
  const pack = params.get("pack") ?? "";
  const cents = Number(params.get("cents"));
  if (
    !PACK_ID.test(pack) ||
    !Number.isInteger(cents) ||
    cents <= 0 ||
    cents > 100_000
  )
    return null;
  return { pack, cents };
}

/** The same query string without the pack and price, so a reload or a shared link can't count the purchase again. */
export function withoutPurchaseDetails(search: string): string {
  const params = new URLSearchParams(search);
  params.delete("pack");
  params.delete("cents");
  const rest = params.toString();
  return rest ? `?${rest}` : "";
}

/**
 * The event's parameters, in the shape GA4's recommended `purchase` event expects. `transactionId` is a
 * random id made in the browser (GA4 drops repeats of one id); it is not linked to the buyer or to Stripe.
 */
export function purchaseEventParams(
  { pack, cents }: PurchaseReturn,
  transactionId: string,
) {
  const value = cents / 100;
  return {
    transaction_id: transactionId,
    currency: "USD",
    value,
    items: [
      {
        item_id: pack,
        item_name: `Credit pack (${pack})`,
        item_category: "credits",
        price: value,
        quantity: 1,
      },
    ],
  };
}
