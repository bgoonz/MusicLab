import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { cutScript, runScript, standIn } from "./cut-script";
import { stability } from "../packages/sdk/src/input/trace";
import {
  centsFromNote,
  exactPitch,
  noteName,
  type TuningOptions,
} from "../packages/sdk/src/theory/tuning";
import { tunerInstrument } from "../packages/sdk/src/theory/tuner-instruments";

/**
 * The Drone's Measure my notes: its finish() (cut out of the template and run with stand-ins for the
 * page) turns a held tone's pitch trace into cents against the drone's tuning.
 */
const source = readFileSync(
  new URL("./chromatic-tuner.html", import.meta.url),
  "utf8",
);
const drone = source.slice(source.indexOf("function droneMode("));

/** The text of `function name() { … }` from `text`, matched brace for brace. */
function cut(text: string, head: string) {
  const start = text.indexOf(head);
  let depth = 0;
  for (let i = text.indexOf("{", start); ; i++) {
    if (text[i] === "{") depth++;
    else if (text[i] === "}" && --depth === 0) return text.slice(start, i + 1);
  }
}

/** Measure a tone held at `hz` with the tool's tuning (what the Tuner last set) and the drone's. */
function measure(
  hz: number,
  tool: TuningOptions | null,
  droneTuning: TuningOptions,
) {
  // What lab.analysis.pitchTrace records: pitch against the tool's tuning.
  const points = Array.from({ length: 40 }, (_, i) => ({
    time: 1 + i * 0.05,
    pitch: exactPitch(hz, tool ?? undefined),
    clarity: 0.95,
  }));
  const tones: { offset: number }[] = [];
  const element = () => ({ value: 1, textContent: "" });
  const finish = new Function(
    "trace",
    "tone",
    "tones",
    "$",
    "lab",
    "tuning",
    "draw",
    "reportTones",
    `${cut(drone, "function finish(")}; return finish;`,
  )(
    { points: () => points },
    {
      midi: 69,
      start: 1,
      last: 1 + 39 * 0.05,
      tuning: droneTuning,
      over: "A (just)",
    },
    tones,
    element,
    {
      analysis: { stability },
      score: {
        cents: (f: number, midi: number, t: TuningOptions) =>
          Math.round(centsFromNote(f, midi, t)),
      },
      tuning: { current: tool, name: () => "A" },
      announce: () => {},
    },
    () => droneTuning,
    () => {},
    () => {},
  ) as () => void;
  finish();
  return tones[0]!.offset;
}

describe("Drone: Measure my notes", () => {
  it("measures an in-tune A at A4 = 442 as in tune after the Tuner was set to 442", () => {
    expect(measure(442, { reference: 442 }, { reference: 442 })).toBeCloseTo(0);
  });

  it("measures against the drone's own reference whatever the Tuner last set", () => {
    expect(measure(440, { reference: 442 }, { reference: 440 })).toBeCloseTo(0);
    expect(measure(440, null, { reference: 440 })).toBeCloseTo(0);
  });

  it("stops its pitch trace when another mode takes over", () => {
    // The trace listens to the microphone outside the mode's tracked listeners, so the mode's stop must end it.
    const stop = /__mode\.stop = ([\s\S]*?);\n\s*__mode\.expose/.exec(
      drone,
    )![1]!;
    expect(stop).toContain("trace.stop()");
  });
});

