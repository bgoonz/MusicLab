/**
 * The Google Analytics `purchase` event for a credit pack. It is imported into Google Ads as a
 * conversion. Since investigation 06 (10 December 2026) it is sent only after the Worker confirms the
 * signed-in buyer's order was paid and credited (`checkout-measurement.ts`), with the Worker's random
 * analytics order id as `transaction_id`, so every tab, return and retry reports one order once. Only the
 * pack id and its price go to Analytics: no account, email, Stripe or payment ids.
 */
export interface PurchaseReturn {
  pack: string;
  cents: number;
}

/** The event's parameters, in the shape GA4's recommended `purchase` event expects. */
export function purchaseEventParams(
  { pack, cents }: PurchaseReturn,
  transactionId: string,
  currency = "USD",
) {
  const value = cents / 100;
  return {
    transaction_id: transactionId,
    currency,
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
