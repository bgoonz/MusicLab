import { describe, expect, it } from "vitest";
import { parseChart } from "./charts";

const symbols = (text: string) => parseChart(text).bars.map((bar) => bar.chords.map((c) => c.symbol).join(" "));

describe("lab.charts.parse", () => {
  it("reads one chord per bar and repeats a bar with %", () => {
    expect(symbols("| Dm7 | G7 | Cmaj7 | % |")).toEqual(["Dm7", "G7", "Cmaj7", "Cmaj7"]);
  });

  it("shares a bar between chords, and / holds a chord", () => {
    const chart = parseChart("| C G | F / / G7 |");
    expect(chart.bars[0]!.chords).toEqual([{ symbol: "C", beat: 0, beats: 2 }, { symbol: "G", beat: 2, beats: 2 }]);
    expect(chart.bars[1]!.chords).toEqual([{ symbol: "F", beat: 0, beats: 3 }, { symbol: "G7", beat: 3, beats: 1 }]);
    expect(chart.chordAt(1, 2.5)).toBe("F");
    expect(chart.chordAt(1, 3)).toBe("G7");
    // Past the end it loops.
    expect(chart.chordAt(2)).toBe("C");
  });

  it("writes out repeats and first and second endings", () => {
    expect(symbols("| A7 |: D | 1. E7 :| 2. G | A |")).toEqual(["A7", "D", "E7", "D", "G", "A"]);
    expect(symbols("|: C | F :| G |")).toEqual(["C", "F", "C", "F", "G"]);
  });

  it("names sections and takes N.C. and other meters", () => {
    const chart = parseChart("[A] C | F || [B] N.C. | G |", { beatsPerBar: 3 });
    expect(chart.sections).toEqual([{ name: "A", bar: 0 }, { name: "B", bar: 2 }]);
    expect(chart.chordAt(2)).toBe("");
    expect(chart.bars[0]!.chords[0]!.beats).toBe(3);
  });

  it("says which bar it can't read", () => {
    expect(() => parseChart("| C | Q7 |")).toThrow(/bar 2: "Q7"/);
    expect(() => parseChart("| % | C |")).toThrow(/bar 1 repeats/);
    expect(() => parseChart("| / C |")).toThrow(/bar 1 starts with "\/"/);
    expect(() => parseChart("  ")).toThrow(/no bars/);
  });
});
