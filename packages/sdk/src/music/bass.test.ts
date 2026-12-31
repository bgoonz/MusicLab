import { describe, expect, it } from "vitest";
import { Chord, Note } from "tonal";
import { chordScale, walkingBass } from "./bass";

const names = (line: number[]) =>
  line.map((m) => Note.pitchClass(Note.fromMidi(m)));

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
      const line = walkingBass(chord, chords[(bar + 1) % chords.length]!, {
        previous,
        bar,
      });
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

  it("walks through scale tones and chromatic steps, not only chord tones", () => {
    const chords = ["Dm7", "G7", "Cmaj7", "A7", "Dm7", "G7", "C6", "C6"];
    let previous: number | undefined;
    const outside = new Set<string>();
    chords.forEach((chord, bar) => {
      const line = walkingBass(chord, chords[(bar + 1) % chords.length]!, {
        bar,
        previous,
      });
      const tones = Chord.get(chord).notes.map((n) => Note.chroma(n));
      for (const note of line.slice(1, -1))
        if (!tones.includes(note % 12))
          outside.add(`${chord}:${names([note])[0]}`);
      previous = line.at(-1);
    });
    expect(outside.size).toBeGreaterThan(2);
    // G7 in bar 1 steps up its scale: G A B, then a half step above C.
    expect(names(walkingBass("G7", "Cmaj7", { bar: 1, previous: 42 }))).toEqual(
      ["G", "A", "B", "Db"],
    );
  });

  it("approaches from the next chord's fifth every fourth bar", () => {
    const line = walkingBass("A7", "Dm7", { bar: 3 });
    expect(names(line).at(-1)).toBe("A");
  });

  it("moves smoothly: no repeated notes, and at most a fourth between beats on a common progression", () => {
    const chords = [
      "Cmaj7",
      "Am7",
      "Dm7",
      "G7",
      "Em7",
      "A7",
      "Dm7",
      "G7",
      "Fmaj7",
      "Bb7",
      "Em7b5",
      "A7b9",
    ];
    let previous: number | undefined;
    chords.forEach((chord, bar) => {
      const line = walkingBass(chord, chords[(bar + 1) % chords.length]!, {
        bar,
        previous,
      });
      for (let i = 1; i < line.length; i++) {
        expect(line[i]).not.toBe(line[i - 1]);
        expect(Math.abs(line[i]! - line[i - 1]!)).toBeLessThanOrEqual(5);
      }
      previous = line.at(-1);
    });
  });

  it("can keep to chord tones only", () => {
    const chords = ["Dm7", "G7", "Cmaj7", "A7"];
    chords.forEach((chord, bar) => {
      const line = walkingBass(chord, chords[(bar + 1) % chords.length]!, {
        bar,
        chordTonesOnly: true,
      });
      const tones = Chord.get(chord).notes.map((n) => Note.chroma(n));
      for (const note of line.slice(0, -1)) expect(tones).toContain(note % 12);
    });
  });
});

describe("chord scales", () => {
  it("picks the scale a bass player walks for each chord quality", () => {
    expect(chordScale("Cmaj7")).toEqual([0, 2, 4, 5, 7, 9, 11]); // Ionian
    expect(chordScale("C7")).toEqual([0, 2, 4, 5, 7, 9, 10]); // Mixolydian
    expect(chordScale("Cm7")).toEqual([0, 2, 3, 5, 7, 9, 10]); // Dorian
    expect(chordScale("Cm7b5")).toEqual([0, 1, 3, 5, 6, 8, 10]); // Locrian
    expect(chordScale("Cdim7")).toEqual([0, 2, 3, 5, 6, 8, 9]);
    expect(chordScale("C7b9")).toContain(1);
    expect(chordScale("Cmaj7#11")).toContain(6);
    expect(chordScale("Q7")).toEqual([]);
  });
});

describe("6/9 chords", () => {
  it("walks under a 6/9 chord from its root", () => {
    const line = walkingBass("D6/9", "G7");
    expect(line.length).toBeGreaterThan(0);
    expect(Note.chroma(Note.fromMidi(line[0]!))).toBe(Note.chroma("D"));
  });
});

describe("scales over altered dominants (bug hunt, 30 December)", () => {
  it("keeps the written #9, with the b9 and not the natural 9th", () => {
    expect(chordScale("C7#9")).toEqual([0, 1, 3, 4, 5, 7, 9, 10]);
    // The altered scale: b9 #9 3 #11 b13 b7.
    expect(chordScale("C7alt")).toEqual([0, 1, 3, 4, 6, 8, 10]);
    expect(chordScale("C7#5#9")).toEqual(chordScale("C7alt"));
    expect(chordScale("C7")).toEqual([0, 2, 4, 5, 7, 9, 10]);
    expect(chordScale("C7b9")).toEqual([0, 1, 4, 5, 7, 9, 10]);
    expect(chordScale("Cm7")).toEqual([0, 2, 3, 5, 7, 9, 10]);
  });
});
