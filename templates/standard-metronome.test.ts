import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { parseToolFile } from "../packages/protocol/src/index";
import { optionValue } from "../packages/protocol/src/settings";
import { cutScript, runScript } from "./cut-script";

/**
 * The Standard Metronome's meter, grouping and pattern maths, run from the template itself: the block
 * between `pattern-math:start` and `pattern-math:end` is pure (no `lab`, no DOM), so it runs here as is.
 */
const source = readFileSync(
  new URL("./standard-metronome.html", import.meta.url),
  "utf8",
);
const block =
  /\/\* pattern-math:start \*\/([\s\S]*?)\/\* pattern-math:end \*\//.exec(
    source,
  )![1]!;

interface Plan {
  signature: string;
  kind: "simple" | "compound" | "eighths";
  pulses: number[];
  clockBeats: number;
  grouping: string | null;
  counts: string;
}
interface Step {
  at: number;
  pulse: number;
}
interface Preset {
  id: string;
  name: string;
  signature: string;
  subdivision: string;
  swing?: number;
  pattern: string;
  grouping?: string;
}
const math = new Function(
  `${block}; return { SIGNATURES, meterPlan, perBeat, subdivisionsFor, fitSubdivision, barSteps, canSwing, standardLevels, dotLevels, parsePattern, formatPattern, PRESETS, nextStepLevel, trainerTempo, tempoName, clockFace, silentBeat, silentBar };`,
)() as {
  SIGNATURES: Record<
    string,
    { kind: string; beats?: number; groupings?: string[] }
  >;
  meterPlan: (signature: string, grouping?: string) => Plan;
  perBeat: (plan: Plan, subdivision: string) => number | null;
  subdivisionsFor: (plan: Plan) => [string, string][];
  fitSubdivision: (plan: Plan, subdivision: string) => string;
  barSteps: (plan: Plan, subdivision: string, swing?: number) => Step[];
  canSwing: (plan: Plan, subdivision: string) => boolean;
  standardLevels: (
    steps: Step[],
    dots: number[] | null,
    accentFirst?: boolean,
  ) => number[];
  dotLevels: (steps: Step[], levels: number[]) => number[];
  parsePattern: (text: string) => number[];
  formatPattern: (levels: number[]) => string;
  PRESETS: Preset[];
  nextStepLevel: (level: number) => number;
  silentBar: (bar: number, plan: string) => boolean;
  trainerTempo: (
    bar: number,
    bpm: number,
    o: { step: number; every: number; top: number },
  ) => number | null;
  tempoName: (bpm: number) => string;
  clockFace: (seconds: number) => string;
  silentBeat: (beat: number, share: number, random?: () => number) => boolean;
};
const manifest = parseToolFile(source).manifest;
const setting = (key: string) => {
  const field = manifest.settings!.find((s) => s.key === key)!;
  return field.type === "select" ? field.options.map(optionValue) : [];
};

