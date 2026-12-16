import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Loop a Passage (My recording): where Play starts, from the block between `rate-math:start` and
 * `rate-math:end` (pure, so it runs here as is). The player takes rates from 0.25 to 2 only.
 */
const source = readFileSync(
  new URL("./video-loop-practice.html", import.meta.url),
  "utf8",
);
const block = /\/\* rate-math:start \*\/([\s\S]*?)\/\* rate-math:end \*\//.exec(
  source,
)?.[1];

describe("Loop a Passage: starting speed", () => {
  it("stays in the player's 25%–200%, so the recording still opens", () => {
    expect(block).toBeDefined();
    const startingRate = new Function(`${block}; return startingRate;`)() as (
      start: Record<string, unknown>,
    ) => number;
    expect(startingRate({ speed: 60, from: 0 })).toBe(0.6);
    expect(startingRate({ speed: 60, from: 80 })).toBe(0.8);
    expect(startingRate({})).toBe(0.75);
    // "Speed up from" allows 5–20%, below what the player plays.
    expect(startingRate({ speed: 60, from: 5 })).toBe(0.25);
    expect(startingRate({ speed: 60, from: 20 })).toBe(0.25);
  });
});
