// The prompt benchmark's fixtures, plan and spend guard, offline (no network, no spend).
import { describe, expect, it } from "vitest";
import type { ChatModel } from "@practice-lab/generator";
import { loadSources } from "../../apps/server/src/sources";
import { BENCH_FIXTURES, PILOT } from "./bench-fixtures";
import {
  armSizes,
  capChat,
  CapReached,
  costPlan,
  coverageRows,
  coverageSummary,
  fixtureBases,
  fixtureRequest,
  PILOT_SETTINGS,
  unknownCapabilities,
  worstCallUsd,
  OPUS_55_RATES,
  armsThatDontFit,
  KNOWN_PRICES,
  priceFromOpenRouter,
  ratesFor,
  readModelPrice,
  keyInfoFrom,
  paidKeyProblem,
} from "./bench-plan";

const sources = await loadSources();

describe("bench fixtures", () => {
  it("have unique ids and a 12-fixture pilot with every mode", () => {
    expect(new Set(BENCH_FIXTURES.map((f) => f.id)).size).toBe(
      BENCH_FIXTURES.length,
    );
    expect(PILOT).toHaveLength(12);
    for (const mode of ["create", "refine", "repair"])
      expect(PILOT.some((f) => f.mode === mode)).toBe(true);
    // Held-out fixtures exist for every mode too.
    for (const mode of ["create", "refine", "repair"])
      expect(BENCH_FIXTURES.some((f) => !f.pilot && f.mode === mode)).toBe(
        true,
      );
  });

  it("all build a request: bases exist and every repair breakage applies", () => {
    for (const fixture of BENCH_FIXTURES) {
      const request = fixtureRequest(
        fixture,
        fixtureBases(sources),
        PILOT_SETTINGS,
      );
      expect(request.mode).toBe(fixture.mode);
      if (request.mode === "repair") {
        expect(request.base.html).toContain(fixture.inject!.replace);
        expect(request.errors.length).toBeGreaterThan(0);
      }
    }
  });

  it("only name capabilities some template shows", () => {
    expect(unknownCapabilities(BENCH_FIXTURES, fixtureBases(sources))).toEqual(
      [],
    );
  });
});

describe("bench plan", () => {
  it("sizes the arms, scores coverage and prices the matrix", async () => {
    const sizes = await armSizes(
      sources,
      ["full", "curated-v1"],
      PILOT_SETTINGS,
    );
    const [full, curated] = sizes;
    // Was 0.4. The template reduction (10 December 2026) took 14 templates out of the full arm and
    // made two curated examples bigger (the merged Key Signatures and Chord Play-Along): about 47% now.
    expect(curated!.chars).toBeLessThan(full!.chars * 0.5);
    const plan = costPlan(PILOT, sizes, sources, PILOT_SETTINGS);
    expect(plan.evaluations).toBe(24);
    expect(plan.maxCalls).toBe(24 * 4);
    expect(plan.worstUsd).toBeGreaterThan(plan.typicalUsd);
    const summary = coverageSummary(
      coverageRows(PILOT, sources, ["full", "curated-v1"]),
    );
    expect(summary.find((s) => s.arm === "full")!.recall).toBe(1);
    expect(summary.find((s) => s.arm === "curated-v1")!.recall).toBeLessThan(1);
  });

  it("prices a worst call as a cold one-hour write plus the full output ceiling", () => {
    expect(
      worstCallUsd(
        3_000_000,
        { maxTokens: 10_000, worstCharsPerToken: 3 },
        OPUS_55_RATES,
      ),
    ).toBeCloseTo(8 + 0.2);
  });
});

describe("spend guard", () => {
  const reply = (cost?: number): ChatModel => ({
    async complete() {
      return {
        text: "",
        finishReason: "stop",
        ...(cost === undefined
          ? {}
          : {
              usage: {
                model: "m",
                promptTokens: 1,
                completionTokens: 1,
                cachedTokens: 0,
                cost,
              },
            }),
      };
    },
  });
  const request = (chars: number) => ({
    model: "m",
    effort: "low" as const,
    messages: [{ role: "user" as const, content: "x".repeat(chars) }],
  });
  const settings = { maxTokens: 1_000, worstCharsPerToken: 3 };

  it("stops before a call whose worst case would pass the cap", async () => {
    // Worst case of one call: 300k chars = 100k tokens × $8/M + 1k × $20/M = $0.82.
    const { model, state } = capChat(reply(0.5), { capUsd: 1.2, settings });
    await model.complete(request(300_000));
    expect(state.spentUsd).toBe(0.5);
    await expect(model.complete(request(300_000))).rejects.toThrow(CapReached);
    expect(state.calls).toBe(1);
  });

  it("counts a call with no reported cost at its worst case, and caps output", async () => {
    let asked: number | undefined;
    const chat: ChatModel = {
      async complete(r) {
        asked = r.maxTokens;
        return { text: "", finishReason: "stop" };
      },
    };
    const { model, state } = capChat(chat, { capUsd: 10, settings });
    await model.complete({ ...request(300_000), maxTokens: 64_000 });
    expect(asked).toBe(1_000);
    expect(state.unknownCalls).toBe(1);
    expect(state.spentUsd).toBeCloseTo(0.82);
  });
});

