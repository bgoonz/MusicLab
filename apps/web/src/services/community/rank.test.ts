import { describe, expect, it } from "vitest";
import { rankScore } from "./community";

describe("rankScore", () => {
  it("doesn't rank a single 10 above many 9s", () => {
    expect(rankScore({ average: 9, count: 20 })).toBeGreaterThan(
      rankScore({ average: 10, count: 1 }),
    );
  });
  it("puts unrated tools last", () => {
    expect(rankScore({ average: null, count: 0 })).toBeLessThan(
      rankScore({ average: 1, count: 1 }),
    );
    expect(rankScore(undefined)).toBe(-1);
  });
});