/** A long tone held while Move through the keys (or a hand on Note) changes the drone under it. */
describe.each([
  ["the Drone", "chromatic-tuner.html", "function droneMode("],
  [
    "its example",
    "../packages/generator/examples/intonation-drone.html",
    "function retune()",
  ],
])("%s: a note held as the drone moves on", (_, file, after) => {
  it("is measured against the drone it was held over, and the rest by itself", () => {
    const fields: Record<string, any> = {
      root: { value: "A" },
      tuning: { value: "just" },
      hold: { value: 2 },
      name: { textContent: "A" },
      last: { textContent: "" },
    };
    let hear: (reading: { hz: number; time: number }) => void = () => {};
    let now = 0;
    const third = 220 * 1.25; // a pure third over A
    const tones: { midi: number; offset: number; over?: string }[] = [];
    const scope: Record<string, any> = {
      $: (id: string) => (fields[id] ??= standIn()),
      measuring: () => true,
      tones,
      drones: [],
      tuning: () => ({
        reference: 440,
        temperament: "just",
        key: fields.root.value,
      }),
      label: () => (fields.name.textContent = fields.root.value),
      trace: {
        points: () =>
          Array.from({ length: Math.round(now * 20) }, (_, i) => ({
            time: i / 20,
            pitch: exactPitch(third),
            clarity: 0.95,
          })),
      },
      lab: {
        analysis: { stability },
        mic: { onPitch: (fn: typeof hear) => (hear = fn) },
        score: {
          pitch: (hz: number) => ({ midi: Math.round(exactPitch(hz)) }),
          cents: centsFromNote,
        },
        tuning: { current: null, name: () => "C♯" },
        announce: () => {},
      },
    };
    const { retune, finish } = runScript(
      `let tone = null;
       ${cutScript(file, "function retune()", after)}
       ${cutScript(file, "function finish(", after)}
       ${cutScript(file, "lab.mic.onPitch(", "const trace = lab.analysis")}
       return { retune, finish };`,
      scope,
    );
    const holdTo = (end: number) => {
      for (; now < end; now += 0.05) hear({ hz: third, time: now });
    };
    holdTo(3);
    fields.root.value = "Bb";
    retune();
    expect(tones).toHaveLength(1);
    expect(Math.abs(tones[0]!.offset)).toBeLessThanOrEqual(1);
    if (tones[0]!.over) expect(tones[0]!.over).toBe("A (just)");
    holdTo(4); // the rest: too short to count
    finish();
    expect(tones).toHaveLength(1);
  });
});

describe("Drone: the names of your notes", () => {
  /** A note over a drone, as the map names it. */
  const name = (midi: number, root: string, transpose = "C") => {
    const fields: Record<string, string> = {
      reference: "440",
      tuning: "just",
      root,
      transpose,
      names: "letter",
    };
    const tuning = runScript(
      `${cutScript("chromatic-tuner.html", "const TENOR_SAX =")} ${cutScript("chromatic-tuner.html", "const BARITONE_SAX =")}
       ${cutScript("chromatic-tuner.html", "const LOW_SAXES =")}
       ${cutScript("chromatic-tuner.html", "const KEY_NAME =")}
       ${cutScript("chromatic-tuner.html", "const tuning = () =>")} return tuning();`,
      { $: (id: string) => ({ value: fields[id] }) },
    ) as TuningOptions;
    return noteName(midi, tuning);
  };
  it("spells them the way the drone's key does", () => {
    expect(name(63, "Eb")).toBe("E♭4");
    expect(name(70, "F")).toBe("B♭4");
    expect(name(68, "C#")).toBe("A♭4"); // the C♯/D♭ drone counts as D♭ major
    expect(name(66, "D")).toBe("F♯4");
    // A trumpet over concert E♭ reads F major: concert A♭ is its B♭.
    expect(name(68, "Eb", "Bb")).toBe("B♭4");
    // The low saxes read the same names an octave up.
    expect(name(56, "Eb", "Bb-tenor")).toBe("B♭4");
    expect(name(48, "Eb", "Eb-baritone")).toBe("A4");
  });
});

