import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cutScript, runScript, standIn } from "./cut-script";

/**
 * Timing Trainer, Silent bars: what it saves. Its preferences() is cut out of the template and run with
 * stand-ins for the page.
 */
const source = readFileSync(
  new URL("./gap-click-ramp.html", import.meta.url),
  "utf8",
);
const block = cutScript(
  "gap-click-ramp.html",
  "const preferences = () =>",
  "function gapsMode(",
);

function saved(clock: { running: boolean; bpm: number }, startBpm: number) {
  const value = { value: "1" };
  return new Function(
    "lab",
    "startBpm",
    "$",
    "best",
    "clickSound",
    "on",
    "off",
    "step",
    "upTo",
    "countIn",
    "input",
    "beats",
    `${block}; return preferences();`,
  )(
    { clock, settings: { preset: false } },
    startBpm,
    () => value,
    0,
    value,
    value,
    value,
    value,
    value,
    value,
    value,
    { levels: [] },
  ) as { bpm: number };
}

describe("Timing Trainer: saved tempo", () => {
  it("saves the tempo play started at, not where the ramp has reached", () => {
    expect(saved({ running: true, bpm: 130 }, 100).bpm).toBe(100);
  });

  it("saves the tempo shown while stopped", () => {
    expect(saved({ running: false, bpm: 96 }, 100).bpm).toBe(96);
  });
});

describe("Timing Trainer: silent bars at random", () => {
  const randomBlock =
    /\/\* random-silence:start \*\/([\s\S]*?)\/\* random-silence:end \*\//.exec(
      source,
    )![1]!;
  const randomSilentBar = new Function(
    `${randomBlock}; return randomSilentBar;`,
  )() as (
    bar: number,
    run: number,
    share: number,
    random?: () => number,
  ) => boolean;

  it("never silences the first bar, nor a third bar in a row", () => {
    const always = () => 0;
    expect(randomSilentBar(0, 0, 0.5, always)).toBe(false);
    expect(randomSilentBar(1, 0, 0.5, always)).toBe(true);
    expect(randomSilentBar(2, 1, 0.5, always)).toBe(true);
    expect(randomSilentBar(3, 2, 0.5, always)).toBe(false);
  });

  it("silences about the chosen share of bars", () => {
    expect(randomSilentBar(4, 0, 0.25, () => 0.2)).toBe(true);
    expect(randomSilentBar(4, 0, 0.25, () => 0.3)).toBe(false);
    let seed = 1;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let run = 0,
      silent = 0,
      longest = 0;
    for (let bar = 0; bar < 4000; bar += 1) {
      const quiet = randomSilentBar(bar, run, 0.5, random);
      run = quiet ? run + 1 : 0;
      longest = Math.max(longest, run);
      if (quiet) silent += 1;
    }
    expect(longest).toBe(2);
    // 50% asked; the two-in-a-row cap brings it a little under.
    expect(silent / 4000).toBeGreaterThan(0.35);
    expect(silent / 4000).toBeLessThan(0.5);
  });

  it("allows 30 BPM everywhere the tempo is set", () => {
    expect(source).toContain('<lab-tempo clock min="30"');
    expect(source).toMatch(/"key": "bpm"[^}]*"min": 30/);
    expect(source).toMatch(/"key": "offbeatBpm"[^}]*"min": 30/);
    expect(source).toMatch(/"key": "top"[^}]*"min": 30/);
    expect(source).toContain('<input id="bpm" type="number" min="30"');
  });
});

