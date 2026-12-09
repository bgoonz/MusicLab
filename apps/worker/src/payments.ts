import type { D1Database } from "./store";

/** How long a payment stays locked if a webhook dies mid-change; then the next one may take over. */
export const LOCK_MS = 60_000;

export interface CheckoutRecord {
  id: string;
  uid: string;
  pack: string;
  creditMicro: number;
  priceCents: number;
  currency: string;
  paymentIntent: string | null;
}

/** The Worker's own record of Stripe checkouts and events, for matching and reconciling payments. */
export class PaymentRecords {
  constructor(
    private readonly db: D1Database,
    private readonly newId: () => string = () => crypto.randomUUID(),
  ) {}

  async recordCheckout(
    checkout: Omit<CheckoutRecord, "paymentIntent">,
    now: number,
  ) {
    await this.db
      .prepare(
        "INSERT INTO stripe_checkouts (id, uid, pack, credit_micro, price_cents, currency, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      )
      .bind(
        checkout.id,
        checkout.uid,
        checkout.pack,
        checkout.creditMicro,
        checkout.priceCents,
        checkout.currency,
        now,
      )
      .run();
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

  async unlock(paymentIntent: string) {
    await this.db
      .prepare("DELETE FROM payment_locks WHERE payment_intent = ?")
      .bind(paymentIntent)
      .run();
  }

  async recordShortfall(
    shortfall: {
      uid: string;
      paymentIntent: string;
      amountMicro: number;
      reason: string;
    },
    now: number,
  ) {
    await this.db
      .prepare(
        "INSERT INTO credit_shortfalls (id, uid, payment_intent, amount_micro, reason, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      )
      .bind(
        this.newId(),
        shortfall.uid,
        shortfall.paymentIntent,
        shortfall.amountMicro,
        shortfall.reason.slice(0, 300),
        now,
      )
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
