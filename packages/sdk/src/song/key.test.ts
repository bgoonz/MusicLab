import { describe, expect, it } from "vitest";
import type { ChordKey } from "../chords/chord-names";
import { keyForNotes } from "./key";

const key = (tonic: number, name: string): ChordKey => ({
  tonic,
  mode: name.split(" ")[1] as ChordKey["mode"],
  name,
  confidence: 1,
});
const tune = (pitches: number[], times = 10) =>
  Array.from({ length: times }, () => pitches)
    .flat()
    .map((midi) => ({ midi, length: 12 }));
const G = key(7, "G major");
const C = key(0, "C major");

describe("the key of a band's page", () => {
  it("is another than the one heard when the notes clearly need fewer accidentals in it", () => {
    // C major, F and all, heard as G major.
    expect(keyForNotes(tune([60, 62, 64, 65, 67, 69, 71, 72]), G)?.name).toBe(
      "C major",
    );
  });

  it("stays the one heard when both suit the notes: a tune in G with no F at all", () => {
    expect(keyForNotes(tune([67, 69, 71, 72, 74, 76]), G)).toBe(G);
    // One F in sixty notes is a passing note.
    const once = [...tune([67, 69, 71, 72, 74, 76]), { midi: 65, length: 12 }];
    expect(keyForNotes(once, G)).toBe(G);
  });

  it("keeps major or minor as heard where the signature is the same", () => {
    const heard = key(9, "A minor");
    expect(keyForNotes(tune([60, 62, 64, 65, 67, 69, 71]), heard)).toBe(heard);
  });

  it("is the one heard when there are too few notes to go by, and none when nothing says", () => {
    expect(keyForNotes(tune([60, 65], 5), G)).toBe(G);
    expect(keyForNotes([], null)).toBeNull();
    expect(keyForNotes(tune([60, 62, 64, 65, 67, 69, 71]), C)).toBe(C);
  });
});
