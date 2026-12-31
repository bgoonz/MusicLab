import { describe, expect, it } from "vitest";
import { createRandom, mulberry32 } from "./random";

describe("pickNew", () => {
  it("returns when every item equals the previous one", () => {
    expect(createRandom(mulberry32(1)).pickNew(["a", "a"], "a")).toBe("a");
  });

  it("still avoids the previous item when it can", () => {
    const random = createRandom(mulberry32(7));
    for (let i = 0; i < 50; i++)
      expect(random.pickNew(["a", "b", "a"], "a")).toBe("b");
  });
});

describe("pickOther", () => {
  const random = createRandom(mulberry32(3));
  it("never gives the previous item, and nothing when there is no other", () => {
    for (let i = 0; i < 50; i++)
      expect(random.pickOther(["a", "b", "a"], "a")).toBe("b");
    expect(random.pickOther(["a"], "a")).toBeUndefined();
    expect(random.pickOther([], "a")).toBeUndefined();
    expect(random.pickOther(["a"], undefined)).toBe("a");
    expect(random.pickOther(["a"], null)).toBe("a");
  });
  it("goes by `same` when given", () => {
    const items = [{ name: "a" }, { name: "b" }];
    const same = (item: { name: string }, last: string) => item.name === last;
    for (let i = 0; i < 20; i++)
      expect(random.pickOther(items, "a", same)).toBe(items[1]);
  });
});
