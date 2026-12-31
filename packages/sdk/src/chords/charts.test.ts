import { describe, expect, it } from "vitest";
import { parseChart } from "./charts";

const symbols = (text: string) =>
  parseChart(text).bars.map((bar) => bar.chords.map((c) => c.symbol).join(" "));

describe("lab.charts.parse", () => {
  it("reads one chord per bar and repeats a bar with %", () => {
    expect(symbols("| Dm7 | G7 | Cmaj7 | % |")).toEqual([
      "Dm7",
      "G7",
      "Cmaj7",
      "Cmaj7",
    ]);
  });

  it("takes the signs musicians write, and keeps the chords in plain letters", () => {
    expect(
      symbols("| B♭ | E♭Δ7 Aø7 | C♯m7♭5/G♭ | C−7 | Cm6/9 | G∆9 | C6/9/E |"),
    ).toEqual([
      "Bb",
      "Ebmaj7 Am7b5",
      "C#m7b5/Gb",
      "C-7",
      "Cm69",
      "Gmaj9",
      "C6/9/E",
    ]);
    expect(() => symbols("| H♭ |")).toThrow(/"H♭" isn't a chord symbol/);
  });

  it("shares a bar between chords, and / holds a chord", () => {
    const chart = parseChart("| C G | F / / G7 |");
    expect(chart.bars[0]!.chords).toEqual([
      { symbol: "C", beat: 0, beats: 2 },
      { symbol: "G", beat: 2, beats: 2 },
    ]);
    expect(chart.bars[1]!.chords).toEqual([
      { symbol: "F", beat: 0, beats: 3 },
      { symbol: "G7", beat: 3, beats: 1 },
    ]);
    expect(chart.chordAt(1, 2.5)).toBe("F");
    expect(chart.chordAt(1, 3)).toBe("G7");
    // Past the end it loops.
    expect(chart.chordAt(2)).toBe("C");
  });

  it("writes out repeats and first and second endings", () => {
    expect(symbols("| A7 |: D | 1. E7 :| 2. G | A |")).toEqual([
      "A7",
      "D",
      "E7",
      "D",
      "G",
      "A",
    ]);
    expect(symbols("|: C | F :| G |")).toEqual(["C", "F", "C", "F", "G"]);
    // A first ending of two bars: neither is played the second time.
    expect(symbols("|: Dm7 | G7 | 1. Cmaj7 | A7 :| 2. Cmaj7 | F |")).toEqual([
      "Dm7",
      "G7",
      "Cmaj7",
      "A7",
      "Dm7",
      "G7",
      "Cmaj7",
      "F",
    ]);
  });

  it("plays a second ending written with no :| before it, instead of leaving its bar out", () => {
    expect(symbols("| C | F | 2. G |")).toEqual(["C", "F", "G"]);
    expect(symbols("2. G | C |")).toEqual(["G", "C"]);
    expect(symbols("| C | 1. F | 2. G | A |")).toEqual(["C", "F", "G", "A"]);
    // The :| at the end of the second ending: the first still isn't played again.
    expect(symbols("|: C | 1. F | 2. G :|")).toEqual("C F G C G".split(" "));
    // Two second endings after the :| are still both second, and may end in a :| of their own.
    expect(symbols("|: C | 1. F :| 2. G | 2. A |")).toEqual(
      "C F C G A".split(" "),
    );
    expect(symbols("|: C | 1. F :| 2. G :|")).toEqual("C F C G".split(" "));
  });

  it("names sections and takes N.C. and other meters", () => {
    const chart = parseChart("[A] C | F || [B] N.C. | G |", { beatsPerBar: 3 });
    expect(chart.sections).toEqual([
      { name: "A", bar: 0 },
      { name: "B", bar: 2 },
    ]);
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

describe("section styles and time signatures", () => {
  it("reads a style for a section; every bar of that section gets it", () => {
    const chart = parseChart(
      "[A: bossa] | C | D7 | [B: medium swing, comping=pulse] | Dm7 | G7 | [A] | C | % | [C] F |",
    );
    expect(chart.sections.map((s) => [s.name, s.style ?? null])).toEqual([
      ["A", { style: "bossa" }],
      ["B", { style: "medium swing", comping: "pulse" }],
      ["A", null],
      ["C", null],
    ]);
    expect(chart.styleAt(1)).toEqual({ style: "bossa" });
    expect(chart.styleAt(3)).toEqual({
      style: "medium swing",
      comping: "pulse",
    });
    // The second A plays as the first; a section with no style has none.
    expect(chart.styleAt(5)).toEqual({ style: "bossa" });
    expect(chart.styleAt(6)).toBeNull();
    expect(parseChart("| C |").styleAt(0)).toBeNull();
    expect(() => parseChart("[A: zouk] | C |")).toThrow(
      /section \[A\]: unknown style "zouk"/,
    );
  });

  it("changes meter at a time signature and lists the changes as tempo-map marks", () => {
    const chart = parseChart("| C | G | 3/4 Am / G | F | 4/4 C | 6/8 C | G |");
    expect(chart.meterAt(1)).toEqual({ beats: 4, unit: 4 });
    expect(chart.meterAt(2)).toEqual({ beats: 3, unit: 4 });
    expect(chart.bars[2]!.chords).toEqual([
      { symbol: "Am", beat: 0, beats: 2 },
      { symbol: "G", beat: 2, beats: 1 },
    ]);
    expect(chart.meterAt(3)).toEqual({ beats: 3, unit: 4 });
    expect(chart.meterAt(6)).toEqual({ beats: 6, unit: 8 });
    expect(chart.bars[2]!.meter).toEqual({ beats: 3, unit: 4 });
    expect(chart.bars[3]!.meter).toBeUndefined();
    expect(chart.meterMap).toEqual([
      { bar: 0, meter: { beats: 4, unit: 4 } },
      { bar: 2, meter: { beats: 3, unit: 4 } },
      { bar: 4, meter: { beats: 4, unit: 4 } },
      { bar: 5, meter: { beats: 6, unit: 8 } },
    ]);
    expect(parseChart("| C | G |").meterMap).toEqual([]);
    // % after a new time signature fills the new bar.
    expect(parseChart("| C G | 3/4 % |").bars[1]!.chords).toEqual([
      { symbol: "C", beat: 0, beats: 1.5 },
      { symbol: "G", beat: 1.5, beats: 1.5 },
    ]);
  });

  it("keeps each bar's meter through repeats", () => {
    const chart = parseChart("|: 3/4 C | G :| 4/4 F |");
    expect([0, 1, 2, 3, 4].map((bar) => chart.meterAt(bar).beats)).toEqual([
      3, 3, 3, 3, 4,
    ]);
    expect(chart.meterMap).toEqual([
      { bar: 0, meter: { beats: 3, unit: 4 } },
      { bar: 4, meter: { beats: 4, unit: 4 } },
    ]);
  });
});
