import { describe, expect, it } from "vitest";
import { createTheory } from "./theory";

const theory = createTheory();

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
      expect(theory.Note.midi(theory.noteName(midi, { flats: true }))).toBe(midi);
    }
  });
});
