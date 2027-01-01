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

export type BeginResult =
  | { ok: true }
  | { ok: false; reason: "used_up" | "busy" | "budget" | "failing" };

/**
 * How long a run may hold its user's slot and its budget reservation before it's presumed dead.
 * Runs are stopped well before this (RUN_DEADLINE_MS in app.ts); one that still finishes after being
 * reclaimed is corrected by finishLate.
 */
export const RUN_TIMEOUT_MS = 15 * 60_000;

/** How long a request's result is kept for the app to collect after its stream broke. */
export const RUN_RESULT_KEEP_MS = 24 * 60 * 60_000;

/** How long a finished build that no app has saved yet waits for one (builds with `keep`). */
export const WAITING_BUILD_KEEP_MS = 30 * RUN_RESULT_KEEP_MS;

/** The error code of a run whose host stopped before it ended (build-host.ts). */
export const INTERRUPTED = "interrupted";

/** A build kept for whichever app opens next, as stored (`keep` is JSON: BuildKeep and the mode). */
export interface WaitingBuildRow {
  runId: string;
  status: "running" | "done" | "failed";
  startedAt: number;
  error: string | null;
  errorCode: string | null;
  paid: number;
  keep: string;
}

/**
 * Builds an app still has to hear about: kept, not seen, and not stopped by the person. A failure is told
 * for a day (its draft is kept as long), a tool waits WAITING_BUILD_KEEP_MS. Binds: uid, now.
 */
const WAITING = `uid = ?1 AND keep IS NOT NULL AND seen_at IS NULL
  AND started_at > ?2 - (CASE WHEN status = 'failed' THEN ${RUN_RESULT_KEEP_MS} ELSE ${WAITING_BUILD_KEEP_MS} END)
  AND COALESCE(error_code, '') NOT IN ('cancelled', 'replaced')`;

/** Results nobody needs: a day old, or WAITING_BUILD_KEEP_MS for a tool no app has yet. Binds: uid, a day ago, that long ago. */
const OVER =
  "started_at < ?2 AND (keep IS NULL OR seen_at IS NOT NULL OR status = 'failed' OR started_at < ?3)";

export interface RunResultRow {
  /** When an app saved it (builds with `keep`). */
  seenAt?: number | null;
  status: "running" | "done" | "failed";
  startedAt: number;
  finishedAt: number | null;
  result: string | null;
  error: string | null;
  errorCode: string | null;
  paid: number;
  chargedMicro: number | null;
  cancel: number;
  /** 1 for a build that runs in a Durable Object of its own (build-host.ts). */
  kept: number;
}

/** Cancels kept for runs that haven't started yet, per account (each is one small row for a day). */
const EARLY_CANCELS = 50;

/** The settle token prefix of a run the reclaimer closed (a late finish may still correct it). */
const RECLAIMED = "reclaimed:";

export class FreeStore {
  constructor(private readonly db: D1Database) {}

  /**
   * Lifetime counts for this account. They are not tied to a budget period: a new month does not
   * give the free allowance back.
   */
  async usage(uid: string): Promise<UserUsage> {
    const row = await this.db
      .prepare(
        "SELECT builds, repairs, assists, failures FROM free_users WHERE uid = ?",
      )
      .bind(uid)
      .first<UserUsage>();
    return row ?? { builds: 0, repairs: 0, assists: 0, failures: 0 };
  }

  /** The model of this user's run that made the tool with this fingerprint, or null if none did. */
  async madeBy(uid: string, outputHash: string): Promise<string | null> {
    const row = await this.db
      .prepare(
        "SELECT model FROM free_runs WHERE uid = ? AND output_hash = ? AND ok = 1 ORDER BY started_at DESC LIMIT 1",
      )
      .bind(uid, outputHash)
      .first<{ model: string | null }>();
    return row?.model ?? null;
  }

  async budget(period: string): Promise<BudgetUsage> {
    const row = await this.db
      .prepare(
        "SELECT spent_micro AS spentMicro, reserved_micro AS reservedMicro FROM free_budget WHERE period = ?",
      )
      .bind(period)
      .first<BudgetUsage>();
    return row ?? { spentMicro: 0, reservedMicro: 0 };
  }

