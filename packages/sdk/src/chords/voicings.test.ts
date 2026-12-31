import { Note } from "tonal";
import { describe, expect, it } from "vitest";
import { chordTones } from "./chord-tones";
import { grip, GUITAR_SCALE, UKULELE_SCALE } from "./fretting";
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

const write = (shape: { frets: (number | null)[] }) =>
  shape.frets.map((f) => (f === null ? "x" : f.toString(36))).join("");
const UKULELE = ["G4", "C4", "E4", "A4"];

describe("the shapes players know", () => {
  // What chord charts print first. These are the shapes a learner must see.
  const USUAL: Record<string, string> = {
    ...{ C: "x32010", Db: "x46664", D: "xx0232", Eb: "x68886", E: "022100" },
    ...{ F: "133211", "F#": "244322", G: "320003", Ab: "466544" },
    ...{ A: "x02220", Bb: "x13331", B: "x24442" },
    ...{ Cm: "x35543", "C#m": "x46654", Dm: "xx0231", Em: "022000" },
    ...{ Fm: "133111", "F#m": "244222", Gm: "355333", "G#m": "466444" },
    ...{ Am: "x02210", Bbm: "x13321", Bm: "x24432" },
    ...{ C7: "x32310", D7: "xx0212", E7: "020100", F7: "131211" },
    ...{ G7: "320001", A7: "x02020", Bb7: "x13131", B7: "x21202" },
    ...{ Cmaj7: "x32000", Dmaj7: "xx0222", Fmaj7: "xx3210", Gmaj7: "320002" },
    ...{ Amaj7: "x02120", Dm7: "xx0211", Em7: "020000", Gm7: "353333" },
    ...{ Am7: "x02010", Cm7: "x35343", Bm7b5: "x2323x", Cadd9: "x32030" },
    ...{ Dsus4: "xx0233", Asus2: "x02200", Esus4: "022200", C9: "x32333" },
    ...{ "C/E": "032010", "D/F#": "200232", "G/B": "x20003", E5: "022xxx" },
  };
  it.each(Object.entries(USUAL))("%s starts with %s", (symbol, shape) => {
    expect(write(guitar(symbol)[0]!)).toBe(shape);
  });

  it("gives the usual ukulele shapes", () => {
    for (const [symbol, shape] of Object.entries({
      ...{ C: "0003", F: "2010", G: "0232", Am: "2000", D: "2220", A: "2100" },
      ...{ Dm: "2210", G7: "0212", C7: "0001", Bb: "3211", Em: "0432" },
    }))
      expect(
        write(guitar(symbol, { tuning: UKULELE, rootInBass: false })[0]!),
      ).toBe(shape);
  });

  it("knows another spelling of a chord, and strings tuned down alike", () => {
    expect(guitar("Cmin7").map(write)).toEqual(guitar("Cm7").map(write));
    expect(guitar("A#")[0]!.frets).toEqual(guitar("Bb")[0]!.frets);
    const down = ["Eb2", "Ab2", "Db3", "Gb3", "Bb3", "Eb4"];
    const [shape] = guitar("Eb", { tuning: down });
    expect(write(shape!)).toBe("022100");
    expect(shape!.notes).toEqual(["Eb2", "Bb2", "Eb3", "G3", "Bb3", "Eb4"]);
  });

  it("says which finger goes where", () => {
    expect(guitar("C")[0]!.fingers).toEqual([null, 3, 2, 0, 1, 0]);
    expect(guitar("F")[0]!.fingers).toEqual([1, 3, 4, 2, 1, 1]);
  });

  it("stays inside the frets asked for", () => {
    for (const shape of guitar("Bm", { maxFret: 4 }))
      expect(Math.max(...shape.frets.map((f) => f ?? 0))).toBeLessThanOrEqual(
        4,
      );
  });
});

