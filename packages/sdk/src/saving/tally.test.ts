import { describe, expect, it } from "vitest";
import { createTally, tallyWeight } from "./tally";
import { mulberry32 } from "../theory/random";

describe("lab.tally", () => {
  it("counts right answers per item and keeps only the last `keep`", () => {
    const tally = createTally(undefined, { keep: 5 });
    for (const right of [false, false, true, true, true, true, true])
      tally.add("m3", right);
    expect(tally.stats("m3")).toEqual({
      item: "m3",
      right: 5,
      total: 5,
      accuracy: 1,
    });
    expect(tally.stats("P5")).toEqual({
      item: "P5",
      right: 0,
      total: 0,
      accuracy: null,
    });
    expect(tally.toJSON()).toEqual({ m3: "11111" });
  });

  it("round-trips through saved data and ignores junk", () => {
    const saved = JSON.parse(
      JSON.stringify(createTally({ a: "101", b: "0" }).toJSON()),
    );
    const tally = createTally({ ...saved, junk: "abc", n: 3, empty: "" });
    expect(tally.entries().map((entry) => entry.item)).toEqual(["a", "b"]);
    expect(tally.stats("a").accuracy).toBeCloseTo(2 / 3);
    expect(createTally([1, 2]).entries()).toEqual([]);
    expect(createTally("x").entries()).toEqual([]);
  });

  it("lists the weakest items answered often enough, weakest first", () => {
    const tally = createTally({
      a: "1111",
      b: "1100",
      c: "0",
      d: "1000",
      e: "000",
    });
    expect(tally.weakest(5)).toEqual(["e", "d", "b"]);
    expect(tally.weakest(1, ["a", "b", "c"])).toEqual(["b"]);
    expect(tally.weakest(5, undefined, 1)).toEqual(["e", "c", "d", "b"]);
  });

  it("picks missed items more often than known ones, and avoids the previous pick", () => {
    const tally = createTally(
      { known: "1".repeat(20), missed: "0".repeat(20) },
      { random: mulberry32(7) },
    );
    const counts = { known: 0, missed: 0, fresh: 0 };
    for (let i = 0; i < 3000; i += 1)
      counts[tally.pick(["known", "missed", "fresh"] as const)] += 1;
    expect(counts.missed).toBeGreaterThan(counts.fresh);
    expect(counts.fresh).toBeGreaterThan(counts.known * 2);
    for (let i = 0; i < 50; i += 1)
      expect(tally.pick(["known", "missed"], String, "missed")).toBe("known");
    expect(tally.pick(["only"], String, "only")).toBe("only");
    expect(() => tally.pick([])).toThrow(RangeError);
  });

  it("picks objects by key", () => {
    const tally = createTally({ m3: "0000000000" }, { random: () => 0.999 });
    const items = [{ name: "P5" }, { name: "m3" }];
    expect(tally.pick(items, (item) => item.name).name).toBe("m3");
  });

  it("weights: 1 for an item always right, more for misses, unseen in between", () => {
    const tally = createTally({ good: "1".repeat(20), bad: "0".repeat(20) });
    expect(tally.weight("good")).toBe(1);
    expect(tally.weight("bad")).toBeGreaterThan(tally.weight("new"));
    expect(tally.weight("new")).toBeGreaterThan(1);
    expect(tallyWeight(0, 0)).toBe(3);
  });

  it("resets one item or all", () => {
    const tally = createTally({ a: "1", b: "0" });
    tally.reset("a");
    expect(Object.keys(tally.toJSON())).toEqual(["b"]);
    tally.reset();
    expect(tally.toJSON()).toEqual({});
  });
});
