import { describe, expect, it } from "vitest";
import { rangeFill } from "./range-fill";

describe("rangeFill", () => {
  it("is where the value stands between min and max", () => {
    expect(rangeFill("50", "0", "100")).toBe(0.5);
    expect(rangeFill("0", "-24", "24")).toBe(0.5);
    expect(rangeFill("0.25", "0", "1")).toBe(0.25);
  });
  it("uses the browser's 0 to 100 when a slider names no ends", () => {
    expect(rangeFill("30", "", "")).toBe(0.3);
  });
  it("stays between the ends, and 0 for a slider with no room", () => {
    expect(rangeFill("9", "0", "5")).toBe(1);
    expect(rangeFill("1", "1", "1")).toBe(0);
  });
});
