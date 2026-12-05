/**
 * Free-build accounting in Cloudflare D1 (SQLite). Every check-and-change is one conditional UPDATE,
 * so two requests can't both take the last free build or the last of the budget.
 */

/** The part of Cloudflare's D1 API this uses (tests run it on node:sqlite). */
export interface D1Result {
  meta: { changes: number };
}
export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<D1Result>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
}
export interface D1Database {
  prepare(sql: string): D1PreparedStatement;
  batch(statements: D1PreparedStatement[]): Promise<D1Result[]>;
}

/** A tool build, a fix for a build's errors, or another AI request (lesson notes, the planner). */
export type RunKind = "build" | "repair" | "assist";

export interface Limits {
  /** Free builds per user. */
  builds: number;
  /** Repairs ("fix the error") allowed per build used. */
  repairsPerBuild: number;
  /** Free requests for everything else (lesson notes, the planner). */
  assists: number;
  /** Runs that may end without a result (failed or cancelled) before free AI stops for the account. */
  failures: number;
}

export interface UserUsage {
  builds: number;
  repairs: number;
  assists: number;
  failures: number;
}

export interface BudgetUsage {
  spentMicro: number;
  reservedMicro: number;
}

export type BeginResult = { ok: true } | { ok: false; reason: "used_up" | "busy" | "budget" | "failing" };

/** How long a run may hold its user's slot and its budget reservation before it's presumed dead. */
export const RUN_TIMEOUT_MS = 15 * 60_000;

export class FreeStore {
  constructor(private readonly db: D1Database) {}

  /**
   * Lifetime counts for this account. They are not tied to a budget period: a new month does not
   * give the free allowance back.
   */
  async usage(uid: string): Promise<UserUsage> {
    const row = await this.db.prepare("SELECT builds, repairs, assists, failures FROM free_users WHERE uid = ?").bind(uid).first<UserUsage>();
    return row ?? { builds: 0, repairs: 0, assists: 0, failures: 0 };
  }

  /** The model of this user's run that made the tool with this fingerprint, or null if none did. */
  async madeBy(uid: string, outputHash: string): Promise<string | null> {
    const row = await this.db
      .prepare("SELECT model FROM free_runs WHERE uid = ? AND output_hash = ? AND ok = 1 ORDER BY started_at DESC LIMIT 1")
      .bind(uid, outputHash)
      .first<{ model: string | null }>();
    return row?.model ?? null;
  }

  async budget(period: string): Promise<BudgetUsage> {
    const row = await this.db
      .prepare("SELECT spent_micro AS spentMicro, reserved_micro AS reservedMicro FROM free_budget WHERE period = ?")
      .bind(period)
      .first<BudgetUsage>();
    return row ?? { spentMicro: 0, reservedMicro: 0 };
  }

  /** Add the cost of a small request that isn't one of the user's runs (the publish-time check) to the budget. */
  async charge(period: string, costMicro: number): Promise<void> {
    await this.db.prepare("INSERT OR IGNORE INTO free_budget (period) VALUES (?)").bind(period).run();
    await this.db.prepare("UPDATE free_budget SET spent_micro = spent_micro + ? WHERE period = ?").bind(Math.max(0, Math.round(costMicro)), period).run();
  }

  /** Whether any budget is left this period (before a small request that's charged afterwards). */
  async hasBudget(period: string, capMicro: number): Promise<boolean> {
    const { spentMicro, reservedMicro } = await this.budget(period);
    return spentMicro + reservedMicro < capMicro;
  }

