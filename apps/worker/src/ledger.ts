import type { D1Database } from "./store";

/**
 * The credit ledger for paid generation (phase 17), in Cloudflare D1.
 *
 * Rules:
 * - Every balance change is one row in credit_entries, written in the same transaction as the
 *   balance, with the balance after it. Entries are never edited; corrections are new entries.
 * - External events count once: an entry's (kind, ref) is unique, so a retried Stripe webhook or a
 *   settled hold that is settled again changes nothing.
 * - A paid request first places a hold for the most it may cost (available = balance - reserved).
 *   When it ends, the hold is settled with the real cost, capped at the hold, and released.
 * - Failed requests cost the musician nothing: the hold is released and the platform absorbs
 *   what the model charged. Automatic repairs of a failed build are free the same way.
 * - A hold left open (the Worker was stopped mid-request) expires after HOLD_TIMEOUT_MS and is
 *   released without a charge.
 * - Balances can't go below zero (a CHECK constraint); an adjustment that would is refused.
 */

export const HOLD_TIMEOUT_MS = 15 * 60_000;

export type CreditKind = "grant" | "purchase" | "usage" | "adjustment" | "refund";

export interface CreditBalance {
  balanceMicro: number;
  reservedMicro: number;
  availableMicro: number;
}

export interface CreditEntry {
  id: string;
  uid: string;
  kind: CreditKind;
  amountMicro: number;
  balanceAfterMicro: number;
  ref: string | null;
  note: string | null;
  createdAt: number;
}

export type CreditResult = { ok: true; entry: CreditEntry } | { ok: false; reason: "duplicate" | "insufficient" };
export type HoldResult = { ok: true } | { ok: false; reason: "insufficient" };

const isUniqueViolation = (error: unknown) => /UNIQUE|constraint/i.test(String((error as Error)?.message ?? error));
const isCheckViolation = (error: unknown) => /CHECK/i.test(String((error as Error)?.message ?? error));

export class CreditLedger {
  constructor(private readonly db: D1Database, private readonly newId: () => string = () => crypto.randomUUID()) {}

  async balance(uid: string): Promise<CreditBalance> {
    const row = await this.db
      .prepare("SELECT balance_micro AS balanceMicro, reserved_micro AS reservedMicro FROM credit_accounts WHERE uid = ?")
      .bind(uid)
      .first<{ balanceMicro: number; reservedMicro: number }>();
    const balanceMicro = row?.balanceMicro ?? 0;
    const reservedMicro = row?.reservedMicro ?? 0;
    return { balanceMicro, reservedMicro, availableMicro: Math.max(0, balanceMicro - reservedMicro) };
  }

  /**
   * Add (or, for a negative adjustment or a refund, remove) credit. With a `ref`, the same event
   * is applied once however often it's sent.
   */
  async credit(entry: { uid: string; kind: Exclude<CreditKind, "usage">; amountMicro: number; ref?: string; note?: string; now: number }): Promise<CreditResult> {
    if (!Number.isInteger(entry.amountMicro) || entry.amountMicro === 0) throw new Error("A credit entry needs a whole, non-zero amount.");
    if ((entry.kind === "grant" || entry.kind === "purchase") && entry.amountMicro < 0) throw new Error(`A ${entry.kind} adds credit.`);
    const id = this.newId();
    try {
      await this.db.batch([
        this.db.prepare("INSERT OR IGNORE INTO credit_accounts (uid, updated_at) VALUES (?, ?)").bind(entry.uid, entry.now),
        this.db.prepare("UPDATE credit_accounts SET balance_micro = balance_micro + ?, updated_at = ? WHERE uid = ?").bind(entry.amountMicro, entry.now, entry.uid),
        this.db
          .prepare(
            "INSERT INTO credit_entries (id, uid, kind, amount_micro, balance_after_micro, ref, note, created_at) VALUES (?, ?, ?, ?, (SELECT balance_micro FROM credit_accounts WHERE uid = ?), ?, ?, ?)",
          )
          .bind(id, entry.uid, entry.kind, entry.amountMicro, entry.uid, entry.ref ?? null, entry.note?.slice(0, 500) ?? null, entry.now),
      ]);
    } catch (error) {
      if (isUniqueViolation(error) && !isCheckViolation(error)) return { ok: false, reason: "duplicate" };
      if (isCheckViolation(error)) return { ok: false, reason: "insufficient" };
      throw error;
    }
    return { ok: true, entry: (await this.entry(id))! };
  }

  /**
   * Take all of an account's unused credit off its balance and record a refund request (decision 13).
   * Credit held by a request in progress stays. Null when there's nothing to refund.
   */
  async requestRefund(request: { uid: string; reason: string; now: number }): Promise<{ id: string; amountMicro: number } | null> {
    const { balanceMicro, reservedMicro } = await this.balance(request.uid);
    const amountMicro = balanceMicro - reservedMicro;
    if (amountMicro <= 0) return null;
    const id = this.newId();
    const taken = await this.credit({ uid: request.uid, kind: "adjustment", amountMicro: -amountMicro, ref: `refund-request:${id}`, note: "Unused credit set aside to refund", now: request.now });
    if (!taken.ok) return null;
    await this.db
      .prepare("INSERT INTO refund_requests (id, uid, amount_micro, reason, created_at) VALUES (?, ?, ?, ?, ?)")
      .bind(id, request.uid, amountMicro, request.reason.slice(0, 300), request.now)
      .run();
    return { id, amountMicro };
  }

