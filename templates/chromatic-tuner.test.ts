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
    `${cut(drone, "function finish()")}; return finish;`,
  )(
    { points: () => points },
    { midi: 69, start: 1, last: 1 + 39 * 0.05 },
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
      `${cutScript("chromatic-tuner.html", "const KEY_NAME =")}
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
        `${["const KEY_NAME =", "const tuning = () =>", "function yours(", "function label("].map(cutDrone).join("\n")} label();`,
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
      `${cutDrone("const droned =")} ${cutDrone(`function ${head}(`)} ${head}();`,
      {
        $: fields(),
        tones: [],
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
      tones: [{ midi: 57, offset, wobble: 2 }],
      byNote: () => [{ midi: 57, offset }],
    });
    expect(summary("reportTones", tone(0))).toBe(
      "1 long tone over A (just), avg 0¢ off; A sits in tune",
    );
    expect(summary("reportTones", tone(-9))).toContain("A sits 9¢ flat");
  });
});