describe("Standard Metronome meters", () => {
  it("offers every time signature asked for, and the manifest and the page list the same ones", () => {
    const wanted = [
      "1/4",
      "2/4",
      "3/4",
      "4/4",
      "5/4",
      "6/4",
      "7/4",
      "2/2",
      "3/8",
      "5/8",
      "6/8",
      "7/8",
      "9/8",
      "12/8",
    ];
    expect(Object.keys(math.SIGNATURES).sort()).toEqual([...wanted].sort());
    expect(setting("signature")).toEqual(wanted);
    const onPage = [
      ...source.matchAll(/<option(?: selected)?>(\d+\/\d+)<\/option>/g),
    ].map((m) => m[1]);
    expect(onPage).toEqual(wanted);
  });

  it("counts x/4 in quarter notes, one dot a beat", () => {
    for (let beats = 1; beats <= 7; beats += 1) {
      const plan = math.meterPlan(`${beats}/4`);
      expect(plan).toMatchObject({
        kind: "simple",
        clockBeats: beats,
        counts: "quarter notes",
        grouping: null,
      });
      expect(plan.pulses).toEqual(Array(beats).fill(1));
    }
  });

  it("counts 2/2 in half notes: two dots, and its subdivisions named for a half-note beat", () => {
    const plan = math.meterPlan("2/2");
    expect(plan).toMatchObject({
      kind: "simple",
      clockBeats: 2,
      counts: "half notes",
      grouping: null,
    });
    expect(plan.pulses).toEqual([1, 1]);
    expect(math.subdivisionsFor(plan)).toEqual([
      ["1", "Half notes"],
      ["2", "Quarter notes"],
      ["3", "Triplets"],
      ["4", "Eighths"],
    ]);
    // Quarters: four steps, a dot on each half note, accent on the first.
    const quarters = math.barSteps(plan, "2");
    expect(quarters.map((s) => s.at)).toEqual([0, 0.5, 1, 1.5]);
    expect(math.standardLevels(quarters, null)).toEqual([3, 1, 2, 1]);
    expect(math.dotLevels(quarters, [3, 1, 2, 1])).toEqual([2, 1]);
    expect(math.subdivisionsFor(math.meterPlan("4/4"))[0]).toEqual([
      "1",
      "Quarter notes",
    ]);
  });

  it("counts 6/8, 9/8 and 12/8 in dotted quarters, each beat three eighths", () => {
    for (const [signature, beats] of [
      ["6/8", 2],
      ["9/8", 3],
      ["12/8", 4],
    ] as const) {
      const plan = math.meterPlan(signature);
      expect(plan).toMatchObject({
        kind: "compound",
        clockBeats: beats,
        counts: "dotted quarter notes",
      });
      expect(plan.grouping).toBe(Array(beats).fill(3).join("+"));
      // Eighths are three to a dot: 6/8 has six of them, 12/8 twelve.
      const eighths = math.barSteps(plan, "2");
      expect(eighths).toHaveLength(beats * 3);
      expect(eighths.filter((s) => s.pulse >= 0).map((s) => s.at)).toEqual(
        Array.from({ length: beats }, (_, i) => i),
      );
      expect(math.barSteps(plan, "4")).toHaveLength(beats * 6);
    }
  });

  it("groups 5/8 and 7/8 in eighths, and the grouping is chosen", () => {
    expect(math.meterPlan("7/8").pulses).toEqual([2, 2, 3]);
    expect(math.meterPlan("7/8", "3+2+2").pulses).toEqual([3, 2, 2]);
    expect(math.meterPlan("7/8", "2+3+2").pulses).toEqual([2, 3, 2]);
    expect(math.meterPlan("5/8", "3+2").pulses).toEqual([3, 2]);
    // A grouping that doesn't fit the meter falls back to its first one.
    expect(math.meterPlan("5/8", "2+2+3").pulses).toEqual([2, 3]);
    for (const signature of ["5/8", "7/8"]) {
      const plan = math.meterPlan(signature);
      expect(plan.clockBeats).toBe(Number(signature.split("/")[0]));
      expect(plan.counts).toBe("eighth notes");
    }
    // Every grouping in the meters is a choice in the manifest's grouping setting.
    const groupings = Object.values(math.SIGNATURES)
      .flatMap((m) => m.groupings ?? [])
      .filter((g) => g !== "1+1+1");
    expect(setting("grouping").sort()).toEqual([...groupings].sort());
  });

  it("clicks only the group starts in 7/8 'Groups', at uneven spacing, and every eighth with Eighths", () => {
    const plan = math.meterPlan("7/8", "2+2+3");
    expect(math.barSteps(plan, "1")).toEqual([
      { at: 0, pulse: 0 },
      { at: 2, pulse: 1 },
      { at: 4, pulse: 2 },
    ]);
    const eighths = math.barSteps(plan, "2");
    expect(eighths.map((s) => s.at)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(eighths.map((s) => s.pulse)).toEqual([0, -1, 1, -1, 2, -1, -1]);
    expect(math.barSteps(plan, "4")).toHaveLength(14);
  });

  it("counts 3/8 as three eighths, with no grouping to choose", () => {
    const plan = math.meterPlan("3/8");
    expect(plan).toMatchObject({
      kind: "eighths",
      pulses: [1, 1, 1],
      clockBeats: 3,
      grouping: null,
    });
    expect(math.subdivisionsFor(plan).map(([v]) => v)).toEqual(["2", "4"]);
    expect(math.barSteps(plan, "1")).toHaveLength(3); // "Beats" fits to eighths here
  });
});

describe("Standard Metronome subdivisions", () => {
  it("splits a 4/4 beat in 1, 2, 3 or 4, evenly", () => {
    const plan = math.meterPlan("4/4");
    for (const [sub, per] of [
      ["1", 1],
      ["2", 2],
      ["3", 3],
      ["4", 4],
    ] as const) {
      const steps = math.barSteps(plan, sub);
      expect(steps).toHaveLength(4 * per);
      steps.forEach((step, i) => expect(step.at).toBeCloseTo(i / per, 9));
    }
  });

  it("offers triplets only where a beat splits in two, and moves them to eighths elsewhere", () => {
    expect(math.subdivisionsFor(math.meterPlan("4/4")).map(([v]) => v)).toEqual(
      ["1", "2", "3", "4"],
    );
    expect(math.subdivisionsFor(math.meterPlan("6/8")).map(([v]) => v)).toEqual(
      ["1", "2", "4"],
    );
    expect(math.subdivisionsFor(math.meterPlan("7/8")).map(([v]) => v)).toEqual(
      ["1", "2", "4"],
    );
    expect(math.fitSubdivision(math.meterPlan("6/8"), "3")).toBe("2");
    expect(math.fitSubdivision(math.meterPlan("7/8"), "3")).toBe("2");
    expect(math.perBeat(math.meterPlan("6/8"), "3")).toBeNull();
  });

  it("swings every second eighth to the last triplet, and every second sixteenth by a third of one", () => {
    const plan = math.meterPlan("4/4");
    const eighths = math.barSteps(plan, "2", 1);
    expect(eighths[1]!.at).toBeCloseTo(2 / 3, 9);
    expect(eighths[2]!.at).toBe(1);
    expect(math.barSteps(plan, "2", 0.5)[1]!.at).toBeCloseTo(0.5 + 1 / 12, 9);
    expect(math.barSteps(plan, "4", 1)[1]!.at).toBeCloseTo(0.25 + 1 / 12, 9);
    // No swing on triplets or in compound time.
    expect(math.canSwing(plan, "3")).toBe(false);
    expect(math.canSwing(math.meterPlan("6/8"), "2")).toBe(false);
    expect(math.barSteps(math.meterPlan("6/8"), "2", 1)[1]!.at).toBeCloseTo(
      1 / 3,
      9,
    );
  });

  it("keeps every step inside the bar, in order", () => {
    for (const signature of Object.keys(math.SIGNATURES))
      for (const sub of ["1", "2", "3", "4"])
        for (const swing of [0, 1]) {
          const plan = math.meterPlan(signature);
          const steps = math.barSteps(plan, sub, swing);
          expect(steps[0]).toEqual({ at: 0, pulse: 0 });
          for (let i = 1; i < steps.length; i += 1)
            expect(steps[i]!.at).toBeGreaterThan(steps[i - 1]!.at);
          expect(steps.at(-1)!.at).toBeLessThan(plan.clockBeats);
          expect(steps.filter((s) => s.pulse >= 0)).toHaveLength(
            plan.pulses.length,
          );
        }
  });
});

describe("Standard Metronome patterns", () => {
  it("accents the first beat by default, plays the other dots normally and the in-betweens softly", () => {
    const steps = math.barSteps(math.meterPlan("3/4"), "2");
    expect(math.formatPattern(math.standardLevels(steps, null))).toBe("X.x.x.");
    expect(math.formatPattern(math.standardLevels(steps, null, false))).toBe(
      "x.x.x.",
    );
    // Dots tapped to accent (2), normal (1) or silent (0) carry onto their steps.
    expect(math.formatPattern(math.standardLevels(steps, [1, 2, 0]))).toBe(
      "x.X.-.",
    );
    expect(math.dotLevels(steps, math.parsePattern("x.X.-."))).toEqual([
      1, 2, 0,
    ]);
  });

  it("reads and writes pattern text", () => {
    expect(math.parsePattern("X.x- | x")).toEqual([3, 1, 2, 0, 2]);
    expect(math.formatPattern([3, 1, 2, 0])).toBe("X.x-");
  });

  it("cycles a tapped step normal → accent → soft → silent → normal", () => {
    expect([2, 3, 1, 0].map(math.nextStepLevel)).toEqual([3, 1, 0, 2]);
  });

  it("has every preset asked for, each a whole bar of its meter, starting on a heard downbeat", () => {
    const ids = math.PRESETS.map((p) => p.id);
    expect(ids).toEqual([
      "two-beat-march",
      "two-beat-cut",
      "eight-beat",
      "eight-beat-back",
      "sixteen-beat",
      "sixteen-beat-back",
      "swing",
      "waltz",
      "shuffle",
      "bossa",
      "latin",
    ]);
    expect(setting("pattern")).toEqual(["standard", ...ids]);
    for (const preset of math.PRESETS) {
      const plan = math.meterPlan(preset.signature, preset.grouping);
      expect(math.fitSubdivision(plan, preset.subdivision), preset.id).toBe(
        preset.subdivision,
      );
      const steps = math.barSteps(plan, preset.subdivision, preset.swing ?? 0);
      expect(math.parsePattern(preset.pattern), preset.id).toHaveLength(
        steps.length,
      );
      expect(math.parsePattern(preset.pattern)[0], preset.id).toBeGreaterThan(
        0,
      );
    }
  });

  it("plays the clave hits where the claves go", () => {
    const hits = (id: string) =>
      math
        .parsePattern(math.PRESETS.find((p) => p.id === id)!.pattern)
        .flatMap((l, i) => (l >= 2 ? [i] : []));
    expect(hits("bossa")).toEqual([0, 3, 6, 10, 13]);
    expect(hits("latin")).toEqual([0, 3, 6, 10, 12]);
    // Shuffle: the first and last of each triplet.
    expect(hits("shuffle")).toEqual([0, 3, 6, 9]);
    expect(
      math.parsePattern("X-.x-.x-.x-.").filter((l) => l === 1),
    ).toHaveLength(4);
  });
});

describe("Standard Metronome speed trainer", () => {
  const plan = { step: 4, every: 4, top: 100 };
  it("speeds up on the downbeat of every Nth bar, never past the top", () => {
    expect(math.trainerTempo(0, 80, plan)).toBeNull();
    expect(math.trainerTempo(3, 80, plan)).toBeNull();
    expect(math.trainerTempo(4, 80, plan)).toBe(84);
    expect(math.trainerTempo(8, 98, plan)).toBe(100);
    expect(math.trainerTempo(12, 100, plan)).toBeNull();
  });
});

describe("Standard Metronome silent bars", () => {
  const heard = (plan: string, bars = 8) =>
    Array.from({ length: bars }, (_, bar) =>
      math.silentBar(bar, plan) ? "-" : "X",
    ).join("");
  it("clicks first, then goes silent for as many bars as asked, over and over", () => {
    expect(heard("3-1")).toBe("XXX-XXX-");
    expect(heard("2-2")).toBe("XX--XX--");
    expect(heard("1-1")).toBe("X-X-X-X-");
    expect(heard("4-4")).toBe("XXXX----");
  });
  it("never goes silent when it's off, or on a share of beats", () => {
    for (const plan of ["0", "0.25", ""]) expect(heard(plan)).toBe("XXXXXXXX");
  });
  it("offers on the page what a routine can set, and nothing flashes", () => {
    const offered = [
      .../<select id="silent">([\s\S]*?)<\/select>/
        .exec(source)![1]!
        .matchAll(/value="([^"]+)"/g),
    ].map((m) => m[1]);
    const { settings = [] } = parseToolFile(source).manifest;
    const values = (key: string) => {
      const setting = settings.find((s) => s.key === key)!;
      return setting.type === "select" ? setting.options.map(optionValue) : [];
    };
    expect(
      new Set([...values("silentBars"), ...values("silentBeats")]),
    ).toEqual(new Set(offered));
    expect(source).not.toMatch(/flash/i); // Bryan, 19 December 2026: no flashing, in any view
  });
});

