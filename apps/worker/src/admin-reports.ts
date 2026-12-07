import type { D1Database } from "./store";

/**
 * Read-only numbers for the admin page's Home and Money groups (docs/proposals/admin-panel.md),
 * straight from D1. Nothing here changes data or moves money: refunds stay in Stripe, and the
 * `wrangler d1 execute` commands in docs/features/credits.md still mark them done.
 */

/** The paid OpenRouter key's limits, set on OpenRouter (not readable here): a total, not monthly. */
export const PAID_KEY = { limitUsd: 300, expiresOn: "2027-05-31" } as const;

export interface AdminOverview {
  refunds: { open: number; openMicro: number };
  shortfalls: { open: number; openMicro: number };
  rewardFeedback: { new: number };
  purchases30d: { count: number; cents: number };
  /** Credit people hold (bought or granted, not spent yet). */
  outstandingMicro: number;
  /** When the last Stripe webhook was processed, or null. */
  lastStripeEventAt: number | null;
  /** Relay (TURN) hours bought in the last 7 days, and what they charged. */
  relay7d: { holds: number; chargedMicro: number };
}

export interface AdminMoney {
  purchases: { id: string; uid: string; pack: string; priceCents: number; currency: string; paymentIntent: string | null; createdAt: number; paidAt: number | null }[];
  refunds: { id: string; uid: string; amountMicro: number; reason: string; status: string; createdAt: number; doneAt: number | null }[];
  shortfalls: { id: string; uid: string; paymentIntent: string; amountMicro: number; reason: string; createdAt: number; resolvedAt: number | null }[];
  grants: { id: string; uid: string; amountMicro: number; note: string | null; createdAt: number }[];
}

const DAY = 86_400_000;

export class AdminReports {
  constructor(private readonly db: D1Database) {}

  async overview(now: number): Promise<AdminOverview> {
    const one = <T>(sql: string, ...values: unknown[]) => this.db.prepare(sql).bind(...values).first<T>();
    const [refunds, shortfalls, feedback, purchases, outstanding, stripe, relay] = await Promise.all([
      one<{ n: number; micro: number | null }>("SELECT COUNT(*) AS n, SUM(amount_micro) AS micro FROM refund_requests WHERE status = 'open'"),
      one<{ n: number; micro: number | null }>("SELECT COUNT(*) AS n, SUM(amount_micro) AS micro FROM credit_shortfalls WHERE resolved_at IS NULL"),
      one<{ n: number }>("SELECT COUNT(*) AS n FROM reward_feedback WHERE status = 'new'"),
      one<{ n: number; cents: number | null }>("SELECT COUNT(*) AS n, SUM(price_cents) AS cents FROM stripe_checkouts WHERE paid_at IS NOT NULL AND paid_at >= ?", now - 30 * DAY),
      one<{ micro: number | null }>("SELECT SUM(balance_micro) AS micro FROM credit_accounts"),
      one<{ at: number | null }>("SELECT MAX(processed_at) AS at FROM stripe_events"),
      // Relay hours are credit holds named by turn_requests.
      one<{ n: number; micro: number | null }>(
        "SELECT COUNT(*) AS n, SUM(h.charged_micro) AS micro FROM turn_requests t JOIN credit_holds h ON h.id = t.hold_id WHERE t.created_at >= ?",
        now - 7 * DAY,
      ),
    ]);
    return {
      refunds: { open: refunds?.n ?? 0, openMicro: refunds?.micro ?? 0 },
      shortfalls: { open: shortfalls?.n ?? 0, openMicro: shortfalls?.micro ?? 0 },
      rewardFeedback: { new: feedback?.n ?? 0 },
      purchases30d: { count: purchases?.n ?? 0, cents: purchases?.cents ?? 0 },
      outstandingMicro: outstanding?.micro ?? 0,
      lastStripeEventAt: stripe?.at ?? null,
      relay7d: { holds: relay?.n ?? 0, chargedMicro: relay?.micro ?? 0 },
    };
  }

  /** The newest 50 of each, open refunds and shortfalls first. Account ids only; no emails exist here. */
  async money(): Promise<AdminMoney> {
    const all = <T>(sql: string) => this.db.prepare(sql).all<T>().then((r) => r.results);
    const [purchases, refunds, shortfalls, grants] = await Promise.all([
      all<AdminMoney["purchases"][number]>(
        "SELECT id, uid, pack, price_cents AS priceCents, currency, payment_intent AS paymentIntent, created_at AS createdAt, paid_at AS paidAt FROM stripe_checkouts ORDER BY created_at DESC LIMIT 50",
      ),
      all<AdminMoney["refunds"][number]>(
        "SELECT id, uid, amount_micro AS amountMicro, reason, status, created_at AS createdAt, done_at AS doneAt FROM refund_requests ORDER BY status = 'open' DESC, created_at DESC LIMIT 50",
      ),
      all<AdminMoney["shortfalls"][number]>(
        "SELECT id, uid, payment_intent AS paymentIntent, amount_micro AS amountMicro, reason, created_at AS createdAt, resolved_at AS resolvedAt FROM credit_shortfalls ORDER BY resolved_at IS NULL DESC, created_at DESC LIMIT 50",
      ),
      all<AdminMoney["grants"][number]>(
        "SELECT id, uid, amount_micro AS amountMicro, note, created_at AS createdAt FROM credit_entries WHERE kind = 'grant' ORDER BY created_at DESC LIMIT 50",
      ),
    ]);
    return { purchases, refunds, shortfalls, grants };
  }
}
