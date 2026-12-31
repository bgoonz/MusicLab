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

  it("moves the key one step at the next time around when that is chosen while it plays", () => {
    const file = "chord-play-along.html";
    const { $, fire } = page({ keys: "off" });
    const heard: number[] = [];
    let beat: (info: object) => void = () => {};
    runScript(
      [
        "let randomShifts =",
        "function randomShift(",
        "function keyShift(",
        "const roundAt =",
        "let round =",
        "let beatAt =",
        "let keysFrom =",
        "function keysChanged(",
        "let shift =",
        "lab.clock.onBeat(({ bar, pass })",
        '$("keys").addEventListener("change"',
      ]
        .map((head) => cut(file, head))
        .join("\n"),
      {
        $,
        chart: { bars: Array(4).fill({}) },
        chartFor: (shift: number) => shift,
        band: { set: (next: { chart: number }) => heard.push(next.chart) },
        lab: {
          clock: {
            range: null,
            running: true,
            onBeat: (fn: typeof beat) => (beat = fn),
          },
        },
      },
    );
    beat({ bar: 13, pass: 0 }); // the fourth time around
    $("keys").value = "5";
    fire("keys");
    beat({ bar: 14, pass: 0 });
    expect(heard).toEqual([]);
    beat({ bar: 16, pass: 0 });
    $("keys").value = "off";
    fire("keys");
    beat({ bar: 17, pass: 0 });
    beat({ bar: 20, pass: 0 });
    expect(heard).toEqual([5, 0]);
  });
});

describe("chord-play-along, played again", () => {
  it("forgets the last run's bar, so another chart in the count-in counts from the first", () => {
    const scope: Record<string, any> = { beatAt: { bar: 24, pass: 0 } };
    scope.lab = { clock: { on: (_: string, start: () => void) => start() } };
    runScript(cut("chord-play-along.html", 'lab.clock.on("start"'), scope);
    expect(scope.beatAt).toEqual({ bar: 0, pass: 0 });
  });
});

