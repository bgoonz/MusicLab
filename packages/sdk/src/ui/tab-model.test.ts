import { describe, expect, it } from "vitest";
import { formatTab, parseTab, speakPosition, tabTuning } from "./tab-model";

describe("tab model", () => {
  it("takes fret@string pairs, numbering strings from the top", () => {
    expect(formatTab(parseTab("3@6 0@5 2@5:2 | z:1/2"))).toBe("3@6 0@5 2@5:2 | z:1/2");
    const [low] = parseTab("3@6");
    expect(low).toEqual({ kind: "note", positions: [{ string: 6, fret: 3, midi: 43 }], beats: 1 });
  });

  it("puts a plain pitch on the highest string that can play it, as abcjs does", () => {
    expect(formatTab(parseTab("E2 A2 C4 E4 G4 B4"))).toBe("0@6 0@5 1@2 0@1 3@1 7@1");
  });

  it("takes a pitch on a chosen string", () => {
    expect(formatTab(parseTab("G3@4 G3@6 E4@2"))).toBe("5@4 15@6 5@2");
  });

  it("spreads a chord across strings, keeping chosen ones", () => {
    // C major: C3 on string 5 is chosen; the rest find the highest free strings.
    expect(formatTab(parseTab("C3@5+E3+G3+C4+E4"))).toBe("0@1+1@2+0@3+2@4+3@5");
    expect(formatTab(parseTab("E4+E4"))).toBe("0@1+5@2");
  });

  it("skips what can't be played: below the lowest string, off the neck, two notes on one string, a bare fret", () => {
    expect(formatTab(parseTab("D2 C6@6 3@7 3@2+5@2 5 E4@1:0 Q4"))).toBe("");
  });

  it("counts frets from the capo", () => {
    // With a capo on 2, the open high string sounds F#4.
    expect(parseTab("0@1", { capo: 2 })[0]).toMatchObject({ positions: [{ string: 1, fret: 0, midi: 66 }] });
    expect(formatTab(parseTab("A4", { capo: 2 }))).toBe("3@1");
  });

  it("reads written pitch an octave above sounding, as <lab-staff tab> does", () => {
    expect(formatTab(parseTab("E3 E5", { written: true }))).toBe("0@6 0@1");
  });

  it("takes bass, a named tuning, or one spelled out", () => {
    expect(tabTuning("bass")).toEqual([28, 33, 38, 43]);
    expect(formatTab(parseTab("E1 G2", { tuning: "bass" }))).toBe("0@4 0@1");
    expect(formatTab(parseTab("D2", { tuning: "D2 A2 D3 G3 B3 E4" }))).toBe("0@6");
    expect(() => tabTuning("E2 X9")).toThrow(/Unknown note/);
  });

  it("says a position aloud", () => {
    expect(speakPosition({ string: 6, fret: 3, midi: 43 })).toBe("string 6 fret 3");
    expect(speakPosition({ string: 3, fret: 0, midi: 55 })).toBe("string 3 open");
  });
});
