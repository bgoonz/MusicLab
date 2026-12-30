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
