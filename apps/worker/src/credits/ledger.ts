import type { D1Database } from "../ai/store";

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
 *   released without a charge. Requests stop well before that (RUN_DEADLINE_MS in app.ts), but if
 *   one still settles after its hold expired, a settle with `late` charges it then, once, capped at
 *   the hold and at the credit available at that moment.
 * - Balances can't go below zero (a CHECK constraint); an adjustment that would is refused.
 * - Uncharged failures are capped (security audit finding 2, E17): an account whose paid requests
 *   ended cancelled, failed or expired without a charge PAID_UNCHARGED_DAILY_LIMIT times in a UTC day
 *   gets no new paid build until the next UTC day (`unchargedToday`, checked in app.ts `paidRun`).
 *   Not counted: a build that paused because the person ran short of credits, and one OpenRouter
 *   refused for money (`spending_limit`): neither was the person's doing (Bryan, 10 December). Nor
 *   is a build whose host stopped half-way (`interrupted`, ai/build-host.ts).
 */

/** Longer than Stripe goes on sending a notice nobody answered. */
const STRIPE_RETRY_MS = 5 * 24 * 60 * 60_000;

export const HOLD_TIMEOUT_MS = 15 * 60_000;

/** A refund request to check in Stripe first (requestRefundCheck): `check:<payment>:<cents or by-hand>:<key>`. */
export const REFUND_CHECK_PREFIX = "check:";

export type CreditKind =
  | "grant"
  | "purchase"
  | "usage"
  | "adjustment"
  | "refund";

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

export type CreditResult =
  | { ok: true; entry: CreditEntry }
  | { ok: false; reason: "duplicate" | "insufficient" };
export type HoldResult =
  | { ok: true }
  | { ok: false; reason: "insufficient" | "busy" };
export type RelayHoldResult =
  | { ok: true }
  | {
      ok: false;
      reason: "insufficient" | "account_limit" | "service_limit" | "duplicate";
    };

/** TURN relay holds: their ids start with this, and the daily limits count them over this window. */
export const RELAY_PREFIX = "turn:";
export const RELAY_WINDOW_MS = 86_400_000;
/**
 * A relay hold that counts toward the daily limits (made since the `since` parameter): open, or settled with a charge.
 * Failed and expired holds delivered nothing and charged nothing. While a hold is being settled its
 * outcome carries a token ("ok:…"), so outcomes are compared by prefix.
 */
const relayCounted = (since: string) =>
  `substr(id, 1, 5) = 'turn:' AND created_at >= ${since} AND (outcome IS NULL OR substr(outcome, 1, 2) = 'ok')`;

/**
 * How many paid builds a day may end cancelled or failed without a charge before the account's
 * paid builds pause until the next UTC day (Bryan, E17, 9 December). Normal use never gets near it.
 * Counts holds without a prefix (builds, fixes, lesson notes, the planner: the one-at-a-time paid
 * slot); relay (`turn:`) and page help (`help:`) holds don't count.
 */
export const PAID_UNCHARGED_DAILY_LIMIT = 3;

/** Midnight UTC at the start of `now`'s day, and the next one (when the daily count resets). */
export function utcDay(now: number): { start: number; next: number } {
  const start = Math.floor(now / 86_400_000) * 86_400_000;
  return { start, next: start + 86_400_000 };
}

const isUniqueViolation = (error: unknown) =>
  /UNIQUE|constraint/i.test(String((error as Error)?.message ?? error));
const isCheckViolation = (error: unknown) =>
  /CHECK/i.test(String((error as Error)?.message ?? error));

/**
 * Whether a settled hold is charged its known cost: a result, or a paid build that paused because the
 * account's credit ran short (`credits_short`). The pause keeps its draft for the musician to carry on
 * from, and the paid key paid for it, so it costs what it cost, capped at the credit it held (bug hunt
 * 15 December, A-2: uncharged pauses let an account holding $1-2 spend the paid key without limit).
 * Cancelled, failed and refused requests still cost nothing.
 */
function chargeable(settle: { ok: boolean; reason?: string }) {
  return settle.ok || settle.reason === "credits_short";
}

export class CreditLedger {
  constructor(
    private readonly db: D1Database,
    private readonly newId: () => string = () => crypto.randomUUID(),
  ) {}

  async balance(uid: string): Promise<CreditBalance> {
    const row = await this.db
      .prepare(
        "SELECT balance_micro AS balanceMicro, reserved_micro AS reservedMicro FROM credit_accounts WHERE uid = ?",
      )
      .bind(uid)
      .first<{ balanceMicro: number; reservedMicro: number }>();
    const balanceMicro = row?.balanceMicro ?? 0;
    const reservedMicro = row?.reservedMicro ?? 0;
    return {
      balanceMicro,
      reservedMicro,
      availableMicro: Math.max(0, balanceMicro - reservedMicro),
    };
  }

