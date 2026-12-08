import { describe, expect, it } from "vitest";
import { buildsOn, freeBuildsSummary } from "./free-ai";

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
      buildsOn([
        { model: "anthropic/claude-opus-5.5", builds: 2 },
        { model: "openai/gpt-6.2-sol", builds: 10 },
      ]),
    ).toMatch(/^: the first 2 on Claude Opus 5\.5.*, then 10 on /);
  });
});