describe("sight-reading-listen", () => {
  it("shows a tune when the passage kept as one is gone", async () => {
    const { $ } = page();
    runScript(cut("sight-reading-listen.html", "lab.load().then("), {
      $,
      TUNES: [{ id: "ode-to-joy" }],
      lab: {
        excerpt: null,
        settings: { values: {} },
        load: async () => ({ tune: "excerpt" }),
      },
    });
    await Promise.resolve();
    await Promise.resolve();
    expect($("tune").value).toBe("ode-to-joy");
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
        save: () => {},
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
      [
        'tuner.addEventListener("pitch"',
        "function inTuneOn(",
        "function endLapsedHold(",
      ]
        .map((head) => cut("chromatic-tuner.html", head))
        .join("\n"),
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

describe("opened by a routine", () => {
  const own = { progression: "Dm7 G7", bpm: 91, tune: "minuet", deck: "int" };
  /** What the example saves on a routine that sets everything in `own`: `head` is its save, or what builds it. */
  const savedBy = (file: string, head: string, call: string) => {
    const saves: unknown[] = [];
    const answer = runScript(`${cut(file, head)} return ${call};`, {
      $: page({ link: "", search: "" }).$,
      kept: own,
      files: {},
      current: null,
      best: 7,
      custom: [],
      boxes: {},
      passages: [],
      options: () => ({ start: 3 }),
      tally: { toJSON: () => ({}) },
      lab: {
        clock: { bpm: 60 },
        settings: {
          preset: true,
          values: { progression: "C", bpm: 60, tune: "ode", deck: "keys" },
        },
        save: (data: unknown) => void saves.push(data),
      },
    });
    return head.startsWith("const preferences") || call === "saved()"
      ? [answer]
      : saves;
  };

  it.each([
    ["chord-play-along.html", "function persist(", "persist()"],
    ["gap-click-ramp.html", "const preferences =", "preferences()"],
    ["intonation-drone.html", "function persist(", "persist()"],
    ["transcribe-helper.html", "function save(", "save()"],
    ["video-loop-practice.html", "function saveNow(", "saveNow()"],
    ["spaced-repetition-quiz.html", "const preferences =", "preferences()"],
    ["interval-ear.html", "const preferences =", "preferences()"],
    ["chromatic-tuner.html", "function saved(", "saved()"],
  ])("%s keeps the musician's own settings", (file, head, call) => {
    const saves = savedBy(file, head, call);
    expect(saves).toHaveLength(1);
    expect(saves[0]).toMatchObject(own);
    // And knows what they were: `kept` is what was loaded.
    expect(readFileSync(new URL(file, dir), "utf8")).toMatch(
      /kept = (saved|stored);/,
    );
  });

  it.each([
    ["sight-reading-listen.html", "const save =", "save()"],
    ["chord-voicing-lab.html", "function persist(", "persist()"],
  ])("%s, all of it a routine's, saves nothing", (file, head, call) => {
    expect(savedBy(file, head, call)).toEqual([]);
  });
});

describe("chord-play-along's scale and time signatures", () => {
  it("shows a slash chord the scale of the chord, not of its bass", () => {
    const scale = runScript(
      `${cut("chord-play-along.html", "function scaleFor(")} return scaleFor;`,
      { $: () => ({ checked: false }), lab: { theory: tonal } },
    ) as (symbol: string) => { root: string; name: string };
    expect(scale("Am7/G")).toMatchObject({ root: "A", name: "dorian" });
    expect(scale("C/E")).toMatchObject({ root: "C", name: "major" });
  });

  it("follows a chart's time signatures every time round", () => {
    let marks: { bar: number; meter: { beats: number } }[] = [];
    runScript(
      `${cut("chord-play-along.html", "function useTempoMap(")} useTempoMap();`,
      {
        chart: parseChart("C | F | 3/4 G | C"),
        lab: { clock: { setTempoMap: (map: typeof marks) => (marks = map) } },
      },
    );
    expect(marks.slice(0, 4).map((m) => [m.bar, m.meter.beats])).toEqual([
      [0, 4],
      [2, 3],
      [4, 4],
      [6, 3],
    ]);
  });
});

describe("gap-click-ramp's tempo and results", () => {
  const file = "gap-click-ramp.html";
  it("keeps a tempo changed while it plays", () => {
    let change = (_event: unknown) => {};
    const scope: Record<string, any> = {
      startBpm: 70,
      reached: 80,
      tempoSave: 0,
      window: { clearTimeout: () => {}, setTimeout: () => 1 },
      document: {
        querySelector: () => ({
          addEventListener: (_: string, fn: typeof change) => (change = fn),
        }),
      },
      lab: { clock: { running: true } },
    };
    runScript(cut(file, 'document.querySelector("lab-tempo")'), scope);
    change({ detail: { bpm: 90 } });
    expect(scope).toMatchObject({ startBpm: 90, reached: 90 });
  });

  it("reports nothing when stopped in the count-in", () => {
    const reports = (heardStart: boolean) => {
      const report = vi.fn();
      let stop = () => {};
      runScript(cut(file, 'lab.clock.on("stop"'), {
        $: page().$,
        heardStart,
        heardGap: false,
        reached: 70,
        startBpm: 70,
        drift: () => null,
        report,
        lab: {
          clock: { on: (_: string, fn: () => void) => (stop = fn) },
          save: () => {},
        },
      });
      stop();
      return report.mock.calls.length;
    };
    expect(reports(false)).toBe(0);
    expect(reports(true)).toBe(1);
  });

  it("opens the microphone before the count-in", async () => {
    let press = async (_event: unknown) => {};
    const order: string[] = [];
    const scope: Record<string, any> = {
      $: page().$,
      opening: null,
      input: { value: "mic" },
      countIn: { value: "1" },
      state: {},
      playButton: {
        addEventListener: (_: string, fn: typeof press) => (press = fn),
      },
      stopOpening: () => (scope.opening = null),
      lab: {
        mic: {
          active: false,
          start: async () => void order.push("microphone"),
        },
        clock: { running: false, start: () => order.push("clock") },
      },
    };
    runScript(cut(file, "playButton.addEventListener("), scope);
    const event = { stopPropagation: () => {} };
    await press(event);
    expect(order).toEqual(["microphone", "clock"]);
    // A second press while the browser asks calls it off.
    const first = press(event);
    await press(event);
    await first;
    expect(order).toEqual(["microphone", "clock", "microphone"]);
  });
});

describe("intonation-drone", () => {
  const file = "intonation-drone.html";
  it("closes a microphone that opens after Stop, and stays silent", async () => {
    const stop = vi.fn();
    const droneOn = vi.fn();
    let change = async () => {};
    const scope: Record<string, any> = {
      $: () => ({
        addEventListener: (_: string, fn: typeof change) => (change = fn),
        style: { setProperty() {} },
      }),
      playing: true,
      measuring: () => true,
      droneOn,
      lab: {
        mic: {
          active: false,
          // Stop is pressed while the browser asks.
          start: async () => void (scope.playing = false),
          stop,
        },
      },
    };
    runScript(
      `${cut(file, "async function micOn(")} ${cut(file, '$("measure").addEventListener(')}`,
      scope,
    );
    await change();
    expect(stop).toHaveBeenCalled();
    expect(droneOn).not.toHaveBeenCalled();
  });

  it("moves through the keys without changing the note that is saved", () => {
    const { $ } = page({ root: "A", step: "fifths", stepEvery: 10 });
    $("root").selectedOptions = [{ textContent: "E" }];
    const saves: { root: string }[] = [];
    runScript(
      `${cut(file, "function stepKeys(")} ${cut(file, "function persist(")} stepKeys(20000); persist();`,
      {
        $,
        NAMES: "C C# D Eb E F F# G Ab A Bb B".split(" "),
        STEP: { fifths: 7 },
        lastStep: 0,
        ownRoot: null,
        retune: () => {},
        lab: {
          announce: () => {},
          settings: { preset: false },
          save: (data: { root: string }) => void saves.push(data),
        },
      },
    );
    expect($("root").value).toBe("E");
    expect(saves[0]!.root).toBe("A");
  });
});

describe("chromatic-tuner's low saxes", () => {
  it("plays a tenor's written G4 as it sounds", () => {
    const notes = (transpose: unknown) =>
      runScript(
        `${cut("chromatic-tuner.html", "const WRITTEN_ABOVE =")} ${cut("chromatic-tuner.html", "const writtenAbove =")}
         ${cut("chromatic-tuner.html", "function reference(")} return reference().notes;`,
        {
          options: () => ({ transpose }),
          chosen: () => null,
          target: () => "G4",
          lab: { theory: tonal },
        },
      );
    expect(notes("Bb")).toEqual([65]);
    expect(notes(14)).toEqual([53]);
    expect(notes(21)).toEqual([46]);
  });
});

describe("transcribe-helper", () => {
  const file = "transcribe-helper.html";
  it("reports only what was done today", () => {
    const report = (session: { passes: number; best: number }) => {
      const results: Record<string, unknown>[] = [];
      runScript(`${cut(file, "function report(")} report();`, {
        session,
        files: { solo: { looped: 40 } },
        state: { markers: [] },
        chart: [],
        lab: { result: (r: (typeof results)[0]) => void results.push(r) },
      });
      return results;
    };
    expect(report({ passes: 0, best: 0 })).toEqual([]);
    expect(report({ passes: 2, best: 80 })).toMatchObject([
      { attempts: 2, summary: "2 passes, up to 80%, 0 phrases marked" },
    ]);
  });

  /** The player says `next` after `before`. */
  const hear = (
    before: Record<string, unknown>,
    next: Record<string, unknown>,
    over: Record<string, unknown>,
  ) => {
    let onChange = (_next: unknown) => {};
    const scope: Record<string, any> = {
      $: page().$,
      state: { markers: [], ...before },
      current: "A",
      passesSeen: 0,
      best: 0,
      session: { passes: 0, best: 0 },
      entry: () => ({ looped: 0 }),
      chordsChanged: () => {},
      save: () => {},
      setTimeout: () => 0,
      ...over,
      lab: { media: { onChange: (fn: typeof onChange) => (onChange = fn) } },
    };
    runScript(cut(file, "lab.media.onChange("), scope);
    onChange({ loaded: true, name: "A", passes: 0, markers: [], ...next });
    return scope;
  };

  it("counts a pass at the target speed as one", () => {
    const trainer = { from: 0.7, to: 1, step: 0.05 };
    const scope = hear({ rate: 1 }, { rate: 1, trainer, passes: 1 }, {});
    expect(scope.session).toEqual({ passes: 1, best: 100 });
  });

  it("drops a guess when another recording opens", () => {
    const scope = hear({}, { name: "B" }, { guessText: "C4 D4" });
    expect(scope.guessText).toBe("");
  });

  it("speeds up from where it is when the target changes, and opens another recording at once", () => {
    const offers: { open?: string }[] = [];
    runScript(`${cut(file, "function offer(")} offer();`, {
      lab: { media: { offer: (o: { open?: string }) => void offers.push(o) } },
    });
    expect(offers[0]!.open).toBe("file");
    let change = () => {};
    let set: unknown;
    runScript(cut(file, 'for (const id of ["to", "step"])'), {
      $: () => ({
        addEventListener: (_: string, fn: () => void) => (change = fn),
      }),
      save: () => {},
      state: { rate: 0.85, trainer: { from: 0.6 } },
      trainer: () => ({ from: 0.6, to: 1.1, step: 0.05 }),
      lab: {
        media: { setTrainer: async (trainer: unknown) => (set = trainer) },
      },
    });
    change();
    expect(set).toEqual({ from: 0.85, to: 1.1, step: 0.05 });
  });
});

describe("video-loop-practice's passages and reps", () => {
  const file = "video-loop-practice.html";
  it("plays a new video whole", () => {
    const fields = (offered: boolean) => {
      const { $ } = page({ link: "new", start: 70, end: 85 });
      runScript(`${cut(file, "function showLinked(")} showLinked();`, {
        $,
        info: {},
        offered: () => offered,
        show: () => {},
        lab: { video: { read: () => ({ ok: true }) } },
      });
      return [$("start").value, $("end").value];
    };
    expect(fields(false)).toEqual([0, ""]);
    expect(fields(true)).toEqual([70, 85]);
  });

  it("never counts more right than tried, and takes back an undone rep", () => {
    const scope: Record<string, any> = {
      $: page({ goal: 10 }).$,
      reps: 2,
      passes: 1,
      passesAtReset: 0,
      reported: false,
      ladderOn: () => false,
      results: [],
    };
    scope.lab = { result: (r: unknown) => void scope.results.push(r) };
    const report = () =>
      runScript(`${cut(file, "function report(")} report();`, scope);
    report();
    Object.assign(scope, { reps: 0, passes: 0 });
    report();
    expect(scope.results).toMatchObject([
      { attempts: 2, correct: 2 },
      { attempts: 0, correct: 0 },
    ]);
  });

  it("keeps all 30 saved passages when there is no room for another", () => {
    const { $, fire } = page({ link: "x", name: "New" });
    const passages = Array.from({ length: 30 }, (_, i) => ({ name: `${i}` }));
    const scope = {
      $,
      passages,
      lab: { video: { read: () => ({ ok: true }) } },
    };
    runScript(cut(file, '$("save").addEventListener('), scope);
    fire("save");
    expect(scope.passages).toBe(passages);
    expect($("message").textContent).toContain("room for 30");
  });
});

describe("sight-reading-listen's bars and choices", () => {
  const file = "sight-reading-listen.html";
  it("accents each bar's first beat after a pickup", () => {
    // 3/4 from a one-beat pickup, as Amazing Grace.
    const meter = { beats: 3, unit: 4 };
    const measures = [
      { start: 0, length: 1, meter },
      { start: 1, length: 3, meter },
      { start: 4, length: 2, meter },
    ];
    const { bars, at } = runScript(
      `${cut(file, "function barClock(")} ${cut(file, "function barAt(")}
       const bars = barClock(measures, 4); return { bars, at: (n) => barAt(n, bars) };`,
      { measures },
    );
    expect(bars.length).toBe(7);
    const accents = [0, 1, 2, 3, 4, 5, 6].filter((n) => at(n).accent);
    expect(accents).toEqual([1, 4]);
    expect(at(4).bar).toBe(2);
  });

  it("keeps a tune chosen before the library arrives", () => {
    const scope = {
      wantedLibrary: "lib:old" as string | null,
      choose: vi.fn(),
      save: vi.fn(),
    };
    runScript(`${cut(file, "function chosen(")} chosen();`, scope);
    expect(scope.wantedLibrary).toBeNull();
    expect(scope.choose).toHaveBeenCalled();
  });

  it("stops the tune it was playing when another is chosen", () => {
    const stopReplay = vi.fn();
    runScript(`${cut(file, "function choose(")} choose();`, {
      $: page({ tune: "ode-to-joy" }).$,
      TUNES: [{ id: "ode-to-joy", abc: "" }],
      stopReplay,
    });
    expect(stopReplay).toHaveBeenCalled();
  });

  it("starts once however often Start is pressed while the browser asks", async () => {
    let allow = () => {};
    const micStop = vi.fn();
    const scope: Record<string, any> = {
      $: page().$,
      listening: false,
      asking: null,
      tries: 0,
      setting: { input: { value: "mic" }, timing: { value: "free" } },
      stopListening: () => void (scope.asking = null),
      setInterval: () => 0,
      lab: standIn({
        mic: {
          start: () => new Promise<void>((done) => (allow = done)),
          stop: micStop,
        },
      }),
    };
    const start = runScript(
      `${cut(file, "async function start(")} return start;`,
      scope,
    ) as () => Promise<void>;
    const first = start();
    await start(); // called off
    allow();
    await first;
    expect(scope.tries).toBe(0);
    expect(micStop).toHaveBeenCalled();
    const second = start();
    allow();
    await second;
    expect(scope).toMatchObject({ tries: 1, listening: true });
  });
});
