import { describe, expect, it, vi } from "vitest";
import { matchPerformance } from "../packages/sdk/src/input/match";
import { cutScript, runScript, standIn } from "./cut-script";

/** Rhythm Reading: runs cut short, the reading time before a take, and an excerpt's notes at a new tempo. */
const FILE = "rhythm-reading.html";
const cut = (head: string, after = "") => cutScript(FILE, head, after);

describe("Rhythm Reading: a run stopped early", () => {
  /** Two notes of eight played on time; the run went through or was stopped. */
  function run(completed: boolean) {
    const on: Record<string, () => void> = {};
    const phase = {
      textContent: "",
      replaceChildren: (counts: { textContent: string }, words: string) =>
        (phase.textContent = counts.textContent + words),
    };
    const scope: Record<string, any> = {
      ...{ completed, best: null, takes: 0, finished: null, lastRun: null },
      session: { runs: 0, clean: 0, notes: 0, hits: 0, offsets: [] },
      expected: [{ time: 1 }, { time: 2 }],
      played: [1, 2],
      TAP_BARS: [1, 2, 3, 4],
      bar: [{ onsets: [0, 0.5] }],
      oneTake: () => false,
      windows: () => ({ goodMs: 30 }),
      match: () => ({
        ...{ matched: 2, missed: 0, extra: 0, notes: 2, score: 100 },
        ...{ meanAbsOffsetMs: 5, meanOffsetMs: 5, tendency: "centered" },
        results: [
          { index: 0, offsetMs: 5 },
          { index: 1, offsetMs: 5 },
        ],
        bars: [{ bar: 1, notes: 2, score: 100 }],
      }),
      document: { createElement: () => ({ textContent: "" }) },
      $: (id: string) => (id === "phase" ? phase : standIn({ children: [] })),
      persist: () => {},
      lab: standIn({
        clock: {
          bpm: 70,
          on: (type: string, then: () => void) => (on[type] = then),
        },
      }),
    };
    runScript(
      `${cut("const runNotes = () =>")} ${cut('lab.clock.on("stop"', "While a run's summary shows")}`,
      scope,
    );
    on.stop!();
    return {
      words: phase.textContent,
      best: scope.best,
      clean: scope.session.clean,
    };
  }

  it("is neither clean nor the best", () => {
    expect(run(false)).toEqual({
      words: "2 hits, 0 missed or extra. Stopped early: 2 of 8 notes.",
      best: null,
      clean: 0,
    });
  });
  it("is both when it went through", () => {
    expect(run(true)).toEqual({
      words: "Clean run: right on time. Score 100.",
      best: 5,
      clean: 1,
    });
  });
});

describe("Rhythm Reading: the reading time before a take", () => {
  /** Starts it, does `then`, and lets the time run out: how often the clock started. */
  function read(then: string) {
    let started = 0;
    let tick = () => {};
    const handlers: Record<string, () => void> = {};
    const scope: Record<string, any> = {
      countdown: null,
      setInterval: (each: () => void) => ((tick = each), 1),
      clearInterval: () => (tick = () => {}),
      oneTake: () => true,
      persist: () => {},
      $: (id: string) =>
        standIn({
          value: "2",
          addEventListener: (type: string, handler: () => void) =>
            (handlers[`${id} ${type}`] = handler),
        }),
      lab: standIn({
        clock: standIn({ running: false, start: async () => started++ }),
        settings: { preset: false },
      }),
    };
    runScript(
      [
        cut("function cancelCountdown() {"),
        cut("function setMode() {"),
        cut('$("take").addEventListener("click"'),
        cut('$("new").addEventListener("click"'),
        cut('$("mode").addEventListener("change"'),
        cut('$("level").addEventListener("change"'),
      ].join("\n"),
      scope,
    );
    handlers["take click"]!();
    if (then) handlers[then]!();
    for (let i = 0; i < 5; i++) tick();
    return started;
  }
  it("starts the take when it runs out", () => {
    expect(read("")).toBe(1);
  });
  it.each(["take click", "mode change", "new click", "level change"])(
    "starts nothing after %s",
    (then) => {
      expect(read(then)).toBe(0);
    },
  );
});

