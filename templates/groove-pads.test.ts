import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { matchPerformance, timingWords } from "../packages/sdk/src/input/match";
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

describe("Groove Pads: what a drop-out says", () => {
  /** Four silent beats and the return, at 60 BPM from 4 s, with these taps. */
  const drift = (taps: number[]) => {
    const line = { textContent: "" };
    runScript(
      `${cutScript("groove-pads.html", "function showDrift(")} showDrift(result);`,
      {
        result: matchPerformance(
          [4, 5, 6, 7, 8].map((time) => ({ time })),
          taps,
        ),
        dropouts: 0,
        drifts: [],
        $: () => line,
        lab: { score: { words: timingWords } },
      },
    );
    return line.textContent;
  };
  it("tells the silent beats from the return", () => {
    expect(drift([4, 5, 6, 7, 8.06])).toBe(
      "While silent: 4 of 4 beats, you got it. On its return: 60 ms late.",
    );
    expect(drift([8])).toBe(
      "While silent: 0 of 4 beats. On its return: you got it.",
    );
  });
  it("says when the return was missed", () => {
    expect(drift([4, 5, 6, 7])).toBe(
      "While silent: 4 of 4 beats, you got it. You missed the beat it came back on.",
    );
  });
});

describe("Groove Pads: the session's result", () => {
  const cut = (head: string) =>
    cutScript("groove-pads.html", head, "// This session, for the practice");
  function play(bpms: number[], dropouts = 0, stopped = true) {
    let beat = (_: object) => {};
    let bar = (_: object) => {};
    let stop = () => {};
    let summary = "";
    runScript(
      `${cut("let barsPlayed =")} ${cut("lab.clock.onBeat(")} ${cut('lab.clock.every("1m"')} ${cut('lab.clock.on("stop"')} ${cut("function report() {")}`,
      {
        dropouts,
        drifts: dropouts ? [12] : [],
        swing: { value: 0 },
        lab: {
          clock: {
            onBeat: (then: typeof beat) => (beat = then),
            every: (_: string, then: typeof bar) => (bar = then),
            on: (_: string, then: typeof stop) => (stop = then),
          },
          result: (result: { summary: string }) => (summary = result.summary),
        },
      },
    );
    bpms.forEach((writtenBpm, i) => {
      const heard: (() => void)[] = []; // drawn once the whole beat is handed out
      if (i % 4 === 0) bar({ ui: (draw: () => void) => heard.push(draw) });
      beat({ writtenBpm });
      for (const draw of heard) draw();
    });
    if (stopped) stop();
    return summary;
  }
  it("goes by the tempos played, also one raised on the way", () => {
    expect(play([90, 90, 90, 90, 120])).toBe("2 bars of groove up to 120 BPM");
  });
  it("is there while it still plays, for a routine that moves on", () => {
    expect(play([90, 90, 90, 90, 120], 0, false)).toBe(
      "2 bars of groove up to 120 BPM",
    );
  });
  it("counts one of each as one", () => {
    expect(play([90], 1)).toBe(
      "1 bar of groove up to 90 BPM, 1 drop-out, 12 ms average drift",
    );
  });
});

describe("Groove Pads: what it saves", () => {
  const FILE = "groove-pads.html";
  const rock = ["x...", "...."];
  function saved(over: Record<string, unknown>) {
    let data: any;
    const rows = (strings: string[]) =>
      strings.map((row) => [...row].map((step) => (step === "x" ? 1 : 0)));
    runScript(
      `${["const barCount =", "const hasPattern =", "const saveNow ="].map((head) => cutScript(FILE, head)).join("\n")} saveNow();`,
      {
        PRESETS: { rock },
        toRows: rows,
        sameRows: (a: unknown, b: unknown) =>
          JSON.stringify(a) === JSON.stringify(b),
        pattern: [rows(rock)],
        $bars: { value: "1" },
        kept: null,
        ownPattern: true,
        swing: { value: 20 },
        $dropout: { value: "off" },
        clearTimeout: () => {},
        lab: {
          settings: { preset: false },
          clock: { bpm: 90 },
          save: (what: unknown) => (data = what),
        },
        ...over,
      },
    );
    return data;
  }
  it("leaves out a pattern nobody changed", () => {
    expect(saved({})).toEqual({ swing: 20, bpm: 90, dropout: "off" });
    expect(
      saved({
        $bars: { value: "2" },
        pattern: [
          [
            [1, 0, 0, 0],
            [0, 0, 0, 0],
          ],
          [
            [1, 0, 0, 0],
            [0, 0, 0, 0],
          ],
        ],
      }),
    ).toEqual({ bars: "2", swing: 20, bpm: 90, dropout: "off" });
  });
  it("keeps one that was changed, or saved before", () => {
    expect(saved({ pattern: [[[2]]] })).toMatchObject({
      pattern: [[2]],
      moreBars: [],
      bars: "1",
    });
    expect(saved({ kept: { pattern: [[2]] } })).toHaveProperty("pattern");
  });
  it("never keeps a routine's groove", () => {
    const routine = {
      ownPattern: false,
      pattern: [[[2]]],
      kept: { pattern: [[1]], bpm: 70 },
    };
    const preset = { settings: { preset: true }, clock: {} };
    let data: any;
    saved({
      ...routine,
      lab: { ...preset, save: (what: unknown) => (data = what) },
    });
    expect(data).toEqual(routine.kept);
  });
});

it("Groove Pads: a pad pressed with the mouse lets go of Space, one pressed from the keyboard keeps it", () => {
  let press = (_: object) => {};
  runScript(cutScript("groove-pads.html", 'pads.addEventListener("click"'), {
    pads: {
      addEventListener: (_: string, then: typeof press) => (press = then),
    },
  });
  const left = (detail: number) => {
    let blurred = false;
    const pad = { blur: () => (blurred = true) };
    press({ detail, target: { closest: () => pad } });
    return blurred;
  };
  expect([left(1), left(0)]).toEqual([true, false]);
});
