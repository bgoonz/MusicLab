import { describe, expect, it } from "vitest";
import { PRACTICE_DAYS_KEY, practiceDay } from "./practice-days";

function storage(seed: Record<string, string> = {}) {
  const items = new Map(Object.entries(seed));
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  } as unknown as Storage & { items: Map<string, string> };
}

/** Noon on the musician's own calendar, `n` days after 1 December. */
const on = (n: number) => new Date(2026, 11, 1 + n, 12);

describe("counting people who come back to practice", () => {
  it("counts the first practice once, and nothing again that day or the next", () => {
    const store = storage();
    expect(practiceDay(on(0), store)).toBe("practice_first");
    expect(practiceDay(on(0), store)).toBeNull();
    expect(practiceDay(on(1), store)).toBeNull();
  });

  it("counts one return on days 2 to 7 and one on days 8 to 28", () => {
    const store = storage();
    practiceDay(on(0), store);
    expect(practiceDay(on(2), store)).toBe("practice_return_d2_7");
    for (const n of [2, 3, 7]) expect(practiceDay(on(n), store)).toBeNull();
    expect(practiceDay(on(8), store)).toBe("practice_return_w2_4");
    for (const n of [9, 28, 29, 400])
      expect(practiceDay(on(n), store)).toBeNull();
  });

  it("counts the window a return falls in, and nothing after day 28", () => {
    const late = storage();
    practiceDay(on(0), late);
    expect(practiceDay(on(7), late)).toBe("practice_return_d2_7");
    const skipped = storage();
    practiceDay(on(0), skipped);
    expect(practiceDay(on(28), skipped)).toBe("practice_return_w2_4");
    const gone = storage();
    practiceDay(on(0), gone);
    expect(practiceDay(on(29), gone)).toBeNull();
  });

  it("keeps two dates and nothing else", () => {
    const store = storage();
    practiceDay(on(0), store);
    practiceDay(on(5), store);
    expect([...store.items]).toEqual([
      [PRACTICE_DAYS_KEY, '{"first":"2026-12-01","counted":"2026-12-06"}'],
    ]);
  });

  it("starts over from a marker it can't read, and counts nothing without storage", () => {
    expect(practiceDay(on(0), storage({ [PRACTICE_DAYS_KEY]: "{oops" }))).toBe(
      "practice_first",
    );
    const full = storage();
    full.setItem = () => {
      throw new Error("QuotaExceededError");
    };
    expect(practiceDay(on(0), full)).toBeNull();
    const closed = {
      getItem: () => {
        throw new Error("SecurityError");
      },
    } as unknown as Storage;
    expect(practiceDay(on(0), closed)).toBeNull();
  });
});