  /** Add the cost of a small request that isn't one of the user's runs (the publish-time check) to the budget. */
  async charge(period: string, costMicro: number): Promise<void> {
    await this.db
      .prepare("INSERT OR IGNORE INTO free_budget (period) VALUES (?)")
      .bind(period)
      .run();
    await this.db
      .prepare(
        "UPDATE free_budget SET spent_micro = spent_micro + ? WHERE period = ?",
      )
      .bind(Math.max(0, Math.round(costMicro)), period)
      .run();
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
  async begin(run: {
    id: string;
    uid: string;
    kind: RunKind;
    period: string;
    capMicro: number;
    reserveMicro: number;
    limits: Limits;
    now: number;
    replace?: boolean;
  }): Promise<BeginResult> {
    await this.reclaimStale(run.now);
    await this.db
      .prepare(
        "INSERT OR IGNORE INTO free_users (uid, created_at) VALUES (?, ?)",
      )
      .bind(run.uid, run.now)
      .run();
    const allowed = {
      build: "builds < ?",
      repair: "repairs < builds * ?",
      assist: "assists < ?",
    }[run.kind];
    const limit = {
      build: run.limits.builds,
      repair: run.limits.repairsPerBuild,
      assist: run.limits.assists,
    }[run.kind];
    const took = await this.db
      .prepare(
        `UPDATE free_users SET busy_until = ?, busy_run = ? WHERE uid = ? AND (? = 1 OR busy_until < ?) AND failures < ? AND ${allowed}`,
      )
      .bind(
        run.now + RUN_TIMEOUT_MS,
        run.id,
        run.uid,
        run.replace ? 1 : 0,
        run.now,
        run.limits.failures,
        limit,
      )
      .run();
    if (took.meta.changes !== 1) {
      const row = (await this.db
        .prepare(
          "SELECT builds, repairs, assists, failures FROM free_users WHERE uid = ?",
        )
        .bind(run.uid)
        .first<UserUsage>())!;
      if (row.failures >= run.limits.failures)
        return { ok: false, reason: "failing" };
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
      this.db
        .prepare("INSERT OR IGNORE INTO free_budget (period) VALUES (?)")
        .bind(run.period),
      this.db
        .prepare(
          `INSERT INTO free_runs (id, uid, period, kind, reserved_micro, started_at) SELECT ?1, ?2, ?3, ?4, ?5, ?6
           WHERE EXISTS (SELECT 1 FROM free_budget WHERE period = ?3 AND spent_micro + reserved_micro + ?5 <= ?7)`,
        )
        .bind(
          run.id,
          run.uid,
          run.period,
          run.kind,
          run.reserveMicro,
          run.now,
          run.capMicro,
        ),
      this.db
        .prepare(
          "UPDATE free_budget SET reserved_micro = reserved_micro + ?1 WHERE period = ?2 AND EXISTS (SELECT 1 FROM free_runs WHERE id = ?3 AND finished_at IS NULL)",
        )
        .bind(run.reserveMicro, run.period, run.id),
    ]);
    if (made?.meta.changes !== 1) {
      // Only drop the slot if this run still holds it. A newer request may have taken it already.
      await this.db
        .prepare(
          "UPDATE free_users SET busy_until = 0, busy_run = NULL WHERE uid = ? AND busy_run = ?",
        )
        .bind(run.uid, run.id)
        .run();
      return { ok: false, reason: "budget" };
    }
    return { ok: true };
  }

  /** Every account's results past their day (the daily cron), except a built tool still waiting for an app. */
  async sweepRunResults(now: number) {
    await this.db
      .prepare(`DELETE FROM run_results WHERE uid <> ?1 AND ${OVER}`)
      .bind("", now - RUN_RESULT_KEEP_MS, now - WAITING_BUILD_KEEP_MS)
      .run();
  }

