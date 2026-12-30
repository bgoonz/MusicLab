import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { pattern } from "../packages/sdk/src/music/patterns";
import { cutScript, runScript, standIn } from "./cut-script";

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

describe("Groove Pads: a saved groove", () => {
  const beats = (swing: number) => {
    const row = [1, 1, 1, 1, ...Array(12).fill(0)];
    return runScript(
      `${cutScript("groove-pads.html", "function groove(")} return groove(1);`,
      {
        swing: { value: swing },
        pattern: [[row]],
        barCount: () => 1,
        DRUMS: ["hihat"],
        lab: { patterns: { pattern } },
      },
    ).events.map((event: { beat: number }) => event.beat);
  };
  it("swings as far as the clock does: up to the last triplet of each eighth", () => {
    expect(beats(0)).toEqual([0, 0.25, 0.5, 0.75]);
    const full = beats(100);
    expect(full[1]).toBeCloseTo(0.25 + 0.5 / 3);
    expect(full[3]).toBeCloseTo(0.75 + 0.5 / 3);
  });
});

describe("Groove Pads: the band drops out and comes back", () => {
  /** Plays 1 bar on, 1 off. `late`: how late (s) the taps are; `switchTo`: the drop-out chosen while it plays. */
  function play({ late = 0, bars = 3, stopAt = Infinity, switchAt = -1 } = {}) {
    const on: Record<string, (() => void)[]> = {};
    let onBeat: (event: Record<string, unknown>) => void = () => {};
    let changed = () => {};
    const scored: { beats: number[]; taps: number[] }[] = [];
    const dropout = {
      value: "1-1",
      addEventListener: (_: string, then: () => void) => (changed = then),
    };
    const scope: Record<string, any> = {
      taps: [],
      silent: [],
      bandOut: false,
      returned: null,
      $dropout: dropout,
      $: () => standIn(),
      showDrift: (result: (typeof scored)[number]) => scored.push(result),
      lab: standIn({
        clock: standIn({
          bpm: 60,
          onBeat: (then: typeof onBeat) => (onBeat = then),
          on: (type: string, then: () => void) => (on[type] ??= []).push(then),
        }),
        score: {
          match: (beats: { time: number }[], taps: number[]) => ({
            beats: beats.map((beat) => beat.time),
            taps,
          }),
        },
      }),
    };
    const cut = (head: string) => cutScript("groove-pads.html", head);
    runScript(
      [
        cut("const cycle = () =>"),
        cut("lab.clock.onBeat("),
        cut("function scoreReturn() {"),
        cut("function bandIn() {"),
        cut('$dropout.addEventListener("change"'),
        cut('lab.clock.on("stop"'),
      ].join("\n"),
      scope,
    );
    for (let time = 0; time < bars * 4 && time < stopAt; time++) {
      onBeat({
        ...{ time, bar: Math.floor(time / 4), beat: time % 4 },
        ui: (draw: () => void) => draw(),
      });
      if (time === switchAt) {
        dropout.value = "1-2";
        changed();
      }
      scope.taps.push(time + late); // heard after the beat's own drawing
    }
    if (stopAt < Infinity) on.stop!.forEach((then) => then());
    return scored;
  }

  it("scores the return with a tap that lands on it, or after it", () => {
    const [first, ...rest] = play({ late: 0.05 });
    expect(rest).toEqual([]);
    expect(first!.beats).toEqual([4, 5, 6, 7, 8]);
    expect(first!.taps.at(-1)).toBeCloseTo(8.05);
  });
  it("scores it when Stop comes straight after the return", () => {
    expect(play({ stopAt: 9 })).toHaveLength(1);
    expect(play({ stopAt: 7 })).toEqual([]); // stopped while the band was out
  });
  it("doesn't score bars the band played, after another drop-out is chosen", () => {
    expect(play({ switchAt: 5 })).toEqual([]);
  });
});
