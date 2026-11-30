import { describe, expect, it } from "vitest";
import { createTheory } from "./theory";

describe("theory.noteName", () => {
  const theory = createTheory();
  it("spells black keys with sharps by default and flats on request", () => {
    expect(theory.noteName(61)).toBe("C#4");
    expect(theory.noteName(61, { flats: true })).toBe("Db4");
    expect(theory.noteName(70, { octave: false })).toBe("A#");
    expect(theory.noteName(70, { flats: true, octave: false })).toBe("Bb");
  });
  it("leaves white keys alone either way", () => {
    expect(theory.noteName(60)).toBe("C4");
    expect(theory.noteName(64, { flats: true })).toBe("E4");
  });
});
