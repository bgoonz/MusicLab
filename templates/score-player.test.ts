import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cutScript, runScript, standIn } from "./cut-script";

// Score Player's adaptive practice (plan rank 2, 19 December 2026): after a Wait for me run with wrong
// notes, the weakest bars loop in Wait for me until clean twice, then in time from 70% up to the
// musician's speed, then back to the whole piece.
const source = readFileSync(
  new URL("./score-player.html", import.meta.url),
  "utf8",
);
const block =
  /\/\* drill-math:start \*\/([\s\S]*?)\/\* drill-math:end \*\//.exec(
    source,
  )?.[1];
type Bars = { from: number; to: number };
type Drill = Bars & { clean: number; passes: number };
const { weakestBars, waitPass, timeRates } = new Function(
  `${block}; return { weakestBars, waitPass, timeRates };`,
)() as {
  weakestBars: (
    wrong: Map<number, number>,
    first: number,
    last: number,
  ) => Bars | null;
  waitPass: (drill: Drill, clean: boolean) => { drill: Drill; step: string };
  timeRates: (target: number) => { rate: number; rampTo: number };
};

describe("Score Player: looping the weakest bars", () => {
  it("picks the bar with the most wrong notes, with its worse neighbour", () => {
    expect(block).toBeDefined();
    expect(weakestBars(new Map(), 1, 8)).toBeNull();
    expect(weakestBars(new Map([[3, 2]]), 1, 8)).toEqual({ from: 3, to: 3 });
    expect(
      weakestBars(
        new Map([
          [3, 2],
          [4, 1],
          [2, 1],
        ]),
        1,
        8,
      ),
    ).toEqual({ from: 3, to: 4 });
    expect(
      weakestBars(
        new Map([
          [3, 2],
          [2, 1],
        ]),
        1,
        8,
      ),
    ).toEqual({ from: 2, to: 3 });
    // Only the bars that were played, never all of them, nothing in a single bar.
    expect(
      weakestBars(
        new Map([
          [1, 5],
          [6, 1],
        ]),
        5,
        8,
      ),
    ).toEqual({ from: 6, to: 6 });
    expect(
      weakestBars(
        new Map([
          [1, 1],
          [2, 2],
        ]),
        1,
        2,
      ),
    ).toEqual({ from: 2, to: 2 });
    expect(weakestBars(new Map([[1, 1]]), 1, 1)).toBeNull();
  });

  it("runs a scripted session in Wait for me: a miss, a clean pass, a retry, then in time", () => {
    let drill: Drill = { from: 3, to: 3, clean: 0, passes: 0 };
    const steps: string[] = [];
    for (const clean of [false, true, false, true, true]) {
      const next = waitPass(drill, clean);
      drill = next.drill;
      steps.push(next.step);
    }
    expect(steps).toEqual(["again", "again", "again", "again", "in time"]);
    expect(drill.passes).toBe(5);
  });

  it("plays in time from 70% of the musician's speed up to it", () => {
    expect(timeRates(1)).toEqual({ rate: 0.7, rampTo: 1 });
    expect(timeRates(0.8)).toEqual({ rate: 0.55, rampTo: 0.8 });
    expect(timeRates(0.3)).toEqual({ rate: 0.25, rampTo: 0.3 });
    expect(timeRates(0.25)).toEqual({ rate: 0.25, rampTo: 0.25 });
  });
});

describe("Score Player: opening another score", () => {
  it("starts its results again", async () => {
    const scope: Record<string, any> = {
      opening: 0,
      passes: 4,
      bestSpeed: 1.2,
      played: true,
      sheet: { load: async () => {}, info: {} },
    };
    await runScript(
      `${cutScript("score-player.html", "async function draw(")} return draw("", {});`,
      scope,
    );
    expect([scope.passes, scope.bestSpeed, scope.played]).toEqual([
      0,
      0,
      false,
    ]);
  });
});

