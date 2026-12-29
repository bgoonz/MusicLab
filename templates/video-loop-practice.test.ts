import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cutScript } from "./cut-script";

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

/** The keys and the loop nudges: the block between `loop-keys:start` and `loop-keys:end`. */
const keysBlock =
  /\/\* loop-keys:start \*\/([\s\S]*?)\/\* loop-keys:end \*\//.exec(
    source,
  )?.[1];
const { loopKey, moveLoop, nextRate } = new Function(
  `${keysBlock}; return { loopKey, moveLoop, nextRate };`,
)() as {
  loopKey: (event: Record<string, unknown>) => Record<string, unknown> | null;
  moveLoop: (
    range: { start: number; end: number },
    which: "start" | "end",
    at: number,
    duration: number,
    nudge?: boolean,
  ) => { start: number; end: number };
  nextRate: (rate: number, by: number) => number;
};

describe("Loop a Passage: keys", () => {
  const key = (k: string, extra: Record<string, unknown> = {}) =>
    loopKey({ key: k, target: { closest: () => null }, ...extra });

  it("maps the keys to their jobs", () => {
    expect(key("[")).toEqual({ do: "start" });
    expect(key("]")).toEqual({ do: "end" });
    expect(key("ArrowLeft")).toEqual({ do: "seek", by: -2 });
    expect(key("ArrowRight")).toEqual({ do: "seek", by: 2 });
    expect(key(",")).toEqual({ do: "seek", by: -0.1 });
    expect(key(".")).toEqual({ do: "seek", by: 0.1 });
    expect(key("m")).toEqual({ do: "mark" });
    expect(key("3")).toEqual({ do: "phrase", n: 3 });
    expect(key("0")).toBeNull();
    expect(key("-")).toEqual({ do: "speed", by: -1 });
    expect(key("=")).toEqual({ do: "speed", by: 1 });
    expect(key("a")).toBeNull();
  });

  it("leaves keys alone with a modifier, while typing, or once handled", () => {
    for (const modifier of ["shiftKey", "ctrlKey", "altKey", "metaKey"])
      expect(key("[", { [modifier]: true })).toBeNull();
    expect(key("[", { defaultPrevented: true })).toBeNull();
    const inField = { closest: (s: string) => (s.includes("input") ? {} : null) };
    expect(key("ArrowLeft", { target: inField })).toBeNull();
  });
});

describe("Loop a Passage: moving the loop's ends", () => {
  it("sets an end where asked, to the hundredth", () => {
    expect(moveLoop({ start: 2, end: 8 }, "start", 3.456, 20)).toEqual({
      start: 3.46,
      end: 8,
    });
    expect(moveLoop({ start: 2, end: 8 }, "end", 9.05, 20)).toEqual({
      start: 2,
      end: 9.05,
    });
  });

  it("stays inside the file", () => {
    expect(moveLoop({ start: 0, end: 8 }, "start", -0.05, 20, true)).toEqual({
      start: 0,
      end: 8,
    });
    expect(moveLoop({ start: 2, end: 20 }, "end", 20.05, 20, true)).toEqual({
      start: 2,
      end: 20,
    });
  });

  it("a key past the other end loops on from there; a nudge stops short", () => {
    expect(moveLoop({ start: 2, end: 8 }, "start", 10, 20)).toEqual({
      start: 10,
      end: 20,
    });
    expect(moveLoop({ start: 6, end: 8 }, "end", 3, 20)).toEqual({
      start: 0,
      end: 3,
    });
    expect(moveLoop({ start: 7.9, end: 8 }, "start", 7.95, 20, true)).toEqual({
      start: 7.9,
      end: 8,
    });
    expect(moveLoop({ start: 6, end: 6.1 }, "end", 6.05, 20, true)).toEqual({
      start: 6,
      end: 6.1,
    });
  });

  it("speed steps 5% on the 5% grid, within 25%–200%", () => {
    expect(nextRate(0.75, 1)).toBe(0.8);
    expect(nextRate(0.75, -1)).toBe(0.7);
    expect(nextRate(0.72, 1)).toBe(0.75);
    expect(nextRate(0.25, -1)).toBe(0.25);
    expect(nextRate(2, 1)).toBe(2);
  });
});

describe("Loop a Passage: best full pass", () => {
  /** The speed of the pass that just ended: the player steps up as it ends, in the same message. */
  const played = (before: number, after: number) =>
    new Function(
      "before",
      "next",
      `${cutScript("video-loop-practice.html", "const played = Math.round(")} return played;`,
    )(
      { rate: before },
      { rate: after, trainer: { from: 0.7, to: 1, step: 0.05 } },
    );

  it("is the speed the pass was played at", () => {
    expect(played(0.7, 0.75)).toBe(70);
    expect(played(0.95, 1)).toBe(95);
  });
  it("reaches the target once a pass is played there", () => {
    expect(played(1, 1)).toBe(100);
  });
  it("is right when the last step is a short one", () => {
    expect(played(0.98, 1)).toBe(98);
  });
});
