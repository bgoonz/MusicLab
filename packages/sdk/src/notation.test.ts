import { describe, expect, it } from "vitest";
import { abcClef, notesToAbc, tablature } from "./notation";

describe("notation clefs", () => {
  it("writes tenor, guitar and percussion clefs, and refuses unknown ones", () => {
    expect(notesToAbc(["C4"], { clef: "tenor" })).toContain("K:C clef=tenor");
    expect(notesToAbc(["E3"], { clef: "treble-8" })).toContain("clef=treble-8");
    expect(abcClef("percussion")).toBe("perc");
    expect(abcClef(undefined)).toBe("treble");
    expect(() => notesToAbc(["C4"], { clef: "soprano" as never })).toThrow(/Unknown clef "soprano"/);
  });
});

describe("note lengths", () => {
  it("takes a length after a colon, in beats", () => {
    const body = (items: (string | string[] | null)[]) => notesToAbc(items).split("\n").at(-1);
    expect(body(["E4:2", "z:1/2", ["C4", "E4", "G4:3/2"], "|", "D4", null])).toBe("E2 z/2 [CEG]3/2 | D z");
    expect(body(["C4:0.25"])).toBe("C/4");
    expect(() => notesToAbc(["C4:soon"])).toThrow(/Unknown length/);
  });
});

describe("tablature", () => {
  it("gives abcjs the tuning an octave above where it sounds, as guitar and bass are written", () => {
    expect(tablature("guitar")[0]).toMatchObject({ instrument: "guitar", tuning: ["E,", "A,", "D", "G", "B", "e"], capo: 0 });
    expect(tablature("bass")[0]!.tuning).toEqual(["E,,", "A,,", "D,", "G,"]);
    expect(tablature("guitar", { tuning: "D2 A2 D3 G3 B3 E4", capo: 2 })[0]).toMatchObject({ tuning: ["D,", "A,", "D", "G", "B", "e"], capo: 2 });
    // 19 frets above the top string (written E5), plus the capo: 21 semitones up is C sharp 7.
    expect(tablature("guitar", { capo: 2 })[0]!.highestNote).toBe("^c''");
    expect(() => tablature("banjo")).toThrow(/Unknown tab/);
    expect(() => tablature("guitar", { tuning: "E2 Q9" })).toThrow(/Unknown note "Q9"/);
  });
});
