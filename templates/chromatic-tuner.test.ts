import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { stability } from "../packages/sdk/src/input/trace";
import {
  centsFromNote,
  exactPitch,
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
