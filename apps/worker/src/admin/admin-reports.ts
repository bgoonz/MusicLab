import type { D1Database } from "../ai/store";

/**
 * Read-only numbers for the admin page's Home and Money groups (docs/proposals/operations/admin-panel.md),
 * straight from D1. Nothing here changes data or moves money: refunds stay in Stripe, and the
 * `wrangler d1 execute` commands in docs/features/app/credits.md still mark them done.
 */

/** The paid OpenRouter key's limits, set on OpenRouter (not readable here): a total, not monthly. */
export const PAID_KEY = { limitUsd: 300, expiresOn: "2027-05-31" } as const;

export interface AdminOverview {
  refunds: { open: number; openMicro: number };
  shortfalls: { open: number; openMicro: number };
  rewardFeedback: { new: number };
  /** Dropbox accounts connected to My files now. A number only: who they are is never read. */
  dropbox: { connected: number };
  purchases30d: { count: number; cents: number };
  /** Credit people hold (bought or granted, not spent yet). */
  outstandingMicro: number;
  /** When the last Stripe webhook was processed, or null. */
  lastStripeEventAt: number | null;
  /** Relay (TURN) hours bought in the last 7 days, and what they charged. */
  relay7d: { holds: number; chargedMicro: number };
  /** Card disputes Stripe opened that haven't closed yet. */
  disputes: { open: number };
}

export interface AdminDispute {
  paymentIntent: string;
  openedAt: number;
  closedAt: number | null;
  uid: string | null;
  priceCents: number | null;
}

export interface AdminMoney {
  disputes: AdminDispute[];
  purchases: {
    id: string;
    uid: string;
    pack: string;
    priceCents: number;
    currency: string;
    paymentIntent: string | null;
    createdAt: number;
    paidAt: number | null;
  }[];
  /** paymentIntents: the account's card payments, newest first, so the admin can refund in Stripe. */
  refunds: {
    id: string;
    uid: string;
    amountMicro: number;
    reason: string;
    status: string;
    createdAt: number;
    doneAt: number | null;
    paymentIntents: string[];
  }[];
  shortfalls: {
    id: string;
    uid: string;
    paymentIntent: string;
    amountMicro: number;
    reason: string;
    createdAt: number;
    resolvedAt: number | null;
  }[];
  grants: {
    id: string;
    uid: string;
    amountMicro: number;
    note: string | null;
    createdAt: number;
  }[];
}

const DAY = 86_400_000;

export class AdminReports {
  constructor(private readonly db: D1Database) {}

  async overview(now: number): Promise<AdminOverview> {
    const one = <T>(sql: string, ...values: unknown[]) =>
      this.db
        .prepare(sql)
        .bind(...values)
        .first<T>();
    const [
      refunds,
      shortfalls,
      feedback,
      purchases,
      outstanding,
      stripe,
      relay,
      disputes,
      dropbox,
    ] = await Promise.all([
      one<{ n: number; micro: number | null }>(
        "SELECT COUNT(*) AS n, SUM(amount_micro) AS micro FROM refund_requests WHERE status = 'open'",
      ),
      one<{ n: number; micro: number | null }>(
        "SELECT COUNT(*) AS n, SUM(amount_micro) AS micro FROM credit_shortfalls WHERE resolved_at IS NULL",
      ),
      one<{ n: number }>(
        "SELECT COUNT(*) AS n FROM reward_feedback WHERE status = 'new'",
      ),
      one<{ n: number; cents: number | null }>(
        "SELECT COUNT(*) AS n, SUM(price_cents) AS cents FROM stripe_checkouts WHERE paid_at IS NOT NULL AND paid_at >= ?",
        now - 30 * DAY,
      ),
      one<{ micro: number | null }>(
        "SELECT SUM(balance_micro) AS micro FROM credit_accounts",
      ),
      one<{ at: number | null }>(
        "SELECT MAX(processed_at) AS at FROM stripe_events",
      ),
      // Relay hours are credit holds named by turn_requests.
      one<{ n: number; micro: number | null }>(
        "SELECT COUNT(*) AS n, SUM(h.charged_micro) AS micro FROM turn_requests t JOIN credit_holds h ON h.id = t.hold_id WHERE t.created_at >= ?",
        now - 7 * DAY,
      ),
      one<{ n: number }>(OPEN_DISPUTES_COUNT),
      one<{ n: number }>(
        "SELECT COUNT(DISTINCT account_tag) AS n FROM cloud_connections WHERE service = 'dropbox'",
      ),
    ]);
    return {
      refunds: { open: refunds?.n ?? 0, openMicro: refunds?.micro ?? 0 },
      shortfalls: {
        open: shortfalls?.n ?? 0,
        openMicro: shortfalls?.micro ?? 0,
      },
      rewardFeedback: { new: feedback?.n ?? 0 },
      purchases30d: { count: purchases?.n ?? 0, cents: purchases?.cents ?? 0 },
      outstandingMicro: outstanding?.micro ?? 0,
      lastStripeEventAt: stripe?.at ?? null,
      relay7d: { holds: relay?.n ?? 0, chargedMicro: relay?.micro ?? 0 },
      disputes: { open: disputes?.n ?? 0 },
      dropbox: { connected: dropbox?.n ?? 0 },
    };
  }