describe("Drone: Move through the keys", () => {
  it("doesn't take the place of the note the musician chose", () => {
    const saves: { root: string }[] = [];
    const change: (() => void)[] = [];
    const steps: (() => void)[] = [];
    const root = {
      value: "A",
      selectedOptions: [{ textContent: "" }],
      addEventListener: (_: string, run: () => void) => change.push(run),
    };
    const step = {
      value: "up",
      addEventListener: (_: string, run: () => void) => steps.push(run),
    };
    const fields: Record<string, unknown> = {
      root,
      step,
      stepEvery: { value: 30 },
    };
    const tool = runScript(
      `${cutScript("chromatic-tuner.html", "let ownRoot =")}
       ${cutScript("chromatic-tuner.html", '$("root").addEventListener("change", () => (ownRoot')}
       ${cutScript("chromatic-tuner.html", "function persist()", "let ownRoot =")}
       ${cutScript("chromatic-tuner.html", "function stepKeys(")}
       ${cutScript("chromatic-tuner.html", '$("step").addEventListener("change"')}
       const retune = persist;
       return { stepKeys, persist };`,
      {
        $: (id: string) => fields[id] ?? { value: "", checked: false },
        NAMES: ["A", "Bb", "B"],
        STEP: { up: 1 },
        lastStep: 0,
        lab: {
          settings: { preset: false },
          save: (saved: { root: string }) => saves.push(saved),
          announce: () => {},
        },
      },
    ) as { stepKeys: (now: number) => void; persist: () => void };
    tool.stepKeys(30_000);
    tool.stepKeys(60_000);
    expect(root.value).not.toBe("A");
    expect(saves.at(-1)!.root).toBe("A");
    // Chosen by hand, it is the musician's own again.
    root.value = "B";
    for (const run of change) run();
    tool.persist();
    expect(saves.at(-1)!.root).toBe("B");
    // "Stay on this note" keeps the note it has moved to.
    tool.stepKeys(90_000);
    expect(saves.at(-1)!.root).toBe("B");
    step.value = "off";
    for (const run of steps) run();
    expect(root.value).not.toBe("B");
    expect(saves.at(-1)!.root).toBe(root.value);
  });
});

it("Tuner: Play pressed twice starts over instead of overlapping", async () => {
  let press = async () => {};
  const heard: string[] = [];
  runScript(
    cutScript("chromatic-tuner.html", '$("play").addEventListener("click"'),
    {
      $: () =>
        standIn({
          addEventListener: (_: string, fn: typeof press) => (press = fn),
        }),
      referenceLoading: false,
      reference: () => ({ notes: [40, 45], label: "Play open strings" }),
      options: () => ({}),
      setTimeout: () => 0,
      clearTimeout: () => {},
      lab: {
        tuning: { set() {}, frequency: (midi: number) => midi },
        clock: { now: () => 0 },
        sound: {
          loadNotes: async () => {},
          cancelScheduled: () => heard.push("quiet"),
          note: (pitch: string) => heard.push(pitch),
        },
      },
    },
  );
  await press();
  await press();
  expect(heard).toEqual(["quiet", "40Hz", "45Hz", "quiet", "40Hz", "45Hz"]);
});

it("Drone: Stop while the browser asks for the microphone keeps it silent", async () => {
  let change = async () => {};
  let allow = (_: boolean) => {};
  const droneOn = vi.fn();
  const scope: Record<string, any> = {
    playing: true,
    droneOn,
    measuring: () => true,
    micOn: () => new Promise<boolean>((done) => (allow = done)),
    $: () =>
      standIn({
        addEventListener: (_: string, then: typeof change) => (change = then),
      }),
  };
  runScript(
    cutScript(
      "chromatic-tuner.html",
      '$("measure").addEventListener("change", async',
    ),
    scope,
  );
  const ticked = change();
  scope.playing = false; // Stop
  allow(true);
  await ticked;
  expect(droneOn).not.toHaveBeenCalled();
});

