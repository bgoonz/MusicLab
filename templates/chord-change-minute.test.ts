import { readFileSync } from "node:fs";
import { Chord, Note } from "tonal";
import { describe, expect, it, vi } from "vitest";
import { cutScript, runScript } from "./cut-script";

/**
 * Chord-Change Minute keeps the 40 most recently practised pairs: its finish() (cut out of the template
 * and run with stand-ins for the page) records a run and trims the saved records.
 */
const source = readFileSync(
  new URL("./chord-change-minute.html", import.meta.url),
  "utf8",
);

/** The text of `function name() { … }`, matched brace for brace. */
function cut(head: string) {
  const start = source.indexOf(head);
  let depth = 0;
  for (let i = source.indexOf("{", start); ; i++) {
    if (source[i] === "{") depth++;
    else if (source[i] === "}" && --depth === 0)
      return source.slice(start, i + 1);
  }
}

/** Finish a run of `pair` with these saved records, and return the records it keeps. */
function finishRun(records: Record<string, unknown>, pair: string) {
  const element = () => ({ textContent: "", classList: { remove() {} } });
  const finish = new Function(
    "records",
    "pairKey",
    "$",
    "lab",
    "select",
    "results",
    "format",
    "chordName",
    "showBusy",
    "showShapes",
    "preferences",
    "showUndo",
    `let running = true, run = 0, timer = null, count = 12;
    ${cut("function finish()")}
    return finish;`,
  )(
    records,
    () => pair,
    element,
    { clock: { stop() {} }, save() {}, announce() {}, result() {} },
    { seconds: { value: "60" } },
    [],
    () => "1:00",
    () => "C",
    () => {},
    () => {},
    () => ({}),
    () => {},
  ) as () => void;
  finish();
  return records;
}

describe("Chord-Change Minute: saved pairs", () => {
  it("keeps a pair just practised, dropping the one practised longest ago", () => {
    const records: Record<string, unknown> = {};
    for (let i = 0; i < 40; i++) records[`pair ${i}`] = { best: 5, last: [5] };
    // The oldest-added pair is practised again, then a new one: the next oldest goes, not it.
    finishRun(records, "pair 0");
    finishRun(records, "new pair");
    expect(Object.keys(records)).toHaveLength(40);
    expect(records).toHaveProperty("pair 0");
    expect(records).toHaveProperty("new pair");
    expect(records).not.toHaveProperty("pair 1");
  });
});

/** Practice my weakest pair: weakestPair, cut out of the template, picks the saved pair with the fewest changes a minute. */
const weakestPair = new Function(
  `${cut("function weakestPair(")}
  return weakestPair;`,
)() as (
  records: Record<string, { best: number; last: number[] }>,
  instrument: string,
) => { chords: string[]; seconds: string; best: number } | null;

describe("Chord-Change Minute: the weakest pair", () => {
  it("waits for two pairs with a best", () => {
    expect(weakestPair({}, "guitar")).toBeNull();
    expect(
      weakestPair(
        { "C ↔ G · 60 s · guitar": { best: 20, last: [20] } },
        "guitar",
      ),
    ).toBeNull();
  });
  it("picks the slowest pace, whatever each pair's time, with its chords and time", () => {
    expect(
      weakestPair(
        {
          "C ↔ G · 60 s · guitar": { best: 20, last: [20] },
          "Am ↔ E · 30 s · guitar": { best: 7, last: [7] },
          "Cadd9 ↔ G · 60 s · guitar": { best: 12, last: [12] },
          // Another instrument's pair isn't offered on this one.
          "D ↔ Em · 60 s · keyboard": { best: 2, last: [2] },
        },
        "guitar",
      ),
    ).toEqual({ chords: ["Cadd9", "G"], seconds: "60", best: 12 });
    // 25 in half a minute is a better pace than 60 in two.
    expect(
      weakestPair(
        {
          "C ↔ G · 30 s · guitar": { best: 25, last: [25] },
          "Am ↔ F · 120 s · guitar": { best: 60, last: [60] },
        },
        "guitar",
      ),
    ).toEqual({ chords: ["Am", "F"], seconds: "120", best: 60 });
  });
});

