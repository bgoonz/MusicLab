import { describe, expect, it } from "vitest";
import { explainFree, freeBuildsSummary } from "./free-ai";

describe("free build wording", () => {
  it("names one model plainly, without repeating the count", () => {
    const summary = freeBuildsSummary({
      limit: 2,
      tiers: [
        { model: "anthropic/claude-opus-5.5", effort: "high", builds: 2 },
      ],
      assists: {
        model: "deepseek/deepseek-v4.1-flash",
        effort: "medium",
        builds: 10,
      },
    });
    expect(summary).toMatch(/^2 free AI tool builds on Claude Opus 5\.5/);
    expect(summary).not.toContain(": 2 on");
  });

  it("lists several models in order", () => {
    expect(
      freeBuildsSummary({
        limit: 12,
        tiers: [
          { model: "anthropic/claude-opus-5.5", effort: "high", builds: 2 },
          { model: "openai/gpt-6.2-sol", effort: "medium", builds: 10 },
        ],
        assists: {
          model: "deepseek/deepseek-v4.1-flash",
          effort: "medium",
          builds: 10,
        },
      }),
    ).toMatch(
      /^12 free AI tool builds: the first 2 on Claude Opus 5\.5.*, then 10 on /,
    );
  });

  it("says who can build free, with and without the monthly pool", () => {
    const offer = {
      limit: 2,
      tiers: [
        { model: "anthropic/claude-opus-5.5", effort: "medium", builds: 2 },
      ],
      assists: {
        model: "deepseek/deepseek-v4.1-flash",
        effort: "medium",
        builds: 10,
      },
    } as const;
    const without = explainFree({ ...offer, tiers: [...offer.tiers] }).join(
      " ",
    );
    expect(without).toContain("Free AI needs an account");
    expect(without).not.toContain("pool");
    const withPool = explainFree({
      ...offer,
      tiers: [...offer.tiers],
      pool: { perDay: 2 },
    }).join(" ");
    // True while the pool has money and once it's empty.
    expect(withPool).toContain("while the month's shared pool lasts");
    expect(withPool).not.toContain("Free AI needs an account");
  });
});
