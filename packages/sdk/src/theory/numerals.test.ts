import { describe, expect, it } from "vitest";
import { Note } from "tonal";
import { analyze, numeral, numerals } from "./numerals";

const notes = (symbol: string, key: string) => numeral(symbol, key).notes;

describe("numeral: diatonic chords", () => {
  it("reads case and quality markers in C major", () => {
    expect(notes("I", "C")).toEqual(["C", "E", "G"]);
    expect(notes("ii", "C")).toEqual(["D", "F", "A"]);
    expect(notes("iii", "C")).toEqual(["E", "G", "B"]);
    expect(notes("IV", "C")).toEqual(["F", "A", "C"]);
    expect(notes("V", "C")).toEqual(["G", "B", "D"]);
    expect(notes("vi", "C")).toEqual(["A", "C", "E"]);
    expect(notes("viio", "C")).toEqual(["B", "D", "F"]);
    expect(notes("vii°", "C")).toEqual(["B", "D", "F"]);
    expect(notes("V+", "C")).toEqual(["G", "B", "D#"]);
    expect(numeral("vii°", "C")).toMatchObject({
      quality: "dim",
      chord: "Bdim",
      kind: "diatonic",
      symbol: "vii°",
    });
    expect(numeral("V+", "C")).toMatchObject({ quality: "aug", chord: "Gaug" });
  });

  it("gives V+7 its minor seventh in major and minor (bug hunt, 30 December)", () => {
    const chord = { quality: "7#5", chord: "G7#5" };
    expect(numeral("V+7", "C")).toMatchObject(chord);
    expect(numeral("V+7", "c")).toMatchObject(chord);
    expect(notes("V+7", "C")).toEqual(["G", "B", "D#", "F"]);
    expect(notes("V+7", "F")).toEqual(["C", "E", "G#", "Bb"]);
    expect(notes("V+7", "Eb")).toEqual(["Bb", "D", "F#", "Ab"]);
    expect(notes("V+7", "E")).toEqual(["B", "D#", "F##", "A"]);
    expect(notes("V+7/V", "C")).toEqual(["D", "F#", "A#", "C"]);
    // The mediant's seventh is the major one, and a written M7 stays.
    expect(notes("III+M7", "c")).toEqual(["Eb", "G", "B", "D"]);
    expect(notes("V+M7", "C")).toEqual(["G", "B", "D#", "F#"]);
  });

  it("uses natural minor, with the raised leading tone for V and vii° (harmonic minor)", () => {
    expect(notes("i", "c")).toEqual(["C", "Eb", "G"]);
    expect(notes("ii°", "c")).toEqual(["D", "F", "Ab"]);
    expect(notes("III", "c")).toEqual(["Eb", "G", "Bb"]);
    expect(notes("iv", "c")).toEqual(["F", "Ab", "C"]);
    expect(notes("v", "c")).toEqual(["G", "Bb", "D"]);
    expect(notes("V", "c")).toEqual(["G", "B", "D"]);
    expect(notes("VI", "c")).toEqual(["Ab", "C", "Eb"]);
    expect(notes("VII", "c")).toEqual(["Bb", "D", "F"]);
    expect(notes("viio", "c")).toEqual(["B", "D", "F"]);
    expect(notes("III+", "c")).toEqual(["Eb", "G", "B"]);
    expect(numeral("V", "c").kind).toBe("diatonic");
  });

  it("reads keys as C, c, Cm or C minor", () => {
    expect(numeral("i", "c").key).toBe("C minor");
    expect(numeral("i", "Cm").key).toBe("C minor");
    expect(numeral("i", "C minor").key).toBe("C minor");
    expect(numeral("I", "C").key).toBe("C major");
    expect(numeral("I", "Eb major").notes).toEqual(["Eb", "G", "Bb"]);
    expect(notes("V7", "f# minor")).toEqual(["C#", "E#", "G#", "B"]);
  });

  it("inverts triads: 6 and 64 (also 63 and 6/4)", () => {
    expect(numeral("I6", "C")).toMatchObject({
      notes: ["E", "G", "C"],
      bass: "E",
      inversion: 1,
      figure: "6",
      chord: "C/E",
      pitches: ["E3", "G3", "C4"],
    });
    expect(numeral("I64", "C")).toMatchObject({
      notes: ["G", "C", "E"],
      inversion: 2,
      figure: "64",
      chord: "C/G",
    });
    expect(numeral("I6/4", "C").symbol).toBe("I64");
    expect(numeral("I63", "C").figure).toBe("6");
    expect(numeral("I53", "C").figure).toBe("");
    expect(numeral("i6", "c").notes).toEqual(["Eb", "G", "C"]);
  });

  it("builds sevenths in every inversion", () => {
    expect(numeral("V7", "C")).toMatchObject({
      notes: ["G", "B", "D", "F"],
      quality: "7",
      chord: "G7",
      inversion: 0,
      figure: "7",
    });
    expect(numeral("V65", "C")).toMatchObject({
      notes: ["B", "D", "F", "G"],
      chord: "G7/B",
      inversion: 1,
      figure: "65",
      bass: "B",
      root: "G",
    });
    expect(numeral("V43", "C")).toMatchObject({
      notes: ["D", "F", "G", "B"],
      inversion: 2,
      figure: "43",
    });
    expect(numeral("V42", "C")).toMatchObject({
      notes: ["F", "G", "B", "D"],
      inversion: 3,
      figure: "42",
    });
    expect(numeral("V2", "C").figure).toBe("42");
    expect(numeral("V6/5", "C").symbol).toBe("V65");
    expect(numeral("V4/2", "C").symbol).toBe("V42");
  });

  it("takes the key's own seventh unless a marker says otherwise", () => {
    expect(numeral("I7", "C").quality).toBe("maj7");
    expect(numeral("IM7", "C")).toMatchObject({
      quality: "maj7",
      chord: "Cmaj7",
      symbol: "IM7",
    });
    expect(numeral("Imaj7", "C").symbol).toBe("IM7");
    expect(numeral("ii7", "C").quality).toBe("m7");
    expect(numeral("IV7", "C").quality).toBe("maj7");
    expect(numeral("viiø7", "C")).toMatchObject({
      notes: ["B", "D", "F", "A"],
      quality: "m7b5",
      kind: "diatonic",
    });
    expect(numeral("vii7", "C").notes).toEqual(["B", "D", "F#", "A"]); // lowercase without ° is a minor triad
    expect(numeral("viio7", "C")).toMatchObject({
      notes: ["B", "D", "F", "Ab"],
      quality: "dim7",
      kind: "borrowed",
    });
    // Minor: natural minor's sevenths, V7 dominant and vii°7 fully diminished.
    expect(numeral("i7", "c").quality).toBe("m7");
    expect(numeral("iM7", "c")).toMatchObject({
      quality: "mMaj7",
      notes: ["C", "Eb", "G", "B"],
    });
    expect(numeral("iiø7", "c")).toMatchObject({
      notes: ["D", "F", "Ab", "C"],
      quality: "m7b5",
    });
    expect(numeral("III7", "c").quality).toBe("maj7");
    expect(numeral("iv7", "c").quality).toBe("m7");
    expect(numeral("v7", "c").quality).toBe("m7");
    expect(numeral("V7", "c")).toMatchObject({
      notes: ["G", "B", "D", "F"],
      quality: "7",
    });
    expect(numeral("VI7", "c").quality).toBe("maj7");
    expect(numeral("VII7", "c").quality).toBe("7");
    expect(numeral("vii7", "c").quality).toBe("m7"); // B D F# A: lowercase means a minor triad
    expect(numeral("viio7", "c")).toMatchObject({
      notes: ["B", "D", "F", "Ab"],
      quality: "dim7",
      kind: "diatonic",
      symbol: "vii°7",
    });
    expect(numeral("vii°7", "c").notes).toEqual(["B", "D", "F", "Ab"]);
    expect(numeral("viiø7", "c")).toMatchObject({
      notes: ["B", "D", "F", "A"],
      kind: "borrowed",
    });
    expect(numeral("iiø42", "c")).toMatchObject({
      notes: ["C", "D", "F", "Ab"],
      bass: "C",
      inversion: 3,
      chord: "Dm7b5/C",
    });
  });
});

