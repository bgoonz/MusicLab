import type { Excerpt } from "@practice-lab/protocol";
import { describe, expect, it } from "vitest";
import {
  createExcerpt,
  excerptExpected,
  excerptTempoMap,
  excerptToAbc,
  excerptToTab,
  keyFifths,
} from "./excerpt";
import { parseTab } from "../ui/elements/notation/tab-model";
import { parseAbc } from "../reading/abc";

const excerpt: Excerpt = {
  title: "Test",
  part: "Flute",
  clef: "treble",
  tempo: 96,
  tempoMarks: [
    { start: 4, bpm: 120 },
    { start: 5.5, bpm: 132 },
  ],
  measures: [
    {
      number: "1",
      start: 0,
      length: 4,
      meter: { beats: 4, unit: 4 },
      key: "G",
    },
    {
      number: "2",
      start: 4,
      length: 3,
      meter: { beats: 3, unit: 4 },
      key: "G",
    },
  ],
  notes: [
    { start: 0, length: 1.5, measure: 0, pitches: [67] }, // dotted quarter G4
    { start: 1.5, length: 0.5, measure: 0, pitches: [66] }, // F#4: in the key
    { start: 2, length: 0.5, measure: 0, pitches: [65] }, // F natural
    { start: 2.5, length: 0.5, measure: 0, pitches: [65] }, // still natural in this bar
    { start: 3, length: 2, measure: 0, pitches: [72, 76] }, // crosses the bar line
    { start: 5, length: 1, measure: 1, pitches: [71] },
  ],
};

