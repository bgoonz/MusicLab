import { describe, expect, it } from "vitest";
import { random } from "./random";

describe("seeded random", () => {
  it("gives the same sequence for the same seed", () => {
    const a = random.seeded("week-49");
    const b = random.seeded("week-49");
    const notes = ["C", "D", "E", "F", "G", "A", "B"];
    const runA = Array.from({ length: 20 }, () => [a.int(1, 100), a.pick(notes), a.chance(0.5)]);
    const runB = Array.from({ length: 20 }, () => [b.int(1, 100), b.pick(notes), b.chance(0.5)]);
    expect(runA).toEqual(runB);
    expect(random.seeded(7).shuffle(notes)).toEqual(random.seeded(7).shuffle(notes));
  });

  it("gives different sequences for different seeds", () => {
    const a = Array.from({ length: 10 }, (_, i) => random.seeded("a").int(0, 1_000_000) + i);
    const b = Array.from({ length: 10 }, (_, i) => random.seeded("b").int(0, 1_000_000) + i);
    expect(a).not.toEqual(b);
  });

  it("spreads values across the range", () => {
    const r = random.seeded("spread");
    const counts = new Array(10).fill(0);
    for (let i = 0; i < 10_000; i++) counts[r.int(0, 9)]++;
    for (const count of counts) expect(count).toBeGreaterThan(850);
    for (const count of counts) expect(count).toBeLessThan(1150);
    const f = r.float(2, 3);
    expect(f).toBeGreaterThanOrEqual(2);
    expect(f).toBeLessThan(3);
  });

  it("keeps the helpers' guarantees", () => {
    const r = random.seeded(1);
    const items = [1, 2, 3, 4, 5];
    expect(new Set(r.sample(items, 5)).size).toBe(5);
    let previous: number | undefined;
    for (let i = 0; i < 50; i++) {
      const next = r.pickNew(items, previous);
      expect(next).not.toBe(previous);
      previous = next;
    }
    expect(() => r.pick([])).toThrow(RangeError);
  });

  it("refuses unusable seeds and makes readable ones", () => {
    expect(() => random.seeded(Number.NaN)).toThrow(TypeError);
    expect(random.makeSeed()).toMatch(/^[a-z2-9]{6}$/);
    expect(random.makeSeed(10)).toHaveLength(10);
  });
});
