import { describe, expect, it } from "vitest";
import { describeCost, totalCost, withTotal } from "./run-cost";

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

  it("says so when our free budget finished a build the credits couldn't, its fixes included", () => {
    const cost = {
      paid: true,
      credits: 35,
      chargedMicro: 350_000,
      balanceCredits: 25,
      finishedFree: true,
    } as const;
    const said =
      "Cost 35 credits · 25 credits left. Your credits ran out part-way, so our free budget finished it: the rest cost you nothing.";
    expect(describeCost(cost)).toBe(said);
    const fixed = {
      earlierCosts: [{ cost }],
      cost: { paid: false, kind: "repair" } as const,
    };
    expect(describeCost(totalCost(fixed))).toBe(said);
    expect(describeCost({ ...cost, credits: 0, chargedMicro: 0 })).toBe(
      "Our free budget built your tool: no credits were used.",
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

describe("withTotal", () => {
  const alone = { paid: true, credits: 24, chargedMicro: 170_000 } as const;
  const total = { paid: true, credits: 31, chargedMicro: 220_000 } as const;
  const state = { cost: alone, costRun: "run-1", costPending: true };
  it("shows one cost, the picture included, once the picture is done with", () => {
    expect(withTotal(state, "run-1", total)).toEqual({
      cost: total,
      costRun: "run-1",
      costPending: false,
    });
  });
  it("shows the build alone when no picture was charged, and ignores another build's", () => {
    expect(withTotal(state, "run-1")).toEqual({ ...state, costPending: false });
    expect(withTotal(state, "run-2", total)).toBe(state);
    expect(withTotal(state, undefined, total)).toBe(state);
  });
});