  /**
   * Take the user's slot and reserve budget for one run, or say why not.
   * With `replace`, take the slot even when another of this user's runs still holds it. That run
   * keeps its row until it finishes; it no longer owns the slot, so its finish won't clear the new one.
   */
  async begin(run: { id: string; uid: string; kind: RunKind; period: string; capMicro: number; reserveMicro: number; limits: Limits; now: number; replace?: boolean }): Promise<BeginResult> {
    await this.reclaimStale(run.now);
    await this.db.prepare("INSERT OR IGNORE INTO free_users (uid, created_at) VALUES (?, ?)").bind(run.uid, run.now).run();
    const allowed = { build: "builds < ?", repair: "repairs < builds * ?", assist: "assists < ?" }[run.kind];
    const limit = { build: run.limits.builds, repair: run.limits.repairsPerBuild, assist: run.limits.assists }[run.kind];
    const took = await this.db
      .prepare(`UPDATE free_users SET busy_until = ?, busy_run = ? WHERE uid = ? AND (? = 1 OR busy_until < ?) AND failures < ? AND ${allowed}`)
      .bind(run.now + RUN_TIMEOUT_MS, run.id, run.uid, run.replace ? 1 : 0, run.now, run.limits.failures, limit)
      .run();
    if (took.meta.changes !== 1) {
      const row = (await this.db.prepare("SELECT builds, repairs, assists, failures FROM free_users WHERE uid = ?").bind(run.uid).first<UserUsage>())!;
      if (row.failures >= run.limits.failures) return { ok: false, reason: "failing" };
      const usedUp = {
        build: row.builds >= run.limits.builds,
        repair: row.repairs >= row.builds * run.limits.repairsPerBuild,
        assist: row.assists >= run.limits.assists,
      }[run.kind];
      return { ok: false, reason: usedUp ? "used_up" : "busy" };
    }

    // One transaction: the run record is written only if the budget allows it, and the budget is
    // reserved only if that record was written, so neither can exist without the other.
    const [, made] = await this.db.batch([
      this.db.prepare("INSERT OR IGNORE INTO free_budget (period) VALUES (?)").bind(run.period),
      this.db
        .prepare(
          `INSERT INTO free_runs (id, uid, period, kind, reserved_micro, started_at) SELECT ?1, ?2, ?3, ?4, ?5, ?6
           WHERE EXISTS (SELECT 1 FROM free_budget WHERE period = ?3 AND spent_micro + reserved_micro + ?5 <= ?7)`,
        )
        .bind(run.id, run.uid, run.period, run.kind, run.reserveMicro, run.now, run.capMicro),
      this.db
        .prepare("UPDATE free_budget SET reserved_micro = reserved_micro + ?1 WHERE period = ?2 AND EXISTS (SELECT 1 FROM free_runs WHERE id = ?3 AND finished_at IS NULL)")
        .bind(run.reserveMicro, run.period, run.id),
    ]);
    if (made?.meta.changes !== 1) {
      // Only drop the slot if this run still holds it. A newer request may have taken it already.
      await this.db.prepare("UPDATE free_users SET busy_until = 0, busy_run = NULL WHERE uid = ? AND busy_run = ?").bind(run.uid, run.id).run();
      return { ok: false, reason: "budget" };
    }
    return { ok: true };
  }

  /** Whether this run still holds the user's slot. A newer request can take it. */
  async owns(uid: string, runId: string): Promise<boolean> {
    const row = await this.db.prepare("SELECT busy_run AS busyRun FROM free_users WHERE uid = ?").bind(uid).first<{ busyRun: string | null }>();
    return row?.busyRun === runId;
  }

  /** Settle a run: charge what it cost, free the reservation and the user's slot, and count it if it worked. */
  async finish(run: { id: string; uid: string; kind: RunKind; period: string; reserveMicro: number; costMicro: number; ok: boolean; title?: string; error?: string; model?: string; outputHash?: string; now: number; releaseUser?: boolean }) {
    const counter = ({ build: "builds", repair: "repairs", assist: "assists" } as const)[run.kind];
    // One transaction: claim the run (only while it's open) with a token, then charge the budget and
    // count the run only if this call made the claim. A late finish and the reclaimer can't both count it.
    const token = crypto.randomUUID();
    const claimedHere = "EXISTS (SELECT 1 FROM free_runs WHERE id = ? AND settle_token = ?)";
    await this.db.batch([
      this.db
        .prepare("UPDATE free_runs SET finished_at = ?, ok = ?, cost_micro = ?, title = ?, error = ?, model = COALESCE(?, model), output_hash = ?, settle_token = ? WHERE id = ? AND finished_at IS NULL")
        .bind(run.now, run.ok ? 1 : 0, run.costMicro, run.title ?? null, run.error?.slice(0, 500) ?? null, run.model ?? null, run.outputHash ?? null, token, run.id),
      this.db
        .prepare(`UPDATE free_budget SET reserved_micro = MAX(0, reserved_micro - ?), spent_micro = spent_micro + ? WHERE period = ? AND ${claimedHere}`)
        .bind(run.reserveMicro, run.costMicro, run.period, run.id, token),
      this.db
        .prepare(
          `UPDATE free_users SET
             busy_until = CASE WHEN ? = 0 THEN busy_until WHEN busy_run IS NULL OR busy_run = ? THEN 0 ELSE busy_until END,
             busy_run = CASE WHEN ? = 0 THEN busy_run WHEN busy_run = ? THEN NULL ELSE busy_run END,
             ${counter} = ${counter} + ?, failures = failures + ?
           WHERE uid = ? AND ${claimedHere}`,
        )
        .bind(run.releaseUser === false ? 0 : 1, run.id, run.releaseUser === false ? 0 : 1, run.id, run.ok ? 1 : 0, run.ok ? 0 : 1, run.uid, run.id, token),
    ]);
  }

  /** Runs that never settled (the Worker was stopped): charge their whole reservation and close them. */
  async reclaimStale(now: number) {
    for (;;) {
      const stale = await this.db
        .prepare("SELECT id, uid, kind, period, reserved_micro AS reserveMicro FROM free_runs WHERE finished_at IS NULL AND started_at < ? LIMIT 1")
        .bind(now - RUN_TIMEOUT_MS)
        .first<{ id: string; uid: string; kind: RunKind; period: string; reserveMicro: number }>();
      if (!stale) return;
      // The user's slot expired on its own and may belong to a newer run by now, so leave it.
      await this.finish({ ...stale, costMicro: stale.reserveMicro, ok: false, error: "Timed out", now, releaseUser: false });
    }
  }
}