describe("Standard Metronome tempo name, timer and silent beats", () => {
  it("names the tempo by the usual Italian ranges", () => {
    expect(
      [
        20, 39, 40, 59, 60, 66, 75, 76, 100, 108, 119, 120, 155, 156, 168, 199,
        200, 400,
      ].map(math.tempoName),
    ).toEqual([
      "Grave",
      "Grave",
      "Largo",
      "Largo",
      "Larghetto",
      "Adagio",
      "Adagio",
      "Andante",
      "Andante",
      "Moderato",
      "Moderato",
      "Allegro",
      "Allegro",
      "Vivace",
      "Presto",
      "Presto",
      "Prestissimo",
      "Prestissimo",
    ]);
  });

  it("shows the time left as m:ss, rounded up", () => {
    expect(math.clockFace(600)).toBe("10:00");
    expect(math.clockFace(59.2)).toBe("1:00");
    expect(math.clockFace(61)).toBe("1:01");
    expect(math.clockFace(0.4)).toBe("0:01");
    expect(math.clockFace(0)).toBe("0:00");
    expect(math.clockFace(-3)).toBe("0:00");
  });

  it("silences a share of beats at random, never beat 1, none when off", () => {
    const always = () => 0;
    expect(math.silentBeat(0, 0.5, always)).toBe(false);
    expect(math.silentBeat(1, 0.5, always)).toBe(true);
    expect(math.silentBeat(3, 0, always)).toBe(false);
    expect(math.silentBeat(2, 0.25, () => 0.3)).toBe(false);
    expect(math.silentBeat(2, 0.25, () => 0.2)).toBe(true);
  });
});