describe("Rhythm Reading: an excerpt's notes", () => {
  it("stay with the click from the beat where the tempo changes", () => {
    const notes = [0, 1, 1.5, 2, 3.5].map((at) => ({ time: 10 + at }));
    runScript(
      `${cut("function timeNotes(")} timeNotes(notes, [0, 1, 1.5, 2, 3.5], 1, 11, 120);`,
      { notes },
    );
    expect(notes.map((note) => note.time)).toEqual([
      10, 11, 11.25, 11.5, 12.25,
    ]);
  });
});

describe("Rhythm Reading: an excerpt's own bars", () => {
  it("come after its pickup, not on the clock's bars", () => {
    const measures = [
      { start: 0, length: 1 },
      { start: 1, length: 4 },
      { start: 5, length: 4 },
    ];
    const excerptBar = runScript(
      `${cut("function excerptBar(")} return excerptBar;`,
      { lab: { excerpt: { measures, meter: { beats: 4, unit: 4 } } } },
    );
    expect(excerptBar(0, 0)).toEqual({ bar: 0, first: true, pickup: true });
    expect(excerptBar(0, 1)).toEqual({ bar: 1, first: true, pickup: false });
    expect(excerptBar(1, 0)).toMatchObject({ bar: 1, first: false });
    expect(excerptBar(1, 1)).toMatchObject({ bar: 2, first: true });
  });

  it("begin on the beat after a pickup of an eighth note", () => {
    const measures = [
      { start: 0, length: 0.5 },
      { start: 0.5, length: 4 },
      { start: 4.5, length: 4 },
    ];
    const excerptBar = runScript(
      `${cut("function excerptBar(")} return excerptBar;`,
      { lab: { excerpt: { measures, meter: { beats: 4, unit: 4 } } } },
    );
    expect(excerptBar(0, 0)).toMatchObject({ bar: 0, pickup: true });
    expect(excerptBar(0, 1)).toMatchObject({ bar: 1, first: true });
    expect(excerptBar(0, 2)).toMatchObject({ bar: 1, first: false });
    expect(excerptBar(1, 1)).toMatchObject({ bar: 2, first: true });
  });
});

it("Rhythm Reading: an excerpt's tempo and one take aren't saved as the musician's own", () => {
  const save = (excerpt: object | null, kept: object | null) => {
    let saved: Record<string, unknown> = {};
    runScript(
      `${cutScript("rhythm-reading.html", "function persist() {")} persist();`,
      {
        lab: {
          excerpt,
          settings: { preset: false },
          clock: { bpm: 132 },
          save: (what: Record<string, unknown>) => (saved = what),
        },
        kept,
        best: 9,
        passageNumber: 1,
        $: (id: string) => ({ value: id === "mode" ? "one-take" : "3" }),
      },
    );
    return saved;
  };
  const kept = { bpm: 70, mode: "practice" };
  expect(save({}, kept)).toMatchObject({ bpm: 70, mode: "practice", best: 9 });
  expect(save({}, null)).not.toHaveProperty("bpm");
  expect(save(null, kept)).toMatchObject({ bpm: 132, mode: "one-take" });
});

