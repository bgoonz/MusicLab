import { describe, expect, it } from "vitest";
import {
  chordParts,
  guitar,
  keyboard,
  keyboardVoicings,
  movement,
  nearest,
  voiceLead,
} from "./voicings";

describe("keyboard voicings", () => {
  it("voices inversions in close position", () => {
    expect(keyboard("C")).toEqual(["C4", "E4", "G4"]);
    expect(keyboard("Cmaj7", { inversion: 1 })).toEqual([
      "E4",
      "G4",
      "B4",
      "C5",
    ]);
    expect(keyboard("Dm7", { inversion: 3, octave: 3 })).toEqual([
      "C3",
      "D3",
      "F3",
      "A3",
    ]);
    expect(keyboard("C/G")).toEqual(["G4", "C5", "E5"]);
  });

  it("keeps voicings inside a range", () => {
    expect(keyboard("C", { octave: 1, range: ["C3", "C5"] })).toEqual([
      "C3",
      "E3",
      "G3",
    ]);
    expect(keyboard("B", { octave: 6, range: ["C3", "C6"] })[0]).toBe("B4");
    const all = keyboardVoicings("C", { range: ["C4", "C5"] });
    expect(all).toEqual([
      ["C4", "E4", "G4"],
      ["E4", "G4", "C5"],
    ]);
  });

  it("reads chord tones and the bass", () => {
    expect(chordParts("Am7/G")).toMatchObject({
      root: 9,
      bass: 7,
      tones: [9, 0, 4, 7],
      fifth: 4,
    });
    expect(() => chordParts("Q7")).toThrow(/Unknown chord/);
  });
});

describe("guitar shapes", () => {
  it("finds the open shapes first", () => {
    expect(guitar("C")[0]!.frets).toEqual([null, 3, 2, 0, 1, 0]);
    expect(
      guitar("G")
        .slice(0, 3)
        .map((s) => s.frets),
    ).toContainEqual([3, 2, 0, 0, 0, 3]);
    expect(guitar("Em")[0]!.frets).toEqual([0, 2, 2, 0, 0, 0]);
  });

  it("puts the root lowest by pitch, not by string", () => {
    expect(guitar("Dm7")[0]!.frets).toEqual([null, null, 0, 2, 1, 1]);
    for (const shape of guitar("Dm7", { limit: 30 }))
      expect(shape.notes[0]!.replace(/\d/, "")).toBe("D");
  });

  it("finds barre shapes up the neck, every one playable", () => {
    const shapes = guitar("Bm", { limit: 30 });
    expect(shapes.map((s) => s.frets)).toContainEqual([null, 2, 4, 4, 3, 2]);
    for (const shape of shapes) {
      expect(shape.span).toBeLessThanOrEqual(4);
      expect(shape.notes[0]!.replace(/\d/, "")).toBe("B");
      const played = shape.frets.filter((f) => f !== null);
      expect(played.length).toBeGreaterThanOrEqual(3);
    }
  });

  it("leaves out the fifth of a seventh chord when needed, and follows other tunings", () => {
    for (const shape of guitar("G7", { limit: 30 })) {
      const pcs = new Set(shape.notes.map((n) => n.replace(/\d/, "")));
      for (const tone of ["G", "B", "F"]) expect(pcs.has(tone)).toBe(true);
    }
    // Ukulele (re-entrant G): C is 0003.
    expect(
      guitar("C", { tuning: ["G4", "C4", "E4", "A4"], rootInBass: false })[0]!
        .frets,
    ).toEqual([0, 0, 0, 3]);
    // On four strings every string sounds.
    for (const shape of guitar("G7", {
      tuning: ["G4", "C4", "E4", "A4"],
      rootInBass: false,
      limit: 20,
    }))
      expect(shape.frets).not.toContain(null);
  });
});

describe("voice leading", () => {
  it("measures movement and picks the nearest voicing", () => {
    // Chords of different sizes: each note to the nearest note of the other chord.
    expect(
      movement(["G2", "D3", "G3", "B3", "D4", "G4"], ["G3", "B3", "D4"]),
    ).toBe(11);
    expect(movement(["C4", "E4", "G4"], ["B3", "D4", "G4"])).toBe(3);
    const options = [
      ["G3", "B3", "D4"],
      ["B3", "D4", "G4"],
      ["D4", "G4", "B4"],
    ];
    expect(nearest(["C4", "E4", "G4"], options)).toEqual(["B3", "D4", "G4"]);
  });

  it("keeps a ii–V–I on the keyboard close together", () => {
    const voicings = voiceLead(["Dm7", "G7", "Cmaj7"], { range: ["C4", "C5"] });
    expect(voicings).toHaveLength(3);
    const total =
      movement(voicings[0]!, voicings[1]!) +
      movement(voicings[1]!, voicings[2]!);
    // Root position everywhere would move 7 + 5 semitones per voice; smooth voicing moves far less.
    expect(total).toBeLessThanOrEqual(8);
  });

  it("chooses guitar shapes that stay near each other", () => {
    const jazz = voiceLead(["Dm7", "G7", "Cmaj7", "A7"], {
      instrument: "guitar",
    });
    expect(
      jazz
        .slice(1)
        .reduce((sum, s, i) => sum + movement(jazz[i]!.notes, s.notes), 0),
    ).toBeLessThanOrEqual(20);
    const shapes = voiceLead(["C", "Am", "F", "G"], { instrument: "guitar" });
    expect(shapes.map((s) => s.position)).toEqual(
      expect.arrayContaining([expect.any(Number)]),
    );
    expect(
      Math.max(...shapes.map((s) => s.position)) -
        Math.min(...shapes.map((s) => s.position)),
    ).toBeLessThanOrEqual(5);
  });
});

describe("keyboard voicings spell notes in the chord", () => {
  it("uses the chord's own sharps and flats", () => {
    expect(keyboard("A")).toEqual(["A4", "C#5", "E5"]);
    expect(keyboard("Bb")).toEqual(["Bb4", "D5", "F5"]);
    expect(keyboard("D/F#")).toEqual(["F#4", "D5", "A5"]);
    expect(guitar("E")[0]!.notes).toContain("G#3");
  });
});
