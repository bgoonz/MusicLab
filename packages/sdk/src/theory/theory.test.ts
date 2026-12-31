import { describe, expect, it } from "vitest";
import { fullTheory } from "./theory-full";

const theory = fullTheory();

describe("noteName", () => {
  it("spells black keys with sharps by default and flats when asked", () => {
    expect(theory.noteName(61)).toBe("C#4");
    expect(theory.noteName(61, { flats: true })).toBe("Db4");
    expect(theory.noteName(70)).toBe("A#4");
    expect(theory.noteName(70, { flats: true })).toBe("Bb4");
  });

  it("leaves white keys alone either way", () => {
    expect(theory.noteName(60)).toBe("C4");
    expect(theory.noteName(60, { flats: true })).toBe("C4");
    expect(theory.noteName(64, { flats: true })).toBe("E4");
  });

  it("drops the octave when asked, as REFERENCE.md shows", () => {
    expect(theory.noteName(61, { flats: true, octave: false })).toBe("Db");
    expect(theory.noteName(61, { octave: false })).toBe("C#");
    expect(theory.noteName(36, { octave: false })).toBe("C");
  });

  it("gives names that read back to the same MIDI number", () => {
    for (let midi = 21; midi <= 108; midi++) {
      expect(theory.Note.midi(theory.noteName(midi))).toBe(midi);
      expect(theory.Note.midi(theory.noteName(midi, { flats: true }))).toBe(
        midi,
      );
    }
  });
});

describe("chordsIn", () => {
  const theory = fullTheory();
  it("groups notes that start together and names them, leaving out quiet overtones", () => {
    const groups = theory.chordsIn([
      { midi: 60, time: 0.2, velocity: 0.8 },
      { midi: 64, time: 0.21, velocity: 0.7 },
      { midi: 67, time: 0.25, velocity: 0.7 },
      { midi: 79, time: 0.22, velocity: 0.1 },
      { midi: 64, time: 1.0, velocity: 0.8 },
      { midi: 67, time: 1.02, velocity: 0.8 },
      { midi: 72, time: 1.03, velocity: 0.8 },
      { midi: 62, time: 2, velocity: 0.9 },
    ]);
    expect(groups.map((g) => [g.time, g.midi])).toEqual([
      [0.2, [60, 64, 67]],
      [1, [64, 67, 72]],
      [2, [62]],
    ]);
    expect(groups[0]!.names[0]).toBe("CM");
    expect(groups[1]!.names[0]).toBe("CM/E");
    // The same chords as the rest of the SDK writes them; tonal's names stay for tools that compare them.
    expect(groups[0]!.symbol).toBe("C");
    expect(groups[1]!.symbol).toBe("C/E");
    expect(groups[2]!.names).toEqual([]);
  });
});

describe("spelling in the key", () => {
  it("names scale and chord notes as the key spells them", () => {
    expect(theory.scaleNotes("A major", 3)).toEqual([
      "A3",
      "B3",
      "C#4",
      "D4",
      "E4",
      "F#4",
      "G#4",
      "A4",
    ]);
    expect(theory.scaleNotes("Eb major", 4)).toEqual([
      "Eb4",
      "F4",
      "G4",
      "Ab4",
      "Bb4",
      "C5",
      "D5",
      "Eb5",
    ]);
    expect(theory.scaleNotes("C# minor pentatonic", 3, 2).slice(0, 3)).toEqual([
      "C#3",
      "E3",
      "F#3",
    ]);
    expect(theory.chordNotes("A", 3)).toEqual(["A3", "C#4", "E4"]);
    expect(theory.chordNotes("B♭", 3)).toEqual(["Bb3", "D4", "F4"]);
    expect(theory.chordNotes("F#m7", 3)).toEqual(["F#3", "A3", "C#4", "E4"]);
    expect(theory.chordNotes("Db", 4)).toEqual(["Db4", "F4", "Ab4"]);
    // Octaves follow the pitch, not the letter: B# sits just above B.
    expect(theory.chordNotes("G#", 3)).toEqual(["G#3", "B#3", "D#4"]);
    expect(theory.Note.midi(theory.chordNotes("G#", 3)[1]!)).toBe(60);
  });
});

describe("naming, numerals and tone rows on lab.theory", () => {
  it("exposes noteLabel, octaveName and namingSystems", () => {
    expect(theory.noteLabel("Bb3", { names: "german" })).toBe("B3");
    expect(theory.octaveName("C4")).toBe("one-line");
    expect(theory.namingSystems.map((s) => s.id)).toContain("movable-do-la");
  });

  it("exposes numeral, analyze and numerals", () => {
    expect(theory.numeral("V65/V", "C").notes).toEqual(["F#", "A", "C", "D"]);
    expect(theory.analyze(["F3", "Ab3", "Db4"], "C")?.numeral).toBe("N6");
    expect(theory.numerals("C", { kinds: ["augmented-sixth"] })).toEqual([
      "It6",
      "Fr43",
      "Ger65",
      "Sw43",
    ]);
  });

  it("exposes toneRow", () => {
    expect(
      theory.toneRow([0, 11, 7, 8, 3, 1, 2, 10, 6, 5, 4, 9]).labels.rows[0],
    ).toBe("P0");
  });
});
