import { describe, expect, it } from "vitest";
import { standIn } from "./stand-in";

interface Real {
  add(a: number, b: number): number;
  size: number;
}

describe("a stand-in for a part that isn't loaded", () => {
  it("can be passed around, copied, bound and awaited before it is there", async () => {
    let real: Real | undefined;
    const part = standIn<Real>("lab.part", "object", () => real);
    expect(typeof part).toBe("object");
    expect({ ...part }).toEqual({});
    expect(await Promise.resolve(part)).toBe(part);
    expect(String(Object.keys(part))).toBe("");
    const call = standIn<(n: number) => number>("lab.call", "function", () =>
      real ? (n) => real!.add(n, 1) : undefined,
    );
    expect(typeof call).toBe("function");
    const bound = call.bind(null);
    expect(() => call(1)).toThrow("lab.call is still loading");
    expect(() => part.add(1, 2)).toThrow("lab.part is still loading");
    real = { add: (a, b) => a + b, size: 2 };
    expect(part.add(1, 2)).toBe(3);
    expect(bound(4)).toBe(5);
    expect(Object.keys(part)).toEqual(["add", "size"]);
    expect({ ...part }.size).toBe(2);
  });

  it("works on a frozen real part", () => {
    const real = Object.freeze({ kinds: Object.freeze(["a"]) });
    const part = standIn("lab.part", "object", () => real);
    expect(part.kinds).toEqual(["a"]);
    expect(Object.getOwnPropertyDescriptor(part, "kinds")?.value).toEqual([
      "a",
    ]);
  });

  it("answers what it can meanwhile", () => {
    const part = standIn<{ get(name: string): unknown }>(
      "lab.parts",
      "object",
      () => undefined,
      { get: () => undefined },
    );
    expect(part.get("drums")).toBeUndefined();
  });
});