  /**
   * Add (or, for a negative adjustment or a refund, remove) credit. With a `ref`, the same event
   * is applied once however often it's sent.
   */
  async credit(entry: {
    uid: string;
    kind: Exclude<CreditKind, "usage">;
    amountMicro: number;
    ref?: string;
    note?: string;
    now: number;
  }): Promise<CreditResult> {
    if (!Number.isInteger(entry.amountMicro) || entry.amountMicro === 0)
      throw new Error("A credit entry needs a whole, non-zero amount.");
    if (
      (entry.kind === "grant" || entry.kind === "purchase") &&
      entry.amountMicro < 0
    )
      throw new Error(`A ${entry.kind} adds credit.`);
    const id = this.newId();
    try {
      await this.db.batch([
        this.db
          .prepare(
            "INSERT OR IGNORE INTO credit_accounts (uid, updated_at) VALUES (?, ?)",
          )
          .bind(entry.uid, entry.now),
        this.db
          .prepare(
            "UPDATE credit_accounts SET balance_micro = balance_micro + ?, updated_at = ? WHERE uid = ?",
          )
          .bind(entry.amountMicro, entry.now, entry.uid),
        this.db
          .prepare(
            "INSERT INTO credit_entries (id, uid, kind, amount_micro, balance_after_micro, ref, note, created_at) VALUES (?, ?, ?, ?, (SELECT balance_micro FROM credit_accounts WHERE uid = ?), ?, ?, ?)",
          )
          .bind(
            id,
            entry.uid,
            entry.kind,
            entry.amountMicro,
            entry.uid,
            entry.ref ?? null,
            entry.note?.slice(0, 500) ?? null,
            entry.now,
          ),
      ]);
    } catch (error) {
      if (isUniqueViolation(error) && !isCheckViolation(error))
        return { ok: false, reason: "duplicate" };
      if (isCheckViolation(error)) return { ok: false, reason: "insufficient" };
      throw error;
    }
    return { ok: true, entry: (await this.entry(id))! };
  }

  /**
   * Take an account's unused paid credit off its balance and record a refund request (decision 13),
   * for a person to refund by hand. Only purchased credit is set aside (refundableMicro); granted
   * credit stays on the balance. Credit held by a request in progress stays. Null when there's
   * nothing to refund.
   */
  async requestRefund(request: {
    uid: string;
    reason: string;
    now: number;
  }): Promise<{ id: string; amountMicro: number } | null> {
    const cap = await this.refundableMicro(request.uid);
    if (cap <= 0) return null;
    const id = this.newId();
    // One transaction: the request, its ledger entry and the debit are all computed from the same
    // row, so a hold starting at the same moment can't leave the balance below what's reserved.
    const unused =
      "SELECT uid, MIN(balance_micro - reserved_micro, ?5) AS amount, balance_micro FROM credit_accounts WHERE uid = ?1 AND balance_micro > reserved_micro";
    const [made] = await this.db.batch([
      this.db
        .prepare(
          `INSERT INTO refund_requests (id, uid, amount_micro, reason, created_at) SELECT ?2, uid, amount, ?3, ?4 FROM (${unused})`,
        )
        .bind(request.uid, id, request.reason.slice(0, 300), request.now, cap),
      this.db
        .prepare(
          `INSERT INTO credit_entries (id, uid, kind, amount_micro, balance_after_micro, ref, note, created_at)
           SELECT ?2, uid, 'adjustment', -amount, balance_micro - amount, 'refund-request:' || ?3, 'Unused credit set aside to refund', ?4 FROM (${unused})
           WHERE EXISTS (SELECT 1 FROM refund_requests WHERE id = ?3)`,
        )
        .bind(request.uid, this.newId(), id, request.now, cap),
      this.db
        .prepare(
          "UPDATE credit_accounts SET balance_micro = balance_micro - (SELECT amount_micro FROM refund_requests WHERE id = ?3), updated_at = ?2 WHERE uid = ?1 AND EXISTS (SELECT 1 FROM refund_requests WHERE id = ?3)",
        )
        .bind(request.uid, request.now, id),
    ]);
    if (made?.meta.changes !== 1) return null;
    const row = await this.db
      .prepare(
        "SELECT amount_micro AS amountMicro FROM refund_requests WHERE id = ?",
      )
      .bind(id)
      .first<{ amountMicro: number }>();
    return row ? { id, amountMicro: row.amountMicro } : null;
  }

  /**
   * A refund for a person to check in Stripe: Stripe never said whether it was made, or made it and then
   * couldn't deliver it. The credit is already off the balance under the payment's own ref, so this changes no
   * balance. `closeRefundRequests` closes it when Stripe reports at least `closesAtCents` refunded on the payment;
   * null leaves it to a person, when no later refund could show that this one arrived.
   */
  async requestRefundCheck(check: {
    uid: string;
    paymentIntent: string;
    closesAtCents: number | null;
    /** Makes the same event one request. */
    key: string;
    amountMicro: number;
    reason: string;
    now: number;
  }) {
    await this.db
      .prepare(
        "INSERT OR IGNORE INTO refund_requests (id, uid, amount_micro, reason, created_at) VALUES (?, ?, ?, ?, ?)",
      )
      .bind(
        `${REFUND_CHECK_PREFIX}${check.paymentIntent}:${check.closesAtCents ?? "by-hand"}:${check.key}`,
        check.uid,
        check.amountMicro,
        check.reason.slice(0, 300),
        check.now,
      )
      .run();
  }

