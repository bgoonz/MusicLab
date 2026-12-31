import type { D1Database } from "../ai/store";

/** How long a payment stays locked if a webhook dies mid-change; then the next one may take over. */
export const LOCK_MS = 60_000;

/**
 * An account's own lock, in the same table as the payments': what may be refunded is worked out from the whole
 * account, so its refunds happen one at a time.
 */
export const accountLock = (uid: string) => `account:${uid}`;

export interface CheckoutRecord {
  id: string;
  uid: string;
  pack: string;
  creditMicro: number;
  priceCents: number;
  currency: string;
  paymentIntent: string | null;
}

/** Where a Buy button was. Anything else the app sends is stored as "other". */
export const CHECKOUT_PLACEMENTS = ["settings", "free_builds_used"] as const;
export type CheckoutPlacement = (typeof CHECKOUT_PLACEMENTS)[number] | "other";

export function checkoutPlacement(value: unknown): CheckoutPlacement {
  return (CHECKOUT_PLACEMENTS as readonly unknown[]).includes(value)
    ? (value as CheckoutPlacement)
    : "other";
}

/** An analytics order id: what the Worker makes, so anything else is refused before a lookup. */
export const ANALYTICS_ORDER_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * A buyer's own order as the app may see it, for the confirmed GA4 `purchase` event
 * (investigation 06). No Stripe ids: only the pack, its price and whether it settled.
 */
export interface BuyerOrder {
  order: string;
  pack: string;
  priceCents: number;
  currency: string;
  /** paid: the webhook verified it and added the credit. pending: not (yet). */
  status: "paid" | "pending";
  /** The payment reference (PaymentIntent, else the session id) once paid; private to the Worker. */
  paymentRef: string | null;
}

/** The Worker's own record of Stripe checkouts and events, for matching and reconciling payments. */
export class PaymentRecords {
  constructor(
    private readonly db: D1Database,
    private readonly newId: () => string = () => crypto.randomUUID(),
  ) {}