describe("Rhythm Reading: the microphone", () => {
  function tool() {
    const handlers: Record<string, () => Promise<void>> = {};
    let changed = (_: boolean) => {};
    let answer = () => {};
    const input: any = {
      value: "mic",
      addEventListener: (_: string, then: () => Promise<void>) =>
        (handlers.change = then),
    };
    const phase = { textContent: "" };
    const start = { disabled: false };
    const clock = { stop: vi.fn() };
    runScript(
      `${cut("function holdStart(")} ${cut("function backToPad(")} let micTurn = 0;
       ${cut('$("input").addEventListener("change"')} ${cut("lab.mic.onChange(")}`,
      {
        padLabel: () => {},
        cancelCountdown: () => {},
        document: { querySelectorAll: () => [start] },
        $: (id: string) => (id === "input" ? input : phase),
        lab: {
          announce: () => {},
          clock,
          mic: {
            start: () => new Promise<void>((done) => (answer = done)),
            stop: () => changed(false),
            onChange: (then: typeof changed) => (changed = then),
          },
        },
      },
    );
    return {
      ...{ input, phase, start, clock },
      choose: (value: string) => {
        input.value = value;
        return handlers.change!();
      },
      allow: () => answer(),
      unplug: () => changed(false),
    };
  }

  it("unplugged: the run stops, the pad is back and the page says why", () => {
    const { input, phase, clock, unplug } = tool();
    unplug();
    expect(input.value).toBe("tap");
    expect(clock.stop).toHaveBeenCalledOnce();
    expect(phase.textContent).toContain("The microphone went off.");
  });

  it("says nothing when the pad was chosen", async () => {
    const { phase, choose } = tool();
    await choose("tap");
    expect(phase.textContent).toBe("");
  });

  it("holds Start back until it is open", async () => {
    const { start, choose, allow } = tool();
    const opening = choose("mic");
    expect(start.disabled).toBe(true);
    allow();
    await opening;
    expect(start.disabled).toBe(false);
  });
});

describe("Rhythm Reading: Read changed while a run plays", () => {
  it("ends the run in the mode it was played in", () => {
    const root = { dataset: { mode: "one-take" } as Record<string, string> };
    const ended: boolean[] = [];
    const scope: Record<string, any> = {
      $: (id: string) =>
        id === "root" ? root : standIn({ value: "practice" }),
      document: { body: { dataset: {} } },
      cancelCountdown: () => {},
      lab: standIn({
        excerpt: null,
        clock: standIn({ stop: () => ended.push(scope.oneTake()) }),
      }),
    };
    scope.oneTake = runScript(
      `${cut("const oneTake =")} return oneTake;`,
      scope,
    );
    runScript(`${cut("function setMode() {")} setMode();`, scope);
    expect(ended).toEqual([true]);
    expect(scope.oneTake()).toBe(false);
  });
});

it("Rhythm Reading saves that its best is the lowest one, in a routine too", () => {
  const saved = (preset: boolean) => {
    const save = vi.fn();
    runScript(`${cut("function persist() {")} persist();`, {
      best: 18,
      kept: { level: "2" },
      lab: standIn({ settings: { preset }, excerpt: null, save }),
    });
    return save.mock.lastCall![0];
  };
  expect(saved(false)).toMatchObject({ best: 18, bestIs: "lowest" });
  expect(saved(true)).toEqual({ level: "2", best: 18, bestIs: "lowest" });
});

describe("Rhythm Reading: a passage of real music stopped early", () => {
  /** A note a second from 10 s; played on time up to the stop at `now`. */
  function stop(now: number, played: number[]) {
    let stopped = () => {};
    let result: any;
    const phase = {
      textContent: "",
      replaceChildren: (counts: { textContent: string }, words: string) =>
        (phase.textContent = counts.textContent + words),
    };
    const scope: Record<string, any> = {
      ...{ completed: false, best: null, played, oneTake: () => true },
      session: { runs: 0, clean: 0, notes: 0, hits: 0, offsets: [] },
      expected: Array.from({ length: 16 }, (_, i) => ({ time: 10 + i })),
      windows: () => ({ goodMs: 30, okMs: 60, missMs: 150 }),
      document: { createElement: () => ({ textContent: "" }) },
      $: (id: string) => (id === "phase" ? phase : standIn()),
      lab: standIn({
        excerpt: {},
        clock: {
          ...{ bpm: 60, inputTime: () => now },
          on: (_: string, then: () => void) => (stopped = then),
        },
        score: { match: matchPerformance },
        result: (what: unknown) => (result = what),
      }),
    };
    runScript(
      `${cut("function match(live) {")} ${cut("const idleWords =")} ${cut("const runNotes = () =>")} ${cut('lab.clock.on("stop"', "While a run's summary shows")}`,
      scope,
    );
    stopped();
    return { said: phase.textContent, result };
  }
  it("counts the notes it came to, not the rest as missed", () => {
    const { said, result } = stop(12.5, [10, 12]);
    expect(said).toBe(
      "2 hits, 1 missed or extra. Stopped early: 2 of 16 notes.",
    );
    expect(result).toMatchObject({ attempts: 3, correct: 2 });
  });
  it("is no run when it hadn't come to any", () => {
    const { said, result } = stop(10.05, []);
    expect(said).toBe("Read it through, then press Start.");
    expect(result).toBeUndefined();
  });
});

