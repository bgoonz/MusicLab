import { PROMPT_CACHE_TTL } from "@practice-lab/generator";
import type { D1Database } from "./store";

/** What a cache write costs against the uncached input price, for the lifetime builds use now. */
const WRITE_MULTIPLIER = PROMPT_CACHE_TTL === "1h" ? 2 : 1.25;

/**
 * Usage of every upstream call a hosted tool build makes (Investigation 07, stage 1;
 * docs/proposals/reduce-ai-token-spend.md), in D1 `build_calls`. Only counts and costs: no user id,
 * request text or tool. It answers what the benchmark can't: the real cache hit rate, how far apart
 * builds are (which decides between the 1-hour cache, a 5-minute one or none), and cost per build
 * by prompt variant. Staff read the summary on Admin → System.
 */

/** One call, as the generator's onAttempt reports it (the fields kept). */
export interface BuildCall {
  seq: number;
  role: string;
  outcome: string;
  configuredModel: string;
  durationMs: number;
  /** Why the answer needed a correction, as labels (AttemptRecord.problems). */
  problems?: readonly string[];
  /** A repair's first call: the kinds of error the tool reported (AttemptRecord.errorKinds). */
  errorKinds?: readonly string[];
  usage: {
    resolvedModel: string | null;
    provider: string | null;
    promptTokens: number | null;
    completionTokens: number | null;
    cacheReadTokens: number | null;
    cacheWriteTokens: number | null;
    reasoningTokens: number | null;
    cost: number | null;
  };
}

export const BUILD_CALLS_KEEP_MS = 90 * 86_400_000;

export interface BuildCallVariantSummary {
  variant: string;
  builds: number;
  calls: number;
  costMicro: number;
  /** Calls without a reported cost (not in costMicro). */
  unknownCost: number;
  promptTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  completionTokens: number;
  /** Calls that wrote the cache (a cold prefix). */
  writes: number;
}

export interface BuildCallSummary {
  days: number;
  builds: number;
  calls: number;
  costMicro: number;
  byVariant: BuildCallVariantSummary[];
  /** Minutes between one build's start and the previous one's (same model), median; null if < 2. */
  medianGapMinutes: number | null;
  /** Calls whose answer had each kind of problem (a correction followed, or the tool kept it). */
  problemKinds: Record<string, number>;
  /** Automatic and manual fixes by the kind of error the tool reported. */
  errorKinds: Record<string, number>;
  /** Share of builds that started within 5 minutes / 1 hour of the previous one on the same model. */
  within5m: number | null;
  within1h: number | null;
  /**
   * What the cached prefix cost with caching, as a share of what it would have cost sent uncached,
   * at Anthropic's multipliers (a write 1.25× for the 5-minute cache, 2× for the 1-hour one; a read
   * 0.1×; uncached 1×), for the cache lifetime builds use now (PROMPT_CACHE_TTL). Over 1 means
   * caching cost more than it saved: builds are too far apart. Null with no cache activity.
   */
  cacheCostRatio: number | null;
}

const num = (v: unknown) => (typeof v === "number" ? v : Number(v ?? 0) || 0);

/** Labels as stored: plain words joined by commas, or null when there are none. */
function labels(list: readonly string[] | undefined): string | null {
  const clean = (list ?? [])
    .map((label) => label.replace(/[^a-z0-9-]/gi, "").slice(0, 40))
    .filter(Boolean);
  return clean.length ? clean.join(",").slice(0, 200) : null;
}

/** How many rows carry each label. */
function countLabels(
  rows: { labels: string | null }[],
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const row of rows)
    for (const label of row.labels?.split(",") ?? [])
      if (label) counts[label] = (counts[label] ?? 0) + 1;
  return counts;
}

export class BuildCallStore {
  constructor(private readonly db: D1Database) {}