  async recordCheckout(
    checkout: Omit<CheckoutRecord, "paymentIntent"> & {
      analyticsId?: string | null;
      placement?: CheckoutPlacement | null;
    },
    now: number,
  ) {
    await this.db
      .prepare(
        "INSERT INTO stripe_checkouts (id, uid, pack, credit_micro, price_cents, currency, created_at, analytics_id, placement) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      )
      .bind(
        checkout.id,
        checkout.uid,
        checkout.pack,
        checkout.creditMicro,
        checkout.priceCents,
        checkout.currency,
        now,
        checkout.analyticsId ?? null,
        checkout.placement ?? null,
      )
      .run();
  }

  /**
   * The signed-in buyer's order by its analytics id, or null when there is none or it is someone
   * else's (the two look the same, so an id can't be probed across accounts).
   */
  async buyerOrder(
    uid: string,
    analyticsId: string,
  ): Promise<BuyerOrder | null> {
    if (!ANALYTICS_ORDER_ID.test(analyticsId)) return null;
    const row = await this.db
      .prepare(
        "SELECT analytics_id AS analyticsId, pack, price_cents AS priceCents, currency, payment_intent AS paymentIntent, paid_at AS paidAt FROM stripe_checkouts WHERE analytics_id = ? AND uid = ?",
      )
      .bind(analyticsId, uid)
      .first<{
        analyticsId: string;
        pack: string;
        priceCents: number;
        currency: string;
        paymentIntent: string | null;
        paidAt: number | null;
      }>();
    if (!row) return null;
    const paid = row.paidAt !== null && row.paymentIntent !== null;
    return {
      order: row.analyticsId,
      pack: row.pack,
      priceCents: row.priceCents,
      currency: row.currency,
      status: paid ? "paid" : "pending",
      paymentRef: paid ? row.paymentIntent : null,
    };
  }

  async checkout(id: string): Promise<CheckoutRecord | null> {
    return this.db
      .prepare(
        "SELECT id, uid, pack, credit_micro AS creditMicro, price_cents AS priceCents, currency, payment_intent AS paymentIntent FROM stripe_checkouts WHERE id = ?",
      )
      .bind(id)
      .first<CheckoutRecord>();
  }

  async checkoutForPayment(
    paymentIntent: string,
  ): Promise<CheckoutRecord | null> {
    return this.db
      .prepare(
        "SELECT id, uid, pack, credit_micro AS creditMicro, price_cents AS priceCents, currency, payment_intent AS paymentIntent FROM stripe_checkouts WHERE payment_intent = ?",
      )
      .bind(paymentIntent)
      .first<CheckoutRecord>();
  }

  async markPaid(id: string, paymentIntent: string, now: number) {
    await this.db
      .prepare(
        "UPDATE stripe_checkouts SET payment_intent = ?, paid_at = ? WHERE id = ? AND payment_intent IS NULL",
      )
      .bind(paymentIntent, now, id)
      .run();
  }

  async processed(eventId: string): Promise<boolean> {
    return Boolean(
      await this.db
        .prepare("SELECT 1 AS yes FROM stripe_events WHERE id = ?")
        .bind(eventId)
        .first(),
    );
  }

  async markProcessed(
    event: {
      id: string;
      type: string;
      paymentIntent: string | null;
      note?: string;
    },
    now: number,
  ) {
    await this.db
      .prepare(
        "INSERT OR IGNORE INTO stripe_events (id, type, payment_intent, note, processed_at) VALUES (?, ?, ?, ?, ?)",
      )
      .bind(
        event.id,
        event.type,
        event.paymentIntent,
        event.note?.slice(0, 300) ?? null,
        now,
      )
      .run();
  }

  /** Take the payment's lock, or false if another change to it is in progress. */
  async lock(paymentIntent: string, now: number): Promise<boolean> {
    const [taken] = await this.db
      .batch([
        this.db
          .prepare(
            "DELETE FROM payment_locks WHERE payment_intent = ? AND locked_at < ?",
          )
          .bind(paymentIntent, now - LOCK_MS),
        this.db
          .prepare(
            "INSERT OR IGNORE INTO payment_locks (payment_intent, locked_at) VALUES (?, ?)",
          )
          .bind(paymentIntent, now),
      ])
      .then((results) => results.slice(1));
    return taken?.meta.changes === 1;
  }

  /** Keep a lock this request holds from running out while it works through several payments. */
  async renewLock(paymentIntent: string, now: number) {
    await this.db
      .prepare(
        "UPDATE payment_locks SET locked_at = ? WHERE payment_intent = ?",
      )
      .bind(now, paymentIntent)
      .run();
  }

  async unlock(paymentIntent: string) {
    await this.db
      .prepare("DELETE FROM payment_locks WHERE payment_intent = ?")
      .bind(paymentIntent)
      .run();
  }

  /** With an `id`, the same shortfall told again is recorded once. */
  async recordShortfall(
    shortfall: {
      id?: string;
      uid: string;
      paymentIntent: string;
      amountMicro: number;
      reason: string;
    },
    now: number,
  ) {
    await this.db
      .prepare(
        "INSERT OR IGNORE INTO credit_shortfalls (id, uid, payment_intent, amount_micro, reason, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      )
      .bind(
        shortfall.id ?? this.newId(),
        shortfall.uid,
        shortfall.paymentIntent,
        shortfall.amountMicro,
        shortfall.reason.slice(0, 300),
        now,
      )
      .run();
  }

  /** What a payment's refunds couldn't take back, as written up so far (resolved ones too: they were counted once). */
  async refundShortfallMicro(paymentIntent: string): Promise<number> {
    const row = await this.db
      .prepare(
        "SELECT COALESCE(SUM(amount_micro), 0) AS total FROM credit_shortfalls WHERE payment_intent = ? AND reason LIKE 'Refund of %'",
      )
      .bind(paymentIntent)
      .first<{ total: number }>();
    return row?.total ?? 0;
  }

  /** Whether a dispute on this payment has closed for us (one lost is processed with a note, "Not handled."). */
  async disputeEndedForUs(paymentIntent: string): Promise<boolean> {
    return Boolean(
      await this.db
        .prepare(
          "SELECT 1 FROM stripe_events WHERE payment_intent = ? AND type = 'charge.dispute.closed' AND note IS NULL",
        )
        .bind(paymentIntent)
        .first(),
    );
  }

  /** A dispute decided for us: what it couldn't take back is no longer owed. */
  async clearDisputeShortfall(paymentIntent: string, now: number) {
    await this.db
      .prepare(
        "UPDATE credit_shortfalls SET resolved_at = ? WHERE payment_intent = ? AND resolved_at IS NULL AND reason LIKE 'Dispute:%'",
      )
      .bind(now, paymentIntent)
      .run();
  }

  /** What an open dispute couldn't take back, because it was spent. */
  async disputeShortfallMicro(paymentIntent: string): Promise<number> {
    const row = await this.db
      .prepare(
        "SELECT COALESCE(SUM(amount_micro), 0) AS total FROM credit_shortfalls WHERE payment_intent = ? AND resolved_at IS NULL AND reason LIKE 'Dispute:%'",
      )
      .bind(paymentIntent)
      .first<{ total: number }>();
    return row?.total ?? 0;
  }

  /** A refund took over `micro` of what an open dispute is short of: it is owed for the refund now, however the dispute ends. */
  async lowerDisputeShortfall(
    paymentIntent: string,
    micro: number,
    now: number,
  ) {
    await this.db
      .prepare(
        `UPDATE credit_shortfalls SET amount_micro = MAX(0, amount_micro - ?2), resolved_at = CASE WHEN amount_micro <= ?2 THEN ?3 END
         WHERE payment_intent = ?1 AND resolved_at IS NULL AND reason LIKE 'Dispute:%'`,
      )
      .bind(paymentIntent, micro, now)
      .run();
  }

  async openShortfalls(): Promise<
    {
      uid: string;
      paymentIntent: string;
      amountMicro: number;
      reason: string;
      createdAt: number;
    }[]
  > {
    const { results } = await this.db
      .prepare(
        "SELECT uid, payment_intent AS paymentIntent, amount_micro AS amountMicro, reason, created_at AS createdAt FROM credit_shortfalls WHERE resolved_at IS NULL ORDER BY created_at DESC LIMIT 100",
      )
      .all<{
        uid: string;
        paymentIntent: string;
        amountMicro: number;
        reason: string;
        createdAt: number;
      }>();
    return results;
  }
}
