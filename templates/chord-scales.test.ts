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
  });
});
