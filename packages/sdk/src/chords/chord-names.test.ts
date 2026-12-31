import { describe, expect, it } from "vitest";
import { chordSymbol, keyName, type ChordKey } from "./chord-names";

const key = (tonic: number, mode: "major" | "minor" = "major"): ChordKey => ({
  tonic,
  mode,
  name: `${keyName(tonic, mode)} ${mode}`,
  confidence: 1,
});
const slash = (
  root: number,
  quality: string,
  bass: number,
  k: ChordKey | null = null,
) => chordSymbol(root, quality, { bass, key: k });

describe("a slash chord's bass (bug hunt, 30 December)", () => {
  it("is spelled from the chord when it is a note of it, whatever the key", () => {
    // The dominants of the key's own chords, each over its third.
    expect(slash(2, "7", 6, key(5))).toBe("D7/F#"); // F major
    expect(slash(4, "7", 8, key(0))).toBe("E7/G#"); // C major
    expect(slash(9, "7", 1, key(0))).toBe("A7/C#");
    expect(slash(11, "7", 3, key(7))).toBe("B7/D#"); // G major
    expect(slash(6, "7", 10, key(2))).toBe("F#7/A#"); // D major
    expect(slash(1, "7", 5, key(6, "minor"))).toBe("C#7/E#"); // F# minor
    // Flats: thirds, fifths and sevenths.
    expect(slash(0, "7", 10, key(5))).toBe("C7/Bb");
    expect(slash(8, "7", 6, key(3))).toBe("Ab7/Gb"); // Eb major
    expect(slash(5, "m", 8, key(0))).toBe("Fm/Ab"); // C major
    expect(slash(10, "m", 1, key(8))).toBe("Bbm/Db"); // Ab major
    expect(slash(3, "m", 6, key(1))).toBe("Ebm/Gb"); // Db major
  });
  it("needs no key", () => {
    expect(slash(9, "", 1)).toBe("A/C#");
    expect(slash(4, "", 8)).toBe("E/G#");
    expect(slash(11, "", 3)).toBe("B/D#");
    expect(slash(3, "", 7)).toBe("Eb/G");
    expect(slash(0, "m", 3)).toBe("Cm/Eb");
  });
  it("covers sus, sixth, ninth, diminished and augmented chords", () => {
    expect(slash(0, "sus4", 5)).toBe("Csus4/F");
    expect(slash(4, "add9", 6, key(5))).toBe("Eadd9/F#");
    expect(slash(4, "6", 1, key(5))).toBe("E6/C#");
    expect(slash(4, "aug", 0)).toBe("Eaug/B#");
    expect(slash(11, "dim7", 8, key(0, "minor"))).toBe("Bdim7/Ab");
    expect(slash(0, "m7b5", 6, key(10, "minor"))).toBe("Cm7b5/Gb");
  });
  it("keeps the plain name where a double sign would be needed, and the key's outside the chord", () => {
    expect(slash(11, "aug", 7)).toBe("Baug/G"); // not F##
    expect(slash(3, "dim7", 0, key(1))).toBe("Ebdim7/C"); // not Dbb
    expect(slash(0, "", 10, key(5))).toBe("C/Bb");
    expect(slash(9, "", 6, key(9))).toBe("A/F#");
  });
  it("moves with the chord", () => {
    expect(chordSymbol(2, "7", { bass: 6, transpose: 1 })).toBe("Eb7/G");
    expect(chordSymbol(2, "7", { bass: 6, transpose: 2, key: key(7) })).toBe(
      "E7/G#",
    );
  });
});

describe("a half-diminished root from outside the key", () => {
  it("is written below the note it leads up to, as a diminished one is", () => {
    expect(chordSymbol(6, "m7b5", { key: key(5) })).toBe("F#m7b5");
    expect(chordSymbol(1, "m7b5", { key: key(0) })).toBe("C#m7b5");
    expect(chordSymbol(6, "m7b5", { key: key(3) })).toBe("F#m7b5");
    // In the key it keeps the key's letter.
    expect(chordSymbol(10, "m7b5", { key: key(8, "minor") })).toBe("A#m7b5");
    expect(chordSymbol(3, "m7b5", { key: key(1, "minor") })).toBe("D#m7b5");
    expect(chordSymbol(0, "m7b5", { key: key(10, "minor") })).toBe("Cm7b5");
  });
});