  /**
   * Close the refund requests that a card refund has settled, so nobody refunds them again by hand: checks on
   * this payment that `cents` refunded so far covers, and set-aside requests: all of them once no credit is still
   * set aside (setAsideMicro), else the one whose amount is what has been refunded. A part refund that matches none
   * leaves them open for a person. `leeway` is the credit in one cent, lost to rounding.
   */
  async closeRefundRequests(refund: {
    uid: string;
    paymentIntent: string;
    cents: number;
    /** Set-aside credit this very refund was matched to, 0 when it wasn't. */
    matched?: number;
    leeway: number;
    now: number;
  }) {
    const { results } = await this.db
      .prepare(
        "SELECT id, amount_micro AS amountMicro FROM refund_requests WHERE uid = ? AND status = 'open' ORDER BY created_at, rowid",
      )
      .bind(refund.uid)
      .all<{ id: string; amountMicro: number }>();
    if (!results.length) return;
    const checks = `${REFUND_CHECK_PREFIX}${refund.paymentIntent}:`;
    const settled = results
      .filter(
        ({ id }) =>
          id.startsWith(checks) &&
          Number(id.slice(checks.length).split(":")[0]) <= refund.cents,
      )
      .map(({ id }) => id);
    const setAside = results.filter(
      ({ id }) => !id.startsWith(REFUND_CHECK_PREFIX),
    );
    const waiting = await this.setAsideMicro(refund.uid, refund.now);
    const refunded =
      setAside.reduce((sum, r) => sum + r.amountMicro, 0) - waiting;
    // An earlier request closed by hand and paid back outside Stripe still counts in `waiting`, so what this
    // refund was matched to is looked at as well.
    const amounts = [refunded, refund.matched ?? 0].filter((n) => n > 0);
    const match = amounts
      .map((amount) =>
        setAside.find((r) => Math.abs(r.amountMicro - amount) <= refund.leeway),
      )
      .find(Boolean);
    if (waiting <= refund.leeway) settled.push(...setAside.map((r) => r.id));
    else if (match) settled.push(match.id);
    for (const id of settled)
      await this.db
        .prepare(
          "UPDATE refund_requests SET status = 'done', done_at = ? WHERE id = ? AND status = 'open'",
        )
        .bind(refund.now, id)
        .run();
  }

  /**
   * How much of an account's balance is purchased (paid) credit, under the rule "paid credit is
   * spent first" (decided 7 December). The ledger is replayed in the
   * order it was written (rowid; entries are never edited or deleted) into two pools:
   * - purchase adds to paid; grant and a positive adjustment add to granted (credit Practice Lab gave);
   * - usage, a negative adjustment (a refund request, a correction) and a refund take from paid
   *   first, then from granted;
   * - a positive refund (a cancelled automatic refund `…:undo`) puts paid credit back;
   * - a won dispute (`…:dispute-won`, an adjustment before 7 December) puts back what its `…:dispute`
   *   took, into the pools it came from; less what a refund had put back before it (`…:dispute-returned:…`), which
   *   counts as paid credit first.
   */
  async paidCreditMicro(uid: string): Promise<number> {
    const { results } = await this.db
      .prepare(
        "SELECT kind, amount_micro AS amountMicro, ref FROM credit_entries WHERE uid = ? ORDER BY rowid",
      )
      .bind(uid)
      .all<{ kind: CreditKind; amountMicro: number; ref: string | null }>();
    let paid = 0;
    let granted = 0;
    /** How much of what each dispute took was paid credit, by the ref its win has. */
    const disputedPaid = new Map<string, number>();
    for (const { kind, amountMicro, ref } of results ?? []) {
      if (amountMicro < 0) {
        const fromPaid = Math.min(paid, -amountMicro);
        paid -= fromPaid;
        granted = Math.max(0, granted - (-amountMicro - fromPaid));
        if (ref?.endsWith(":dispute")) disputedPaid.set(`${ref}-won`, fromPaid);
      } else if (ref?.endsWith(":dispute-won")) {
        const toPaid = Math.min(
          amountMicro,
          disputedPaid.get(ref) ?? amountMicro,
        );
        paid += toPaid;
        granted += amountMicro - toPaid;
      } else if (ref?.includes(":dispute-returned:")) {
        const won = `${ref.slice(0, ref.indexOf(":dispute-returned:"))}:dispute-won`;
        const toPaid = Math.min(amountMicro, disputedPaid.get(won) ?? 0);
        disputedPaid.set(won, (disputedPaid.get(won) ?? 0) - toPaid);
        paid += toPaid;
        granted += amountMicro - toPaid;
      } else if (kind === "purchase" || kind === "refund") {
        paid += amountMicro;
      } else {
        granted += amountMicro;
      }
    }
    return paid;
  }

