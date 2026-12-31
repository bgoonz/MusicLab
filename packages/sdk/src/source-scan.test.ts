import { describe, expect, it } from "vitest";
import { hidesNames, matchesAfter } from "./source-scan";

describe("matches with a look at the character before", () => {
  /** Strings of these pieces, the same ones every run. */
  function* strings(pieces: string[], count: number) {
    let seed = 7;
    const next = (below: number) =>
      (seed = (seed * 16807) % 2147483647) % below;
    for (let i = 0; i < count; i += 1)
      yield Array.from(
        { length: 1 + next(14) },
        () => pieces[next(pieces.length)]!,
      ).join("");
  }

  it("finds what a lookbehind finds, at the same places", () => {
    const patterns = [
      String.raw`L\s*(?:\?\.\s*)?\[\s*(\w+)?`,
      String.raw`L\s*=\s*(?:async\s*)?\(`,
      String.raw`(\w+)\s*\(`,
    ];
    let found = 0;
    for (const text of strings(
      ["L", "L", "a", "$", ".", "?.", " ", "[", "]", "=", "(", ")", "async "],
      5000,
    ))
      for (const pattern of patterns) {
        const seen = (matches: Iterable<RegExpMatchArray>) =>
          [...matches].map((match) => [match.index, ...match]);
        const mine = seen(
          matchesAfter(
            text,
            new RegExp(pattern, "g"),
            (before) => !/[\w$.]/.test(before),
          ),
        );
        found += mine.length;
        expect(mine, `${pattern} in ${text}`).toEqual(
          seen(text.matchAll(new RegExp(`(?<![\\w$.])${pattern}`, "g"))),
        );
      }
    expect(found).toBeGreaterThan(500);
  });

  it("tells lab itself from another object's lab, and a spread from a property", () => {
    const indexed = (code: string) => hidesNames(`${code}; made[k]()`);
    expect(indexed("run(lab)")).toBe(true);
    expect(indexed("run(...lab)")).toBe(true);
    expect(indexed("run(... lab)")).toBe(true);
    expect(indexed("run(x.lab)")).toBe(false);
    expect(indexed("run(x\n  . lab)")).toBe(false);
    expect(indexed("run(mylab, $lab, a-lab)")).toBe(false);
  });
});