describe("numeral: chromatic chords", () => {
  it("reads accidental prefixes as borrowed chords, measured from the major scale", () => {
    expect(numeral("bVII", "C")).toMatchObject({
      notes: ["Bb", "D", "F"],
      kind: "borrowed",
      symbol: "♭VII",
      root: "Bb",
    });
    expect(numeral("♭VI", "C").notes).toEqual(["Ab", "C", "Eb"]);
    expect(numeral("bIII", "C").notes).toEqual(["Eb", "G", "Bb"]);
    expect(numeral("bVII7", "C")).toMatchObject({
      quality: "7",
      notes: ["Bb", "D", "F", "Ab"],
    });
    expect(numeral("#ivo7", "C")).toMatchObject({
      notes: ["F#", "A", "C", "Eb"],
      quality: "dim7",
      symbol: "♯iv°7",
    });
    expect(numeral("#ivo7", "c").notes).toEqual(["F#", "A", "C", "Eb"]);
    expect(numeral("bVII", "c").notes).toEqual(["Bb", "D", "F"]);
  });

  it("marks mode mixture as borrowed", () => {
    expect(numeral("iv", "C")).toMatchObject({
      notes: ["F", "Ab", "C"],
      kind: "borrowed",
    });
    expect(numeral("iv7", "C").quality).toBe("m7");
    expect(numeral("IV", "c")).toMatchObject({
      notes: ["F", "A", "C"],
      kind: "borrowed",
    });
    expect(numeral("IV7", "c").quality).toBe("7");
    expect(numeral("I", "c")).toMatchObject({
      notes: ["C", "E", "G"],
      kind: "borrowed",
    });
  });

  it("tonicizes with secondary chords; the target's case picks major or minor", () => {
    expect(numeral("V/V", "C")).toMatchObject({
      notes: ["D", "F#", "A"],
      kind: "secondary",
      root: "D",
      key: "C major",
    });
    expect(numeral("V7/ii", "C")).toMatchObject({
      notes: ["A", "C#", "E", "G"],
      quality: "7",
    });
    expect(numeral("V65/V", "C")).toMatchObject({
      root: "D",
      bass: "F#",
      notes: ["F#", "A", "C", "D"],
      pitches: ["F#3", "A3", "C4", "D4"],
      chord: "D7/F#",
      inversion: 1,
    });
    expect(numeral("V6/5/V", "C").symbol).toBe("V65/V");
    expect(numeral("viio7/V", "C")).toMatchObject({
      notes: ["F#", "A", "C", "Eb"],
      symbol: "vii°7/V",
      quality: "dim7",
    });
    expect(numeral("viiø7/V", "C")).toMatchObject({
      notes: ["F#", "A", "C", "E"],
      quality: "m7b5",
    });
    expect(numeral("viio7/ii", "C").notes).toEqual(["C#", "E", "G", "Bb"]);
    expect(numeral("IV/IV", "C").notes).toEqual(["Bb", "D", "F"]);
    expect(numeral("IV7/IV", "C").quality).toBe("7");
    expect(numeral("V/iv", "c").notes).toEqual(["C", "E", "G"]);
    expect(numeral("V7/III", "c").notes).toEqual(["Bb", "D", "F", "Ab"]);
    expect(numeral("V/VI", "c").notes).toEqual(["Eb", "G", "Bb"]);
    expect(numeral("V7/V", "c").notes).toEqual(["D", "F#", "A", "C"]);
    expect(numeral("V/bVI", "C").notes).toEqual(["Eb", "G", "Bb"]);
    expect(numeral("V7/V/V", "C").notes).toEqual(["A", "C#", "E", "G"]);
  });

  it("spells the Neapolitan as a major triad on ♭2", () => {
    expect(numeral("N", "C")).toMatchObject({
      notes: ["Db", "F", "Ab"],
      kind: "neapolitan",
      chord: "Db",
      inversion: 0,
    });
    expect(numeral("N6", "C")).toMatchObject({
      notes: ["F", "Ab", "Db"],
      bass: "F",
      inversion: 1,
      figure: "6",
      chord: "Db/F",
      pitches: ["F3", "Ab3", "Db4"],
    });
    expect(numeral("N6", "c").notes).toEqual(["F", "Ab", "Db"]);
    expect(numeral("N6", "a").notes).toEqual(["D", "F", "Bb"]);
  });

  it("spells augmented sixths with ♭6 in the bass", () => {
    expect(numeral("It6", "C")).toMatchObject({
      notes: ["Ab", "C", "F#"],
      quality: "It+6",
      chord: "It+6",
      kind: "augmented-sixth",
      bass: "Ab",
      symbol: "It6",
    });
    expect(numeral("It+6", "C").symbol).toBe("It6");
    expect(numeral("Fr43", "C").notes).toEqual(["Ab", "C", "D", "F#"]);
    expect(numeral("Fr6", "C").symbol).toBe("Fr43");
    expect(numeral("Fr+6", "C").quality).toBe("Fr+6");
    expect(numeral("Ger65", "C").notes).toEqual(["Ab", "C", "Eb", "F#"]);
    for (const s of ["Gr6", "Ger+6", "Gr+6"])
      expect(numeral(s, "C").symbol).toBe("Ger65");
    expect(numeral("Ger65", "a")).toMatchObject({
      notes: ["F", "A", "C", "D#"],
      pitches: ["F3", "A3", "C4", "D#4"],
      figure: "65",
    });
    expect(numeral("Sw6", "C").notes).toEqual(["Ab", "C", "D#", "F#"]);
    expect(numeral("Sw43", "C").quality).toBe("Sw+6");
    expect(numeral("Swiss", "C").symbol).toBe("Sw43");
    expect(numeral("It6", "c").notes).toEqual(["Ab", "C", "F#"]);
  });

  it("puts pitches upward from the bass, in the octave asked for", () => {
    expect(numeral("V7", "C", { octave: 2 }).pitches).toEqual([
      "G2",
      "B2",
      "D3",
      "F3",
    ]);
    expect(numeral("vii°6", "Db", { octave: 4 }).pitches).toEqual([
      "Eb4",
      "Gb4",
      "C5",
    ]);
    const p = numeral("V65", "C#").pitches.map((n) => Note.midi(n)!);
    expect(p.every((m, i) => i === 0 || m > p[i - 1]!)).toBe(true);
  });

  it("throws a helpful RangeError for symbols it can't read", () => {
    expect(() => numeral("Q7", "C")).toThrow(RangeError);
    expect(() => numeral("V9", "C")).toThrow(/figure/);
    expect(() => numeral("V/Q", "C")).toThrow(/tonicize/);
    expect(() => numeral("viiø6", "C")).toThrow(/seventh/);
    expect(() => numeral("V", "H")).toThrow(/key/);
  });
});