describe("Timing Trainer: a tempo changed while it plays", () => {
  /** Plays from 70, with the ramp at 74, changes the tempo and stops: where the clock is left. */
  function stopped(change: { detail?: { bpm: number } } | null) {
    const on: Record<string, () => void> = {};
    let changed: (event: unknown) => void = () => {};
    const clock = {
      bpm: 74,
      running: true,
      on: (type: string, then: () => void) => (on[type] = then),
    };
    const scope: Record<string, any> = {
      startBpm: 70,
      reached: 74,
      best: 0,
      sessionTop: 70,
      heardGap: false,
      heardStart: false,
      drift: () => null,
      tempoSave: 0,
      setTimeout: () => 0,
      clearTimeout: () => {},
      summary: { textContent: "" },
      document: {
        querySelector: () => ({
          addEventListener: (_: string, then: typeof changed) =>
            (changed = then),
        }),
      },
      lab: standIn({ clock }),
    };
    runScript(
      cutScript(
        "gap-click-ramp.html",
        'document.querySelector("lab-tempo").addEventListener("change"',
      ) +
        cutScript(
          "gap-click-ramp.html",
          'lab.clock.on("stop"',
          "function gapsMode(",
        ),
      scope,
    );
    if (change) {
      if (change.detail) clock.bpm = change.detail.bpm;
      changed(change);
    }
    on.stop!();
    return { bpm: clock.bpm, summary: scope.summary.textContent };
  }

  it("is kept by Stop", () => {
    expect(stopped({ detail: { bpm: 90 } })).toEqual({ bpm: 90, summary: "" });
  });
  it("but a tempo only the ramp reached goes back to the first", () => {
    expect(stopped(null)).toEqual({
      bpm: 70,
      summary: "You went from 70 to 74 BPM. Best: 74 BPM.",
    });
    expect(stopped({})).toMatchObject({ bpm: 70 }); // the number field's own event
  });
});

/** A routine's Next drill takes the tool away without a Stop. */
describe.each([
  ["Timing Trainer", "gap-click-ramp.html", "function gapsMode("],
  ["its example", "../packages/generator/examples/gap-click-ramp.html", ""],
])("%s: a new best tempo", (_, file, after) => {
  it("is saved as the ramp reaches it", () => {
    const saved: number[] = [];
    let onBeat: (beat: object) => void = () => {};
    const scope: Record<string, any> = {
      best: 100,
      startBpm: 90,
      reached: 90,
      gapCycle: null,
      cycleBeats: [],
      pending: null,
      on: { value: 1 },
      off: { value: 0 },
      step: { value: 10 },
      upTo: { value: 120 },
      placement: { value: "0" },
      $: () => ({ value: "1" }),
      preferences: () => scope.best,
      lab: standIn({
        save: (best: number) => saved.push(best),
        clock: standIn({
          speed: 1,
          onBeat: (fn: typeof onBeat) => (onBeat = fn),
        }),
      }),
    };
    runScript(cutScript(file, "lab.clock.onBeat(", after), scope);
    for (const [bar, bpm] of [90, 90, 100, 110, 120].entries())
      onBeat({ time: bar, bar, beat: 0, bpm, writtenBpm: bpm, ui: () => {} });
    expect(saved).toEqual([110, 120]);
  });
});

describe("Timing Trainer: the practice record", () => {
  const summary = (sessionStart: number, sessionTop: number, cycles = 2) => {
    let result = { summary: "" };
    runScript(
      `${cutScript("gap-click-ramp.html", "const report = () =>")} report();`,
      {
        drift: () => null,
        ...{ cycles, sessionStart, sessionTop, startBpm: sessionStart },
        heardStart: true,
        heardGap: true,
        lab: { result: (value: typeof result) => (result = value) },
      },
    );
    return result.summary;
  };
  it("names two tempos only when it sped up", () => {
    expect(summary(70, 70)).toBe("2 cycles at 70 BPM");
    expect(summary(70, 84, 1)).toBe("1 cycle, from 70 up to 84 BPM");
  });
});