describe("lab.excerpt", () => {
  it("writes ABC with the key signature, bar-scoped accidentals, ties over bar lines and rests", () => {
    expect(excerptToAbc(excerpt)).toBe(
      "X:1\nM:4/4\nL:1/16\nK:G clef=treble\nG6 F2 =F2 F2 [ce]4- | [M:3/4] [ce]4 B4 z4 |]",
    );
  });

  it("cuts a note held over a bar line where another voice's next note starts, so the bar adds up", () => {
    const bars = (...notes: [start: number, length: number, pitch: number][]) =>
      excerptToAbc({
        ...excerpt,
        tempoMarks: [],
        measures: [0, 4, 8].map((start) => ({
          ...excerpt.measures[0]!,
          start,
          key: "C",
        })),
        notes: notes.map(([start, length, pitch]) => ({
          start,
          length,
          measure: Math.floor(start / 4),
          pitches: [pitch],
        })),
      }).split("\n")[4];
    // The next note is on the bar line: nothing is left to tie.
    expect(bars([0, 3, 72], [3, 3, 60], [4, 4, 72], [8, 4, 74])).toBe(
      "c12 C4 | c16 | d16 |]",
    );
    // It comes a beat into the next bar, or two bars on.
    expect(bars([0, 6, 60], [5, 3, 72], [8, 4, 74])).toBe(
      "C16- | C4 c12 | d16 |]",
    );
    expect(bars([0, 12, 60], [9, 3, 72])).toBe("C16- | C16- | C4 c12 |]");
  });

  it("cuts a note held into a triplet at the beat, and brackets quintuplets", () => {
    const abc = (lengths: number[]) => {
      let start = 0;
      return excerptToAbc({
        ...excerpt,
        tempoMarks: [],
        measures: [{ ...excerpt.measures[0]!, key: "C" }],
        notes: lengths.map((length) => {
          const note = { start, length, measure: 0, pitches: [60] };
          start += length;
          return note;
        }),
      }).split("\n")[4];
    };
    const third = 1 / 3;
    expect(abc([2 + third, third, third, 1])).toBe("C8- (3:2:3 C2 C2 C2 C4 |]");
    expect(abc([third, third, 1 + third, 2])).toBe("(3:2:3 C2 C2 C8 C8 |]");
    expect(abc([0.2, 0.2, 0.2, 0.2, 0.2, 3])).toBe("(5:4:5 C C C C C C12 |]");
    // The app's readers round to millionths.
    expect(abc([2.333333, 0.333333, 0.333334, 1])).toBe(
      "C8- (3:2:3 C2 C2 C2 C4 |]",
    );
  });

  it("writes triplets as tuplets, so the bar adds up (bug hunt S)", () => {
    const third = 1 / 3;
    const triplets: Excerpt = {
      ...excerpt,
      tempoMarks: [],
      measures: [{ ...excerpt.measures[0]!, key: "C" }],
      notes: [
        // A quarter, a beat of triplet eighths, a triplet quarter and eighth, two eighths.
        { start: 0, length: 1, measure: 0, pitches: [60] },
        { start: 1, length: third, measure: 0, pitches: [62] },
        { start: 1 + third, length: third, measure: 0, pitches: [64] },
        { start: 1 + 2 * third, length: third, measure: 0, pitches: [65] },
        { start: 2, length: 2 * third, measure: 0, pitches: [67] },
        { start: 2 + 2 * third, length: third, measure: 0, pitches: [69] },
        { start: 3, length: 0.5, measure: 0, pitches: [71] },
        { start: 3.5, length: 0.5, measure: 0, pitches: [72] },
      ],
    };
    const abc = excerptToAbc(triplets);
    expect(abc).toBe(
      "X:1\nM:4/4\nL:1/16\nK:C clef=treble\nC4 (3:2:3 D2 E2 F2 (3:2:2 G4 A2 B2 c2 |]",
    );
    const back = parseAbc(abc).notes;
    expect(back.map((n) => n.midi)).toEqual([60, 62, 64, 65, 67, 69, 71, 72]);
    back.forEach((note, i) => {
      expect(note.start).toBeCloseTo(triplets.notes[i]!.start, 6);
      expect(note.length).toBeCloseTo(triplets.notes[i]!.length, 6);
    });
  });

  it("writes a rhythm-only line and single measures", () => {
    expect(excerptToAbc(excerpt, { rhythmOnly: true })).toBe(
      "X:1\nM:4/4\nL:1/16\nK:C clef=treble\nB6 B2 B2 B2 B4- | [M:3/4] B4 B4 z4 |]",
    );
    expect(excerptToAbc(excerpt, { from: 1, to: 1 })).toBe(
      "X:1\nM:3/4\nL:1/16\nK:G clef=treble\nz4 B4 z4 |]",
    );
  });

  it("spells flats in flat keys and splits odd lengths into tied notes", () => {
    const flat: Excerpt = {
      ...excerpt,
      tempoMarks: [],
      measures: [
        {
          number: "1",
          start: 0,
          length: 4,
          meter: { beats: 4, unit: 4 },
          key: "F",
        },
      ],
      notes: [
        { start: 0, length: 1.25, measure: 0, pitches: [70] }, // Bb (in the key), a quarter tied to a sixteenth
        { start: 1.25, length: 0.75, measure: 0, pitches: [71] }, // B natural
        { start: 2, length: 2, measure: 0, pitches: [48] },
      ],
    };
    expect(excerptToAbc(flat)).toBe(
      "X:1\nM:4/4\nL:1/16\nK:F clef=treble\nB4- B =B3 C,8 |]",
    );
    expect([
      keyFifths("G"),
      keyFifths("Bb"),
      keyFifths("Em"),
      keyFifths("Cm"),
      keyFifths(null),
    ]).toEqual([1, -2, 1, -3, 0]);
    // Minor keys whose relative major has no same-named major key in the table.
    expect([keyFifths("G#m"), keyFifths("D#m"), keyFifths("A#m")]).toEqual([
      5, 6, 7,
    ]);
  });

  it("gives expected notes for scoring and a tempo map for the clock", () => {
    expect(
      excerptExpected(excerpt, { start: 10, bpm: 120 }).map((n) => [
        n.time,
        n.bar,
        n.id,
        n.pitch,
      ]),
    ).toEqual([
      [10, 0, 0, 67],
      [10.75, 0, 1, 66],
      [11, 0, 2, 65],
      [11.25, 0, 3, 65],
      [11.5, 0, 4, 76],
      [12.5, 1, 5, 71],
    ]);
    expect(
      excerptExpected(excerpt, { start: 0, bpm: 60, from: 1, pass: 2 }),
    ).toEqual([{ time: 1, pitch: 71, bar: 0, id: 5, pass: 2 }]);
    // The meter changes from 4/4 to 3/4, so both bars carry their meter.
    expect(excerptTempoMap(excerpt)).toEqual([
      { bar: 0, beat: 0, bpm: 96, meter: { beats: 4, unit: 4 } },
      { bar: 1, beat: 0, bpm: 120, meter: { beats: 3, unit: 4 } },
      { bar: 1, beat: 1, bpm: 132 },
    ]);
    // One meter throughout: tempo marks only.
    const steady: Excerpt = {
      ...excerpt,
      measures: excerpt.measures.map((m) => ({
        ...m,
        meter: { beats: 4, unit: 4 },
      })),
    };
    expect(
      excerptTempoMap(steady).every((mark) => mark.meter === undefined),
    ).toBe(true);
  });

  it("spells each note as its key does", () => {
    const abc = (key: string, ...pitches: number[]) =>
      excerptToAbc({
        ...excerpt,
        tempoMarks: [],
        measures: [{ ...excerpt.measures[0]!, key }],
        notes: pitches.map((pitch, start) => ({
          start,
          length: 1,
          measure: 0,
          pitches: [pitch],
        })),
      }).split("\n")[4];
    // A minor key's leading note is a sharp, in flat keys too.
    expect(abc("Dm", 61, 62, 70, 69)).toBe("^C4 D4 B4 A4 |]");
    expect(abc("Gm", 66, 67, 70, 63)).toBe("^F4 G4 B4 E4 |]");
    expect(abc("G#m", 67, 68, 71, 66)).toBe("^^F4 G4 B4 ^F4 |]");
    // Notes the signature itself writes with a C flat, an E sharp or a B sharp, in the octave they're read in.
    expect(abc("Gb", 71, 70, 66, 65)).toBe("c4 B4 G4 F4 |]");
    expect(abc("F#", 65, 66, 70, 71)).toBe("E4 F4 A4 B4 |]");
    expect(abc("C#", 60, 61, 65, 72)).toBe("B,4 C4 E4 B4 |]");
  });

  /** A whole note, then two beats of triplet eighths and a half note, with times as a file gives them. */
  const swung: Excerpt = {
    ...excerpt,
    tuning: [40, 45, 50, 55, 59, 64],
    tempoMarks: [],
    measures: [0, 4].map((start) => ({
      ...excerpt.measures[0]!,
      start,
      key: "C",
    })),
    notes: [
      { start: 0, length: 4 },
      ...[4, 4.333333, 4.666667, 5, 5.333333, 5.666667].map((start) => ({
        start,
        length: 0.333333,
      })),
      { start: 6, length: 2 },
    ].map((note) => ({
      ...note,
      measure: note.start < 4 ? 0 : 1,
      pitches: [64],
      frets: [{ string: 1, fret: 0 }],
    })),
  };
  it("writes no rests for the rounding in a file's triplets", () => {
    expect(excerptToAbc(swung).split("\n")[4]).not.toMatch(/z/);
    expect(excerptToTab(swung)!.notes).not.toMatch(/z/);
  });
  it("gives a tab's triplets their own length, so its bars add up", () => {
    const lengths = parseTab(excerptToTab(swung)!.notes, {
      tuning: "E2 A2 D3 G3 B3 E4",
    }).map((token) => ("beats" in token ? token.beats : 0));
    expect(lengths[2]).toBeCloseTo(1 / 3, 4); // after the whole note and the bar line
    expect(lengths.reduce((a, b) => a + b, 0)).toBeCloseTo(8, 3);
  });

  it("is null without an excerpt, and describes one with it", () => {
    expect(createExcerpt(null)).toBeNull();
    expect(createExcerpt(excerpt)).toMatchObject({
      bars: 2,
      length: 7,
      meter: { beats: 4, unit: 4 },
      key: "G",
      title: "Test",
    });
  });

  it("gives the file's strings and frets as <lab-tab> text, with techniques, rests and bar lines", () => {
    const lick: Excerpt = {
      ...excerpt,
      tuning: [38, 45, 50, 55, 59, 64], // drop D
      capo: 2,
      notes: [
        {
          start: 0,
          length: 1,
          measure: 0,
          pitches: [59],
          frets: [{ string: 3, fret: 2, hammer: true }],
        },
        {
          start: 1,
          length: 1,
          measure: 0,
          pitches: [61],
          frets: [{ string: 3, fret: 4, pull: true }],
        },
        {
          start: 2,
          length: 1,
          measure: 0,
          pitches: [64],
          frets: [{ string: 2, fret: 3, bend: 1 }],
        },
        {
          start: 4,
          length: 2,
          measure: 1,
          pitches: [40, 66],
          frets: [{ string: 6, fret: 0 }, null],
        },
        {
          start: 6,
          length: 0.5,
          measure: 1,
          pitches: [68],
          frets: [{ string: 1, fret: 2, bend: 2, slide: true }],
        },
      ],
    };
    const tab = excerptToTab(lick)!;
    expect(tab).toEqual({
      notes: "2@3h 4@3p 3@2b1 z | 0@6+F#4:2 2@1bs:1/2 z:1/2",
      tuning: "D2 A2 D3 G3 B3 E4",
      capo: 2,
      indexes: [0, 1, 2, 4, 5],
    });
    expect(excerptToTab(lick, { from: 1 })!.notes).toBe(
      "0@6+F#4:2 2@1bs:1/2 z:1/2",
    );
    // A guitar's notes are written an octave up: one without a fret is placed where it sounds.
    expect(
      excerptToTab({
        ...lick,
        transpose: -12,
        notes: lick.notes.map((n) => ({
          ...n,
          pitches: n.pitches.map((p) => p + 12),
        })),
      })!.notes,
    ).toBe(tab.notes);
    // <lab-tab> reads it back, techniques and all.
    const tokens = parseTab(tab.notes, { tuning: tab.tuning, capo: tab.capo });
    expect(tokens.filter((t) => t.kind !== "bar")).toHaveLength(7);
    expect(createExcerpt(lick)).toMatchObject({
      hasTab: true,
      tuning: [38, 45, 50, 55, 59, 64],
      capo: 2,
    });
    expect(createExcerpt(excerpt)).toMatchObject({ hasTab: false });
    expect(createExcerpt(excerpt)!.toTab()).toBeNull();
  });
  it("holds a tied note into the next bars of the tab, in any meter", () => {
    const tabOf = (
      [beats, unit]: [number, 4 | 8],
      bars: number,
      notes: [start: number, length: number, fret: number][],
      range = {},
    ) => {
      const length = (beats * 4) / unit;
      const made: Excerpt = {
        ...excerpt,
        measures: Array.from({ length: bars }, (_, i) => ({
          ...excerpt.measures[0]!,
          start: i * length,
          length,
          meter: { beats, unit },
        })),
        notes: notes.map(([start, long, fret]) => ({
          start,
          length: long,
          measure: Math.floor(start / length),
          pitches: [40 + fret],
          frets: [{ string: 6, fret }],
        })),
      };
      return excerptToTab(made, range)!;
    };
    // To the next note, a rest after it, and a bar held through.
    expect(
      tabOf([4, 4], 2, [
        [0, 6, 3],
        [6, 2, 5],
      ]),
    ).toMatchObject({
      notes: "3@6:4 | -:2 5@6:2",
      indexes: [0, 2],
    });
    expect(tabOf([3, 4], 4, [[2, 6, 3]])).toMatchObject({
      notes: "z:2 3@6 | -:3 | -:2 z | z:3",
      indexes: [1],
    });
    expect(tabOf([6, 8], 2, [[1.5, 3, 3]]).notes).toBe(
      "z:3/2 3@6:3/2 | -:3/2 z:3/2",
    );
    // A note that stops at the bar line leaves a rest; one cut short by the next isn't held past it.
    expect(tabOf([4, 4], 2, [[0, 4, 3]]).notes).toBe("3@6:4 | z:4");
    expect(
      tabOf([4, 4], 2, [
        [0, 8, 3],
        [2, 1, 5],
      ]).notes,
    ).toBe("3@6:2 5@6 z | z:4");
    // From the second bar on, what it is held from isn't there to see.
    expect(
      tabOf(
        [4, 4],
        2,
        [
          [0, 6, 3],
          [6, 2, 5],
        ],
        { from: 1 },
      ).notes,
    ).toBe("z:2 5@6:2");
  });
});
