// REFERENCE.md's own examples, run with stand-ins: the AI builder copies them, so they have to work.
import { readFileSync } from "node:fs";
import type { Excerpt } from "@practice-lab/protocol";
import { describe, expect, it } from "vitest";
import { runScript, standIn } from "../../../templates/cut-script";
import { arrange, toTracks } from "./music";
import { createExcerpt } from "./score/excerpt";

const reference = readFileSync(
  new URL("../REFERENCE.md", import.meta.url),
  "utf8",
);
/** The first code block after `text`. */
const codeAfter = (text: string) => {
  const at = reference.indexOf(text);
  expect(at, text).toBeGreaterThan(-1);
  return /```js\n([\s\S]*?)```/.exec(reference.slice(at))![1]!;
};

describe("REFERENCE.md: sections from markers", () => {
  it("redraws the buttons only when the markers change", () => {
    let onChange = (_state: unknown) => {};
    let drawn = 0;
    runScript(codeAfter("Sections from markers:"), {
      lab: {
        media: {
          onChange: (fn: typeof onChange) => void (onChange = fn),
        },
      },
      sectionList: { replaceChildren: () => (drawn += 1) },
      document: standIn(),
    });
    const verse = { name: "Verse", time: 4 };
    onChange({ markers: [verse], position: 1 });
    onChange({ markers: [{ ...verse }], position: 1.1 });
    expect(drawn).toBe(1);
    onChange({ markers: [verse, { name: "Chorus", time: 20 }], position: 1.2 });
    expect(drawn).toBe(2);
  });
});

describe("REFERENCE.md: a passage of the musician's score", () => {
  const passage: Excerpt = {
    title: "Test",
    part: "Clarinet in B♭",
    clef: "treble",
    tempo: 60,
    tempoMarks: [{ start: 4, bpm: 90 }],
    transpose: -2,
    measures: [
      {
        number: "1",
        start: 0,
        length: 4,
        meter: { beats: 4, unit: 4 },
        key: "C",
      },
      {
        number: "2",
        start: 4,
        length: 3,
        meter: { beats: 3, unit: 4 },
        key: "C",
      },
    ],
    notes: [
      { start: 0, length: 4, measure: 0, pitches: [60] },
      { start: 4, length: 3, measure: 1, pitches: [62] },
    ],
  };
  const run = (excerpt: Excerpt) => {
    let onBeat = (_beat: Record<string, number>) => {};
    const scope: Record<string, any> = {
      expected: [],
      marks: null,
      lab: {
        excerpt: createExcerpt(excerpt),
        clock: standIn({
          setTempoMap: (marks: unknown) => (scope.marks = marks),
          onBeat: (fn: typeof onBeat) => void (onBeat = fn),
        }),
      },
      document: standIn(),
    };
    runScript(
      codeAfter("have no `frets`, `fingers`, `tuning` or `capo`"),
      scope,
    );
    onBeat({ time: 10, bar: 0, beat: 0, bpm: 60 });
    onBeat({ time: 14, bar: 1, beat: 0, bpm: 60 });
    return scope;
  };

  it("expects the notes as they sound, and gives the clock the meter changes", () => {
    const { expected, marks } = run(passage);
    expect(expected).toMatchObject([
      { time: 10, pitch: 58, id: 0 },
      { time: 14, pitch: 60, id: 1 },
    ]);
    expect(marks).toEqual([
      { bar: 0, meter: { beats: 4, unit: 4 } },
      { bar: 1, meter: { beats: 3, unit: 4 } },
    ]);
  });

  it("leaves a part at concert pitch as written", () => {
    const { transpose: _, ...concert } = passage;
    expect(run(concert).expected[0].pitch).toBe(60);
  });
});

describe("REFERENCE.md: arrange, toTracks and toMidi", () => {
  it("says what a waltz needs, and that is right", () => {
    expect(reference).toMatch(/In 3\/4 \(a waltz\) pass `beatsPerBar: 3`/);
    const events = arrange({
      chords: ["C", "F"],
      style: "waltz",
      bars: 3,
      humanize: 0,
    });
    const [, bass] = toTracks(events, { bpm: 120, beatsPerBar: 3 });
    const beats = bass!.notes.map((note) => Math.round(note.beat));
    for (const downbeat of [0, 3, 6]) expect(beats).toContain(downbeat);
  });
});

describe("REFERENCE.md: elements that read their attributes once", () => {
  const elements = new URL("./ui/elements/", import.meta.url);
  it.each(["beats", "pads", "slider", "tempo", "keyboard", "fretboard"])(
    "names <lab-%s> only while it does",
    (name) => {
      const said = /^((?:`<lab-[^\n]*\n)+)attributes once,/m.exec(
        reference,
      )![1]!;
      const source = readFileSync(new URL(`${name}.ts`, elements), "utf8");
      expect(said.includes(`\`<lab-${name}>\``)).toBe(
        !source.includes("observedAttributes"),
      );
    },
  );
  it("gives <lab-tempo>'s own range", () => {
    const source = readFileSync(new URL("tempo.ts", elements), "utf8");
    const own = (name: string) =>
      new RegExp(`numberAttr\\(this, "${name}", (\\d+)\\)`).exec(source)![1];
    expect(reference).toContain(
      `\`min\` and \`max\` are ${own("min")} and ${own("max")} unless set`,
    );
  });
});