  /**
   * Unused paid credit that may be refunded: the paid credit left, less what open requests have
   * reserved (a request in progress spends paid credit first too), and never more than is available.
   */
  async refundableMicro(uid: string): Promise<number> {
    const [paid, { reservedMicro, availableMicro }] = await Promise.all([
      this.paidCreditMicro(uid),
      this.balance(uid),
    ]);
    return Math.max(0, Math.min(availableMicro, paid - reservedMicro));
  }

  /** Hold credit for a paid request, or say there isn't enough available. */
  /** With `exclusive`, refused ("busy") while another non-relay hold of this account is open. */
  async hold(hold: {
    id: string;
    uid: string;
    amountMicro: number;
    now: number;
    exclusive?: boolean;
  }): Promise<HoldResult> {
    await this.expireStale(hold.now);
    // One transaction: the hold row is written only if the credit is available, and the
    // reservation only if that row was written, so neither can exist without the other.
    const [made] = await this.db.batch([
      this.db
        .prepare(
          `INSERT INTO credit_holds (id, uid, amount_micro, created_at) SELECT ?1, ?2, ?3, ?4
           WHERE EXISTS (SELECT 1 FROM credit_accounts WHERE uid = ?2 AND balance_micro - reserved_micro >= ?3)
             AND (?5 = 0 OR NOT EXISTS (SELECT 1 FROM credit_holds WHERE uid = ?2 AND settled_at IS NULL AND substr(id, 1, 5) NOT IN ('turn:', 'help:') AND substr(id, 1, 6) <> 'stems:' AND substr(id, 1, 8) <> 'picture:'))`,
        )
        .bind(
          hold.id,
          hold.uid,
          hold.amountMicro,
          hold.now,
          hold.exclusive ? 1 : 0,
        ),
      this.db
        .prepare(
          `UPDATE credit_accounts SET reserved_micro = reserved_micro + ?3, updated_at = ?4
           WHERE uid = ?2 AND balance_micro - reserved_micro >= ?3 AND EXISTS (SELECT 1 FROM credit_holds WHERE id = ?1 AND settled_at IS NULL)`,
        )
        .bind(hold.id, hold.uid, hold.amountMicro, hold.now),
    ]);
    if (made?.meta.changes === 1) return { ok: true };
    if (
      hold.exclusive &&
      (await this.db
        .prepare(
          "SELECT 1 AS yes FROM credit_holds WHERE uid = ? AND settled_at IS NULL AND substr(id, 1, 5) NOT IN ('turn:', 'help:') AND substr(id, 1, 6) <> 'stems:' AND substr(id, 1, 8) <> 'picture:'",
        )
        .bind(hold.uid)
        .first())
    ) {
      return { ok: false, reason: "busy" };
    }
    return { ok: false, reason: "insufficient" };
  }

  /**
   * End a hold. A successful request is charged its real cost, never more than was held; a failed
   * or expired one is charged nothing. Settling twice changes nothing.
   */
  /** `reason`: why a failed request failed upstream (status, OpenRouter's code and message), kept on the hold. */
  async settle(settle: {
    id: string;
    costMicro: number;
    upstreamMicro?: number;
    ok: boolean;
    now: number;
    outcome?: "ok" | "failed" | "expired";
    late?: boolean;
    reason?: string;
  }): Promise<{ chargedMicro: number } | null> {
    const hold = await this.db
      .prepare(
        "SELECT uid, amount_micro AS amountMicro FROM credit_holds WHERE id = ? AND settled_at IS NULL",
      )
      .bind(settle.id)
      .first<{ uid: string; amountMicro: number }>();
    if (!hold) return settle.late ? this.settleExpired(settle) : null;
    const charged = chargeable(settle)
      ? Math.max(0, Math.min(hold.amountMicro, Math.round(settle.costMicro)))
      : 0;
    const outcome = settle.outcome ?? (settle.ok ? "ok" : "failed");
    // One transaction: claim the hold (exactly once, even if two settles race), then release the
    // reservation and charge, only if this batch made the claim. A token marks this claim.
    const token = this.newId();
    const claimedHere =
      "EXISTS (SELECT 1 FROM credit_holds WHERE id = ?1 AND outcome = ?2)";
    const statements = [
      this.db
        .prepare(
          "UPDATE credit_holds SET settled_at = ?3, charged_micro = ?4, outcome = ?2, upstream_micro = ?5, failure_reason = ?6 WHERE id = ?1 AND settled_at IS NULL",
        )
        .bind(
          settle.id,
          `${outcome}:${token}`,
          settle.now,
          charged,
          settle.upstreamMicro ?? null,
          settle.ok ? null : (settle.reason?.slice(0, 300) ?? null),
        ),
      this.db
        .prepare(
          `UPDATE credit_accounts SET reserved_micro = MAX(0, reserved_micro - ?3), balance_micro = balance_micro - ?4, updated_at = ?5 WHERE uid = ?6 AND ${claimedHere}`,
        )
        .bind(
          settle.id,
          `${outcome}:${token}`,
          hold.amountMicro,
          charged,
          settle.now,
          hold.uid,
        ),
    ];
    if (charged > 0) {
      statements.push(
        this.db
          .prepare(
            `INSERT INTO credit_entries (id, uid, kind, amount_micro, balance_after_micro, ref, note, created_at)
             SELECT ?3, ?4, 'usage', ?5, (SELECT balance_micro FROM credit_accounts WHERE uid = ?4), ?1, NULL, ?6 WHERE ${claimedHere}`,
          )
          .bind(
            settle.id,
            `${outcome}:${token}`,
            this.newId(),
            hold.uid,
            -charged,
            settle.now,
          ),
      );
    }
    // The outcome loses its token once the charge is in.
    statements.push(
      this.db
        .prepare(
          "UPDATE credit_holds SET outcome = ?3 WHERE id = ?1 AND outcome = ?2",
        )
        .bind(settle.id, `${outcome}:${token}`, outcome),
    );
    const [claimed] = await this.db.batch(statements);
    if (claimed?.meta.changes !== 1) return null;
    return { chargedMicro: charged };
  }