describe("analyze", () => {
  it("names chords from spelled notes", () => {
    expect(analyze(["F#3", "A3", "C4", "D4"], "C")).toEqual({
      numeral: "V65/V",
      chord: "D7/F#",
      inversion: 1,
      kind: "secondary",
    });
    expect(analyze(["F3", "Ab3", "Db4"], "C")).toMatchObject({
      numeral: "N6",
      kind: "neapolitan",
    });
    expect(analyze(["G", "B", "D", "F"], "c")?.numeral).toBe("V7");
    expect(analyze(["B3", "D4", "F4", "Ab4"], "c")?.numeral).toBe("vii°7");
    expect(analyze(["B3", "D4", "F4", "Ab4"], "C")).toMatchObject({
      numeral: "vii°7",
      kind: "borrowed",
    });
    expect(analyze(["C3", "E3", "G3", "C4", "E4"], "C")?.numeral).toBe("I"); // doubled notes are fine
    expect(analyze(["E4", "C3", "G3"], "C")?.numeral).toBe("I"); // with octaves, the lowest note is the bass
    expect(analyze(["C", "D", "E"], "C")).toBeNull();
    expect(analyze([], "C")).toBeNull();
  });

  it("tells an augmented sixth from a dominant seventh by spelling", () => {
    expect(analyze(["Ab3", "C4", "Eb4", "F#4"], "C")).toMatchObject({
      numeral: "Ger65",
      chord: "Ger+6",
      kind: "augmented-sixth",
    });
    expect(analyze(["F", "A", "C", "D#"], "a")?.numeral).toBe("Ger65");
    expect(analyze(["Ab", "C", "F#"], "C")?.numeral).toBe("It6");
    expect(analyze(["Ab", "C", "D", "F#"], "C")?.numeral).toBe("Fr43");
    expect(analyze(["Ab", "C", "D#", "F#"], "C")?.numeral).toBe("Sw43");
    expect(analyze(["Ab", "C", "Eb", "Gb"], "C")).toBeNull(); // A♭7 isn't in C's list
  });

  it("compares pitch classes for MIDI numbers, the lowest as the bass", () => {
    expect(analyze([66, 69, 72, 74], "C")?.numeral).toBe("V65/V");
    expect(analyze([67, 59, 62, 65], "C")?.numeral).toBe("V65");
    expect(analyze([53, 56, 61], "C")?.numeral).toBe("N6");
    expect(analyze([56, 60, 63, 66], "C")?.numeral).toBe("Ger65");
    expect(analyze([55, 59, 62, 65], "c")?.numeral).toBe("V7");
  });

  it("round-trips every listed numeral in several keys", () => {
    for (const key of ["C", "c", "G", "Eb", "f#", "Bb minor", "A", "Db"]) {
      const list = numerals(key);
      expect(new Set(list).size).toBe(list.length);
      for (const symbol of list) {
        const n = numeral(symbol, key);
        expect(analyze(n.pitches, key)?.numeral, `${symbol} in ${key}`).toBe(
          symbol,
        );
        expect(analyze(n.notes, key)?.numeral, `${symbol} in ${key}`).toBe(
          symbol,
        );
        expect(n.symbol).toBe(symbol);
      }
    }
  });
});