  /** The newest 50 of each, open refunds and shortfalls first. Account ids only; no emails exist here. */
  async money(): Promise<AdminMoney> {
    const all = <T>(sql: string) =>
      this.db
        .prepare(sql)
        .all<T>()
        .then((r) => r.results);
    const [purchases, refunds, shortfalls, grants, disputes] =
      await Promise.all([
        all<AdminMoney["purchases"][number]>(
          "SELECT id, uid, pack, price_cents AS priceCents, currency, payment_intent AS paymentIntent, created_at AS createdAt, paid_at AS paidAt FROM stripe_checkouts ORDER BY created_at DESC LIMIT 50",
        ),
        all<AdminMoney["refunds"][number]>(
          "SELECT id, uid, amount_micro AS amountMicro, reason, status, created_at AS createdAt, done_at AS doneAt, '' AS paymentIntents FROM refund_requests ORDER BY status = 'open' DESC, created_at DESC LIMIT 50",
        ),
        all<AdminMoney["shortfalls"][number]>(
          "SELECT id, uid, payment_intent AS paymentIntent, amount_micro AS amountMicro, reason, created_at AS createdAt, resolved_at AS resolvedAt FROM credit_shortfalls ORDER BY resolved_at IS NULL DESC, created_at DESC LIMIT 50",
        ),
        all<AdminMoney["grants"][number]>(
          "SELECT id, uid, amount_micro AS amountMicro, note, created_at AS createdAt FROM credit_entries WHERE kind = 'grant' ORDER BY created_at DESC LIMIT 50",
        ),
        all<AdminDispute>(DISPUTES),
      ]);
    // Each open request's card payments (purchase entries carry the payment intent as their ref).
    const withPayments = await Promise.all(
      refunds.map(async (r) => ({
        ...r,
        paymentIntents:
          r.status === "open" ? await this.paymentIntents(r.uid) : [],
      })),
    );
    return { purchases, refunds: withPayments, shortfalls, grants, disputes };
  }

  /** The account's card payments with something left to refund, newest first (what went back: ledger.refundedFor). */
  private async paymentIntents(uid: string): Promise<string[]> {
    const rows = await this.db
      .prepare(
        `SELECT ref FROM credit_entries AS bought WHERE uid = ? AND kind = 'purchase' AND ref LIKE 'pi\\_%' ESCAPE '\\'
         AND amount_micro > (SELECT COALESCE(SUM(-back.amount_micro), 0) FROM credit_entries AS back
           WHERE back.uid = bought.uid AND substr(back.ref, 1, length(bought.ref) + 1) = bought.ref || ':'
           AND (back.kind = 'refund' OR (back.kind = 'adjustment' AND back.ref = bought.ref || ':dispute-won')))
         ORDER BY created_at DESC LIMIT 10`,
      )
      .bind(uid)
      .all<{ ref: string }>();
    return rows.results.map((r) => r.ref);
  }

  /** Close an open refund request after the admin refunded it in Stripe. False if it wasn't open. */
  async markRefundDone(id: string, now: number): Promise<boolean> {
    const result = await this.db
      .prepare(
        "UPDATE refund_requests SET status = 'done', done_at = ? WHERE id = ? AND status = 'open'",
      )
      .bind(now, id)
      .run();
    return result.meta.changes > 0;
  }