describe("Standard Metronome: the plain bar's accent", () => {
  const after = (pattern: string, first: number, shown = false) => {
    const scope: Record<string, any> = {
      accentFirst: true,
      pattern: { value: pattern },
      levels: [first, 1, 1, 1],
      plan: { pulses: [0, 1, 2, 3], kind: "" },
      steps: [],
    };
    const cut = (head: string) => cutScript("standard-metronome.html", head);
    runScript(
      shown
        ? `${cut("function showBar() {")} showBar();`
        : `${cut("function keepAccent() {")} keepAccent();`,
      scope,
    );
    return scope.accentFirst;
  };
  it("goes when its first dot is tapped off", () => {
    expect(after("standard", 1)).toBe(false);
    expect(after("standard", 3)).toBe(true);
  });
  it("stays when a pattern starts on a plain hit", () => {
    expect(after("bossa", 1)).toBe(true);
    expect(after("bossa", 1, true)).toBe(true);
  });
});

it("Standard Metronome: a tempo chosen while it plays is saved, though Stop is never pressed", () => {
  const save = vi.fn();
  runScript(
    `${cutScript("standard-metronome.html", "function saveTempo() {")} saveTempo();`,
    {
      save,
      tempoSave: 1,
      clearTimeout: () => {},
      lab: { clock: { running: true } },
    },
  );
  expect(save).toHaveBeenCalledOnce();
});

