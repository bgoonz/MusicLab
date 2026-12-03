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
