import { describe, expect, it } from "vitest";
import { fullTheory } from "../packages/sdk/src/theory/theory-full";
import { cutScript, runScript } from "./cut-script";

/** Chord Play-Along's scale over a chord has every note of the chord in it. */
const theory = fullTheory();
const scaleOver = (symbol: string, checked = false) =>
  runScript(
    `${cutScript("chord-play-along.html", "function scaleFor(symbol) {")} return scaleFor(symbol);`,
    { symbol, lab: { theory }, $: () => ({ checked }) },
  ) as { name: string; notes: string[] };

describe("Chord Play-Along: the scale over a chord", () => {
  for (const [symbol, name] of [
    ["Cmaj7#11", "lydian"],
    ["C7#11", "lydian dominant"],
    ["C7b9", "phrygian dominant"],
    ["C7#9", "half-whole diminished"],
    ["Cmaj7#5", "lydian augmented"],
    ["C7", "mixolydian"],
    ["Cmaj7", "major"],
    ["C7#5", "whole tone"],
    ["Cm7", "dorian"],
    ["G7alt", "altered"],
    ["G7#5#9", "altered"],
    ["G7#5b9", "altered"],
    ["G7b5b9", "altered"],
    ["Gm7#5", "aeolian"],
    ["G13b5#9", "half-whole diminished"],
    ["G7b9#11", "half-whole diminished"],
    ["Bm7b5", "locrian"],
  ])
    it(`${symbol}: ${name}`, () => {
      const scale = scaleOver(symbol!);
      expect(scale.name).toBe(name);
      const pitches = scale.notes.map((note) => theory.Note.chroma(note));
      for (const note of theory.Chord.get(symbol!).notes)
        expect(pitches, `${note} of ${symbol}`).toContain(
          theory.Note.chroma(note),
        );
    });

  it("the five-note scale never plays a chord's altered note plain", () => {
    expect(scaleOver("C7#11", true).name).toBe("major pentatonic");
    expect(scaleOver("C7b9", true).name).toBe("phrygian dominant");
    expect(scaleOver("C7b5", true).name).toBe("lydian dominant");
    expect(scaleOver("Cm7#5", true).name).toBe("aeolian");
  });

  it("spells every key as it is written, E♯ and C♭ included", () => {
    const major: Record<string, string> = {
      C: "C D E F G A B",
      G: "G A B C D E F#",
      D: "D E F# G A B C#",
      A: "A B C# D E F# G#",
      E: "E F# G# A B C# D#",
      B: "B C# D# E F# G# A#",
      "F#": "F# G# A# B C# D# E#",
      "C#": "C# D# E# F# G# A# B#",
      F: "F G A Bb C D E",
      Bb: "Bb C D Eb F G A",
      Eb: "Eb F G Ab Bb C D",
      Ab: "Ab Bb C Db Eb F G",
      Db: "Db Eb F Gb Ab Bb C",
      Gb: "Gb Ab Bb Cb Db Eb F",
      Cb: "Cb Db Eb Fb Gb Ab Bb",
    };
    for (const [tonic, notes] of Object.entries(major))
      expect(scaleOver(`${tonic}maj7`).notes.join(" ")).toBe(notes);
    expect(scaleOver("C#7").notes.join(" ")).toBe("C# D# E# F# G# A# B");
    expect(scaleOver("Abm7").notes.join(" ")).toBe("Ab Bb Cb Db Eb F Gb");
    expect(scaleOver("Abm7", true).notes.join(" ")).toBe("Ab Cb Db Eb Gb");
  });

  it("writes a double sharp or flat as the plain note", () => {
    expect(scaleOver("G#maj7").notes.join(" ")).toBe("G# A# B# C# D# E# G");
  });
});
