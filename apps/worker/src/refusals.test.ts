import { describe, expect, it } from "vitest";
import { OpenRouterError, upstreamDetail } from "@practice-lab/generator";
import { classifyRefusal, upstreamReason } from "./refusals";

describe("telling OpenRouter's refusals apart", () => {
  it("a 402 is a spending limit", () => {
    expect(
      classifyRefusal(
        new OpenRouterError("out", 402, undefined, {
          code: 402,
          message: "Insufficient credits",
        }),
      ),
    ).toBe("spending_limit");
  });

  it("a 403 moderation refusal is content_refused, by its reasons or its message", () => {
    expect(
      classifyRefusal(
        new OpenRouterError("x", 403, undefined, {
          code: 403,
          message: "Your input was flagged",
          reasons: ["violence"],
        }),
      ),
    ).toBe("content_refused");
    expect(
      classifyRefusal(
        new OpenRouterError("x", 403, undefined, {
          message: "This model requires moderation. Input flagged.",
        }),
      ),
    ).toBe("content_refused");
  });

  it("a 403 key limit is a spending limit", () => {
    expect(
      classifyRefusal(
        new OpenRouterError("Key limit exceeded", 403, undefined, {
          code: 403,
          message: "Key limit exceeded",
        }),
      ),
    ).toBe("spending_limit");
    expect(
      classifyRefusal(new OpenRouterError("Key limit exceeded", 403)),
    ).toBe("spending_limit");
  });

  it("a 402 sent mid-stream counts too; other failures aren't refusals", () => {
    expect(
      classifyRefusal(
        new OpenRouterError("stopped", undefined, true, {
          code: 402,
          message: "Insufficient credits",
        }),
      ),
    ).toBe("spending_limit");
    expect(classifyRefusal(new OpenRouterError("overloaded", 503))).toBeNull();
    expect(classifyRefusal(new Error("boom"))).toBeNull();
  });

  it("keeps OpenRouter's code, message and reasons, but never the flagged input", () => {
    const detail = upstreamDetail({
      code: 403,
      message: "flagged",
      metadata: {
        reasons: ["violence"],
        flagged_input: "the user's prompt",
        provider_name: "OpenAI",
      },
    });
    expect(detail).toEqual({
      code: 403,
      message: "flagged",
      reasons: ["violence"],
      provider: "OpenAI",
    });
    const reason = upstreamReason(
      new OpenRouterError("x", 403, undefined, detail),
    );
    expect(reason).toBe(
      "content_refused: status 403; code 403; reasons violence; provider OpenAI; flagged",
    );
    expect(reason).not.toContain("prompt");
    expect(upstreamReason(new Error("boom"))).toBe("Error: boom");
  });
});