describe("analyze: harmonic minor's own chords", () => {
  it("names III+, iM7 and III+M7, which the raised 7th makes", () => {
    expect(analyze(["C4", "E4", "G#4"], "a")).toMatchObject({
      numeral: "III+",
      kind: "diatonic",
    });
    expect(analyze(["E4", "G#4", "C5"], "a")?.numeral).toBe("III+6");
    expect(analyze(["A3", "C4", "E4", "G#4"], "a")?.numeral).toBe("iM7");
    expect(analyze(["Eb4", "G4", "B4", "D5"], "c")?.numeral).toBe("III+M7");
    // Not a chord of the major key on the same tonic, nor of natural minor's neighbours.
    expect(analyze(["C4", "E4", "G#4"], "A")).toBeNull();
    expect(analyze(["C4", "E4", "G#4"], "C")).toBeNull();
  });
});

describe("numerals", () => {
  it("lists diatonic first, then secondary, borrowed, Neapolitan and augmented sixths", () => {
    const list = numerals("C");
    expect(list.slice(0, 3)).toEqual(["I", "I6", "I64"]);
    expect(list).toContain("V65/V");
    expect(list).toContain("vii°7/V");
    expect(list).toContain("♭VII");
    expect(list.slice(-6)).toEqual(["N", "N6", "It6", "Fr43", "Ger65", "Sw43"]);
    expect(list).not.toContain("V/IV"); // C E G is I
    expect(numerals("c")).not.toContain("V/III"); // B♭ D F is VII
    expect(numerals("c")).toContain("VII");
  });

  it("filters by sevenths, inversions and kinds", () => {
    expect(
      numerals("C", {
        kinds: ["diatonic"],
        sevenths: false,
        inversions: false,
      }),
    ).toEqual(["I", "ii", "iii", "IV", "V", "vi", "vii°"]);
    expect(
      numerals("c", {
        kinds: ["diatonic"],
        sevenths: false,
        inversions: false,
      }),
    ).toEqual(["i", "ii°", "III", "iv", "v", "V", "VI", "VII", "vii°", "III+"]);
    expect(numerals("C", { kinds: ["augmented-sixth", "neapolitan"] })).toEqual(
      ["N", "N6", "It6", "Fr43", "Ger65", "Sw43"],
    );
    expect(
      numerals("C", { sevenths: false }).some(
        (s) => /7|65|43|42/.test(s) && !/Fr43|Ger65|Sw43/.test(s),
      ),
    ).toBe(false);
    expect(
      numerals("C", { kinds: ["secondary"] }).every((s) => s.includes("/")),
    ).toBe(true);
  });
});
