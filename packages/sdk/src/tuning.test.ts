import { describe, expect, it } from "vitest";
import {
  centsFromNote,
  exactPitch,
  frequencyOf,
  noteName,
  tune,
} from "./tuning";

describe("tuning", () => {
  it("names notes and cents in equal temperament at A440 by default", () => {
    expect(tune(440)).toMatchObject({
      midi: 69,
      note: "A4",
      name: "A4",
      cents: 0,
      written: 69,
    });
    expect(tune(440 * 2 ** (10 / 1200)).cents).toBe(10);
  });

  it("follows the reference pitch", () => {
    expect(tune(442, 1, { reference: 442 }).cents).toBe(0);
    expect(tune(440, 1, { reference: 442 }).cents).toBe(-8);
    expect(frequencyOf(69, { reference: 415 + 30 })).toBeCloseTo(445);
    expect(() => tune(440, 1, { reference: 300 })).toThrow(/400 to 499/);
  });

  it("tunes thirds and fifths pure in just intonation, from the key", () => {
    // In C, E is 13.7 cents flat of equal temperament; an equal-tempered E reads sharp.
    const equalE = frequencyOf(64);
    expect(tune(equalE, 1, { temperament: "just", key: "C" }).cents).toBe(14);
    expect(
      centsFromNote(frequencyOf(64, { temperament: "just" }), 64, {
        temperament: "just",
      }),
    ).toBeCloseTo(0);
    // A pure major third over C: 5/4.
    expect(
      frequencyOf(64, { temperament: "just" }) /
        frequencyOf(60, { temperament: "just" }),
    ).toBeCloseTo(5 / 4, 3);
    // The key moves the temperament: in E, E is the tonic and stays equal-tempered.
    expect(tune(equalE, 1, { temperament: "just", key: "E" }).cents).toBe(0);
  });

  it("takes custom offsets and refuses bad ones", () => {
    const offsets = [0, 0, 0, 0, 0, 0, 0, 0, 0, 10, 0, 0];
    expect(tune(440, 1, { temperament: offsets }).cents).toBe(-10);
    expect(() => tune(440, 1, { temperament: [0, 1] })).toThrow(/12 offsets/);
  });

  it("shows written pitch for transposing instruments", () => {
    // A B♭ trumpet's written D sounds C.
    expect(tune(frequencyOf(60), 1, { transpose: "Bb" })).toMatchObject({
      note: "C4",
      name: "D4",
      written: 62,
    });
    // An alto sax's written A sounds C.
    expect(noteName(60, { transpose: "Eb" })).toBe("A4");
    expect(noteName(60, { transpose: "F" })).toBe("G4");
  });

  it("names notes in fixed or movable do", () => {
    expect(noteName(62, { names: "solfege" })).toBe("Re4");
    expect(noteName(61, { names: "solfege" })).toBe("Do♯4");
    expect(noteName(62, { names: "movable-do", key: "D" })).toBe("Do");
    expect(noteName(69, { names: "movable-do", key: "D" })).toBe("Sol");
    expect(noteName(73, { names: "movable-do", key: "D" })).toBe("Ti");
  });
});

