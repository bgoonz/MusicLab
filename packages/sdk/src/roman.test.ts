import { describe, expect, it } from "vitest";
import { chordToRoman, diatonicNumerals, romanToChord } from "./roman";

describe("Roman numerals", () => {
  it("reads numerals in major and minor keys, with qualities and accidentals", () => {
    const inC = (n: string) => romanToChord(n, "C");
    expect(["I", "ii", "iii", "IV", "V7", "vi", "vii°", "viiø7", "Imaj7", "IV6", "bVII", "bIII", "#iv°7", "V+"].map(inC))
      .toEqual(["C", "Dm", "Em", "F", "G7", "Am", "Bdim", "Bm7b5", "Cmaj7", "F6", "Bb", "Eb", "F#dim7", "Gaug"]);
    expect(["i", "iiø7", "III", "iv7", "V7", "VI", "VII", "viio7"].map((n) => romanToChord(n, "A minor")))
      .toEqual(["Am", "Bm7b5", "C", "Dm7", "E7", "F", "G", "G#dim7"]);
    expect(romanToChord("I", "Eb major")).toBe("Eb");
    expect(romanToChord("vi7", "F#")).toBe("D#m7");
  });

  it("reads secondary chords in the key of their target", () => {
    expect(romanToChord("V7/V", "C")).toBe("D7");
    expect(romanToChord("V/ii", "C")).toBe("A");
    expect(romanToChord("vii°7/V", "C")).toBe("F#dim7");
    expect(romanToChord("V7/IV", "Bb")).toBe("Bb7");
  });

  it("says what's wrong with a bad numeral or key", () => {
    expect(() => romanToChord("VIII", "C")).toThrow(/Not a Roman numeral/);
    expect(() => romanToChord("Vxyz", "C")).toThrow(/Unknown chord quality/);
    expect(() => romanToChord("I", "H")).toThrow(/Unknown key/);
  });

  it("names chords as numerals, round trip", () => {
    expect(["C", "Dm7", "Em", "Fmaj7", "G7", "Am", "Bm7b5", "Bdim", "Bb", "Ab", "D7", "F#dim7"].map((c) => chordToRoman(c, "C")))
      .toEqual(["I", "ii7", "iii", "IVmaj7", "V7", "vi", "viiø7", "vii°", "bVII", "bVI", "II7", "#iv°7"]);
    expect(chordToRoman("C", "A minor")).toBe("III");
    expect(chordToRoman("E7", "Am")).toBe("V7");
    expect(chordToRoman("G#dim7", "Am")).toBe("vii°7");
    expect(chordToRoman("G", "Am")).toBe("VII");
    for (const numeral of ["I", "ii7", "V7", "viiø7", "bVII", "IVmaj7", "vi"]) expect(chordToRoman(romanToChord(numeral, "Eb"), "Eb")).toBe(numeral);
  });

  it("lists a key's diatonic chords", () => {
    expect(diatonicNumerals("G").map((d) => `${d.numeral} ${d.chord}`)).toEqual(["I G", "ii Am", "iii Bm", "IV C", "V D", "vi Em", "vii° F#dim"]);
    expect(diatonicNumerals("D minor", { sevenths: true }).map((d) => d.numeral)).toEqual(["i7", "iiø7", "IIImaj7", "iv7", "v7", "VImaj7", "VII7"]);
  });
});