describe("Score Player: counting passes", () => {
  const FILE = "score-player.html";
  /** Runs, each its moves as [bar, pass], then how it stops. */
  function count(runs: { moves: number[][]; end?: string; loop?: boolean }[]) {
    const on: Record<string, (event: object) => void> = {};
    const scope: Record<string, any> = {
      ...{ loop: null, drill: null, once: null, onePass: false },
      dragging: false,
      keys: { hidden: true, clear: () => {} },
      sheet: {
        info: { bars: 8, bpm: 100 },
        addEventListener: (type: string, then: (event: object) => void) =>
          (on[type] = then),
      },
    };
    const passes = runScript(
      `${["let passes =", "let runPass =", "function countRun(", 'sheet.addEventListener("move"', 'sheet.addEventListener("stop"'].map((head) => cutScript(FILE, head)).join("\n")} return () => passes;`,
      scope,
    );
    for (const { moves, end = "by hand", loop = false } of runs) {
      scope.loop = loop ? { from: 1, to: 4 } : null;
      scope.running = true;
      for (const [bar, pass] of moves)
        on.move!({ detail: { bar, pass, rate: 1, notes: [] } });
      if (end === "by hand") scope.running = false;
      scope.switching = end === "to change";
      on.stop!({ detail: {} });
      scope.switching = false;
    }
    return passes();
  }
  const whole = {
    moves: [
      [1, 0],
      [8, 0],
    ],
    end: "by itself",
  };

  it("adds up the runs", () => {
    expect(count([whole, whole, whole])).toBe(3);
    const loop = (last: number) => ({
      moves: [
        [1, 0],
        [2, last],
      ],
      loop: true,
    });
    expect(count([loop(3), loop(2)])).toBe(7);
  });
  it("takes a run that goes on from where the last one stopped for the same pass", () => {
    expect(
      count([
        {
          moves: [
            [1, 0],
            [5, 0],
          ],
        },
        {
          ...whole,
          moves: [
            [5, 0],
            [8, 0],
          ],
        },
      ]),
    ).toBe(1);
    expect(
      count([
        {
          moves: [
            [1, 0],
            [5, 0],
          ],
        },
        whole,
      ]),
    ).toBe(2);
    expect(count([whole, { moves: [] }])).toBe(1); // stopped in the count-in
  });
  it("doesn't count twice a pass started again by a change", () => {
    const changed = {
      moves: [
        [1, 0],
        [2, 1],
      ],
      loop: true,
      end: "to change",
    };
    expect(count([changed, { moves: [[1, 0]], loop: true }])).toBe(2);
    expect(
      count([
        {
          moves: [
            [1, 0],
            [5, 0],
          ],
          end: "to change",
        },
        {
          ...whole,
          moves: [
            [5, 0],
            [8, 0],
          ],
        },
      ]),
    ).toBe(1);
  });
});

it("Score Player: a looped score is told at every bar, before any Stop", () => {
  const FILE = "score-player.html";
  let move = (_: object) => {};
  const said: string[] = [];
  const scope: Record<string, any> = {
    ...{ loop: { from: 1, to: 4 }, drill: null, dragging: false },
    keys: { hidden: true },
    sheet: {
      info: { bars: 8, bpm: 100 },
      addEventListener: (_: string, then: typeof move) => (move = then),
    },
    shortTitle: () => "Minuet",
    lab: { result: (r: { summary: string }) => said.push(r.summary) },
  };
  runScript(
    [
      "let passes =",
      "let counted =",
      "let runPass =",
      "const passesNow =",
      'sheet.addEventListener("move"',
      "function report(",
    ]
      .map((head) => cutScript(FILE, head))
      .join("\n"),
    scope,
  );
  const at = (bar: number, pass: number, rate = 0.8) =>
    move({ detail: { bar, pass, rate, notes: [] } });
  at(1, 0);
  at(1, 0); // the next note of the same bar
  at(4, 0);
  at(1, 1);
  expect(said).toEqual([
    "Minuet: 1 pass, up to 80% speed",
    "Minuet: 1 pass, up to 80% speed",
    "Minuet: 2 passes, up to 80% speed",
  ]);
  at(2, 1, 0); // waiting for the musician, and nothing played yet
  expect(said).toHaveLength(3);
});

it("Score Player: a very long title is cut to what can be kept and reported", () => {
  let summary = "";
  runScript(
    `${cutScript("score-player.html", "const shortTitle =")} ${cutScript("score-player.html", "function report(")} report({ right: 1234, wrong: 1234 });`,
    {
      played: true,
      $: () => ({ textContent: "Sonata ".repeat(60) }),
      lab: {
        result: (result: { summary: string }) => (summary = result.summary),
      },
    },
  );
  expect(summary.length).toBeLessThanOrEqual(200);
  expect(cutScript("score-player.html", "async function keep(")).toContain(
    "name: shortTitle()",
  );
});