describe("Timing Trainer: what a session reports as it plays", () => {
  /** Plays one-bar cycles at each tempo of each run (a run of none stops in the count-in). */
  function play(...runs: { from: number; bars: number[] }[]) {
    const on: Record<string, () => void> = {};
    let beat = (_: object) => {};
    const said: { summary: string; reps: number }[] = [];
    const clock = {
      ...{ bpm: 0, speed: 1, running: true },
      on: (type: string, then: () => void) => (on[type] = then),
      onBeat: (then: typeof beat) => (beat = then),
    };
    const scope: Record<string, any> = {
      ...{ startBpm: 0, reached: 0, best: 0, drift: () => null },
      ...{ cycleBeats: [], gapCycle: null, pending: null, scored: [] },
      ...{ on: { value: 1 }, off: { value: 0 }, step: { value: 0 } },
      ...{ upTo: { value: 220 }, placement: { value: "0" } },
      lab: standIn({ clock, result: (r: (typeof said)[0]) => said.push(r) }),
      play() {
        for (const { from, bars } of runs) {
          clock.bpm = from;
          on.start!();
          bars.forEach((bpm, bar) =>
            beat({
              ...{ time: bar, bar, beat: 0, bpm, writtenBpm: bpm },
              ui: (draw: () => void) => draw(),
            }),
          );
          if (!bars.length) on.stop!();
        }
      },
    };
    const cut = (head: string) =>
      cutScript("gap-click-ramp.html", head, "function gapsMode(");
    runScript(
      ["let cycles = 0", "let heardStart =", "const report = () =>"]
        .concat('lab.clock.on("start"', "lab.clock.onBeat(")
        .concat('lab.clock.on("stop"')
        .map(cut)
        .join("\n") + "\nplay();",
      scope,
    );
    return said;
  }
  it("counts every cycle, not only once Stop is pressed", () => {
    const said = play({ from: 70, bars: [70, 70, 70, 70] });
    expect(said.map(({ reps }) => reps)).toEqual([0, 1, 2, 3]);
  });
  it("names the tempos played, not one only counted in", () => {
    expect(
      play({ from: 40, bars: [] }, { from: 100, bars: [100, 100] }).at(-1)!
        .summary,
    ).toBe("1 cycle at 100 BPM");
    expect(play({ from: 70, bars: [70, 120, 80] }).at(-1)!.summary).toBe(
      "2 cycles, from 70 up to 120 BPM",
    );
  });
});

/** Runs a merged tool's own start() over a mode that has something left to say. */
describe("Timing Trainer: choosing another drill", () => {
  it("saves and reports what the last one had waiting", () => {
    const said: string[] = [];
    let running = true;
    let stopped = () => {};
    const old: Record<string, any> = {
      ...{ alive: true, offs: [() => (stopped = () => {})] },
      ...{ intervals: [], timeouts: [], observers: [], parts: [] },
      leave: () => old.alive && said.push("saved"),
    };
    stopped = () => old.alive && said.push("result");
    const scope: Record<string, any> = {
      active: old,
      realLab: standIn({
        clock: {
          stop() {
            if (running) stopped();
            running = false;
          },
        },
      }),
      window: standIn({ MutationObserver: class {} }),
      MODES: { switch: () => {} },
      PANEL_SWITCH: [],
      BAR_IN: {},
      switchButtons: [],
    };
    runScript(
      `${cutScript("gap-click-ramp.html", "function start(name) {")} start("switch");`,
      scope,
    );
    expect(said).toEqual(["saved", "result"]);
    expect(old.alive).toBe(false);
  });
});

describe("Timing Trainer: Play with the microphone", () => {
  /** Presses Play once per entry, opening the microphone as told; what happened, in order. */
  async function press(value: string, open: () => Promise<void>, presses = 1) {
    const log: string[] = [];
    let click: (event: unknown) => Promise<void> = async () => {};
    const scope: Record<string, any> = {
      input: { value },
      countIn: { value: "1" },
      state: { textContent: "" },
      __mode: { alive: true },
      showPad: () => {},
      idle: () => {},
      verdict: { textContent: "" },
      playButton: {
        addEventListener: (_: string, then: typeof click) => (click = then),
      },
      lab: {
        sound: { unlock: async () => {} },
        mic: {
          active: false,
          start: () => (log.push("mic"), open()),
          stop: () => log.push("mic off"),
        },
        clock: { running: false, start: () => log.push("count-in") },
      },
    };
    const cut = (head: string) =>
      cutScript("gap-click-ramp.html", head, "function gapsMode(");
    runScript(
      cut("const refused = (error) =>") +
        cut("let opening = null;") +
        cut("function stopOpening() {") +
        cut('playButton.addEventListener(\n      "click"'),
      scope,
    );
    const event = { stopPropagation: () => log.push("held") };
    await Promise.all(Array.from({ length: presses }, () => click(event)));
    return { log, input: scope.input.value };
  }

  it("opens it before the count-in", async () => {
    expect((await press("mic", async () => {})).log).toEqual([
      "held",
      "mic",
      "count-in",
    ]);
  });
  it("is called off by a second press", async () => {
    expect((await press("mic", async () => {}, 2)).log).not.toContain(
      "count-in",
    );
  });
  it("goes back to tapping when it's refused", async () => {
    const { log, input } = await press("mic", () =>
      Promise.reject(new Error("No microphone")),
    );
    expect(log).not.toContain("count-in");
    expect(input).toBe("tap");
  });
  it("leaves Play alone when tapping", async () => {
    expect((await press("tap", async () => {})).log).toEqual([]);
  });
});

