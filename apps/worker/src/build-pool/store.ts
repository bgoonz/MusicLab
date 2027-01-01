import type { D1Database } from "../ai/store";
import type { PoolStop } from "./anthropic";

/** The monthly pool's books (migration 0027): pool_runs and pool_stop. */

const DAY_MS = 24 * 60 * 60 * 1000;
/** Who a run was for (keyed hashes) is forgotten after this: a period and a little more. */
export const POOL_FORGET_MS = 34 * DAY_MS;
/** How long the pool stays shut after Anthropic refused the key; the next request after that tries again. */
const STOP_MS: Record<PoolStop, number> = {
  no_credit: 6 * 60 * 60 * 1000,
  limit: 6 * 60 * 60 * 1000,
  key: 60 * 60 * 1000,
};

export interface PoolLimits {
  /** The most the pool may spend from one renewal day to the next. */
  capUsd: number;
  /** The most in one UTC day, so a day can't use the month. Fixes of a tool already built don't wait for it. */
  dailyUsd: number;
  /** Set aside when a run starts: the most it can cost (meter.ts). */
  reserveUsd: number;
  /** Builds for one account or one signed-out browser. */
  personDaily: number;
  personMonthly: number;
  /** Builds from one network, signed in or not. */
  networkDaily: number;
  networkMonthly: number;
  /** The most one network's builds and fixes may cost in a month, so no one place can spend most of it. */
  networkUsd: number;
  /** Free fixes of each tool the pool built. */
  repairsPerBuild: number;
}

/** Keyed hashes (never an id or an address). */
export interface PoolWho {
  person: string;
  network: string;
  signedIn: boolean;
}

export interface PoolSummary {
  spentMicro: number;
  /** Set aside for runs going now, or that never reported back. */
  heldMicro: number;
  todayMicro: number;
  builds: number;
  visitorBuilds: number;
  fixes: number;
  failed: number;
  stop: { reason: string; until: number } | null;
}

/** Whether the pool itself has room for another build now, whoever asks, and why it is shut when Anthropic shut it. */
export interface PoolState {
  open: boolean;
  stop: PoolSummary["stop"];
}

const micro = (usd: number) => Math.round(usd * 1_000_000);

/**
 * The credit's month `now` is in: it starts on `renewsDay` at midnight UTC, or on the last day of a month that has no
 * such day, as subscriptions renew.
 */
export function poolPeriod(renewsDay: number, now: Date) {
  const start = (month: number) => {
    const last = new Date(Date.UTC(now.getUTCFullYear(), month + 1, 0));
    return Date.UTC(
      last.getUTCFullYear(),
      last.getUTCMonth(),
      Math.min(renewsDay, last.getUTCDate()),
    );
  };
  const month = now.getUTCMonth();
  const from = now.getTime() >= start(month) ? month : month - 1;
  return {
    period: new Date(start(from)).toISOString().slice(0, 10),
    resetsAt: new Date(start(from + 1)).toISOString(),
  };
}

/** What a run counts: its real cost once known, all it set aside until then. One that cost nothing isn't counted. */
const COUNTS = "COALESCE(cost_micro, reserved_micro)";
const spent = (where: string) =>
  `(SELECT COALESCE(SUM(${COUNTS}), 0) FROM pool_runs WHERE ${where})`;
const builds = (where: string) =>
  `(SELECT COUNT(*) FROM pool_runs WHERE kind = 'build' AND ${COUNTS} > 0 AND ${where})`;

/** ?1 now, ?2 period, ?3 day, ?4 reserve, ?5 cap, ?8 network, ?13 what one network may cost */
const ROOM = `NOT EXISTS (SELECT 1 FROM pool_stop WHERE until > ?1)
  AND ${spent("period = ?2")} + ?4 <= ?5
  AND ${spent("network = ?8 AND period = ?2")} + ?4 <= ?13`;
/** …?6 daily cap, ?7 person, ?8 network, ?9 to ?12 their limits */
const BUILD_ROOM = `${ROOM}
  AND ${spent("period = ?2 AND day = ?3")} + ?4 <= ?6
  AND ${builds("person = ?7 AND day = ?3")} < ?9
  AND ${builds("person = ?7 AND period = ?2")} < ?10
  AND ${builds("network = ?8 AND day = ?3")} < ?11
  AND ${builds("network = ?8 AND period = ?2")} < ?12`;

export class PoolStore {
  constructor(private readonly db: D1Database) {}

  private room(who: PoolWho, period: string, now: number, l: PoolLimits) {
    return [
      now,
      period,
      new Date(now).toISOString().slice(0, 10),
      micro(l.reserveUsd),
      micro(l.capUsd),
      micro(l.dailyUsd),
      who.person,
      who.network,
      l.personDaily,
      l.personMonthly,
      l.networkDaily,
      l.networkMonthly,
      micro(l.networkUsd),
    ];
  }

  /**
   * The table is about people only for as long as the limits need it. Run daily (index.ts), whether or not the pool is
   * on: with a day between runs, 34 days keeps the privacy page's "up to 35 days".
   */
  async forget(now: number): Promise<void> {
    await this.db
      .prepare(
        "UPDATE pool_runs SET person = NULL, network = NULL WHERE started_at < ? AND person IS NOT NULL",
      )
      .bind(now - POOL_FORGET_MS)
      .run();
  }