describe("Score Player: a Wait for me run still going", () => {
  it("is told at every bar, and its notes count once when it stops", () => {
    const on: Record<string, (event: { detail: object }) => void> = {};
    const sent: { correct?: number; attempts?: number }[] = [];
    const sheet = {
      addEventListener: (name: string, heard: (typeof on)[string]) =>
        (on[name] = heard),
      dataset: {},
      info: { bars: 8 },
    };
    const stop = runScript(
      `let waited = { right: 0, wrong: 0 }, counted = { right: 0, wrong: 0 };
      let played = false, runPass = -1, firstBar = 0, lastBar = 0, bestSpeed = 0, wrongBars = new Map();
      ${cutScript("score-player.html", "function countWaited(")}
      ${cutScript("score-player.html", "function report(")}
      ${cutScript("score-player.html", 'sheet.addEventListener("played"')}
      ${cutScript("score-player.html", 'sheet.addEventListener("move"')}
      return (detail) => { countWaited(detail); report(detail); };`,
      {
        sheet,
        loop: { from: 1, to: 2 },
        drill: null,
        dragging: false,
        keys: { hidden: true },
        $: () => ({}),
        shortTitle: () => "Minuet",
        lab: { result: (result: object) => sent.push(result) },
      },
    ) as (detail: object) => void;
    const move = (bar: number, pass: number) =>
      on.move!({ detail: { bar, pass, notes: [] } });
    const play = (result: string) => on.played!({ detail: { result } });
    move(1, 0);
    expect(sent).toHaveLength(0);
    play("right");
    play("wrong");
    move(2, 0);
    // Next in a routine takes the tool away here, without a stop.
    expect(sent.at(-1)).toMatchObject({ attempts: 2, correct: 1 });
    play("next");
    stop({ right: 2, wrong: 1 });
    expect(sent.at(-1)).toMatchObject({ attempts: 3, correct: 2 });
    play("end"); // after the stop that counted it
    stop({ right: 0, wrong: 0 });
    stop({ right: 1, wrong: 0 });
    expect(sent.at(-1)).toMatchObject({ attempts: 4, correct: 3 });
  });
});

describe("Score Player: Wait for me results", () => {
  const player = () => {
    const sent: Record<string, unknown>[] = [];
    const run = runScript(
      `let waited = { right: 0, wrong: 0 }, counted = { right: 0, wrong: 0 };
      ${cutScript("score-player.html", "function countWaited(")}
      ${cutScript("score-player.html", "function report(")}
      return (detail) => { countWaited(detail); report(detail); };`,
      {
        played: true,
        passes: 1,
        bestSpeed: 100,
        shortTitle: () => "Minuet",
        lab: { result: (result: Record<string, unknown>) => sent.push(result) },
      },
    ) as (detail: object) => void;
    return { run, sent };
  };

  it("adds up the runs, and one stopped before a note changes nothing", () => {
    const { run, sent } = player();
    run({ right: 50, wrong: 2 });
    run({ right: 0, wrong: 0 });
    expect(sent).toHaveLength(1);
    run({ right: 3, wrong: 1 });
    expect(sent.at(-1)).toEqual({
      summary: "Minuet: 53 right notes, 3 wrong, waiting for you",
      attempts: 56,
      correct: 53,
    });
  });

  it("says one note, not one notes", () => {
    const { run, sent } = player();
    run({ right: 1, wrong: 0 });
    expect(sent[0]!.summary).toContain("1 right note, 0 wrong");
  });
});

it("Score Player: Wait for me unticked while the browser asks for MIDI leaves the timed run playing", async () => {
  let answer = (_: boolean) => {};
  const scope: Record<string, any> = {
    ...{ press: 0, loop: null, once: null, start: 1, rate: 1, running: false },
    waitFor: () => new Promise<boolean>((then) => (answer = then)),
    sheet: { info: { bars: 8 }, play: async () => {} },
    wait: { checked: true, value: "0" },
    $: (id: string) => (id === "wait" ? scope.wait : { value: "0" }),
  };
  const { play, stop } = runScript(
    `${["async function play(", "function stop("].map((head) => cutScript("score-player.html", head)).join("\n")} return { play, stop };`,
    scope,
  );
  const waiting = play();
  scope.wait.checked = false;
  await play();
  answer(false);
  await waiting;
  expect(scope.running).toBe(true);

  // Left alone, the answer decides; stopped meanwhile, it starts nothing.
  scope.wait.checked = true;
  let asked = play();
  answer(false);
  await asked;
  expect(scope.running).toBe(false);
  asked = play();
  stop();
  answer(true);
  await asked;
  expect(scope.running).toBe(false);
});