  /**
   * The account is being deleted: what the AI made for it goes at once. One still running keeps its row, which is
   * how it is told to stop; it goes when the app asks again, or with the daily sweep: its tool waits for nobody.
   */
  async forgetRunResults(uid: string) {
    await this.db.batch([
      this.db
        .prepare(
          "DELETE FROM run_results WHERE uid = ? AND status <> 'running'",
        )
        .bind(uid),
      this.db
        .prepare("UPDATE run_results SET keep = NULL WHERE uid = ?")
        .bind(uid),
    ]);
  }

  /**
   * Run results (migration 0015): what happened to a request, by the run id the app sent, so a result
   * survives the browser's stream breaking. Older than RUN_RESULT_KEEP_MS, they're removed: here for the
   * account that asks again, and every day for everyone (`sweepRunResults`). A cancel
   * that came first (cancelRunResult) stays, so the run stops at its first check.
   */
  async startRunResult(
    uid: string,
    runId: string,
    paid: boolean,
    now: number,
    /** How the app saves it (JSON), for a build that may outlive its page: it then waits for an app. */
    keep?: string,
  ) {
    await this.db.batch([
      this.db
        .prepare(`DELETE FROM run_results WHERE uid = ?1 AND ${OVER}`)
        .bind(uid, now - RUN_RESULT_KEEP_MS, now - WAITING_BUILD_KEEP_MS),
      this.db
        .prepare(
          `INSERT INTO run_results (uid, run_id, status, started_at, paid, keep) VALUES (?, ?, 'running', ?, ?, ?)
           ON CONFLICT (uid, run_id) DO UPDATE SET
             keep = excluded.keep, seen_at = NULL,
             cancel = CASE WHEN status = 'running' THEN cancel ELSE 0 END,
             status = 'running', started_at = excluded.started_at, paid = excluded.paid,
             finished_at = NULL, result = NULL, error = NULL, error_code = NULL, charged_micro = NULL`,
        )
        .bind(uid, runId, now, paid ? 1 : 0, keep ?? null),
    ]);
  }

  /** This account's builds that wait for an app, oldest first (GET /free/builds). */
  async waitingBuilds(uid: string, now: number): Promise<WaitingBuildRow[]> {
    const { results } = await this.db
      .prepare(
        `SELECT run_id AS runId, status, started_at AS startedAt, error, error_code AS errorCode, paid, keep
         FROM run_results WHERE ${WAITING} ORDER BY started_at LIMIT 20`,
      )
      .bind(uid, now)
      .all<WaitingBuildRow>();
    return results;
  }

  async countWaitingBuilds(uid: string, now: number): Promise<number> {
    const row = await this.db
      .prepare(`SELECT COUNT(*) AS n FROM run_results WHERE ${WAITING}`)
      .bind(uid, now)
      .first<{ n: number }>();
    return row?.n ?? 0;
  }

  /** An app has this ended run's result (or was told it never ended): no other one needs to be offered it. */
  async seenRunResult(uid: string, runId: string, now: number) {
    await this.db
      .prepare(
        "UPDATE run_results SET seen_at = ?1 WHERE uid = ?2 AND run_id = ?3 AND (status <> 'running' OR started_at < ?4) AND seen_at IS NULL",
      )
      .bind(now, uid, runId, now - RUN_TIMEOUT_MS)
      .run();
  }

  /** Record that a run's host stopped before the run ended. One that did end keeps its outcome. */
  async interruptRunResult(
    uid: string,
    runId: string,
    error: string,
    now: number,
  ) {
    await this.db
      .prepare(
        "UPDATE run_results SET status = 'failed', finished_at = ?, error = ?, error_code = ?, charged_micro = 0 WHERE uid = ? AND run_id = ? AND status = 'running'",
      )
      .bind(now, error, INTERRUPTED, uid, runId)
      .run();
  }

  async finishRunResult(
    uid: string,
    runId: string,
    outcome: {
      ok: boolean;
      result?: string;
      error?: string;
      errorCode?: string;
      chargedMicro?: number;
    },
    now: number,
  ) {
    await this.db
      .prepare(
        "UPDATE run_results SET status = ?, finished_at = ?, result = ?, error = ?, error_code = ?, charged_micro = ? WHERE uid = ? AND run_id = ?",
      )
      .bind(
        outcome.ok ? "done" : "failed",
        now,
        outcome.result ?? null,
        outcome.error ?? null,
        outcome.errorCode ?? null,
        outcome.chargedMicro ?? null,
        uid,
        runId,
      )
      .run();
  }

