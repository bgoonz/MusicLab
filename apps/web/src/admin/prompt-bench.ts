import type { Effort, GenerateUsage, Tool } from "@practice-lab/protocol";

/**
 * The prompt comparison (Investigation 07, docs/proposals/reduce-ai-token-spend.md): the same synthetic
 * fixtures through two prompt arms at one fixed model and effort, written by `npm run bench` (the
 * prompt suite) to bench/results/prompt/*.json and shown in Admin → System → Prompt comparison.
 * Plain data and pure functions only, so the command-line script and the app share them.
 */

/** One upstream call, as the generator's onAttempt reports it (the fields the page reads). */
export interface PromptBenchAttempt {
  seq: number;
  role: string;
  attempt: number | null;
  configuredModel: string;
  outcome: string;
  durationMs: number;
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

export interface PromptBenchFixture {
  id: string;
  mode: "create" | "refine" | "repair";
  family: string;
  prompt: string;
  /** refine/repair: the template file it starts from. */
  base?: string;
  /** repair: the error the request reports. */
  errors?: string[];
  /** What a reviewer checks on the delivered tool. */
  checks: string[];
}

export interface PromptBenchResult {
  fixtureId: string;
  arm: string;
  rep: number;
  /** The tool built and passed validation (within the allowed attempts). */
  ok: boolean;
  error?: string;
  seconds: number;
  attempts: PromptBenchAttempt[];
  prompt?: { variant: string; sha256: string; chars: number };
  usage?: GenerateUsage;
  summary?: string;
  tool?: Tool;
  /** Your judgment after playing it: 1–10. */
  score?: number;
}

export interface PromptBenchArm {
  variant: string;
  sha256: string;
  chars: number;
  examples: string[];
}

/** A pair's rating: which arm's tool was better, or neither. Saved with the arms named, after the reveal. */
export interface PairRating {
  winner: string | "same" | "neither";
  note?: string;
  at: number;
}

export interface PromptBenchRun {
  id: string;
  suite: "prompt";
  commit: string;
  startedAt: string;
  dry: boolean;
  capUsd: number | null;
  settings: { model: string; effort: Effort; maxAttempts: number };
  /** The model's prices the cap guard used, and where they came from. */
  price?: {
    source: string;
    checkedAt: string;
    contextLength: number;
    rates: Record<string, unknown>;
  };
  arms: PromptBenchArm[];
  fixtures: string[];
  /** The fixtures' text and checks (runs from before 10 December lack them). */
  fixtureInfo?: PromptBenchFixture[];
  results: PromptBenchResult[];
  stoppedBecause?: string;
  /** What OpenRouter counted on the key over the run (usage after minus before). */
  keySpendUsd?: number;
  /** Pair ratings by pairKey (fixture and repetition). */
  ratings?: Record<string, PairRating>;
}

export type PromptRunSummary = Omit<PromptBenchRun, "results"> & {
  where: "account" | "local";
  /** Totals per arm, kept with the run so the list compares models without loading every tool. */
  totals?: ArmTotal[];
};

export const promptResultKey = (
  r: Pick<PromptBenchResult, "fixtureId" | "arm" | "rep">,
) => `${r.fixtureId}__${r.arm}__${r.rep}`;

export const pairKey = (fixtureId: string, rep: number) =>
  `${fixtureId}__${rep}`;

export const modelLabel = (model: string) => model.split("/").pop() ?? model;

/** A run's title for the list: model, effort, arms. */
export function promptRunTitle(
  run: Pick<PromptBenchRun, "settings" | "arms" | "dry">,
) {
  return `${modelLabel(run.settings.model)} · ${run.settings.effort} · ${run.arms
    .map((a) => a.variant)
    .join(" vs ")}${run.dry ? " (dry run)" : ""}`;
}

export interface Pair {
  key: string;
  fixtureId: string;
  rep: number;
  fixture?: PromptBenchFixture;
  /** The results in display order: arm order, or shuffled in blind mode. */
  results: (PromptBenchResult | undefined)[];
}

/** A small stable hash, so blind order is the same on every reload and for every admin. */
function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * One row per fixture and repetition with each arm's result. In blind mode the arms are shuffled per
 * pair (stable for the run), so the left tool isn't always the same arm.
 */
export function pairsOf(run: PromptBenchRun, blind: boolean): Pair[] {
  const arms = run.arms.map((a) => a.variant);
  const reps = [...new Set(run.results.map((r) => r.rep))].sort(
    (a, b) => a - b,
  );
  const byKey = new Map(run.results.map((r) => [promptResultKey(r), r]));
  return run.fixtures.flatMap((fixtureId) =>
    (reps.length ? reps : [1]).map((rep) => {
      const order =
        blind && hash(`${run.id}:${fixtureId}:${rep}`) % 2 === 1
          ? [...arms].reverse()
          : arms;
      return {
        key: pairKey(fixtureId, rep),
        fixtureId,
        rep,
        fixture: run.fixtureInfo?.find((f) => f.id === fixtureId),
        results: order.map((arm) =>
          byKey.get(promptResultKey({ fixtureId, arm, rep })),
        ),
      };
    }),
  );
}

export interface ResultCost {
  cost: number;
  calls: number;
  /** Calls with no reported cost. */
  unknown: number;
  promptTokens: number;
  completionTokens: number;
  cacheRead: number;
  cacheWrite: number;
  reasoning: number;
  /** Passed on the first answer (no correction call). */
  firstPass: boolean;
}

/** A result's spend and tokens over every call it made (failed and retried ones included). */
export function resultCost(result: PromptBenchResult): ResultCost {
  const sum = (pick: (a: PromptBenchAttempt) => number | null) =>
    result.attempts.reduce((n, a) => n + (pick(a) ?? 0), 0);
  const builds = result.attempts.filter((a) => a.role !== "picker");
  return {
    cost:
      sum((a) => a.usage.cost) ||
      (result.attempts.length ? 0 : (result.usage?.cost ?? 0)),
    calls: result.attempts.length,
    unknown: result.attempts.filter((a) => a.usage.cost === null).length,
    promptTokens: sum((a) => a.usage.promptTokens),
    completionTokens: sum((a) => a.usage.completionTokens),
    cacheRead: sum((a) => a.usage.cacheReadTokens),
    cacheWrite: sum((a) => a.usage.cacheWriteTokens),
    reasoning: sum((a) => a.usage.reasoningTokens),
    firstPass:
      result.ok &&
      builds.filter((a) => a.outcome === "valid" && a.attempt === 1).length > 0,
  };
}

export interface ArmTotal {
  arm: string;
  model: string;
  effort: string;
  evaluations: number;
  passed: number;
  firstPass: number;
  calls: number;
  cost: number;
  unknownCalls: number;
  cacheRead: number;
  cacheWrite: number;
  completionTokens: number;
  seconds: number;
  /** Total spend ÷ tools that passed (null when none did). */
  costPerPass: number | null;
  /** Pairs rated, and how many this arm won. */
  rated: number;
  wins: number;
  /** Average of your 1–10 scores (null when none). */
  score: number | null;
}

export function armTotals(run: PromptBenchRun): ArmTotal[] {
  const ratings = Object.values(run.ratings ?? {});
  return run.arms.map(({ variant }) => {
    const mine = run.results.filter((r) => r.arm === variant);
    const costs = mine.map(resultCost);
    const passed = mine.filter((r) => r.ok).length;
    const cost = costs.reduce((n, c) => n + c.cost, 0);
    const scores = mine
      .map((r) => r.score)
      .filter((s): s is number => typeof s === "number");
    return {
      arm: variant,
      model: run.settings.model,
      effort: run.settings.effort,
      evaluations: mine.length,
      passed,
      firstPass: costs.filter((c) => c.firstPass).length,
      calls: costs.reduce((n, c) => n + c.calls, 0),
      cost,
      unknownCalls: costs.reduce((n, c) => n + c.unknown, 0),
      cacheRead: costs.reduce((n, c) => n + c.cacheRead, 0),
      cacheWrite: costs.reduce((n, c) => n + c.cacheWrite, 0),
      completionTokens: costs.reduce((n, c) => n + c.completionTokens, 0),
      seconds: mine.length
        ? mine.reduce((n, r) => n + r.seconds, 0) / mine.length
        : 0,
      costPerPass: passed ? cost / passed : null,
      rated: ratings.length,
      wins: ratings.filter((r) => r.winner === variant).length,
      score: scores.length
        ? scores.reduce((n, s) => n + s, 0) / scores.length
        : null,
    };
  });
}

/** A run file from `npm run bench`, checked enough to show (throws on something else). */
export function normalizePromptRun(raw: unknown): PromptBenchRun {
  const run = raw as Partial<PromptBenchRun>;
  if (
    !run ||
    run.suite !== "prompt" ||
    typeof run.id !== "string" ||
    !run.settings
  )
    throw new Error("That file isn't a prompt comparison run.");
  return {
    ...(run as PromptBenchRun),
    arms: run.arms ?? [],
    fixtures: run.fixtures ?? [],
    results: run.results ?? [],
    dry: !!run.dry,
    capUsd: run.capUsd ?? null,
  };
}
