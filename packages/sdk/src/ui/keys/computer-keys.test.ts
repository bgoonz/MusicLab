import { describe, expect, it } from "vitest";
import { PIANO_KEY_CODES } from "@practice-lab/protocol";
import {
  OCTAVE_DOWN,
  OCTAVE_UP,
  PIANO_CODES,
  US_LETTERS,
  codesFor,
  noteForCode,
  shiftOctave,
  startingC,
} from "./computer-keys";

describe("computer-keyboard piano map", () => {
  it("plays the DAW layout: home row white keys from C, the row above black keys", () => {
    const row = (codes: string[]) => codes.map((code) => noteForCode(code, 60));
    // A S D F G H J K L ; ' = C D E F G A B C D E F
    expect(
      row([
        "KeyA",
        "KeyS",
        "KeyD",
        "KeyF",
        "KeyG",
        "KeyH",
        "KeyJ",
        "KeyK",
        "KeyL",
        "Semicolon",
        "Quote",
      ]),
    ).toEqual([60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77]);
    // W E _ T Y U _ O P = C# D# F# G# A# C# D# (no key over E–F or B–C)
    expect(
      row(["KeyW", "KeyE", "KeyT", "KeyY", "KeyU", "KeyO", "KeyP"]),
    ).toEqual([61, 63, 66, 68, 70, 73, 75]);
  });

  it("ignores keys that aren't piano keys", () => {
    for (const code of [
      "KeyR",
      "KeyQ",
      "KeyI",
      "Space",
      "Digit1",
      OCTAVE_DOWN,
      OCTAVE_UP,
      "ArrowLeft",
    ])
      expect(noteForCode(code, 60)).toBeNull();
  });

  it("has a letter for every key and matches the keys the app passes to the tool", () => {
    for (const code of [...Object.keys(PIANO_CODES), OCTAVE_DOWN, OCTAVE_UP])
      expect(US_LETTERS[code]).toBeTruthy();
    expect(new Set(PIANO_KEY_CODES)).toEqual(
      new Set([...Object.keys(PIANO_CODES), OCTAVE_DOWN, OCTAVE_UP]),
    );
  });

  it("starts on middle C when it's on the keyboard, else on the first C that is", () => {
    expect(startingC(48, 83)).toBe(60); // C3–B5
    expect(startingC(21, 108)).toBe(60); // a full piano
    expect(startingC(64, 76)).toBe(72); // E4–E5: middle C is below, C5 is on it
    expect(startingC(36, 59)).toBe(36); // C2–B3
    expect(startingC(62, 69)).toBe(60); // D4–A4, no C at all: the C below, so A–' still reach it
  });

  it("moves an octave with Z and X while some mapped key still lands on the keyboard", () => {
    // C3–B5 (48–83)
    expect(shiftOctave(60, 1, 48, 83)).toBe(72);
    expect(shiftOctave(72, 1, 48, 83)).toBe(72); // C6 would be above B5: stays
    expect(shiftOctave(60, -1, 48, 83)).toBe(48);
    expect(shiftOctave(48, -1, 48, 83)).toBe(36); // C2: its upper keys (K… = C3–F3) still land
    expect(shiftOctave(36, -1, 48, 83)).toBe(36); // C1 would reach only up to F2: stays
    // One octave, C4–B4: up has nothing to land on; down lets K–' play C4–F4.
    expect(shiftOctave(60, 1, 60, 71)).toBe(60);
    expect(shiftOctave(60, -1, 60, 71)).toBe(48);
    expect(shiftOctave(48, -1, 60, 71)).toBe(48);
    expect(shiftOctave(60, 1, 60, 72)).toBe(72); // C4–C5: C5 itself is on it
  });

  it("lists the keys that land on the keyboard, for drawing the letters", () => {
    const codes = codesFor(60, 60, 72); // C4–C5
    expect(codes.get(60)).toBe("KeyA");
    expect(codes.get(61)).toBe("KeyW");
    expect(codes.get(72)).toBe("KeyK");
    expect(codes.has(73)).toBe(false);
    expect(codes.size).toBe(13);
    expect(codesFor(84, 48, 83).size).toBe(0);
  });
});
