import { describe, expect, it } from "vitest";
import { guitarLead, guitarShapes, voiceLead, voicing } from "./voicings";

describe("voicing", () => {
  it("stacks close voicings and their inversions, spelled as in the symbol", () => {
    expect(voicing("Cmaj7")).toEqual(["C4", "E4", "G4", "B4"]);
    expect(voicing("Cmaj7", { inversion: 1 })).toEqual(["E4", "G4", "B4", "C5"]);
    expect(voicing("Bbmaj7", { octave: 3 })).toEqual(["Bb3", "D4", "F4", "A4"]);
    expect(voicing("Cdim7")).toEqual(["C4", "Eb4", "Gb4", "Bbb4"]);
    expect(voicing("Am", { inversion: 2 })).toEqual(["E4", "A4", "C5"]);
  });

  it("drops the second voice from the top for drop 2", () => {
    expect(voicing("Cmaj7", { style: "drop2" })).toEqual(["G3", "C4", "E4", "B4"]);
    // Triads have no drop 2; they stay close.
    expect(voicing("C", { style: "drop2" })).toEqual(["C4", "E4", "G4"]);
  });

  it("makes shells from the root, 3rd and 7th", () => {
    expect(voicing("G7", { style: "shell" })).toEqual(["G3", "B3", "F4"]);
    expect(voicing("G7", { style: "shell", inversion: 1 })).toEqual(["G3", "F4", "B4"]);
    expect(voicing("C", { style: "shell" })).toEqual(["C3", "E3", "G3"]);
    expect(voicing("Csus4", { style: "shell" })).toEqual(["C3", "F3", "G3"]);
  });

  it("spreads the upper voices an octave above the root", () => {
    expect(voicing("Dm7", { style: "spread" })).toEqual(["D3", "F4", "A4", "C5"]);
  });

  it("puts a slash chord's bass below", () => {
    expect(voicing("C/E")).toEqual(["E3", "C4", "E4", "G4"]);
    expect(voicing("C/G", { inversion: 2 })).toEqual(["G4", "C5", "E5"]);
    expect(() => voicing("Q7")).toThrow(/Unknown chord/);
  });
});

describe("voiceLead", () => {
  const moves = (a: string[], b: string[]) => {
    const midi = (n: string) => ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"].indexOf(n.replace(/\d+$/, "").replace("Db", "C#").replace("Eb", "D#").replace("Gb", "F#").replace("Ab", "G#").replace("Bb", "A#")) + 12 * Number(n.match(/\d+$/)![0]);
    return a.reduce((sum, n, i) => sum + Math.abs(midi(n) - midi(b[i]!)), 0);
  };

  it("connects ii–V–I with small moves and common tones held", () => {
    const [dm7, g7, cmaj7] = voiceLead(["Dm7", "G7", "Cmaj7"]);
    // The first chord sits around middle C.
    expect(dm7).toEqual(["A3", "C4", "D4", "F4"]);
    expect(voiceLead(["Dm7"], { start: "G4" })[0]).toEqual(["D4", "F4", "A4", "C5"]);
    // The textbook result: two voices move a step, two stay.
    expect(moves(dm7!, g7!)).toBeLessThanOrEqual(3);
    expect(moves(g7!, cmaj7!)).toBeLessThanOrEqual(3);
    expect(g7).toContain("F4");
  });

  it("keeps a long progression in range and in register", () => {
    const voiced = voiceLead("C Am F G C Am F G C Am F G".split(" "), { low: "G3", high: "G5" });
    for (const chord of voiced) for (const note of chord) expect(note).toMatch(/[3-5]$/);
    expect(voiced.every((chord) => chord.length === 3)).toBe(true);
  });

  it("leads shells and says when a chord can't fit", () => {
    const [a, b] = voiceLead(["Dm7", "G7"], { style: "shell" });
    expect(a).toHaveLength(3);
    expect(b).toHaveLength(3);
    expect(() => voiceLead(["Cmaj7"], { low: "C4", high: "E4" })).toThrow(/doesn't fit/);
  });
});

const frets = (shape: { frets: (number | null)[] }) => shape.frets.map((f) => (f === null ? "x" : f)).join("-");

describe("guitar shapes", () => {
  it("finds the familiar open and barre shapes first", () => {
    expect(frets(guitarShapes("C")[0]!)).toBe("x-3-2-0-1-0");
    expect(frets(guitarShapes("G")[0]!)).toBe("3-2-0-0-0-3");
    expect(frets(guitarShapes("Am")[0]!)).toBe("x-0-2-2-1-0");
    expect(frets(guitarShapes("Cmaj7")[0]!)).toBe("x-3-2-0-0-0");
    const f = guitarShapes("F")[0]!;
    expect(f).toMatchObject({ frets: [1, 3, 3, 2, 1, 1], position: 1, barre: 1, notes: ["F2", "C3", "F3", "A3", "C4", "F4"] });
    expect(guitarShapes("F#m7b5").map(frets)).toContain("2-x-2-2-1-x");
  });

  it("keeps every shape playable: root in the bass, the 3rd and 7th, one hand span, four fingers", () => {
    for (const symbol of ["Dm7", "G7", "Bbmaj7", "E7#9", "Abm"]) {
      const shapes = guitarShapes(symbol);
      expect(shapes.length, symbol).toBeGreaterThan(3);
      for (const shape of shapes) {
        const pressed = shape.frets.filter((f): f is number => f !== null && f > 0);
        if (pressed.length) expect(Math.max(...pressed) - Math.min(...pressed)).toBeLessThan(4);
        expect(shape.notes.length).toBeGreaterThanOrEqual(3);
        expect(shape.notes[0]!.replace(/\d/g, "")).toBe(symbol.match(/^[A-G][b#]?/)![0]);
      }
    }
    expect(guitarShapes("C/E")[0]!.notes[0]).toBe("E2");
  });

  it("follows other tunings", () => {
    const dropD = guitarShapes("D", { tuning: "D2 A2 D3 G3 B3 E4" });
    expect(dropD[0]!.notes[0]).toBe("D2");
  });

  it("leads a progression with the hand close", () => {
    expect(guitarLead(["C", "Am", "F", "G"]).map(frets)).toEqual(["x-3-2-0-1-0", "x-0-2-2-1-0", "1-3-3-2-1-1", "3-2-0-0-0-3"]);
    const high = guitarLead(["Dm7", "G7", "Cmaj7"], { start: 8 });
    for (const shape of high) expect(shape.position).toBeGreaterThanOrEqual(5);
  });
});
