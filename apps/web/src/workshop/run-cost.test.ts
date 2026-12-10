import { describe, expect, it } from "vitest";
import { describeCost } from "./run-cost";

describe("describeCost", () => {
  it("says what a paid build was charged, in credits, and what's left", () => {
    expect(
      describeCost({
        paid: true,
        credits: 9,
        chargedMicro: 90_000,
        balanceCredits: 1491,
      }),
    ).toBe("Cost 9 credits · 1,491 credits left");
    expect(describeCost({ paid: true, credits: 1, chargedMicro: 10_000 })).toBe(
      "Cost 1 credit",
    );
    expect(
      describeCost({
        paid: true,
        credits: 0,
        chargedMicro: 3_000,
        balanceCredits: 1,
      }),
    ).toBe("Cost under 1 credit · 1 credit left");
    expect(describeCost({ paid: true, credits: 0, chargedMicro: 0 })).toBe(
      "No credits were used.",
    );
  });

  it("counts free builds left, and stays quiet when it can't tell", () => {
    expect(describeCost({ paid: false, kind: "build", buildsLeft: 1 })).toBe(
      "Free build: 1 left",
    );
    expect(describeCost({ paid: false, kind: "build" })).toBe("Free build");
    expect(describeCost({ paid: false, kind: "repair" })).toBe(
      "Free fix: no charge",
    );
    expect(describeCost({ paid: false, kind: "assist" })).toBeNull();
    expect(describeCost(undefined)).toBeNull();
  });
});
