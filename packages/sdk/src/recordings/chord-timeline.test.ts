import { describe, expect, it } from "vitest";
import {
  CHORD_TYPES,
  chordOf,
  chordSymbol,
  chordTones,
  type ChordKey,
} from "../chords/chord-names";
import { chordTimeline } from "./chord-timeline";

/** A strummed chord: low string first, 30 ms apart, ringing for `duration`. */
const held = (midi: number[], time: number, duration: number, velocity = 0.7) =>
  midi.map((m, i) => ({ midi: m, time: time + i * 0.03, duration, velocity }));
/** Chords one after another, each `seconds` long. */
const progression = (chords: number[][], seconds = 2) =>
  chords.flatMap((chord, i) => held(chord, i * seconds, seconds - 0.1));
const names = (chart: { text: string }[]) => chart.map((item) => item.text);

describe("chordTimeline", () => {
  it("names sustained major and minor triads and merges a held chord into one item", () => {
    const chart = chordTimeline(
      progression([
        [48, 55, 60, 64],
        [45, 52, 57, 60],
      ]),
    );
    expect(names(chart)).toEqual(["C", "Am"]);
    expect(chart[0]!.time).toBe(0);
    expect(chart[1]!.time).toBeCloseTo(2, 1);
    expect(chart[1]).toMatchObject({ root: 9, quality: "m", bass: null });
  });

  it("names sevenths: a jazz ii–V–I", () => {
    // Dm7 (D A C F), G7 (G B D F), Cmaj7 (C E G B), voiced as on a guitar.
    expect(
      names(
        chordTimeline(
          progression([
            [50, 57, 60, 65],
            [43, 59, 62, 65],
            [48, 52, 55, 59],
          ]),
        ),
      ),
    ).toEqual(["Dm7", "G7", "Cmaj7"]);
  });

  it("hears a sus4 resolve to major", () => {
    expect(
      names(
        chordTimeline(
          progression([
            [50, 57, 62, 67],
            [50, 57, 62, 66],
          ]),
        ),
      ),
    ).toEqual(["Dsus4", "D"]);
  });

  it("follows a bass walk under a chord as slash chords", () => {
    // C, then C over B in the bass, then Am: the B is only in the bass.
    expect(
      names(
        chordTimeline(
          progression([
            [48, 52, 55, 60],
            [47, 52, 55, 60],
            [45, 52, 57, 60],
          ]),
        ),
      ),
    ).toEqual(["C", "C/B", "Am"]);
  });

  it("names an inversion by its bass", () => {
    expect(
      names(
        chordTimeline(
          progression([
            [52, 55, 60, 64],
            [43, 50, 55, 59],
          ]),
        ),
      ),
    ).toEqual(["C/E", "G"]);
  });

  it("tells minor seven flat five, diminished and augmented apart", () => {
    // Bm7b5 (B D F A), C#dim7 (C# E G Bb), Caug (C E G#).
    expect(
      names(
        chordTimeline(
          progression([
            [47, 53, 57, 62],
            [49, 52, 55, 58],
            [48, 52, 56, 60],
          ]),
        ),
      ),
    ).toEqual(["Bm7b5", "Dbdim7", "Caug"]);
  });

  it("keeps up with a change every half second", () => {
    const chords = [
      [48, 52, 55, 60],
      [41, 53, 57, 60],
      [43, 55, 59, 62],
      [48, 52, 55, 60],
    ];
    expect(names(chordTimeline(progression(chords, 0.5)))).toEqual([
      "C",
      "F",
      "G",
      "C",
    ]);
  });

  it("holds a chord through a melody note and a quick passing note", () => {
    const notes = [
      ...held([48, 55, 64], 0, 3.9),
      { midi: 72, time: 0.5, duration: 0.4, velocity: 0.6 },
      { midi: 74, time: 1.0, duration: 0.2, velocity: 0.5 },
      { midi: 71, time: 1.3, duration: 0.2, velocity: 0.5 },
    ];
    expect(names(chordTimeline(notes))).toEqual(["C"]);
  });

  it("leaves a single melody line, silence and quiet notes blank", () => {
    expect(
      chordTimeline(
        [60, 62, 64, 65].map((midi, i) => ({
          midi,
          time: i * 0.5,
          duration: 0.45,
          velocity: 0.8,
        })),
      ),
    ).toEqual([]);
    expect(chordTimeline(held([48, 52, 55], 0, 2, 0.05))).toEqual([]);
    expect(
      names(
        chordTimeline([
          ...held([48, 52, 55, 60], 0, 1.5),
          ...held([45, 52, 57, 60], 4, 1.5),
        ]),
      ),
    ).toEqual(["C", "Am"]);
  });
});