  /** One account's credit, free use, payments and feedback, for the admin account page. No message text beyond feedback. */
  async account(uid: string): Promise<AdminAccount> {
    const one = <T>(sql: string) => this.db.prepare(sql).bind(uid).first<T>();
    const all = <T>(sql: string) =>
      this.db
        .prepare(sql)
        .bind(uid)
        .all<T>()
        .then((r) => r.results);
    const [balance, free, entries, runs, purchases, feedback, refunds] =
      await Promise.all([
        one<{ balanceMicro: number; reservedMicro: number }>(
          "SELECT balance_micro AS balanceMicro, reserved_micro AS reservedMicro FROM credit_accounts WHERE uid = ?",
        ),
        one<{ builds: number; repairs: number; createdAt: number }>(
          "SELECT builds, repairs, created_at AS createdAt FROM free_users WHERE uid = ?",
        ),
        all<AdminAccount["entries"][number]>(
          "SELECT kind, amount_micro AS amountMicro, balance_after_micro AS balanceAfterMicro, note, created_at AS createdAt FROM credit_entries WHERE uid = ? ORDER BY created_at DESC LIMIT 50",
        ),
        all<AdminAccount["runs"][number]>(
          "SELECT kind, title, ok, cost_micro AS costMicro, started_at AS startedAt FROM free_runs WHERE uid = ? ORDER BY started_at DESC LIMIT 20",
        ),
        all<AdminAccount["purchases"][number]>(
          "SELECT pack, price_cents AS priceCents, payment_intent AS paymentIntent, created_at AS createdAt, paid_at AS paidAt FROM stripe_checkouts WHERE uid = ? ORDER BY created_at DESC LIMIT 20",
        ),
        all<AdminAccount["feedback"][number]>(
          "SELECT topic, status, awarded_micro AS awardedMicro, created_at AS createdAt FROM reward_feedback WHERE uid = ? ORDER BY created_at DESC LIMIT 20",
        ),
        all<AdminAccount["refunds"][number]>(
          "SELECT amount_micro AS amountMicro, status, created_at AS createdAt FROM refund_requests WHERE uid = ? ORDER BY created_at DESC LIMIT 20",
        ),
      ]);
    return {
      uid,
      balanceMicro: balance?.balanceMicro ?? 0,
      reservedMicro: balance?.reservedMicro ?? 0,
      free: free ?? null,
      entries,
      runs,
      purchases,
      feedback,
      refunds,
    };
  }
}

export interface AdminAccount {
  uid: string;
  balanceMicro: number;
  reservedMicro: number;
  free: { builds: number; repairs: number; createdAt: number } | null;
  entries: {
    kind: string;
    amountMicro: number;
    balanceAfterMicro: number;
    note: string | null;
    createdAt: number;
  }[];
  runs: {
    kind: string;
    title: string | null;
    ok: number | null;
    costMicro: number | null;
    startedAt: number;
  }[];
  purchases: {
    pack: string;
    priceCents: number;
    paymentIntent: string | null;
    createdAt: number;
    paidAt: number | null;
  }[];
  feedback: {
    topic: string;
    status: string;
    awardedMicro: number | null;
    createdAt: number;
  }[];
  refunds: { amountMicro: number; status: string; createdAt: number }[];
}

/** Disputes are the webhook's own records (stripe_events): opened by charge.dispute.created, ended by .closed. */
const DISPUTES = `SELECT o.payment_intent AS paymentIntent, o.processed_at AS openedAt,
  (SELECT MAX(c.processed_at) FROM stripe_events c WHERE c.type = 'charge.dispute.closed' AND c.payment_intent = o.payment_intent) AS closedAt,
  k.uid AS uid, k.price_cents AS priceCents
  FROM stripe_events o LEFT JOIN stripe_checkouts k ON k.payment_intent = o.payment_intent
  WHERE o.type = 'charge.dispute.created' AND o.payment_intent IS NOT NULL ORDER BY o.processed_at DESC LIMIT 50`;
const OPEN_DISPUTES_COUNT = `SELECT COUNT(*) AS n FROM stripe_events o WHERE o.type = 'charge.dispute.created' AND o.payment_intent IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM stripe_events c WHERE c.type = 'charge.dispute.closed' AND c.payment_intent = o.payment_intent)`;