  /** Whether a build by this person would start now, and whether they have a tool from the pool with fixes left. */
  async open(who: PoolWho, period: string, now: number, limits: PoolLimits) {
    const row = await this.db
      .prepare(
        `SELECT (${BUILD_ROOM}) AS open, (${ROOM} AND EXISTS (
           SELECT 1 FROM pool_runs b WHERE b.person = ?7 AND b.kind = 'build' AND b.ok = 1
             AND (SELECT COUNT(*) FROM pool_runs r WHERE r.root = b.id AND r.kind = 'repair'
               AND COALESCE(r.cost_micro, r.reserved_micro) > 0) < ?14)) AS fixes`,
      )
      .bind(...this.room(who, period, now, limits), limits.repairsPerBuild)
      .first<{ open: number; fixes: number }>();
    return { open: row?.open === 1, fixes: row?.fixes === 1 };
  }

  /**
   * Sets aside the most the run can cost, if every limit allows it, in one statement, so requests at the same moment
   * can't pass one together. `fixOf`: the build this fix belongs to; it answers only to the month's cap, its
   * network's share and its own count.
   */
  async take(
    run: { id: string; period: string; now: number; fixOf?: string },
    who: PoolWho,
    limits: PoolLimits,
  ): Promise<boolean> {
    const values = this.room(who, run.period, run.now, limits);
    const took = await this.db
      .prepare(
        `INSERT INTO pool_runs (id, root, kind, period, day, person, network, signed_in, reserved_micro, started_at)
         SELECT ?14, COALESCE(?15, ?14), CASE WHEN ?15 IS NULL THEN 'build' ELSE 'repair' END, ?2, ?3, ?7, ?8, ?16, ?4, ?1
         WHERE CASE WHEN ?15 IS NULL THEN (${BUILD_ROOM}) ELSE (${ROOM}
           AND (SELECT COUNT(*) FROM pool_runs WHERE root = ?15 AND kind = 'repair' AND ${COUNTS} > 0) < ?17) END`,
      )
      .bind(
        ...values,
        run.id,
        run.fixOf ?? null,
        who.signedIn ? 1 : 0,
        limits.repairsPerBuild,
      )
      .run();
    return took.meta.changes === 1;
  }

  /** The build behind a tool the pool made for this person, or null. */
  async madeBy(person: string, outputHash: string): Promise<string | null> {
    const row = await this.db
      .prepare(
        "SELECT root FROM pool_runs WHERE person = ? AND output_hash = ? AND ok = 1 ORDER BY started_at DESC LIMIT 1",
      )
      .bind(person, outputHash)
      .first<{ root: string }>();
    return row?.root ?? null;
  }

  /** What a run really cost, once. */
  async settle(
    id: string,
    outcome: {
      ok: boolean;
      costUsd: number;
      model?: string;
      outputHash?: string;
      error?: string;
    },
    now: number,
  ): Promise<void> {
    await this.db
      .prepare(
        "UPDATE pool_runs SET cost_micro = ?, ok = ?, model = ?, output_hash = ?, error = ?, finished_at = ? WHERE id = ? AND finished_at IS NULL",
      )
      .bind(
        Math.ceil(outcome.costUsd * 1_000_000),
        outcome.ok ? 1 : 0,
        outcome.model ?? null,
        outcome.outputHash ?? null,
        outcome.error?.slice(0, 300) ?? null,
        now,
        id,
      )
      .run();
  }

  /** Anthropic refused the key: nobody is sent there again for a while. */
  async stop(reason: PoolStop, now: number): Promise<void> {
    await this.db
      .prepare(
        "INSERT OR REPLACE INTO pool_stop (id, reason, stopped_at, until) VALUES (1, ?, ?, ?)",
      )
      .bind(reason, now, now + STOP_MS[reason])
      .run();
  }

  /** The month's figures for the admin page. Totals only. */
  async summary(period: string, now: number): Promise<PoolSummary> {
    const day = new Date(now).toISOString().slice(0, 10);
    const [sums, stop] = await Promise.all([
      this.db
        .prepare(
          `SELECT COALESCE(SUM(cost_micro), 0) AS spentMicro,
             COALESCE(SUM(CASE WHEN cost_micro IS NULL THEN reserved_micro END), 0) AS heldMicro,
             COALESCE(SUM(CASE WHEN day = ? THEN ${COUNTS} END), 0) AS todayMicro,
             COALESCE(SUM(kind = 'build' AND ok = 1), 0) AS builds,
             COALESCE(SUM(kind = 'build' AND ok = 1 AND signed_in = 0), 0) AS visitorBuilds,
             COALESCE(SUM(kind = 'repair' AND ok = 1), 0) AS fixes,
             COALESCE(SUM(ok = 0), 0) AS failed
           FROM pool_runs WHERE period = ?`,
        )
        .bind(day, period)
        .first<Omit<PoolSummary, "stop">>(),
      this.db
        .prepare("SELECT reason, until FROM pool_stop WHERE until > ?")
        .bind(now)
        .first<{ reason: string; until: number }>(),
    ]);
    return { ...sums!, stop };
  }

  /** The state, by the same sums that let a build start (`take`), leaving out the limits of one person or network. */
  async state(
    period: string,
    now: number,
    limits: PoolLimits,
  ): Promise<PoolState> {
    const { spentMicro, heldMicro, todayMicro, stop } = await this.summary(
      period,
      now,
    );
    const reserve = micro(limits.reserveUsd);
    return {
      open:
        !stop &&
        spentMicro + heldMicro + reserve <= micro(limits.capUsd) &&
        todayMicro + reserve <= micro(limits.dailyUsd),
      stop,
    };
  }
}
