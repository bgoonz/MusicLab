import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Groove Pads' number of bars: the template's own resizeBars (the block between `bars:start` and
 * `bars:end`, pure, so it runs here as is).
 */
const source = readFileSync(
  new URL("./groove-pads.html", import.meta.url),
  "utf8",
);
const block = /\/\* bars:start \*\/([\s\S]*?)\/\* bars:end \*\//.exec(
  source,
)![1]!;
type Rows = number[][];
const resizeBars = new Function(`${block}; return resizeBars;`)() as (
  pattern: Rows[],
  from: number,
  to: number,
) => Rows[];

/** A one-drum bar, told apart by its first step. */
const bar = (mark: number): Rows => [[mark, 0]];
const marks = (pattern: Rows[]) => pattern.map((rows) => rows[0]![0]);

describe("Groove Pads: resizeBars", () => {
  it("repeats what's there when it grows", () => {
    expect(marks(resizeBars([bar(1)], 1, 4))).toEqual([1, 1, 1, 1]);
    expect(marks(resizeBars([bar(1), bar(2)], 2, 4))).toEqual([1, 2, 1, 2]);
  });

  it("makes the new bars copies, so changing one leaves the others", () => {
    const grown = resizeBars([bar(1)], 1, 2);
    grown[1]![0]![0] = 2;
    expect(marks(grown)).toEqual([1, 2]);
  });

  it("keeps the bars past the end, and brings them back", () => {
    const four = [bar(1), bar(1), bar(2), bar(1)];
    const two = resizeBars(four, 4, 2);
    expect(marks(two).slice(0, 2)).toEqual([1, 1]);
    expect(marks(resizeBars(two, 2, 4))).toEqual([1, 1, 2, 1]);
  });

  it("repeats the first bar as it is now when the hidden ones were only repeats", () => {
    const one = resizeBars([bar(1), bar(1)], 2, 1);
    expect(marks(one)).toEqual([1]);
    one[0]![0]![0] = 2;
    expect(marks(resizeBars(one, 1, 4))).toEqual([2, 2, 2, 2]);
  });
});
