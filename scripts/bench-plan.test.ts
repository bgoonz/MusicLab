// The prompt benchmark's fixtures, plan and spend guard, offline (no network, no spend).
import { describe, expect, it } from "vitest";
import type { ChatModel } from "@practice-lab/generator";
import { loadSources } from "../apps/server/src/sources";
import { BENCH_FIXTURES, PILOT } from "./bench-fixtures";
import {
  armSizes,
  capChat,
  CapReached,
  costPlan,
  coverageRows,
  coverageSummary,
  fixtureRequest,
  PILOT_SETTINGS,
  unknownCapabilities,
  worstCallUsd,
  OPUS_55_RATES,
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
        sources.templates,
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
    expect(unknownCapabilities(BENCH_FIXTURES, sources.templates)).toEqual([]);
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
    expect(curated!.chars).toBeLessThan(full!.chars * 0.4);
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
