import { describe, expect, it } from "vitest";
import { cacheVerdict, type BuildUsageSummary } from "./BuildUsage";

const summary = (cacheCostRatio: number | null): BuildUsageSummary => ({
  days: 7,
  builds: 0,
  calls: 0,
  costMicro: 0,
  byVariant: [],
  medianGapMinutes: null,
  within5m: null,
  within1h: null,
  cacheCostRatio,
});

describe("cacheVerdict", () => {
  it("says whether the 1-hour cache is paying for itself", () => {
    expect(cacheVerdict(summary(null))).toMatch(/No cache activity/);
    expect(cacheVerdict(summary(0.4))).toBe(
      "Caching paid 40% of the uncached price for the prompt.",
    );
    expect(cacheVerdict(summary(1.6))).toMatch(/too far apart/);
  });
});