it("Score Player: a guitar's tab leaves the pianist's two hands to switch", () => {
  const part = (id: string, ...signs: string[]) =>
    `<part id="${id}"><measure number="1"><attributes>${signs
      .map((sign, i) => `<clef number="${i + 1}"><sign>${sign}</sign></clef>`)
      .join("")}</attributes></measure></part>`;
  const switches = (parts: string[], xml: string) => {
    const staves = parts.flatMap((name, i) =>
      [0, 1].map((staff) => ({ part: i, staff, name })),
    );
    const names: string[] = [];
    runScript(
      `let silent = []; ${cutScript("score-player.html", "function listParts(")} listParts([]);`,
      {
        sheet: standIn({ info: { parts, staves }, xml }),
        document: {
          createElement: () =>
            standIn({
              append: (_: unknown, name: string) =>
                name && names.push(name.trim()),
            }),
        },
        Option: function () {},
      },
    );
    return names;
  };
  const list = "<part-list><score-part/></part-list>";
  const guitar = part("P1", "G", "TAB");
  const piano = part("P2", "G", "F");
  expect(switches(["Guitar", "Piano"], list + guitar + piano)).toEqual([
    "Guitar",
    "Right hand",
    "Left hand",
  ]);
  expect(switches(["Guitar"], list + guitar)).toEqual(["Guitar"]);
});

describe("Score Player: samples that don't arrive", () => {
  const cut = (head: string) => cutScript("score-player.html", head);
  /** The views as the tool leaves them: `parts` holds each element. */
  const open = (scope: Record<string, any>) => {
    const parts: Record<string, any> = {};
    const views: string[] = [];
    const run = (code: string) =>
      runScript(
        `const LEVELS = [], KINDS = { piano: "piano" };
         let samples = null, opening = 0;
         ${[
           "async function library()",
           "async function listSamples(",
           "function sampleProblem(",
           "function sampleFailed(",
           "function cantOpen(",
           "async function draw(",
         ]
           .map(cut)
           .join("\n")} ${code}`,
        {
          $: (id: string) => (parts[id] ??= standIn({ children: [] })),
          ode: { title: "Ode to Joy", instrument: "piano", level: "easy" },
          show: (view: string) => views.push(view),
          goHome: (problem = "") => views.push(`home: ${problem}`),
          document: { createElement: () => standIn() },
          ...scope,
        },
      );
    return { parts, views, run };
  };

  it("the connection is named, not the file, and the samples stay on screen", async () => {
    const { parts, views, run } = open({
      input: Promise.reject(new Error("offline")),
    });
    await run(
      'return draw(input, { sample: "bach", title: "Minuet", fileName: "bach.mxl" });',
    );
    expect(views.at(-1)).toBe("samples");
    expect(parts.sampleProblem.textContent).toBe(
      "“Minuet” couldn't be opened. Check your connection and choose it again.",
    );
    expect(parts.sampleProblem.hidden).toBe(false);
  });

  it("a file of your own isn't blamed when the drawing code is what's missing", async () => {
    const own = async (message: string) => {
      const { views, run } = open({
        sheet: {
          load: async () => {
            throw new Error(message);
          },
        },
      });
      await run('return draw("", { fileName: "mine.mxl" });');
      return views.at(-1);
    };
    expect(await own("Check your connection and try again.")).toBe(
      "home: Check your connection and try again.",
    );
    expect(await own("Invalid file")).toContain("Export it again");
  });

  it("the list is asked for again, and says when most of it is missing", async () => {
    const lists = [[], [], [{ title: "Minuet", instrument: "piano" }]];
    let asked = 0;
    const { parts, run } = open({
      lab: { library: { list: async () => lists[asked++] } },
    });
    const listSamples = await run("return listSamples;");
    await listSamples("");
    expect(parts.sampleProblem.textContent).toContain("Check your connection");
    await listSamples("songs");
    await listSamples("");
    expect(parts.sampleProblem.hidden).toBe(true);
    await listSamples("piano");
    expect(asked).toBe(3);
  });
});
