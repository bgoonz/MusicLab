import { describe, expect, it } from "vitest";
import { abcClef, notesToAbc } from "./notation";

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
