// The one-tool examples the AI builder learns from (packages/generator/examples/): what it copies must work, so
// a fault fixed in a template is fixed in its example too.
import { readFileSync, readdirSync } from "node:fs";
import { Script } from "node:vm";
import { describe, expect, it, vi } from "vitest";
import * as tonal from "tonal";
import {
  cutScript,
  runScript,
  standIn,
} from "../../../../templates/cut-script";
import { parseChart } from "../../../sdk/src/chords/charts";
import { transposeChord } from "../../../sdk/src/music/patterns";

const dir = new URL("../../examples/", import.meta.url);
const files = readdirSync(dir).filter((file) => file.endsWith(".html"));
const cut = (file: string, head: string) =>
  cutScript(`../packages/generator/examples/${file}`, head);

/** `$` for a page whose fields hold `values`; `fire(id)` calls what the script added to that element. */
function page(values: Record<string, unknown> = {}) {
  const elements: Record<string, any> = {};
  const listeners: Record<string, (event?: unknown) => void> = {};
  const $ = (id: string) =>
    (elements[id] ??= standIn({
      value: values[id],
      textContent: "",
      addEventListener: (_: string, fn: () => void) =>
        void (listeners[id] = fn),
    }));
  return { $, fire: (id: string) => listeners[id]!() };
}

