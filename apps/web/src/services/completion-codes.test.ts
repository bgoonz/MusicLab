import { describe, expect, it } from "vitest";
import { describeCode } from "./completion-codes";

describe("describeCode", () => {
  const good = {
    valid: true,
    shareId: "s1",
    uid: "u1",
    title: "Scales",
    seconds: 1650,
    at: Date.UTC(2026, 11, 3, 15),
  };
  it("confirms a matching code with its minutes", () => {
    const result = describeCode(good, "s1", "u1");
    expect(result.ok).toBe(true);
    expect(result.text).toContain("Signed time report");
    expect(result.text).toContain("at least 27 min");
    expect(result.text).toContain("not whether anyone practiced");
  });
  it("refuses tampered codes, other routines and other students", () => {
    expect(describeCode({ valid: false }, "s1").ok).toBe(false);
    expect(describeCode(good, "s2").text).toContain("different routine");
    expect(describeCode(good, "s1", "u9").text).toContain("different student");
    expect(describeCode(null, "s1").ok).toBe(false);
  });
});