describe("one way to name a chord (chord-names.ts)", () => {
  const G_MINOR: ChordKey = { tonic: 7, mode: "minor", name: "G minor", confidence: 1 };
  const E_MAJOR: ChordKey = { tonic: 4, mode: "major", name: "E major", confidence: 1 };

  it("writes a symbol from its parts, spelled as the key writes it", () => {
    expect(chordSymbol(7, "m6")).toBe("Gm6");
    expect(chordSymbol(6, "dim7")).toBe("F#dim7");
    expect(chordSymbol(6, "dim7", { key: G_MINOR })).toBe("F#dim7");
    expect(chordSymbol(6, "", { key: { ...G_MINOR, tonic: 3, mode: "major" } })).toBe("Gb");
    expect(chordSymbol(1, "m", { key: E_MAJOR })).toBe("C#m");
    expect(chordSymbol(1, "m")).toBe("Dbm");
    expect(chordSymbol(2, "", { bass: 6, key: G_MINOR })).toBe("D/F#");
    // Moved to another key: the notes move, and the spelling is the new key's.
    expect(chordSymbol(9, "m7", { transpose: 3 })).toBe("Cm7");
    expect(chordSymbol(0, "", { bass: 4, transpose: -1, key: { ...E_MAJOR, tonic: 11 } })).toBe("B/D#");
  });

  it("has one list of chord types, and every namer's types are in it", () => {
    const suffixes = CHORD_TYPES.map((type) => type.suffix);
    expect(new Set(suffixes).size).toBe(suffixes.length);
    for (const type of CHORD_TYPES) {
      expect(type.tones[0]).toBe(0);
      expect(chordTones(type.suffix)).toBe(type.tones);
    }
    expect(() => chordTones("11")).toThrow(RangeError);
    // What the note engine and the beat engine can answer.
    const notes = (midis: number[]) =>
      Array.from({ length: 4 }, (_, i) => midis.map((midi) => ({ midi, time: i * 0.5, duration: 0.5, velocity: 0.8 }))).flat();
    for (const [midis, text] of [
      [[48, 52, 55, 57], "C6"],
      [[43, 46, 50, 52], "Gm6"],
      [[48, 52, 55, 62], "Cadd9"],
      [[48, 51, 54, 57], "Cdim7"],
    ] as const) {
      const [chord] = chordTimeline(notes([...midis]));
      expect(chord!.text).toBe(text);
      expect(suffixes).toContain(chord!.quality);
    }
  });

  it("spells note-based chords in a key when one is given", () => {
    const strum = (midis: number[], at: number) =>
      Array.from({ length: 4 }, (_, i) => midis.map((midi) => ({ midi, time: at + i * 0.5, duration: 0.5, velocity: 0.8 }))).flat();
    const notes = [...strum([52, 56, 59, 64], 0), ...strum([49, 52, 56, 61], 2), ...strum([45, 49, 52, 57], 4)];
    expect(chordTimeline(notes).map((c) => c.text)).toEqual(["E", "Dbm", "A"]);
    expect(chordTimeline(notes, { key: E_MAJOR }).map((c) => c.text)).toEqual(["E", "C#m", "A"]);
  });

  it("names exactly the notes it is given: the lowest as the root when a chord stands on it", () => {
    expect(chordOf([0, 4, 7], 0)).toEqual({ root: 0, quality: "", bass: null });
    expect(chordOf([60, 64, 67, 69], 60)).toEqual({ root: 0, quality: "6", bass: null });
    expect(chordOf([57, 60, 64, 67], 57)).toEqual({ root: 9, quality: "m7", bass: null });
    expect(chordOf([64, 67, 72], 64)).toEqual({ root: 0, quality: "", bass: 4 });
    expect(chordOf([0, 7])).toBeNull();
    expect(chordOf([0, 1, 2])).toBeNull();
  });
});