  /**
   * Settle a hold that expired (released, uncharged) while its request was still running: record
   * what the request really did. A success is charged its cost, capped at the hold and at the credit
   * available now (the reservation is gone, and other holds' reservations stay untouched). An expired
   * hold is claimed once, so a hold is never charged twice (its usage entry's ref is the hold id too).
   * Null if the hold isn't an expired one, or another settle claimed it first.
   */
  private async settleExpired(settle: {
    id: string;
    costMicro: number;
    upstreamMicro?: number;
    ok: boolean;
    now: number;
    reason?: string;
  }): Promise<{ chargedMicro: number } | null> {
    const hold = await this.db
      .prepare(
        "SELECT uid, amount_micro AS amountMicro FROM credit_holds WHERE id = ? AND outcome = 'expired'",
      )
      .bind(settle.id)
      .first<{ uid: string; amountMicro: number }>();
    if (!hold) return null;
    const { availableMicro } = await this.balance(hold.uid);
    const charged = chargeable(settle)
      ? Math.max(
          0,
          Math.min(
            hold.amountMicro,
            Math.round(settle.costMicro),
            availableMicro,
          ),
        )
      : 0;
    const claim = `late:${this.newId()}`;
    const entryId = this.newId();
    const claimedHere =
      "EXISTS (SELECT 1 FROM credit_holds WHERE id = ?1 AND outcome = ?2)";
    const charge = "EXISTS (SELECT 1 FROM credit_entries WHERE id = ?3)";
    const statements = [
      this.db
        .prepare(
          "UPDATE credit_holds SET outcome = ?2, upstream_micro = COALESCE(?3, upstream_micro), failure_reason = COALESCE(?4, failure_reason) WHERE id = ?1 AND outcome = 'expired'",
        )
        .bind(
          settle.id,
          claim,
          settle.upstreamMicro ?? null,
          settle.ok ? null : (settle.reason?.slice(0, 300) ?? null),
        ),
    ];
    if (charged > 0) {
      statements.push(
        // Only if the credit is still there when the batch runs (checked against the same row).
        this.db
          .prepare(
            `INSERT INTO credit_entries (id, uid, kind, amount_micro, balance_after_micro, ref, note, created_at)
             SELECT ?3, ?4, 'usage', -?5, balance_micro - ?5, ?1, 'Charged after the request ran long', ?6 FROM credit_accounts
             WHERE uid = ?4 AND balance_micro - reserved_micro >= ?5 AND ${claimedHere}`,
          )
          .bind(settle.id, claim, entryId, hold.uid, charged, settle.now),
        this.db
          .prepare(
            `UPDATE credit_accounts SET balance_micro = balance_micro - ?5, updated_at = ?6 WHERE uid = ?4 AND ${charge}`,
          )
          .bind(settle.id, claim, entryId, hold.uid, charged, settle.now),
      );
    }
    statements.push(
      this.db
        .prepare(
          `UPDATE credit_holds SET outcome = ?4, charged_micro = CASE WHEN ${charge} THEN ?5 ELSE 0 END, settled_at = ?6 WHERE id = ?1 AND outcome = ?2`,
        )
        .bind(
          settle.id,
          claim,
          entryId,
          settle.ok ? "ok" : "failed",
          charged,
          settle.now,
        ),
    );
    try {
      const [claimed] = await this.db.batch(statements);
      if (claimed?.meta.changes !== 1) return null;
    } catch (error) {
      if (isUniqueViolation(error) || isCheckViolation(error)) return null;
      throw error;
    }
    return { chargedMicro: (await this.entry(entryId)) ? charged : 0 };
  }

