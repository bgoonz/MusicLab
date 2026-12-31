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