  async runResult(uid: string, runId: string): Promise<RunResultRow | null> {
    return this.db
      .prepare(
        "SELECT status, started_at AS startedAt, finished_at AS finishedAt, result, error, error_code AS errorCode, paid, charged_micro AS chargedMicro, cancel, seen_at AS seenAt, keep IS NOT NULL AS kept FROM run_results WHERE uid = ? AND run_id = ?",
      )
      .bind(uid, runId)
      .first<RunResultRow>();
  }

  /**
   * Ask a request to stop (Cancel). True unless it had already ended. One that hasn't started yet
   * (Cancel pressed right after Build) gets its row now, and startRunResult keeps the cancel.
   */
  async cancelRunResult(
    uid: string,
    runId: string,
    now = Date.now(),
  ): Promise<boolean> {
    const result = await this.db
      .prepare(
        `INSERT INTO run_results (uid, run_id, status, started_at, cancel)
         SELECT ?1, ?2, 'running', ?3, 1
         WHERE EXISTS (SELECT 1 FROM run_results WHERE uid = ?1 AND run_id = ?2)
            OR (SELECT COUNT(*) FROM run_results WHERE uid = ?1 AND cancel = 1 AND started_at > ?3 - ${RUN_RESULT_KEEP_MS}) < ${EARLY_CANCELS}
         ON CONFLICT (uid, run_id) DO UPDATE SET cancel = 1 WHERE status = 'running'`,
      )
      .bind(uid, runId, now)
      .run();
    return result.meta.changes > 0;
  }

  async owns(uid: string, runId: string): Promise<boolean> {
    const row = await this.db
      .prepare("SELECT busy_run AS busyRun FROM free_users WHERE uid = ?")
      .bind(uid)
      .first<{ busyRun: string | null }>();
    return row?.busyRun === runId;
  }

  /**
   * Settle a run: charge what it cost, free the reservation and the user's slot, and count it if it worked.
   * A run the reclaimer already closed while it was still running is corrected instead (finishLate).
   */
  async finish(
    run: {
      id: string;
      uid: string;
      kind: RunKind;
      period: string;
      reserveMicro: number;
      costMicro: number;
      ok: boolean;
      title?: string;
      error?: string;
      model?: string;
      outputHash?: string;
      now: number;
      releaseUser?: boolean;
    },
    reclaiming = false,
  ) {
    const counter = (
      { build: "builds", repair: "repairs", assist: "assists" } as const
    )[run.kind];
    // One transaction: claim the run (only while it's open) with a token, then charge the budget and
    // count the run only if this call made the claim. A late finish and the reclaimer can't both count it.
    const token = `${reclaiming ? RECLAIMED : ""}${crypto.randomUUID()}`;
    const claimedHere =
      "EXISTS (SELECT 1 FROM free_runs WHERE id = ? AND settle_token = ?)";
    const [claimed] = await this.db.batch([
      this.db
        .prepare(
          "UPDATE free_runs SET finished_at = ?, ok = ?, cost_micro = ?, title = ?, error = ?, model = COALESCE(?, model), output_hash = ?, settle_token = ? WHERE id = ? AND finished_at IS NULL",
        )
        .bind(
          run.now,
          run.ok ? 1 : 0,
          run.costMicro,
          run.title ?? null,
          run.error?.slice(0, 500) ?? null,
          run.model ?? null,
          run.outputHash ?? null,
          token,
          run.id,
        ),
      this.db
        .prepare(
          `UPDATE free_budget SET reserved_micro = MAX(0, reserved_micro - ?), spent_micro = spent_micro + ? WHERE period = ? AND ${claimedHere}`,
        )
        .bind(run.reserveMicro, run.costMicro, run.period, run.id, token),
      this.db
        .prepare(
          `UPDATE free_users SET
             busy_until = CASE WHEN ? = 0 THEN busy_until WHEN busy_run IS NULL OR busy_run = ? THEN 0 ELSE busy_until END,
             busy_run = CASE WHEN ? = 0 THEN busy_run WHEN busy_run = ? THEN NULL ELSE busy_run END,
             ${counter} = ${counter} + ?, failures = failures + ?
           WHERE uid = ? AND ${claimedHere}`,
        )
        .bind(
          run.releaseUser === false ? 0 : 1,
          run.id,
          run.releaseUser === false ? 0 : 1,
          run.id,
          run.ok ? 1 : 0,
          run.ok ? 0 : 1,
          run.uid,
          run.id,
          token,
        ),
    ]);
    if (claimed?.meta.changes !== 1 && !reclaiming) await this.finishLate(run);
  }