  /**
   * Hold credit for an hour of TURN relay (security audit, task 32). One transaction checks the
   * account's daily hours, the service-wide daily hours, the idempotency key and the credit, and
   * writes the hold and its reservation, so two requests at once can't both pass a check meant for
   * one. Relay holds that failed or expired (no credential was delivered, nothing was charged) don't
   * count toward either limit.
   */
  async holdRelay(hold: {
    id: string;
    uid: string;
    amountMicro: number;
    now: number;
    requestKey?: string;
    accountLimit: number;
    serviceLimit: number;
  }): Promise<RelayHoldResult> {
    if (!hold.id.startsWith(RELAY_PREFIX))
      throw new Error(`A relay hold's id starts with "${RELAY_PREFIX}".`);
    await this.expireStale(hold.now);
    const since = hold.now - RELAY_WINDOW_MS;
    const key = hold.requestKey ?? null;
    const [made] = await this.db.batch([
      this.db
        .prepare(
          `INSERT INTO credit_holds (id, uid, amount_micro, created_at) SELECT ?1, ?2, ?3, ?4
           WHERE EXISTS (SELECT 1 FROM credit_accounts WHERE uid = ?2 AND balance_micro - reserved_micro >= ?3)
             AND (SELECT COUNT(*) FROM credit_holds WHERE uid = ?2 AND ${relayCounted("?5")}) < ?6
             AND (SELECT COUNT(*) FROM credit_holds WHERE ${relayCounted("?5")}) < ?7
             AND (?8 IS NULL OR NOT EXISTS (
               SELECT 1 FROM turn_requests t JOIN credit_holds h ON h.id = t.hold_id
               WHERE t.uid = ?2 AND t.request_key = ?8 AND (h.outcome IS NULL OR substr(h.outcome, 1, 2) = 'ok')))`,
        )
        .bind(
          hold.id,
          hold.uid,
          hold.amountMicro,
          hold.now,
          since,
          hold.accountLimit,
          hold.serviceLimit,
          key,
        ),
      this.db
        .prepare(
          `UPDATE credit_accounts SET reserved_micro = reserved_micro + ?3, updated_at = ?4
           WHERE uid = ?2 AND balance_micro - reserved_micro >= ?3 AND EXISTS (SELECT 1 FROM credit_holds WHERE id = ?1 AND settled_at IS NULL)`,
        )
        .bind(hold.id, hold.uid, hold.amountMicro, hold.now),
      // The key now points at this hold (a retry after a failed attempt moves it here).
      this.db
        .prepare(
          `INSERT INTO turn_requests (uid, request_key, hold_id, created_at) SELECT ?2, ?3, ?1, ?4
           WHERE ?3 IS NOT NULL AND EXISTS (SELECT 1 FROM credit_holds WHERE id = ?1)
           ON CONFLICT (uid, request_key) DO UPDATE SET hold_id = excluded.hold_id, created_at = excluded.created_at`,
        )
        .bind(hold.id, hold.uid, key, hold.now),
      // Keys are only needed while a retry is likely.
      this.db
        .prepare("DELETE FROM turn_requests WHERE created_at < ?")
        .bind(hold.now - 2 * RELAY_WINDOW_MS),
    ]);
    if (made?.meta.changes === 1) return { ok: true };
    // Why not (read after the fact, so only the message can be out of date).
    if (key) {
      const earlier = await this.relayRequest(hold.uid, key);
      if (
        earlier &&
        (earlier.outcome === null || earlier.outcome.startsWith("ok"))
      )
        return { ok: false, reason: "duplicate" };
    }
    const count = async (sql: string, ...values: unknown[]) =>
      (
        await this.db
          .prepare(sql)
          .bind(...values)
          .first<{ n: number }>()
      )?.n ?? 0;
    if (
      (await count(
        `SELECT COUNT(*) AS n FROM credit_holds WHERE ${relayCounted("?1")}`,
        since,
      )) >= hold.serviceLimit
    )
      return { ok: false, reason: "service_limit" };
    if (
      (await count(
        `SELECT COUNT(*) AS n FROM credit_holds WHERE uid = ?2 AND ${relayCounted("?1")}`,
        since,
        hold.uid,
      )) >= hold.accountLimit
    )
      return { ok: false, reason: "account_limit" };
    return { ok: false, reason: "insufficient" };
  }

  /** The relay hold an account's idempotency key points at, and how it ended (null while it's open). */
  async relayRequest(
    uid: string,
    requestKey: string,
  ): Promise<{
    holdId: string;
    createdAt: number;
    outcome: string | null;
    chargedMicro: number | null;
  } | null> {
    return this.db
      .prepare(
        `SELECT h.id AS holdId, h.created_at AS createdAt, h.outcome AS outcome, h.charged_micro AS chargedMicro
         FROM turn_requests t JOIN credit_holds h ON h.id = t.hold_id WHERE t.uid = ? AND t.request_key = ?`,
      )
      .bind(uid, requestKey)
      .first<{
        holdId: string;
        createdAt: number;
        outcome: string | null;
        chargedMicro: number | null;
      }>();
  }

