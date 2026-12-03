import { describe, expect, it } from "vitest";
import { centsFromNote, exactPitch, frequencyOf, noteName, tune } from "./tuning";

describe("tuning", () => {
  it("names notes and cents in equal temperament at A440 by default", () => {
    expect(tune(440)).toMatchObject({ midi: 69, note: "A4", name: "A4", cents: 0, written: 69 });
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
    expect(centsFromNote(frequencyOf(64, { temperament: "just" }), 64, { temperament: "just" })).toBeCloseTo(0);
    // A pure major third over C: 5/4.
    expect(frequencyOf(64, { temperament: "just" }) / frequencyOf(60, { temperament: "just" })).toBeCloseTo(5 / 4, 3);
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
    expect(tune(frequencyOf(60), 1, { transpose: "Bb" })).toMatchObject({ note: "C4", name: "D4", written: 62 });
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

describe("exactPitch", () => {
  it("gives fractional MIDI against the reference", () => {
    expect(exactPitch(440)).toBeCloseTo(69);
    expect(exactPitch(442, { reference: 442 })).toBeCloseTo(69);
    expect(exactPitch(440, { reference: 442 })).toBeCloseTo(68.92, 2);
  });
});