describe("tuning: sharps or flats (pass 3 T-1)", () => {
  const pcs = (options: Parameters<typeof noteName>[1]) =>
    [61, 63, 66, 68, 70].map((m) => noteName(m, options)).join(" ");
  it("uses real signs and the common names when no key is given", () => {
    expect(pcs({ accidentals: "key" })).toBe("C♯4 E♭4 F♯4 A♭4 B♭4");
    expect(pcs({ accidentals: "sharp" })).toBe("C♯4 D♯4 F♯4 G♯4 A♯4");
    expect(pcs({ accidentals: "flat" })).toBe("D♭4 E♭4 G♭4 A♭4 B♭4");
    expect(noteName(60, { accidentals: "key" })).toBe("C4");
  });
  it("follows the written key", () => {
    expect(pcs({ accidentals: "key", key: "F" })).toBe("D♭4 E♭4 G♭4 A♭4 B♭4");
    expect(pcs({ accidentals: "key", key: "E" })).toBe("C♯4 D♯4 F♯4 G♯4 A♯4");
    // Concert E♭ on a B♭ trumpet is written F: flats.
    expect(
      noteName(68, { accidentals: "key", key: "Eb", transpose: "Bb" }),
    ).toBe("B♭4");
  });
  it("a B♭ instrument reads B♭, not A♯, with no key set", () => {
    expect(noteName(68, { accidentals: "key", transpose: "Bb" })).toBe("B♭4");
  });
  it("spells fixed do the same way", () => {
    expect(noteName(70, { names: "solfege", accidentals: "key" })).toBe("Si♭4");
  });
  it("leaves the plain-text names alone unless asked", () => {
    expect(noteName(70)).toBe("A#4");
    expect(() => noteName(60, { accidentals: "both" as "key" })).toThrow();
  });
});

describe("tuning: every naming system", () => {
  it("keeps letter, solfege and movable-do exactly as before", () => {
    for (let midi = 48; midi < 84; midi++) {
      const pc = midi % 12;
      const octave = Math.floor(midi / 12) - 1;
      expect(noteName(midi)).toBe(
        `${["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"][pc]}${octave}`,
      );
      expect(noteName(midi, { names: "solfege" })).toBe(
        `${["Do", "Do♯", "Re", "Re♯", "Mi", "Fa", "Fa♯", "Sol", "Sol♯", "La", "La♯", "Si"][pc]}${octave}`,
      );
      expect(noteName(midi, { names: "movable-do", key: "Eb" })).toBe(
        [
          "Do",
          "Di",
          "Re",
          "Ri",
          "Mi",
          "Fa",
          "Fi",
          "Sol",
          "Si",
          "La",
          "Li",
          "Ti",
        ][(pc - 3 + 12) % 12],
      );
    }
    expect(
      noteName(61, { names: "movable-do", key: "D", transpose: "Bb" }),
    ).toBe("Ti"); // written E♭ in written E
  });

  it("names the other systems with noteLabel, in written pitch and the written key", () => {
    expect(noteName(70, { names: "german" })).toBe("Ais4");
    expect(noteName(71, { names: "german" })).toBe("H4");
    expect(noteName(59, { names: "solfege-ti" })).toBe("Ti3");
    expect(noteName(60, { names: "ut" })).toBe("Ut4");
    expect(noteName(70, { names: "integer" })).toBe("t");
    expect(noteName(66, { names: "degree", key: "D" })).toBe("3");
    expect(noteName(67, { names: "degree-name", key: "C" })).toBe("dominant");
    expect(noteName(61, { names: "chromatic-do", key: "C" })).toBe("Di");
    // A B♭ trumpet in concert E♭ reads F major: sounding E♭ is written F = Do, sounding B♭ written C = Sol.
    expect(
      noteName(63, { names: "chromatic-do", key: "Eb", transpose: "Bb" }),
    ).toBe("Do");
    expect(noteName(70, { names: "degree", key: "Eb", transpose: "Bb" })).toBe(
      "5",
    );
    expect(noteName(70, { names: "german", key: "Eb", transpose: "Bb" })).toBe(
      "C5",
    );
    expect(tune(440, 1, { names: "german", transpose: "Bb" }).name).toBe("H4");
  });

  it("refuses unknown names", () => {
    expect(() => noteName(60, { names: "klingon" as "letter" })).toThrow(
      /names must be one of/,
    );
  });
});

describe("exactPitch", () => {
  it("gives fractional MIDI against the reference", () => {
    expect(exactPitch(440)).toBeCloseTo(69);
    expect(exactPitch(442, { reference: 442 })).toBeCloseTo(69);
    expect(exactPitch(440, { reference: 442 })).toBeCloseTo(68.92, 2);
  });
});
