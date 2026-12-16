import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createTheory } from "../packages/sdk/src/theory";
import { guitar } from "../packages/sdk/src/voicings";

/**
 * The Chord Voicing Lab's shape in words: spellShape (cut out of the template and run with the SDK's
 * theory and guitar shapes) names each string's note as the chord spells it.
 */
const source = readFileSync(
  new URL("./chord-play-along.html", import.meta.url),
  "utf8",
);

/** The text from `head` to the end of its block, matched brace for brace. */
function cut(head: string) {
  const start = source.indexOf(head);
  let depth = 0;
  for (let i = source.indexOf("{", start); ; i++) {
    if (source[i] === "{") depth++;
    else if (source[i] === "}" && --depth === 0)
      return source.slice(start, i + 1);
  }
}

const tunings = {
  guitar: ["E2", "A2", "D3", "G3", "B3", "E4"],
  ukulele: ["G4", "C4", "E4", "A4"],
};
const spellShape = new Function(
  "lab",
  "SHAPE_TUNINGS",
  "shapeKind",
  `${cut("const SHAPE_DEGREES = {")};
  ${/const prettyNote = [^;]*;/.exec(source)![0]}
  ${cut("function spellShape(")}
  return spellShape;`,
)({ theory: createTheory() }, tunings, () => "guitar") as (
  symbol: string,
  voicing: unknown,
) => string;

describe("Chord Voicing Lab: spellShape", () => {
  it("names an open E chord's G♯ as G♯, not A♭", () => {
    const shape = guitar("E").find((s) => s.frets.join() === "0,2,2,1,0,0")!;
    expect(spellShape("E", shape)).toContain("3 fret 1 G♯");
  });

  it("names a B♭ chord's notes with flats", () => {
    const words = spellShape("Bb", guitar("Bb")[0]);
    expect(words).toMatch(/fret \d+ B♭/);
    expect(words).not.toContain("♯");
  });
});

/** The number view's key and numerals (pass 3): chartKey and numeralsFor, cut out and run with the SDK's theory. */
const { chartKey, numeralsFor } = new Function(
  "lab",
  `${/const KEY_TONICS = [^;]*;/.exec(source)![0]}
  ${cut("function chartKey(")}
  ${cut("function numeralsFor(")}
  return { chartKey, numeralsFor };`,
)({ theory: createTheory() }) as {
  chartKey: (symbols: string[]) => string | null;
  numeralsFor: (symbols: string[]) => ((symbol: string) => string) | null;
};
const words = (text: string) => text.split(" ");

describe("Chord Play-Along: the number view", () => {
  it("finds the key from the chords, the first and last chord deciding between relatives", () => {
    expect(chartKey(words("C G Am F"))).toBe("C");
    expect(chartKey(words("Am F C G"))).toBe("Am");
    expect(chartKey(words("Cm7 F7 Bbmaj7 Bbmaj7"))).toBe("Bb");
    expect(chartKey(words("A7 D7 A7 A7 D7 D7 A7 A7 E7 D7 A7 E7"))).toBe("A");
    expect(chartKey(words("Cm7 Fm7 Abmaj7 G7 Cm7 Dm7b5 G7"))).toBe("Cm");
  });
  it("has no key when two fit equally, or none fits most of the chart", () => {
    expect(chartKey(words("Cm7 F7"))).toBeNull();
    expect(chartKey(words("C F# Bb E"))).toBeNull();
    expect(numeralsFor(words("C F# Bb E"))).toBeNull();
  });
  it("names each chord as a numeral, with real flats", () => {
    const numeral = numeralsFor(words("Dm7 G7 Cmaj7 Cmaj7"))!;
    expect(words("Dm7 G7 Cmaj7").map(numeral)).toEqual(["IIm7", "V7", "Imaj7"]);
    const rock = numeralsFor(words("C Bb F C"))!;
    expect(words("C Bb F C").map(rock)).toEqual(["I", "♭VII", "IV", "I"]);
    const minor = numeralsFor(words("Am F C G E7"))!;
    expect(words("Am F C G E7").map(minor)).toEqual([
      "Im",
      "♭VI",
      "♭III",
      "♭VII",
      "V7",
    ]);
  });
  it("spells the tonic as the chart does", () => {
    const numeral = numeralsFor(words("C# F# G# C#"))!;
    expect(numeral("F#")).toBe("IV");
  });
});