describe("Chord-Change Minute: a best for each instrument", () => {
  const FILE = "chord-change-minute.html";
  const key = (instrument: string) =>
    runScript(
      `const symbol = (input) => input; ${cutScript(FILE, "const pairKey = () =>")} return pairKey();`,
      {
        inputs: { chordA: "G", chordB: "C" },
        select: { seconds: { value: "60" }, instrument: { value: instrument } },
      },
    );
  const perInstrument = (records: unknown, instrument: string) =>
    runScript(
      `${cutScript(FILE, "function perInstrument(")} return perInstrument(records, instrument);`,
      { records, instrument },
    );

  it("keeps the instruments apart", () => {
    expect(key("guitar")).toBe("C ↔ G · 60 s · guitar");
    expect(key("keyboard")).toBe("C ↔ G · 60 s · keyboard");
  });
  it("gives a best saved before to the instrument last used, in the same order", () => {
    const old = {
      "C ↔ G · 60 s": { best: 21, last: [18, 21] },
      "Am ↔ E · 30 s": { best: 8, last: [8] },
    };
    const now = perInstrument(old, "ukulele");
    expect(now).toEqual({
      "C ↔ G · 60 s · ukulele": { best: 21, last: [18, 21] },
      "Am ↔ E · 30 s · ukulele": { best: 8, last: [8] },
    });
    expect(Object.keys(now)[0]).toBe("C ↔ G · 60 s · ukulele");
    // Opened again: nothing changes, whatever the instrument is by then.
    expect(perInstrument(now, "keyboard")).toEqual(now);
  });
  it("keeps the higher best when an older version saved the pair again", () => {
    expect(
      perInstrument(
        {
          "C ↔ G · 60 s · guitar": { best: 21, last: [21] },
          "C ↔ G · 60 s": { best: 9, last: [9] },
        },
        "guitar",
      ),
    ).toEqual({ "C ↔ G · 60 s · guitar": { best: 21, last: [21, 9] } });
  });
});

it("Chord-Change Minute: the pace click's tempo is saved, also on the way out", () => {
  const FILE = "chord-change-minute.html";
  let changed = () => {};
  let later = () => {};
  const leave: Record<string, () => void> = {};
  const save = vi.fn();
  runScript(
    [
      "let tempoSave =",
      'document.querySelector("lab-tempo").addEventListener("change"',
      "function saveTempo() {",
      "const leave = () => tempoSave",
      'window.addEventListener("beforeunload", leave)',
      'window.addEventListener("pagehide", leave)',
    ]
      .map((head) => cutScript(FILE, head))
      .join("\n"),
    {
      preferences: () => ({ bpm: 90 }),
      setTimeout: (then: () => void) => ((later = then), 1),
      clearTimeout: () => {},
      window: {
        addEventListener: (type: string, then: () => void) =>
          (leave[type] = then),
      },
      document: {
        querySelector: () => ({
          addEventListener: (_: string, then: () => void) => (changed = then),
        }),
      },
      lab: { save },
    },
  );
  leave.pagehide!();
  expect(save).not.toHaveBeenCalled();
  changed();
  later();
  expect(save).toHaveBeenLastCalledWith({ bpm: 90 });
  changed();
  leave.pagehide!();
  expect(save).toHaveBeenCalledTimes(2);
});

describe("Chord-Change Minute: Check my chord", () => {
  /** What it says once the notes have rung for two readings. */
  const check = (target: string, notes: string[], instrument = "guitar") => {
    let hear = (_midi: number[]) => {};
    let said = "";
    runScript(
      cutScript("chord-change-minute.html", "lab.mic.onChordPitches("),
      {
        lab: {
          mic: { onChordPitches: (fn: typeof hear) => (hear = fn) },
          theory: {
            Chord,
            Note,
            noteName: (midi: number) => Note.fromMidi(midi),
          },
        },
        select: { instrument: { value: instrument } },
        checking: "a",
        recent: [],
        shapes: { a: notes },
        chordName: () => target,
        feedback: (text: string) => (said = text),
      },
    );
    const midi = notes.map((note) => Note.midi(note)!);
    hear(midi);
    hear(midi);
    return said;
  };

  it("passes C6/9: its 9 is a note, not a bass", () => {
    expect(check("C6/9", ["C3", "E3", "A3", "D4", "G4"])).toMatch(
      /^That's C6\/9\./,
    );
  });
  it("still asks for the bass a slash chord names", () => {
    expect(check("C/E", ["E3", "G3", "C4"])).toMatch(/^That's C\/E\./);
    expect(check("C/E", ["C3", "E3", "G3"])).toContain("Try E in the bass.");
  });
  it("takes a ukulele's shape for one, which has no bass to choose", () => {
    const shape = ["C4", "E4", "G4", "C5"];
    expect(check("C/G", shape, "ukulele")).toMatch(/^That's C\/G\./);
  });
});