it("Standard Metronome: the bar the practice timer ends on isn't counted", () => {
  const FILE = "standard-metronome.html";
  let beat = (_: object) => {};
  const scope: Record<string, any> = {
    ...{ held: null, sessionBars: 0, timerEnd: null, timerLeft: 0 },
    ...{ timeUp: false, startBpm: 60, reached: 60 },
    timerSeconds: () => 60,
    byBeat: [],
    levels: [],
    steps: [],
    trainer: { checked: false },
    silentBar: () => false,
    silentBeat: () => false,
    setTimeout: () => 0,
    lab: { clock: { onBeat: (then: typeof beat) => (beat = then), speed: 1 } },
  };
  runScript(cutScript(FILE, "lab.clock.onBeat("), scope);
  for (let i = 0; i <= 60; i++)
    beat({
      ...{ time: i, bar: Math.floor(i / 4), beat: i % 4 },
      ...{ bpm: 60, writtenBpm: 60, countingIn: false, ui: () => {} },
    });
  expect(scope.timeUp).toBe(true);
  expect(scope.sessionBars).toBe(15);
});

describe("Standard Metronome: the result", () => {
  const FILE = "standard-metronome.html";
  /** Plays runs of [bars, BPM, time signature], stopping after each; what was reported, in order. */
  function play(...runs: [bars: number, bpm: number, signature?: string][]) {
    let beat = (_: object) => {};
    let start = () => {};
    const said: { summary: string; reps: number; measurements: object }[] = [];
    const clock = {
      ...{ bpm: 0, speed: 1 },
      onBeat: (then: typeof beat) => (beat = then),
      on: (type: string, then: () => void) =>
        type === "start" && (start = then),
    };
    const scope: Record<string, any> = {
      ...{ held: null, timerEnd: null, timerSeconds: () => 0 },
      ...{ byBeat: [], levels: [], steps: [], trainer: { checked: false } },
      silentBar: () => false,
      silentBeat: () => false,
      barsWord: (n: number) => (n === 1 ? "bar" : "bars"),
      lab: { clock, result: (result: (typeof said)[0]) => said.push(result) },
    };
    // The session's own lines, as they stand in the template, then what counts and reports.
    scope.play = () => {
      for (const [bars, bpm, signature = "4/4"] of runs) {
        clock.bpm = bpm;
        scope.plan = { signature, clockBeats: 1 };
        start();
        beat({ countingIn: true, beat: 0, bpm, ui: () => {} });
        for (let bar = 0; bar < bars; bar++)
          beat({
            ...{ time: bar, bar, beat: 0, bpm, writtenBpm: bpm },
            ...{ countingIn: false, ui: (draw: () => void) => draw() },
          });
      }
    };
    runScript(
      [
        ...[
          "let sessionBars =",
          "const sessionMeters =",
          "function report() {",
        ],
        ...['lab.clock.on("start"', "lab.clock.onBeat("],
      ]
        .map((head) => cutScript(FILE, head))
        .join("\n") + "\nplay();",
      scope,
    );
    return said;
  }
  it("is reported at every bar, so moving on without a Stop keeps it", () => {
    expect(play([5, 80]).map((result) => result.reps)).toEqual([1, 2, 3, 4, 5]);
  });
  it("adds up every run", () => {
    const said = play([100, 80], [1, 120]).at(-1)!;
    expect(said.summary).toBe("101 bars of 4/4, 80 up to 120 BPM");
    expect(said.measurements).toEqual({ BPM: 80, "top BPM": 120, bars: 101 });
    expect(play([1, 80]).at(-1)!.summary).toBe("1 bar of 4/4 at 80 BPM");
  });
  it("names no time signature when there were two, and no tempo only counted in", () => {
    expect(play([4, 80], [2, 80, "3/4"], [0, 200]).at(-1)!.summary).toBe(
      "6 bars at 80 BPM",
    );
  });
});

