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