describe("model prices", () => {
  // Shaped like OpenRouter's model list entries (as read on 10 December 2026).
  const haiku = {
    id: "anthropic/claude-haiku-5.5",
    context_length: 1_000_000,
    pricing: {
      prompt: "0.0000001",
      completion: "0.0000005",
      input_cache_read: "0.00000001",
      input_cache_write: "0.000000125",
      input_cache_write_1h: "0.0000002",
      overrides: [
        {
          min_prompt_tokens: 100000,
          prompt: "0.0000005",
          completion: "0.0000025",
          input_cache_read: "0.00000005",
          input_cache_write: "0.000000625",
          input_cache_write_1h: "0.000001",
        },
      ],
    },
  };

  it("reads per-million prices and long-prompt tiers from OpenRouter's list", () => {
    const price = priceFromOpenRouter(haiku, "2026-12-10");
    expect(price.contextLength).toBe(1_000_000);
    expect(price.rates.input).toBe(0.1);
    expect(price.rates.cacheWrite1h).toBe(0.2);
    expect(price.rates.tiers?.[0]?.minPromptTokens).toBe(100_000);
    expect(ratesFor(price.rates, 99_999).output).toBe(0.5);
    expect(ratesFor(price.rates, 100_000).output).toBe(2.5);
    expect(ratesFor(price.rates, 400_000).cacheWrite1h).toBe(1);
    // The table copy matches what was read.
    expect(price.rates).toEqual(
      KNOWN_PRICES["anthropic/claude-haiku-5.5"]!.rates,
    );
  });

  it("assumes the dearest cache prices when OpenRouter lists none, and refuses a missing price", () => {
    const price = priceFromOpenRouter({
      id: "x/y",
      context_length: 200_000,
      pricing: { prompt: "0.000003", completion: "0.000015" },
    });
    expect(price.rates.cacheRead).toBe(3);
    expect(price.rates.cacheWrite1h).toBe(6);
    expect(() =>
      priceFromOpenRouter({
        id: "x/y",
        context_length: 1,
        pricing: { prompt: "0.1" },
      }),
    ).toThrow(/output/);
  });

  it("reads the live list (no key) and fails on an unknown model", async () => {
    const fake = (async () =>
      new Response(
        JSON.stringify({ data: [haiku] }),
      )) as unknown as typeof fetch;
    expect(
      (await readModelPrice("anthropic/claude-haiku-5.5", fake)).source,
    ).toBe("openrouter");
    await expect(readModelPrice("nope/none", fake)).rejects.toThrow(
      /doesn't list/,
    );
  });

  it("prices the worst call at the long-prompt tier and drops a model the full arm doesn't fit", async () => {
    const rates = priceFromOpenRouter(haiku).rates;
    // 600,000 chars at 3 per token = 200,000 tokens: the dear tier.
    expect(worstCallUsd(600_000, PILOT_SETTINGS, rates)).toBeCloseTo(
      (200_000 * 1 + 32_000 * 2.5) / 1e6,
    );
    const sizes = await armSizes(
      sources,
      ["full", "curated-v1"],
      PILOT_SETTINGS,
    );
    expect(
      armsThatDontFit(sizes, { contextLength: 1_000_000 }, PILOT_SETTINGS),
    ).toEqual([]);
    expect(
      armsThatDontFit(sizes, { contextLength: 200_000 }, PILOT_SETTINGS).map(
        (a) => a.variant,
      ),
    ).toContain("full");
  });
});

describe("key check", () => {
  it("takes the paid key (a total limit) and refuses the free one (monthly) or too little left", () => {
    const paid = keyInfoFrom({
      data: { limit: 300, limit_reset: null, usage: 40, limit_remaining: 260 },
    });
    expect(paid).toEqual({
      limit: 300,
      limitReset: null,
      usage: 40,
      limitRemaining: 260,
    });
    expect(paidKeyProblem(paid, 15)).toBeNull();
    expect(
      paidKeyProblem(
        keyInfoFrom({ data: { limit: 15, limit_reset: "monthly", usage: 3 } }),
        15,
      ),
    ).toMatch(/free key/);
    expect(
      paidKeyProblem(keyInfoFrom({ data: { limit: null, usage: 0 } }), 15),
    ).toMatch(/no credit limit/);
    expect(paidKeyProblem({ ...paid, limitRemaining: 10 }, 15)).toMatch(
      /less than/,
    );
  });
});