describe("each example's scripts", () => {
  it.each(files)("%s parses", (file) => {
    const html = readFileSync(new URL(file, dir), "utf8");
    const scripts = [
      ...html.matchAll(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/g),
    ].filter(([, attributes = ""]) => !/\btype="application/.test(attributes));
    expect(scripts.length).toBeGreaterThan(0);
    for (const [, , code] of scripts)
      expect(() => new Script(`(async () => {${code}\n})`)).not.toThrow();
  });
});

describe("chord-voicing-lab", () => {
  it("writes flats with their sign", () => {
    const pretty = runScript(
      `${cut("chord-voicing-lab.html", "const pretty =")} return pretty;`,
      {},
    ) as (note: string) => string;
    expect(["Bb", "F#", "Eb4", "b"].map(pretty)).toEqual([
      "B♭",
      "F♯",
      "E♭4",
      "b",
    ]);
  });
});

describe("chord-play-along", () => {
  /** The chart's chords once it has moved up `shift` semitones. */
  const through = (text: string, shift: number) => {
    const heads = [
      "function keyOf(",
      "const transposeText =",
      "function chartFor(",
    ];
    const chart = parseChart(text);
    const shown = runScript(
      `${heads.map((head) => cut("chord-play-along.html", head)).join("\n")} return chartFor(shift);`,
      {
        lab: {
          theory: tonal,
          charts: { parse: (moved: string) => parseChart(moved) },
          patterns: { transposeChord },
        },
        baseText: text,
        chart,
        charts: new Map([[0, chart]]),
        playingBeats: 4,
        shift,
      },
    ) as typeof chart;
    return shown.bars
      .flatMap((bar) => bar.chords.map((chord) => chord.symbol))
      .filter(Boolean)
      .join(" ");
  };

  // The same charts as templates/chord-play-along.test.ts.
  it("spells moved chords in the key they reach", () => {
    expect(through("Cm7 | F7 | Bb", 1)).toBe("C#m7 F#7 B");
    expect(through("Fm7 | Bb7 | Eb", 1)).toBe("F#m7 B7 E");
    expect(through("C#m7 | F#7 | B", 1)).toBe("Dm7 G7 C");
    expect(through("[A] | C G/B | Am F |", 1)).toBe("Db Ab/C Bbm Gb");
    expect(through("Eb | Ab | Bb7 | Cm", 1)).toBe("E A B7 C#m");
    expect(through("C#m | F#m | G#7 | C#m", 2)).toBe("Ebm Abm Bb7 Ebm");
    expect(through("C | F# | Bb | E", 2)).toBe("D G# C F#");
    expect(through("Cm7 | F7 | Bb", 0)).toBe("Cm7 F7 Bb");
    expect(through("N.C. | N.C.", 3)).toBe("");
  });
});

describe("interval-ear", () => {
  const change = (semitones: number, answered: boolean) => {
    const { $, fire } = page({ focus: "perfect" });
    const next = vi.fn();
    runScript(
      `${cut("interval-ear.html", "const allowed =")} ${cut("interval-ear.html", "function keepAnswerable(")}
       const id = "focus"; ${cut("interval-ear.html", "$(id).addEventListener(")}`,
      {
        $,
        FOCUS: { perfect: [5, 7, 12] },
        custom: [3, 4, 7],
        current: { interval: { semitones } },
        answered,
        next,
      },
    );
    fire("focus");
    return next.mock.calls.length;
  };

  it("asks another question when the open one's answer leaves the set", () => {
    expect(change(8, false)).toBe(1);
    expect(change(7, false)).toBe(0);
    expect(change(8, true)).toBe(0);
  });

  it("does so for the musician's own set too", () => {
    expect(cut("interval-ear.html", "function buildPicker(")).toMatch(
      /applyFocus\(\);\s*keepAnswerable\(\);/,
    );
  });
});

describe("gap-click-ramp", () => {
  it("spaces the in-between clicks for the tempo it just stepped up to", () => {
    let onBeat = (_beat: Record<string, unknown>) => {};
    const clicks: number[] = [];
    runScript(cut("gap-click-ramp.html", "lab.clock.onBeat("), {
      $: page({ subdivide: "4" }).$,
      lab: {
        clock: {
          speed: 1,
          setBpm: () => {},
          onBeat: (fn: typeof onBeat) => void (onBeat = fn),
        },
        sound: { click: (time: number) => void clicks.push(time) },
      },
      on: { value: 2 },
      off: { value: 0 },
      step: { value: 20 },
      upTo: { value: 200 },
      beats: { level: () => 1 },
      clickSound: { value: "beep" },
      gapCycle: null,
      cycleBeats: [],
      pending: null,
      reached: 100,
    });
    onBeat({ time: 10, bar: 2, beat: 0, bpm: 100, ui: () => {} });
    expect(clicks).toEqual([10, 10.125, 10.25, 10.375]);
  });
});

describe("chromatic-tuner", () => {
  it("keeps a hold through one stray reading", () => {
    let onPitch = (_event: unknown) => {};
    const finishHold = vi.fn();
    const scope: Record<string, any> = {
      $: page().$,
      tuner: {
        addEventListener: (_: string, fn: typeof onPitch) =>
          void (onPitch = fn),
      },
      holding: () => true,
      graceMs: () => 500,
      holdStart: null,
      lastInTune: 0,
      lastAt: 0,
      inTuneMs: 0,
      closest: null,
      options: () => ({ transpose: "C" }),
      WRITTEN_ABOVE: { C: 0 },
      finishHold,
    };
    runScript(
      cut("chromatic-tuner.html", 'tuner.addEventListener("pitch"'),
      scope,
    );
    const reading = (inTune: boolean) =>
      onPitch({ detail: { inTune, cents: inTune ? 2 : 30, written: 69 } });
    reading(true);
    const began = scope.holdStart;
    reading(false);
    reading(true);
    expect(began).not.toBeNull();
    expect(scope.holdStart).toBe(began);
    expect(finishHold).not.toHaveBeenCalled();
  });
});

describe("video-loop-practice", () => {
  it("takes back the speed the rep moved up to with Undo", async () => {
    const { $, fire } = page({ goal: 10 });
    const speeds: number[] = [];
    const scope: Record<string, any> = {
      $,
      loaded: true,
      reps: 1,
      rung: 0,
      repsAtRung: 1,
      topSpeed: 0.75,
      canUndo: false,
      beforeRep: null,
      ladder: () => [0.75, 0.85, 1],
      ladderOn: () => true,
      repsPerStep: () => 2,
      currentSpeed: () => [0.75, 0.85, 1][scope.rung],
      applySpeed: async () => void speeds.push(scope.currentSpeed()),
    };
    await runScript(
      `${cut("video-loop-practice.html", "async function cleanRep(")} ${cut("video-loop-practice.html", '$("undo").addEventListener(')} return cleanRep();`,
      scope,
    );
    expect(scope).toMatchObject({ reps: 2, rung: 1, repsAtRung: 0 });
    fire("undo");
    expect(scope).toMatchObject({
      reps: 1,
      rung: 0,
      repsAtRung: 1,
      topSpeed: 0.75,
    });
    expect(speeds).toEqual([0.85, 0.75]);
  });
});

describe("sight-reading-listen", () => {
  it("plays a missed passage by itself, but not over a quick Try again", () => {
    vi.useFakeTimers();
    try {
      const file = "sight-reading-listen.html";
      const run = (after: string) => {
        const hear = vi.fn();
        runScript(
          `${cut(file, "let replayTimers =")} ${cut(file, "let replaySoon =")}
           ${cut(file, "function stopReplay(")} ${cut(file, "function finish(")} finish(); ${after}`,
          {
            $: page({ timing: "free" }).$,
            setTimeout,
            clearTimeout,
            hear,
            listening: true,
            rounds: 0,
            passes: 0,
            missedTunes: [],
            currentNotes: () => [{ pitch: 60 }],
            setting: { timing: { value: "free" }, input: { value: "keys" } },
            passage: { title: "Minuet" },
            lab: {
              clock: { inputTime: () => 0 },
              announce: () => {},
              reading: {
                match: () => ({
                  results: [],
                  passed: false,
                  right: 1,
                  total: 2,
                  wrong: 1,
                  tuningCents: 0,
                }),
              },
            },
          },
        );
        vi.advanceTimersByTime(1000);
        return hear.mock.calls.length;
      };
      expect(run("")).toBe(1);
      expect(run("stopReplay();")).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("spaced-repetition-quiz", () => {
  /** The summary after a session of 8 of 10 in `before`, now 5 of 6 into one in the Intervals deck. */
  const summary = (before: string) => {
    let said = "";
    runScript(
      `${cut("spaced-repetition-quiz.html", "function report(")} report();`,
      {
        sessions: [{ deck: before, asked: 10, right: 8 }],
        session: { asked: 6, right: 5, missed: new Map() },
        missedAll: new Map(),
        rightAll: new Set(),
        deck: () => [{ id: "a" }, { id: "b" }],
        state: () => ({ box: 4 }),
        select: {
          deck: {
            value: "int",
            selectedOptions: [{ textContent: "Intervals" }],
          },
        },
        lab: {
          result: (result: { summary: string }) => (said = result.summary),
        },
      },
    );
    return said;
  };

  it("names the deck only for what was done in it", () => {
    expect(summary("int")).toBe(
      "13 of 16 cards right in intervals, 2 of 2 strong or mastered",
    );
    expect(summary("chords")).toBe(
      "13 of 16 cards right, 2 of 2 strong or mastered in intervals",
    );
    expect(
      cut("spaced-repetition-quiz.html", "function endSession("),
    ).toContain("deck: select.deck.value");
  });
});