it("Standard Metronome: a pattern comes back with the swing chosen for it", async () => {
  const opened = async (saved: object, preset = false) => {
    const swing = { value: "0" };
    const scope: Record<string, any> = {
      swing,
      silent: { options: [] },
      SIGNATURES: { "4/4": {} },
      PRESETS: [{ id: "eight" }, { id: "swing" }],
      asked: {},
      usePattern: (id: string) => (swing.value = id === "swing" ? "1" : "0"),
      swingSteps: vi.fn(),
      idle: vi.fn(),
      lab: {
        clock: {},
        load: async () => (preset ? null : saved),
        settings: {
          preset,
          values: { signature: "4/4", swing: 0, ...(preset && saved) },
        },
      },
    };
    runScript(cutScript("standard-metronome.html", "lab.load().then("), scope);
    await vi.waitFor(() => expect(scope.idle).toHaveBeenCalled());
    return [swing.value, scope.swingSteps.mock.calls.length];
  };
  expect(await opened({ pattern: "eight", swing: 0.5 })).toEqual(["0.5", 1]);
  expect(await opened({ pattern: "swing", swing: 0 })).toEqual(["0", 1]);
  // A routine that names a pattern gets the pattern's own.
  expect(await opened({ pattern: "swing" }, true)).toEqual(["1", 0]);
});