  /** Saves one build's calls and drops rows past BUILD_CALLS_KEEP_MS. Never throws. */
  async record(
    build: {
      buildId: string;
      at: number;
      mode: string;
      paid: boolean;
      variant: string;
    },
    calls: readonly BuildCall[],
  ): Promise<void> {
    if (!calls.length) return;
    try {
      const insert = this.db.prepare(
        `INSERT OR IGNORE INTO build_calls (build_id, seq, at, mode, paid, role, outcome, model, resolved_model,
          provider, prompt_variant, duration_ms, prompt_tokens, completion_tokens, cache_read_tokens,
          cache_write_tokens, reasoning_tokens, cost_micro, problems, error_kinds)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      await this.db.batch([
        ...calls.map((call) =>
          insert.bind(
            build.buildId,
            call.seq,
            build.at,
            build.mode,
            build.paid ? 1 : 0,
            call.role.slice(0, 40),
            call.outcome.slice(0, 40),
            call.configuredModel.slice(0, 120),
            call.usage.resolvedModel?.slice(0, 120) ?? null,
            call.usage.provider?.slice(0, 120) ?? null,
            build.variant.slice(0, 40),
            Math.round(call.durationMs),
            call.usage.promptTokens,
            call.usage.completionTokens,
            call.usage.cacheReadTokens,
            call.usage.cacheWriteTokens,
            call.usage.reasoningTokens,
            call.usage.cost === null ? null : Math.round(call.usage.cost * 1e6),
            labels(call.problems),
            labels(call.errorKinds),
          ),
        ),
        this.db
          .prepare("DELETE FROM build_calls WHERE at < ?")
          .bind(build.at - BUILD_CALLS_KEEP_MS),
      ]);
    } catch (error) {
      // Measurement must never break a build.
      console.warn("build_calls not written:", (error as Error).message);
    }
  }

  async summary(now: number, days: number): Promise<BuildCallSummary> {
    const since = now - days * 86_400_000;
    const { results: variants } = await this.db
      .prepare(
        `SELECT prompt_variant AS variant, COUNT(DISTINCT build_id) AS builds, COUNT(*) AS calls,
           COALESCE(SUM(cost_micro), 0) AS cost, SUM(cost_micro IS NULL) AS unknown,
           COALESCE(SUM(prompt_tokens), 0) AS prompt, COALESCE(SUM(cache_read_tokens), 0) AS read,
           COALESCE(SUM(cache_write_tokens), 0) AS write, COALESCE(SUM(completion_tokens), 0) AS completion,
           SUM(COALESCE(cache_write_tokens, 0) > 0) AS writes
         FROM build_calls WHERE at >= ? GROUP BY prompt_variant ORDER BY builds DESC`,
      )
      .bind(since)
      .all<Record<string, unknown>>();
    const byVariant: BuildCallVariantSummary[] = variants.map((v) => ({
      variant: String(v.variant),
      builds: num(v.builds),
      calls: num(v.calls),
      costMicro: num(v.cost),
      unknownCost: num(v.unknown),
      promptTokens: num(v.prompt),
      cacheReadTokens: num(v.read),
      cacheWriteTokens: num(v.write),
      completionTokens: num(v.completion),
      writes: num(v.writes),
    }));

    // Gaps between builds on the same model (the cache is per model and prefix): the model first asked to
    // write the tool, not the one that planned it or picked the model. SQLite reads `model` and `at` from
    // the row with the lowest seq.
    const { results: starts } = await this.db
      .prepare(
        `SELECT model, at, MIN(seq) AS seq FROM build_calls WHERE at >= ? AND role NOT IN ('brief', 'picker') GROUP BY build_id ORDER BY model, at`,
      )
      .bind(since)
      .all<{ model: string; at: number }>();
    const gaps: number[] = [];
    for (let i = 1; i < starts.length; i++)
      if (starts[i]!.model === starts[i - 1]!.model)
        gaps.push((num(starts[i]!.at) - num(starts[i - 1]!.at)) / 60_000);
    gaps.sort((a, b) => a - b);
    const share = (limit: number) =>
      gaps.length ? gaps.filter((g) => g <= limit).length / gaps.length : null;

    const { results: problemRows } = await this.db
      .prepare(
        "SELECT problems AS labels FROM build_calls WHERE at >= ? AND problems IS NOT NULL",
      )
      .bind(since)
      .all<{ labels: string | null }>();
    const { results: errorRows } = await this.db
      .prepare(
        "SELECT error_kinds AS labels FROM build_calls WHERE at >= ? AND error_kinds IS NOT NULL",
      )
      .bind(since)
      .all<{ labels: string | null }>();

    const read = byVariant.reduce((n, v) => n + v.cacheReadTokens, 0);
    const write = byVariant.reduce((n, v) => n + v.cacheWriteTokens, 0);
    return {
      days,
      builds: byVariant.reduce((n, v) => n + v.builds, 0),
      calls: byVariant.reduce((n, v) => n + v.calls, 0),
      costMicro: byVariant.reduce((n, v) => n + v.costMicro, 0),
      byVariant,
      problemKinds: countLabels(problemRows),
      errorKinds: countLabels(errorRows),
      medianGapMinutes: gaps.length ? gaps[Math.floor(gaps.length / 2)]! : null,
      within5m: share(5),
      within1h: share(60),
      cacheCostRatio:
        read + write
          ? (write * WRITE_MULTIPLIER + read * 0.1) / (write + read)
          : null,
    };
  }
}