  /**
   * How many of this person's paid build holds made since `since` ended without a charge and without
   * a result: cancelled, failed or expired. Open holds, successes and charged holds don't count, nor
   * do pauses for credits (`credits_short`) and OpenRouter money refusals (`spending_limit: …`). While
   * a hold is being settled its outcome carries a token, so outcomes are compared by prefix. One D1
   * read on the (uid, created_at) index.
   */
  async unchargedToday(uid: string, since: number): Promise<number> {
    const row = await this.db
      .prepare(
        `SELECT COUNT(*) AS n FROM credit_holds
         WHERE uid = ? AND created_at >= ? AND settled_at IS NOT NULL
           AND substr(id, 1, 5) NOT IN ('turn:', 'help:') AND substr(id, 1, 6) <> 'stems:' AND substr(id, 1, 8) <> 'picture:'
           AND (outcome IS NULL OR substr(outcome, 1, 2) <> 'ok')
           AND COALESCE(charged_micro, 0) = 0
           AND (failure_reason IS NULL
                OR (failure_reason NOT IN ('credits_short', 'interrupted')
                    AND substr(failure_reason, 1, 15) <> 'spending_limit:'))`,
      )
      .bind(uid, since)
      .first<{ n: number }>();
    return row?.n ?? 0;
  }

  /** How a hold ended ("ok", "failed", "expired"), "open" while it runs, or null when there is none. */
  async holdState(id: string): Promise<string | null> {
    const row = await this.db
      .prepare(
        "SELECT settled_at AS settledAt, outcome FROM credit_holds WHERE id = ?",
      )
      .bind(id)
      .first<{ settledAt: number | null; outcome: string | null }>();
    if (!row) return null;
    return row.settledAt === null ? "open" : (row.outcome ?? "").split(":")[0]!;
  }

  /** How many of this person's holds with ids starting `prefix` were made since `since`. */
  async countHolds(
    uid: string,
    prefix: string,
    since: number,
  ): Promise<number> {
    const row = await this.db
      .prepare(
        "SELECT COUNT(*) AS n FROM credit_holds WHERE uid = ? AND substr(id, 1, ?) = ? AND created_at >= ?",
      )
      .bind(uid, prefix.length, prefix, since)
      .first<{ n: number }>();
    return row?.n ?? 0;
  }

  /** Ask all of an account's running paid requests to stop, as Cancel does for one (FreeStore.cancelRunResult). */
  async stopPaidRuns(uid: string) {
    await this.db
      .prepare(
        "UPDATE run_results SET cancel = 1 WHERE uid = ? AND paid = 1 AND status = 'running'",
      )
      .bind(uid)
      .run();
  }

  /** Release holds whose requests never settled, without charging. */
  async expireStale(now: number) {
    for (;;) {
      const stale = await this.db
        .prepare(
          "SELECT id FROM credit_holds WHERE settled_at IS NULL AND created_at < ? LIMIT 1",
        )
        .bind(now - HOLD_TIMEOUT_MS)
        .first<{ id: string }>();
      if (!stale) return;
      await this.settle({
        id: stale.id,
        costMicro: 0,
        ok: false,
        now,
        outcome: "expired",
      });
    }
  }

  /** The purchase recorded for an external payment (its Stripe payment intent), for refunds. */
  async purchase(ref: string): Promise<CreditEntry | null> {
    return this.db
      .prepare(
        "SELECT id, uid, kind, amount_micro AS amountMicro, balance_after_micro AS balanceAfterMicro, ref, note, created_at AS createdAt FROM credit_entries WHERE kind = 'purchase' AND ref = ?",
      )
      .bind(ref)
      .first<CreditEntry>();
  }

  /** A refund entry by its ref (e.g. what a dispute took back). */
  async refundEntry(ref: string): Promise<CreditEntry | null> {
    return this.db
      .prepare(
        "SELECT id, uid, kind, amount_micro AS amountMicro, balance_after_micro AS balanceAfterMicro, ref, note, created_at AS createdAt FROM credit_entries WHERE kind = 'refund' AND ref = ?",
      )
      .bind(ref)
      .first<CreditEntry>();
  }

  /** An account's purchases, newest first (each one's `ref` is its Stripe payment). */
  async purchases(uid: string): Promise<CreditEntry[]> {
    const { results } = await this.db
      .prepare(
        "SELECT id, uid, kind, amount_micro AS amountMicro, balance_after_micro AS balanceAfterMicro, ref, note, created_at AS createdAt FROM credit_entries WHERE kind = 'purchase' AND uid = ? ORDER BY created_at DESC, rowid DESC",
      )
      .bind(uid)
      .all<CreditEntry>();
    return results ?? [];
  }