describe("Drone: what it says", () => {
  const FILE = "chromatic-tuner.html";
  const cutDrone = (head: string) =>
    cutScript(FILE, head, "function droneMode(");
  const fields = (transpose = "C") => {
    const items: Record<string, any> = {
      root: { value: "C", selectedOptions: [{ textContent: "C" }] },
      octave: { value: "3" },
      add: { value: "none" },
      tuning: { value: "just" },
      reference: { value: "440" },
      names: { value: "letter" },
      transpose: { value: transpose },
      name: { textContent: "A" },
      hold: { value: 5 },
    };
    return (id: string) => (items[id] ??= { textContent: "" });
  };

  it("names the drone's note as a transposing instrument reads it", () => {
    const shown = (transpose: string) => {
      const $ = fields(transpose);
      runScript(
        `const TENOR_SAX = 14, BARITONE_SAX = 21; ${["const LOW_SAXES =", "const KEY_NAME =", "const tuning = () =>", "function yours(", "function label("].map(cutDrone).join("\n")} label();`,
        {
          $,
          pitches: () => ["130.813Hz"],
          lab: {
            theory: { Note: { midi: () => 48 } },
            tuning: { name: noteName },
          },
        },
      );
      return ["root-label", "pitch", "extra"].map((id) => $(id).textContent);
    };
    expect(shown("C")).toEqual(["Note", "C3 · 130.8 Hz", "drone"]);
    expect(shown("Bb")).toEqual([
      "Note (concert pitch)",
      "C3 · 130.8 Hz",
      "your D · drone",
    ]);
    expect(shown("Eb")[2]).toBe("your A · drone");
  });

  const summary = (head: string, over: Record<string, unknown>) => {
    let said: string | null = null;
    runScript(
      `${cutDrone("const sounded =")} ${cutDrone("const droned =")} ${cutDrone(`function ${head}(`)} ${head}();`,
      {
        $: fields(),
        tones: [],
        drones: [],
        droneNotes: new Set(["A"]),
        paced: 0,
        droneSeconds: 0,
        tuning: () => ({}),
        lab: {
          tuning: { name: () => "A3" },
          result: (result: { summary: string }) => (said = result.summary),
        },
        ...over,
      },
    );
    return said;
  };
  it("gives a short drone in seconds, and none for no drone", () => {
    expect(summary("report", { droneSeconds: 25 })).toBe("Drone on A for 25 s");
    expect(summary("report", { droneSeconds: 150 })).toBe(
      "Drone on A for 3 min",
    );
    expect(summary("report", {})).toBeNull();
  });
  it("calls a note close to its place in tune, and one tone a tone", () => {
    const tone = (offset: number) => ({
      tones: [{ midi: 57, offset, wobble: 2, over: "A (just)" }],
      byNote: () => [{ midi: 57, offset }],
    });
    expect(summary("reportTones", tone(0))).toBe(
      "1 long tone over A (just), avg 0¢ off; A sits in tune",
    );
    expect(summary("reportTones", tone(-9))).toContain("A sits 9¢ flat");
  });
});

describe("Tuner: what it listens for and what it says", () => {
  const FILE = "chromatic-tuner.html";
  const cutTuner = (...heads: string[]) =>
    heads
      .map((head) => cutScript(FILE, head, "function tunerMode("))
      .join("\n");
  /** The tuner's settings and what apply() hands to <lab-tuner>. */
  function tuner(chosen: Record<string, unknown>) {
    const fields: Record<string, any> = {
      reference: { value: 440 },
      accidentals: { value: "key" },
      target: { value: "" },
      tolerance: { value: 10 },
      hold: { checked: false },
      tuning: { textContent: "" },
      instrument: { value: "chromatic" },
      ...chosen,
    };
    const set: Record<string, string | undefined> = {};
    const tool = runScript(
      `const TENOR_SAX = 14, BARITONE_SAX = 21;
       ${cutTuner("const WRITTEN_ABOVE =", "const writtenAbove =", "const spell =", "const accidentals =", "const chosen =", "const holding =", "const target =", "function options(", "function describe(", "function showTuning(", "function apply(")}
       const nameTargets = () => {}, relabel = () => {}, reference = () => ({});
       apply(); return { options, writtenAbove };`,
      {
        $: (id: string) => (fields[id] ??= {}),
        targetName: () => "",
        document: { querySelectorAll: () => [] },
        tuner: {
          setAttribute: (name: string, value: string) => (set[name] = value),
          removeAttribute: (name: string) => (set[name] = undefined),
        },
        lab: {
          tuning: { instrument: tunerInstrument, name: noteName, set() {} },
        },
      },
    );
    return { ...tool, set, shown: fields.tuning.textContent as string };
  }

  it("takes any note while holding one, whatever the instrument", () => {
    const violin = { instrument: { value: "violin" } };
    expect(tuner(violin).set.instrument).toBe("violin");
    const held = tuner({ ...violin, hold: { checked: true } });
    expect(held.set.instrument).toBe("chromatic");
    expect(held.shown).toBe("Hold any note in tune");
  });

  it("reads the low saxes an octave above the others in their key", () => {
    const written = (id: string) => {
      const { options, writtenAbove } = tuner({ instrument: { value: id } });
      return [writtenAbove(), noteName(48, options())];
    };
    expect(written("bb-wind")).toEqual([2, "D3"]);
    expect(written("bb-tenor")).toEqual([14, "D4"]);
    expect(written("eb-wind")).toEqual([9, "A3"]);
    expect(written("eb-baritone")).toEqual([21, "A4"]);
  });

  it("names a guitar tuned a half step down in flats, unless sharps were chosen", () => {
    const guitar = { instrument: { value: "guitar-flat" } };
    const flat = tuner(guitar);
    expect(flat.set.accidentals).toBe("flat");
    expect(flat.shown).toBe("E♭2 · A♭2 · D♭3 · G♭3 · B♭3 · E♭4");
    expect(
      tuner({ ...guitar, accidentals: { value: "sharp" } }).set.accidentals,
    ).toBe("sharp");
  });

  const result = (over: Record<string, unknown>) => {
    let sent: { summary: string; reps?: number } | null = null;
    runScript(`${cutTuner("function place(", "function report(")} report();`, {
      inTuneMs: 37_000,
      closest: 1,
      heardOn: new Set(["Chromatic, Any note at A4 440 Hz"]),
      holds: [],
      chosen: () => ({ group: "Chromatic", label: "Any note" }),
      $: () => ({ value: 440 }),
      target: () => "C4",
      lab: { result: (r: typeof sent) => (sent = r) },
      ...over,
    });
    return sent as unknown as { summary: string; reps?: number };
  };
  it("counts long tones as reps, never seconds", () => {
    expect(result({}).reps).toBeUndefined();
    const holds = [
      { seconds: 12, target: "A3" },
      { seconds: 3, target: "C4" },
    ];
    expect(result({ holds }).reps).toBe(2);
  });
  it("names the longest hold's own target, and a tuning only when there was one", () => {
    const holds = [
      { seconds: 12, target: "A3" },
      { seconds: 3, target: "C4" },
    ];
    expect(result({ holds }).summary).toBe(
      "Chromatic, Any note at A4 440 Hz, 37.0 s in tune; 2 long tones, longest 12.0 s on A3",
    );
    expect(result({ heardOn: new Set(["a", "b"]) }).summary).toBe(
      "Several tunings, 37.0 s in tune",
    );
  });
});

describe("Drone: its result", () => {
  const FILE = "chromatic-tuner.html";
  const cutDrone = (...heads: string[]) =>
    heads
      .map((head) => cutScript(FILE, head, "function droneMode("))
      .join("\n");
  function drone() {
    const hold = new Map<string, () => void>();
    const every: (() => void)[] = [];
    const page = {
      now: 0,
      fields: {
        hold: {
          value: 4,
          addEventListener: (type: string, run: () => void) =>
            hold.set(type, run),
        },
        pace: { checked: true },
        name: { textContent: "A" },
      } as Record<string, any>,
      said: "",
      reps: 0,
      setHold(value: number) {
        page.fields.hold.value = value;
        hold.get("input")!();
      },
      /** Time passes, as the page's own timer sees it. */
      run(seconds: number) {
        for (let i = 0; i < seconds * 2; i++) {
          page.now += 500;
          for (const tick of every) tick();
        }
      },
    };
    const scope: Record<string, any> = {
      $: (id: string) => page.fields[id],
      performance: { now: () => page.now },
      setInterval: (run: () => void) => every.push(run),
      stepKeys: () => {},
      persist: () => {},
      tones: [],
      playing: true,
      drones: [{}],
      droneStart: 0,
      cycleStart: 0,
      lab: {
        result: (r: { summary: string; reps: number }) => {
          page.said = r.summary;
          page.reps = r.reps;
        },
      },
    };
    runScript(
      cutDrone(
        "const BREATHE_SECONDS =",
        "let paced =",
        "const droneNotes =",
        "let lastReport =",
        "const sounded =",
        "const droned =",
        "function report(",
        "setInterval(",
        "function countPaced(",
        "function restartPacing(",
        '$("hold").addEventListener("input"',
      ),
      scope,
    );
    return page;
  }
  it("is told while it plays, not only at Stop", () => {
    const page = drone();
    page.fields.pace.checked = false;
    page.run(120);
    expect(page.said).toBe("Drone on A for 2 min");
  });
  it("keeps the tones already paced when the length changes", () => {
    const page = drone();
    page.run(60);
    expect(page.reps).toBe(9);
    page.setHold(20);
    page.run(5);
    expect(page.reps).toBe(9);
    page.run(20);
    expect(page.reps).toBe(10);
  });
  it("names no note when it sounded several", () => {
    let said = "";
    runScript(`${cutDrone("const droned =", "function report(")} report();`, {
      $: () => ({ textContent: "Eb", value: 8 }),
      tones: [],
      drones: [],
      paced: 0,
      droneNotes: new Set(["A", "B♭", "E♭"]),
      sounded: () => 300,
      lab: { result: (r: { summary: string }) => (said = r.summary) },
    });
    expect(said).toBe("Drone on 3 notes for 5 min");
  });
  it("says why a tone too short to measure isn't on the map", () => {
    const last = { textContent: "" };
    const short = (seconds: number) =>
      runScript(`${cutDrone("function finish(")} finish();`, {
        tone: { midi: 69, start: 1, last: 1 + seconds },
        $: (id: string) => (id === "last" ? last : { value: 8 }),
      });
    short(0.4);
    expect(last.textContent).toBe("");
    short(5.2);
    expect(last.textContent).toBe("Held 5.2 s. Hold it for 8 s to measure it.");
  });
});

describe.each([
  ["Tuner", "chromatic-tuner.html"],
  [
    "the builder's example",
    "../packages/generator/examples/chromatic-tuner.html",
  ],
])("%s: the hold timer with Any note", (_, file) => {
  /** Plays [note or null for silence, milliseconds] in tune, a reading every 50 ms; the holds in seconds. */
  function play(notes: [number | null, number][]) {
    const holds: (number | { seconds: number })[] = [];
    const tool = runScript(
      `let holdStart = null, lastInTune = 0, holdNote = null, nextHold = null, holdTarget = "", best = 99;
       ${["const graceMs =", "function inTuneOn(", "function endLapsedHold(", "function finishHold("].map((head) => cutScript(file, head)).join("\n")}
       return { inTuneOn, endLapsedHold };`,
      {
        $: () => ({ value: "0.3" }),
        target: () => "",
        holds,
        BEST_MIN_SECONDS: 1,
      },
    );
    let now = 1000;
    for (const [note, length] of [...notes, [null, 1000] as const])
      for (let at = 0; at < length; at += 50, now += 50) {
        if (note !== null) tool.inTuneOn(note, now);
        if (now % 100 === 0) tool.endLapsedHold(now);
      }
    return holds.map((hold) =>
      typeof hold === "number" ? hold : hold.seconds,
    );
  }
  it("starts again on another note, counted from where that note began", () => {
    expect(
      play([
        [60, 3000],
        [62, 2500],
        [64, 4000],
      ]),
    ).toEqual([2.95, 2.45, 3.95]);
    expect(play([60, 62, 64, 65, 67].map((note) => [note, 1000]))).toEqual([]);
  });
  it("forgives a stray reading, a wobble and a breath inside the grace period", () => {
    expect(
      play([
        [60, 1500],
        [72, 50],
        [60, 1000],
        [61, 150],
        [60, 1000],
        [null, 200],
        [60, 1100],
      ]),
    ).toEqual([4.95]);
  });
});