describe("every shape is a chord a hand can hold", () => {
  const ROOTS = "C C# D Eb E F F# G Ab A Bb B".split(" ");
  const TYPES =
    " m 7 maj7 m7 m7b5 dim dim7 aug sus2 sus4 6 m6 9 m9 maj9 add9 11 13 7b9 7#9 5".split(
      " ",
    );
  const TUNINGS: Record<string, string[]> = {
    guitar: ["E2", "A2", "D3", "G3", "B3", "E4"],
    "drop D": ["D2", "A2", "D3", "G3", "B3", "E4"],
    DADGAD: ["D2", "A2", "D3", "G3", "A3", "D4"],
    banjo: ["D3", "G3", "B3", "D4"],
    ukulele: UKULELE,
    mandolin: ["G3", "D4", "A4", "E5"],
  };
  it.each(Object.entries(TUNINGS))("%s", (name, tuning) => {
    const rootInBass = tuning.length > 4;
    const wrong: string[] = [];
    for (const root of ROOTS)
      for (const type of TYPES) {
        const symbol = root + type;
        const shapes = guitar(symbol, { tuning, rootInBass, limit: 30 });
        if (!shapes.length && rootInBass) wrong.push(`${symbol}: no shape`);
        const chord = chordTones(symbol)!;
        for (const shape of shapes) {
          const pcs = shape.notes.map((n) => Note.chroma(n));
          const about = `${symbol} ${write(shape)}`;
          if (!grip(shape.frets, rootInBass ? GUITAR_SCALE : UKULELE_SCALE))
            wrong.push(`${about}: no hand holds it`);
          if (pcs.some((pc) => !chord.tones.includes(pc)))
            wrong.push(`${about}: a wrong note`);
          const needed = tuning.length > 4 ? chord.needed : chord.fourStrings;
          if (needed.some((pc) => !pcs.includes(pc)))
            wrong.push(`${about}: a missing note`);
          if (rootInBass && pcs[0] !== chord.root)
            wrong.push(`${about}: another bass`);
          if (name === "guitar" && new Set(shape.notes).size < pcs.length)
            wrong.push(`${about}: two strings in unison`);
        }
      }
    expect(wrong).toEqual([]);
  });

  it("no longer offers the shapes that started this", () => {
    for (const [symbol, shape] of [
      ["F", "103211"],
      ["F#m", "204222"],
      ["Bm", "x20402"],
      ["B", "x21402"],
      ["Eb", "x65046"],
      ["Am", "502550"],
      ["D7", "x50532"],
      ["G7", "xxx001"],
    ] as const)
      expect(guitar(symbol, { limit: 99 }).map(write)).not.toContain(shape);
  });

  it.each([
    ["C G Am F", "x32010 320003 x02210 133211"],
    ["G D Em C", "320003 xx0232 022000 x32010"],
    ["A D E", "x02220 xx0232 022100"],
    ["Dm7 G7 Cmaj7", "xx0211 320001 x32000"],
    ["Fm7 Bb7 Ebmaj7 Abmaj7", "131111 x13131 x65333 465544"],
  ])("keeps the hand in one place through %s", (chords, shapes) => {
    expect(
      voiceLead(chords.split(" "), { instrument: "guitar" })
        .map(write)
        .join(" "),
    ).toBe(shapes);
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
  it("plays a slash chord in close position from its bass", () => {
    expect(keyboard("C/E")).toEqual(["E4", "G4", "C5"]);
    expect(keyboard("C/G")).toEqual(["G4", "C5", "E5"]);
    expect(keyboard("Cmaj7/G")).toEqual(["G4", "B4", "C5", "E5"]);
    expect(keyboard("Eb7/Db")).toEqual(["Db4", "Eb4", "G4", "Bb4"]);
    // A bass outside the chord goes under its root position.
    expect(keyboard("C/D")).toEqual(["D4", "C5", "E5", "G5"]);
  });
  it("uses the chord's own sharps and flats", () => {
    expect(keyboard("A")).toEqual(["A4", "C#5", "E5"]);
    expect(keyboard("Bb")).toEqual(["Bb4", "D5", "F5"]);
    expect(keyboard("D/F#")).toEqual(["F#4", "A4", "D5"]);
    expect(guitar("E")[0]!.notes).toContain("G#3");
  });
});

it("voiceLead gives nothing for an empty progression", () => {
  expect(voiceLead([], {})).toEqual([]);
  expect(voiceLead([], { instrument: "guitar" })).toEqual([]);
});