  /**
   * Credit a refund request took off the balance (`refund-request:<id>`) that no card refund has
   * accounted for yet: the request's adjustments, less what `charge.refunded` has since put back to
   * take under the payment's own ref (`refund-request:matched:…`). Never below zero, and never more than the
   * requests still open or closed in the last few days: one closed by hand and paid back outside Stripe has no
   * card refund coming, while one refunded there can be told late (Stripe tries for about three days).
   */
  async setAsideMicro(uid: string, now: number): Promise<number> {
    const row = await this.db
      .prepare(
        `SELECT MIN(
           (SELECT COALESCE(SUM(-amount_micro), 0) FROM credit_entries WHERE uid = ?1 AND ref LIKE 'refund-request:%'),
           (SELECT COALESCE(SUM(-e.amount_micro), 0) FROM refund_requests r
              JOIN credit_entries e ON e.uid = ?1 AND e.ref = 'refund-request:' || r.id
             WHERE r.uid = ?1 AND (r.status = 'open' OR r.done_at >= ?2))
         ) AS total`,
      )
      .bind(uid, now - STRIPE_RETRY_MS)
      .first<{ total: number }>();
    return Math.max(0, row?.total ?? 0);
  }

  /**
   * Credit already taken back for a payment: refund entries whose ref starts with "<payment>:", net
   * of the positive ones that put credit back (`…:undo`, `…:dispute-won`). A won dispute recorded
   * before 7 December was an adjustment, so that one is counted too.
   */
  async refundedFor(paymentRef: string): Promise<number> {
    const row = await this.db
      .prepare(
        "SELECT COALESCE(SUM(-amount_micro), 0) AS total FROM credit_entries WHERE ref LIKE ?1 ESCAPE '\\' AND (kind = 'refund' OR (kind = 'adjustment' AND ref = ?2))",
      )
      .bind(
        `${paymentRef.replace(/[\\%_]/g, (m) => `\\${m}`)}:%`,
        `${paymentRef}:dispute-won`,
      )
      .first<{ total: number }>();
    return row?.total ?? 0;
  }

  /**
   * What a payment's dispute still has of the account's credit: what it took, less what refunds of the same payment
   * put back to take themselves (`…:dispute-returned:…`), and nothing once it was given back (`…:dispute-won`).
   */
  async disputeHeldMicro(paymentRef: string): Promise<number> {
    const row = await this.db
      .prepare(
        "SELECT COALESCE(SUM(-amount_micro), 0) AS total FROM credit_entries WHERE ref IN (?1, ?2) OR ref LIKE ?3 ESCAPE '\\'",
      )
      .bind(
        `${paymentRef}:dispute`,
        `${paymentRef}:dispute-won`,
        `${paymentRef.replace(/[\\%_]/g, (m) => `\\${m}`)}:dispute-returned:%`,
      )
      .first<{ total: number }>();
    return Math.max(0, row?.total ?? 0);
  }

  async entry(id: string): Promise<CreditEntry | null> {
    return this.db
      .prepare(
        "SELECT id, uid, kind, amount_micro AS amountMicro, balance_after_micro AS balanceAfterMicro, ref, note, created_at AS createdAt FROM credit_entries WHERE id = ?",
      )
      .bind(id)
      .first<CreditEntry>();
  }

  /** The account's ledger, newest first. */
  /** Newest first. A tool's picture is part of its build (picture.ts), so the two are one entry, at their total. */
  async history(uid: string, limit = 50): Promise<CreditEntry[]> {
    const statement = this.db
      .prepare(
        `SELECT e.id, e.uid, e.kind, e.amount_micro + COALESCE(p.amount_micro, 0) AS amountMicro,
                e.balance_after_micro + COALESCE(p.amount_micro, 0) AS balanceAfterMicro, e.ref, e.note, e.created_at AS createdAt
           FROM credit_entries e
           LEFT JOIN credit_entries p ON p.uid = e.uid AND p.kind = 'usage' AND e.kind = 'usage' AND p.ref = 'picture:' || e.ref
          WHERE e.uid = ? AND substr(COALESCE(e.ref, ''), 1, 8) <> 'picture:'
          ORDER BY e.created_at DESC, e.rowid DESC LIMIT ?`,
      )
      .bind(uid, limit);
    return (await statement.all<CreditEntry>()).results;
  }

  /**
   * Totals for everyone's holds with ids starting `prefix` since `since` (the admin page's Page help
   * line): how many, how many people, how many were answered, and what they were charged. No uids.
   */
  async prefixTotals(
    prefix: string,
    since: number,
  ): Promise<{
    count: number;
    people: number;
    answered: number;
    chargedMicro: number;
  }> {
    const row = await this.db
      .prepare(
        `SELECT COUNT(*) AS count, COUNT(DISTINCT uid) AS people, COALESCE(SUM(outcome = 'ok'), 0) AS answered, COALESCE(SUM(charged_micro), 0) AS chargedMicro
           FROM credit_holds WHERE substr(id, 1, ?1) = ?2 AND created_at >= ?3`,
      )
      .bind(prefix.length, prefix, since)
      .first<{
        count: number;
        people: number;
        answered: number;
        chargedMicro: number;
      }>();
    return row ?? { count: 0, people: 0, answered: 0, chargedMicro: 0 };
  }
}