describe("Timing Trainer, Tempo switch: a take's end", () => {
  it("comes once the tab is seen again when its last beat went by in a hidden one", () => {
    let onBeat: (event: Record<string, unknown>) => void = () => {};
    let stops = 0;
    const scope: Record<string, any> = {
      take: { bpm: 80, bars: 2, click: "throughout" },
      awaitingRating: false,
      document: { hasFocus: () => false },
      lab: standIn({
        clock: {
          onBeat: (then: typeof onBeat) => (onBeat = then),
          stop: () => stops++,
        },
      }),
    };
    const after = "function drawTempo()";
    runScript(
      [
        cutScript("gap-click-ramp.html", "lab.clock.onBeat(", after),
        cutScript("gap-click-ramp.html", "function endTake()", after),
      ].join("\n"),
      scope,
    );
    const beat = (bar: number, beat: number, seen: boolean) =>
      onBeat({
        ...{ time: 0, bar, beat, countingIn: false },
        ui: (draw: () => void) => seen && draw(),
      });
    beat(1, 3, false);
    beat(2, 0, false);
    beat(2, 1, false);
    expect(scope.awaitingRating).toBe(false);
    beat(3, 2, true);
    beat(3, 3, true);
    expect(scope.awaitingRating).toBe(true);
    expect(stops).toBe(1);
  });
});

describe("Timing Trainer: the microphone goes off while it plays", () => {
  function goesOff(value: string, running: boolean) {
    let changed: (on: boolean) => void = () => {};
    const scope: Record<string, any> = {
      input: { value },
      verdict: { textContent: "" },
      lab: {
        mic: { onChange: (then: typeof changed) => (changed = then) },
        clock: { running, stop: () => (scope.lab.clock.running = false) },
      },
    };
    runScript(
      cutScript(
        "gap-click-ramp.html",
        "lab.mic.onChange((on) =>",
        "function gapsMode(",
      ),
      scope,
    );
    changed(false);
    return [scope.lab.clock.running, scope.verdict.textContent];
  }
  it("stops and says so", () => {
    expect(goesOff("mic", true)).toEqual([
      false,
      expect.stringContaining("microphone went off"),
    ]);
  });
  it("plays on for someone tapping", () => {
    expect(goesOff("tap", true)).toEqual([true, ""]);
  });
});

it("Timing Trainer: an emptied number box keeps the tempo in use", () => {
  const bpmInput = { min: "30", max: "200", valueAsNumber: NaN, value: "" };
  const bars = { min: "2", max: "8", valueAsNumber: 4, value: "4" };
  const scope: Record<string, any> = {
    bpmInput,
    barsInput: bars,
    config: { bpm: 96, bars: 3 },
    position: { value: "and" },
    guide: { value: "off" },
    lab: { clock: { running: false } },
  };
  const cut = (head: string) =>
    cutScript("gap-click-ramp.html", head, "function offbeatsMode(");
  runScript(
    `${cut("function readNumber(")} ${cut("function apply(")} apply();`,
    scope,
  );
  expect([bpmInput.value, bars.value]).toEqual([96, 4]);
});
