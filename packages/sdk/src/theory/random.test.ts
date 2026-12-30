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
