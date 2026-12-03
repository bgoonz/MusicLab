import type { Excerpt } from "@practice-lab/protocol";
import { describe, expect, it } from "vitest";
import { createExcerpt, excerptExpected, excerptTempoMap, excerptToAbc, keyFifths } from "./excerpt";

const excerpt: Excerpt = {
  title: "Test", part: "Flute", clef: "treble", tempo: 96,
  tempoMarks: [{ start: 4, bpm: 120 }, { start: 5.5, bpm: 132 }],
  measures: [
    { number: "1", start: 0, length: 4, meter: { beats: 4, unit: 4 }, key: "G" },
    { number: "2", start: 4, length: 3, meter: { beats: 3, unit: 4 }, key: "G" },
  ],
  notes: [
    { start: 0, length: 1.5, measure: 0, pitches: [67] },   // dotted quarter G4
    { start: 1.5, length: 0.5, measure: 0, pitches: [66] }, // F#4: in the key
    { start: 2, length: 0.5, measure: 0, pitches: [65] },   // F natural
    { start: 2.5, length: 0.5, measure: 0, pitches: [65] }, // still natural in this bar
    { start: 3, length: 2, measure: 0, pitches: [72, 76] }, // crosses the bar line
    { start: 5, length: 1, measure: 1, pitches: [71] },
  ],
};

describe("lab.excerpt", () => {
  it("writes ABC with the key signature, bar-scoped accidentals, ties over bar lines and rests", () => {
    expect(excerptToAbc(excerpt)).toBe("X:1\nM:4/4\nL:1/16\nK:G clef=treble\nG6 F2 =F2 F2 [ce]4- | [M:3/4] [ce]4 B4 z4 |]");
  });

  it("writes a rhythm-only line and single measures", () => {
    expect(excerptToAbc(excerpt, { rhythmOnly: true })).toBe("X:1\nM:4/4\nL:1/16\nK:C clef=treble\nB6 B2 B2 B2 B4- | [M:3/4] B4 B4 z4 |]");
    expect(excerptToAbc(excerpt, { from: 1, to: 1 })).toBe("X:1\nM:3/4\nL:1/16\nK:G clef=treble\nz4 B4 z4 |]");
  });

  it("spells flats in flat keys and splits odd lengths into tied notes", () => {
    const flat: Excerpt = { ...excerpt, tempoMarks: [], measures: [{ number: "1", start: 0, length: 4, meter: { beats: 4, unit: 4 }, key: "F" }], notes: [
      { start: 0, length: 1.25, measure: 0, pitches: [70] }, // Bb (in the key), a quarter tied to a sixteenth
      { start: 1.25, length: 0.75, measure: 0, pitches: [71] }, // B natural
      { start: 2, length: 2, measure: 0, pitches: [48] },
    ] };
    expect(excerptToAbc(flat)).toBe("X:1\nM:4/4\nL:1/16\nK:F clef=treble\nB4- B =B3 C,8 |]");
    expect([keyFifths("G"), keyFifths("Bb"), keyFifths("Em"), keyFifths("Cm"), keyFifths(null)]).toEqual([1, -2, 1, -3, 0]);
  });

  it("gives expected notes for scoring and a tempo map for the clock", () => {
    expect(excerptExpected(excerpt, { start: 10, bpm: 120 }).map((n) => [n.time, n.bar, n.id, n.pitch])).toEqual([
      [10, 0, 0, 67], [10.75, 0, 1, 66], [11, 0, 2, 65], [11.25, 0, 3, 65], [11.5, 0, 4, 76], [12.5, 1, 5, 71],
    ]);
    expect(excerptExpected(excerpt, { start: 0, bpm: 60, from: 1, pass: 2 })).toEqual([{ time: 1, pitch: 71, bar: 0, id: 5, pass: 2 }]);
    // The meter changes from 4/4 to 3/4, so both bars carry their meter.
    expect(excerptTempoMap(excerpt)).toEqual([
      { bar: 0, beat: 0, bpm: 96, meter: { beats: 4, unit: 4 } },
      { bar: 1, beat: 0, bpm: 120, meter: { beats: 3, unit: 4 } },
      { bar: 1, beat: 1, bpm: 132 },
    ]);
    // One meter throughout: tempo marks only.
    const steady: Excerpt = { ...excerpt, measures: excerpt.measures.map((m) => ({ ...m, meter: { beats: 4, unit: 4 } })) };
    expect(excerptTempoMap(steady).every((mark) => mark.meter === undefined)).toBe(true);
  });

  it("is null without an excerpt, and describes one with it", () => {
    expect(createExcerpt(null)).toBeNull();
    expect(createExcerpt(excerpt)).toMatchObject({ bars: 2, length: 7, meter: { beats: 4, unit: 4 }, key: "G", title: "Test" });
  });
});
