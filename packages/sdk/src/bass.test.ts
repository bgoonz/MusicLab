import { describe, expect, it } from "vitest";
import { Note } from "tonal";
import { walkingBass } from "./bass";

const names = (line: number[]) => line.map((m) => Note.pitchClass(Note.fromMidi(m)));

describe("walking bass", () => {
  it("starts on the root, walks chord tones and approaches the next root by a half step", () => {
    const line = walkingBass("Dm7", "G7", { bar: 0 });
    expect(line).toHaveLength(4);
    expect(names(line)).toEqual(["D", "F", "A", "Gb"]); // F# spelled as Gb: a half step below G
  });

  it("approaches from above on alternate bars", () => {
    const line = walkingBass("G7", "Cmaj7", { bar: 1 });
    expect(names(line)[0]).toBe("G");
    expect(names(line).at(-1)).toBe("Db"); // a half step above C
  });

  it("stays in the bass register and moves by small steps", () => {
    let previous = 40;
    const chords = ["C", "Am7", "Dm7", "G7", "C", "F", "Bb7", "Eb"];
    chords.forEach((chord, bar) => {
      const line = walkingBass(chord, chords[(bar + 1) % chords.length]!, { previous, bar });
      for (const note of line) {
        expect(note).toBeGreaterThanOrEqual(28);
        expect(note).toBeLessThanOrEqual(55);
      }
      expect(Math.abs(line[0]! - previous)).toBeLessThanOrEqual(7);
      previous = line.at(-1)!;
    });
  });

  it("fits other meters, follows slash chords and skips non-chords", () => {
    expect(walkingBass("C", "F", { beats: 3 })).toHaveLength(3);
    expect(walkingBass("C", "F", { beats: 2 })).toHaveLength(2);
    expect(names(walkingBass("C/E", "F"))[0]).toBe("E");
    expect(walkingBass("Q7", "C")).toEqual([]);
  });
});