it("Rhythm Reading: a first note played early counts as any later one would", () => {
  let now = 0;
  const scope: Record<string, any> = {
    ...{ expected: [], played: [], early: [], drawTimeline: () => {} },
    ...{ windows: () => ({ goodMs: 30, okMs: 60, missMs: 150 }) },
    $: () => standIn(),
    lab: standIn({
      clock: { running: true, inputTime: () => now },
      score: { match: matchPerformance, words: String },
    }),
  };
  const { tap, takeEarly } = runScript(
    `${["function match(live) {", "function tap(", "function takeEarly() {", "function showStats("].map((head) => cut(head)).join("\n")} return { tap, takeEarly };`,
    scope,
  );
  for (now of [8, 9, 9.88]) tap(); // the warm-up bar, then a hair before bar 1
  takeEarly(); // nothing to match yet
  expect(scope.played).toEqual([]);
  scope.expected.push({ time: 10 });
  takeEarly();
  expect(scope.played).toEqual([9.88]);
  now = 11;
  tap();
  takeEarly();
  expect(scope.played).toEqual([9.88, 11]);
});

it("Rhythm Reading: a new rhythm takes the last run's words away", () => {
  const words = (running: boolean) => {
    const phase = { textContent: "Clean run: right on time. Score 100." };
    const remove = vi.fn();
    runScript(
      `${cut("const idleWords =")} ${cut("function resetStats() {")} resetStats();`,
      {
        oneTake: () => false,
        $: (id: string) =>
          id === "phase" ? phase : standIn({ classList: { remove } }),
        lab: { clock: { running } },
      },
    );
    return [phase.textContent, remove.mock.calls.flat()];
  };
  expect(words(false)).toEqual([
    "Press play and tap along. The first bar is a warm-up.",
    ["summed"],
  ]);
  expect(words(true)[0]).toContain("Clean run");
});

it("Rhythm Reading: an emptied reading time keeps the last one", () => {
  const box = { valueAsNumber: 12 };
  const scanSeconds = runScript(
    `${cut("function scanSeconds(")} return scanSeconds;`,
    { scan: 8, $: () => box },
  );
  expect(scanSeconds()).toBe(12);
  box.valueAsNumber = NaN;
  expect(scanSeconds()).toBe(12);
  box.valueAsNumber = 99;
  expect(scanSeconds()).toBe(30);
  box.valueAsNumber = 0;
  expect(scanSeconds()).toBe(0);
});

it("Rhythm Reading: the click from the speaker isn't a note, a louder one on the beat is", () => {
  const run = (heard: number | null) => {
    const scope: Record<string, any> = {
      clicks: [
        { time: 1, countingIn: true },
        { time: 2, countingIn: false },
      ],
      echo: null,
    };
    const isClickEcho = runScript(
      `${cut("function isClickEcho(")} return isClickEcho;`,
      scope,
    );
    if (heard !== null)
      expect(isClickEcho({ time: 1.02, level: heard })).toBe(true);
    return (time: number, level: number) => isClickEcho({ time, level });
  };
  const speaker = run(0.1);
  expect(speaker(2.02, 0.12)).toBe(true);
  expect(speaker(2.02, 0.5)).toBe(false);
  expect(speaker(2.4, 0.05)).toBe(false); // between the clicks everything counts
  // Headphones: no click was heard in the count-in.
  expect(run(null)(2.02, 0.05)).toBe(false);
});
