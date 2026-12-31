import { describe, expect, it } from "vitest";
import {
  armTotals,
  normalizePromptRun,
  pairKey,
  pairsOf,
  promptRunTitle,
  resultCost,
  type PromptBenchAttempt,
  type PromptBenchResult,
  type PromptBenchRun,
} from "./prompt-bench";
import { keepPromptScores, keepRunScores } from "./bench-store";
import type { BenchRun } from "./bench-config";

const call = (
  seq: number,
  attempt: number,
  outcome: string,
  usage: Partial<PromptBenchAttempt["usage"]>,
): PromptBenchAttempt => ({
  seq,
  role: attempt === 1 ? "create" : "correction",
  attempt,
  configuredModel: "anthropic/claude-sonnet-5.5",
  outcome,
  durationMs: 1000,
  usage: {
    resolvedModel: null,
    provider: null,
    promptTokens: 1000,
    completionTokens: 100,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    reasoningTokens: 0,
    cost: 0.1,
    ...usage,
  },
});

const result = (
  fixtureId: string,
  arm: string,
  ok: boolean,
  attempts: PromptBenchAttempt[],
): PromptBenchResult => ({ fixtureId, arm, rep: 1, ok, seconds: 10, attempts });

function run(fixtures: string[]): PromptBenchRun {
  return {
    id: "2026-12-10-prompt-sonnet",
    suite: "prompt",
    commit: "abc",
    startedAt: "2026-12-10T12:00:00Z",
    dry: false,
    capUsd: 12,
    settings: {
      model: "anthropic/claude-sonnet-5.5",
      effort: "medium",
      maxAttempts: 2,
    },
    arms: [
      { variant: "full", sha256: "a", chars: 1_600_000, examples: [] },
      { variant: "curated-v1", sha256: "b", chars: 620_000, examples: [] },
    ],
    fixtures,
    results: fixtures.flatMap((f) => [
      result(f, "full", true, [
        call(1, 1, "valid", { cost: 2, cacheWriteTokens: 400_000 }),
      ]),
      result(f, "curated-v1", f !== "f2", [
        call(1, 1, "invalid", { cacheReadTokens: 150_000 }),
        call(2, 2, f === "f2" ? "invalid" : "valid", { cost: null }),
      ]),
    ]),
  };
}

describe("prompt comparison", () => {
  it("pairs each fixture's arms, in arm order unless blind", () => {
    const r = run(["f1", "f2"]);
    const pairs = pairsOf(r, false);
    expect(pairs.map((p) => p.key)).toEqual([
      pairKey("f1", 1),
      pairKey("f2", 1),
    ]);
    expect(pairs[0]!.results.map((x) => x?.arm)).toEqual([
      "full",
      "curated-v1",
    ]);
  });

  it("shuffles blind pairs the same way every time, and not all one way", () => {
    const ids = Array.from({ length: 16 }, (_, i) => `f${i}`);
    const r = run(ids);
    const first = pairsOf(r, true).map((p) => p.results[0]?.arm);
    expect(pairsOf(r, true).map((p) => p.results[0]?.arm)).toEqual(first);
    expect(new Set(first)).toEqual(new Set(["full", "curated-v1"]));
  });

  it("adds up a result's calls, cache and first-try pass", () => {
    const [full, curated] = run(["f1"]).results;
    expect(resultCost(full!)).toMatchObject({
      cost: 2,
      calls: 1,
      cacheWrite: 400_000,
      firstPass: true,
    });
    expect(resultCost(curated!)).toMatchObject({
      cost: 0.1,
      calls: 2,
      unknown: 1,
      cacheRead: 150_000,
      firstPass: false,
    });
  });

  it("totals per arm: passes, cost per built tool and wins", () => {
    const r = run(["f1", "f2"]);
    r.ratings = {
      [pairKey("f1", 1)]: { winner: "curated-v1", at: 1 },
      [pairKey("f2", 1)]: { winner: "full", at: 2 },
    };
    r.results[0]!.score = 8;
    const [full, curated] = armTotals(r);
    expect(full).toMatchObject({
      arm: "full",
      passed: 2,
      firstPass: 2,
      cost: 4,
      costPerPass: 2,
      wins: 1,
      rated: 2,
      score: 8,
    });
    expect(curated).toMatchObject({
      arm: "curated-v1",
      passed: 1,
      firstPass: 0,
      calls: 4,
      unknownCalls: 2,
      wins: 1,
      score: null,
    });
    expect(curated!.costPerPass).toBeCloseTo(0.2);
  });

  it("accepts only prompt runs, and titles them by model", () => {
    expect(() => normalizePromptRun({ id: "x", suite: "models" })).toThrow();
    const r = normalizePromptRun(run(["f1"]));
    expect(promptRunTitle(r)).toBe(
      "claude-sonnet-5.5 · medium · full vs curated-v1",
    );
  });
});

describe("importing a run file again", () => {
  const result = (
    rep: number,
    more: Partial<PromptBenchResult> = {},
  ): PromptBenchResult => ({
    fixtureId: "f",
    arm: "a",
    rep,
    ok: true,
    seconds: 1,
    attempts: [],
    ...more,
  });
  const rated = (winner: string) => ({ winner, at: 1 });

  it("keeps the scores and pair ratings given in the account", () => {
    const run = (more: Partial<PromptBenchRun>) =>
      normalizePromptRun({ id: "r", suite: "prompt", settings: {}, ...more });
    const merged = keepPromptScores(
      run({
        results: [result(1), result(2, { score: 4 }), result(3)],
        ratings: { f__2: rated("b") },
      }),
      run({
        results: [result(1, { score: 8 }), result(2, { score: 9 })],
        ratings: { f__1: rated("a"), f__2: rated("a") },
      }),
    );
    // What the file says itself wins.
    expect(merged.results.map((r) => r.score)).toEqual([8, 4, undefined]);
    expect(merged.ratings).toEqual({ f__1: rated("a"), f__2: rated("b") });
    expect(keepPromptScores(run({ results: [result(1)] }), null)).toEqual(
      run({ results: [result(1)] }),
    );
  });

  it("keeps a model comparison's scores and notes", () => {
    const run = (more: object): BenchRun => ({
      id: "r",
      title: "",
      startedAt: "",
      source: "cli",
      prompts: [],
      setups: [],
      results: [
        {
          promptId: "p",
          setupId: "s",
          ok: true,
          seconds: 1,
          attempts: 1,
          ...more,
        },
      ],
    });
    expect(
      keepRunScores(run({}), run({ score: 7, note: "Nice" })).results[0],
    ).toMatchObject({ score: 7, note: "Nice" });
    expect(keepRunScores(run({}), null)).toEqual(run({}));
  });
});