  /**
   * The finish of a run the reclaimer closed while it was still running (bug hunt AE). The reclaimer
   * charged the budget the whole reservation, counted a failure and kept no result; this puts in the
   * real cost, outcome, title and fingerprint (so a fix of the tool is still a fix), counts it as a
   * build and not a failure if it worked, and frees the user's slot if the run still holds it. One
   * transaction, claimed once: the reclaimer's token is replaced, so a second late finish changes nothing.
   */
  private async finishLate(run: {
    id: string;
    uid: string;
    kind: RunKind;
    period: string;
    costMicro: number;
    ok: boolean;
    title?: string;
    error?: string;
    model?: string;
    outputHash?: string;
    now: number;
  }) {
    const counter = (
      { build: "builds", repair: "repairs", assist: "assists" } as const
    )[run.kind];
    const token = crypto.randomUUID();
    const reclaimed = `EXISTS (SELECT 1 FROM free_runs WHERE id = ?2 AND substr(settle_token, 1, ${RECLAIMED.length}) = '${RECLAIMED}')`;
    await this.db.batch([
      // What the reclaimer charged is the run's whole reservation: swap it for the real cost.
      this.db
        .prepare(
          `UPDATE free_budget SET spent_micro = MAX(0, spent_micro + ?1 - (SELECT reserved_micro FROM free_runs WHERE id = ?2)) WHERE period = ?3 AND ${reclaimed}`,
        )
        .bind(run.costMicro, run.id, run.period),
      this.db
        .prepare(
          `UPDATE free_users SET
             busy_until = CASE WHEN busy_run = ?2 THEN 0 ELSE busy_until END,
             busy_run = CASE WHEN busy_run = ?2 THEN NULL ELSE busy_run END,
             ${counter} = ${counter} + ?3, failures = MAX(0, failures - ?3)
           WHERE uid = ?1 AND ${reclaimed}`,
        )
        .bind(run.uid, run.id, run.ok ? 1 : 0),
      this.db
        .prepare(
          `UPDATE free_runs SET finished_at = ?3, ok = ?4, cost_micro = ?5, title = ?6, error = ?7, model = COALESCE(?8, model), output_hash = ?9, settle_token = ?1
           WHERE id = ?2 AND ${reclaimed}`,
        )
        .bind(
          token,
          run.id,
          run.now,
          run.ok ? 1 : 0,
          run.costMicro,
          run.title ?? null,
          run.error?.slice(0, 500) ?? null,
          run.model ?? null,
          run.outputHash ?? null,
        ),
    ]);
  }

  /** Runs that never settled (the Worker was stopped): charge their whole reservation and close them. */
  async reclaimStale(now: number) {
    for (;;) {
      const stale = await this.db
        .prepare(
          "SELECT id, uid, kind, period, reserved_micro AS reserveMicro FROM free_runs WHERE finished_at IS NULL AND started_at < ? LIMIT 1",
        )
        .bind(now - RUN_TIMEOUT_MS)
        .first<{
          id: string;
          uid: string;
          kind: RunKind;
          period: string;
          reserveMicro: number;
        }>();
      if (!stale) return;
      // The user's slot expired on its own and may belong to a newer run by now, so leave it.
      await this.finish(
        {
          ...stale,
          costMicro: stale.reserveMicro,
          ok: false,
          error: "Timed out",
          now,
          releaseUser: false,
        },
        true,
      );
    }
  }
}