  /** Hold credit for a paid request, or say there isn't enough available. */
  async hold(hold: { id: string; uid: string; amountMicro: number; now: number }): Promise<HoldResult> {
    await this.expireStale(hold.now);
    const took = await this.db
      .prepare("UPDATE credit_accounts SET reserved_micro = reserved_micro + ?1, updated_at = ?2 WHERE uid = ?3 AND balance_micro - reserved_micro >= ?1")
      .bind(hold.amountMicro, hold.now, hold.uid)
      .run();
    if (took.meta.changes !== 1) return { ok: false, reason: "insufficient" };
    await this.db.prepare("INSERT INTO credit_holds (id, uid, amount_micro, created_at) VALUES (?, ?, ?, ?)").bind(hold.id, hold.uid, hold.amountMicro, hold.now).run();
    return { ok: true };
  }

  /**
   * End a hold. A successful request is charged its real cost, never more than was held; a failed
   * or expired one is charged nothing. Settling twice changes nothing.
   */
  async settle(settle: { id: string; costMicro: number; ok: boolean; now: number; outcome?: "ok" | "failed" | "expired" }): Promise<{ chargedMicro: number } | null> {
    const hold = await this.db
      .prepare("SELECT uid, amount_micro AS amountMicro FROM credit_holds WHERE id = ? AND settled_at IS NULL")
      .bind(settle.id)
      .first<{ uid: string; amountMicro: number }>();
    if (!hold) return null;
    const charged = settle.ok ? Math.max(0, Math.min(hold.amountMicro, Math.round(settle.costMicro))) : 0;
    const outcome = settle.outcome ?? (settle.ok ? "ok" : "failed");
    // Claiming the hold first makes settling exactly-once even if two settles race.
    const claimed = await this.db
      .prepare("UPDATE credit_holds SET settled_at = ?, charged_micro = ?, outcome = ? WHERE id = ? AND settled_at IS NULL")
      .bind(settle.now, charged, outcome, settle.id)
      .run();
    if (claimed.meta.changes !== 1) return null;
    const statements = [
      this.db
        .prepare("UPDATE credit_accounts SET reserved_micro = MAX(0, reserved_micro - ?), balance_micro = balance_micro - ?, updated_at = ? WHERE uid = ?")
        .bind(hold.amountMicro, charged, settle.now, hold.uid),
    ];
    if (charged > 0) {
      statements.push(
        this.db
          .prepare(
            "INSERT INTO credit_entries (id, uid, kind, amount_micro, balance_after_micro, ref, note, created_at) VALUES (?, ?, 'usage', ?, (SELECT balance_micro FROM credit_accounts WHERE uid = ?), ?, NULL, ?)",
          )
          .bind(this.newId(), hold.uid, -charged, hold.uid, settle.id, settle.now),
      );
    }
    await this.db.batch(statements);
    return { chargedMicro: charged };
  }

  /** How many of this person's holds with ids starting `prefix` were made since `since`. */
  async countHolds(uid: string, prefix: string, since: number): Promise<number> {
    const row = await this.db
      .prepare("SELECT COUNT(*) AS n FROM credit_holds WHERE uid = ? AND substr(id, 1, ?) = ? AND created_at >= ?")
      .bind(uid, prefix.length, prefix, since)
      .first<{ n: number }>();
    return row?.n ?? 0;
  }

  /** Release holds whose requests never settled, without charging. */
  async expireStale(now: number) {
    for (;;) {
      const stale = await this.db
        .prepare("SELECT id FROM credit_holds WHERE settled_at IS NULL AND created_at < ? LIMIT 1")
        .bind(now - HOLD_TIMEOUT_MS)
        .first<{ id: string }>();
      if (!stale) return;
      await this.settle({ id: stale.id, costMicro: 0, ok: false, now, outcome: "expired" });
    }
  }

  /** The purchase recorded for an external payment (its Stripe payment intent), for refunds. */
  async purchase(ref: string): Promise<CreditEntry | null> {
    return this.db
      .prepare("SELECT id, uid, kind, amount_micro AS amountMicro, balance_after_micro AS balanceAfterMicro, ref, note, created_at AS createdAt FROM credit_entries WHERE kind = 'purchase' AND ref = ?")
      .bind(ref)
      .first<CreditEntry>();
  }

  /** Credit already taken back for a payment (refund entries whose ref starts with it). */
  async refundedFor(paymentRef: string): Promise<number> {
    const row = await this.db
      .prepare("SELECT COALESCE(SUM(-amount_micro), 0) AS total FROM credit_entries WHERE kind = 'refund' AND ref LIKE ? ESCAPE '\\'")
      .bind(`${paymentRef.replace(/[\\%_]/g, (m) => `\\${m}`)}:%`)
      .first<{ total: number }>();
    return row?.total ?? 0;
  }

  async entry(id: string): Promise<CreditEntry | null> {
    return this.db
      .prepare("SELECT id, uid, kind, amount_micro AS amountMicro, balance_after_micro AS balanceAfterMicro, ref, note, created_at AS createdAt FROM credit_entries WHERE id = ?")
      .bind(id)
      .first<CreditEntry>();
  }

  /** The account's ledger, newest first. */
  async history(uid: string, limit = 50): Promise<CreditEntry[]> {
    const statement = this.db
      .prepare("SELECT id, uid, kind, amount_micro AS amountMicro, balance_after_micro AS balanceAfterMicro, ref, note, created_at AS createdAt FROM credit_entries WHERE uid = ? ORDER BY created_at DESC, rowid DESC LIMIT ?")
      .bind(uid, limit);
    return (await statement.all<CreditEntry>()).results;
  }
}
