import { describe, expect, it } from "vitest";
import { NAMING_SYSTEMS, noteLabel, octaveName, parseKey } from "./note-names";

describe("parseKey", () => {
  it("reads major and minor keys", () => {
    expect(parseKey("G")).toMatchObject({ tonic: "G", minor: false });
    expect(parseKey("Eb")).toMatchObject({
      tonic: "Eb",
      minor: false,
      name: "Eb major",
    });
    expect(parseKey("Em")).toMatchObject({ tonic: "E", minor: true });
    expect(parseKey("C minor")).toMatchObject({ tonic: "C", minor: true });
    expect(parseKey("F# minor").name).toBe("F# minor");
    expect(parseKey("c").minor).toBe(true);
    expect(parseKey("B♭ major").tonic).toBe("Bb");
    expect(() => parseKey("H")).toThrow(RangeError);
    expect(() => parseKey("C lydian")).toThrow(RangeError);
  });
});

describe("noteLabel", () => {
  it("keeps the spelling in letters, with ♯ ♭ 𝄪 𝄫", () => {
    expect(noteLabel("F#4")).toBe("F♯4");
    expect(noteLabel("Bb3")).toBe("B♭3");
    expect(noteLabel("C##5")).toBe("C𝄪5");
    expect(noteLabel("Ebb")).toBe("E𝄫");
    expect(noteLabel("Eb")).toBe("E♭");
    expect(noteLabel("B#3")).toBe("B♯3");
  });

  it("spells MIDI numbers with sharps, or as the key spells them", () => {
    expect(noteLabel(61)).toBe("C♯4");
    expect(noteLabel(61, { key: "Ab" })).toBe("D♭4");
    expect(noteLabel(70, { key: "F" })).toBe("B♭4");
    expect(noteLabel(65, { key: "F#" })).toBe("E♯4");
    expect(noteLabel(61, { key: "d" })).toBe("C♯4"); // D minor's raised 7th, though the key has a flat
    expect(noteLabel(66, { key: "Bb" })).toBe("G♭4");
    expect(() => noteLabel(60.5)).toThrow(RangeError);
    expect(() => noteLabel("Q4")).toThrow(RangeError);
  });

  it("names German notes with H, B, -is and -es", () => {
    const g = (n: string) => noteLabel(n, { names: "german", octave: "none" });
    expect(["C", "D", "E", "F", "G", "A", "B"].map(g)).toEqual([
      "C",
      "D",
      "E",
      "F",
      "G",
      "A",
      "H",
    ]);
    expect(["Bb", "Eb", "Ab", "Db", "Gb", "Cb", "Fb"].map(g)).toEqual([
      "B",
      "Es",
      "As",
      "Des",
      "Ges",
      "Ces",
      "Fes",
    ]);
    expect(["C#", "F#", "B#", "E#", "A#"].map(g)).toEqual([
      "Cis",
      "Fis",
      "His",
      "Eis",
      "Ais",
    ]);
    expect(["Bbb", "Ebb", "Abb", "Dbb", "F##", "B##"].map(g)).toEqual([
      "Heses",
      "Eses",
      "Asas",
      "Deses",
      "Fisis",
      "Hisis",
    ]);
    expect(noteLabel("Bb3", { names: "german" })).toBe("B3");
  });

  it("names fixed do with Si, Ti or Ut", () => {
    expect(noteLabel("C#4", { names: "solfege" })).toBe("Do♯4");
    expect(noteLabel("B3", { names: "solfege" })).toBe("Si3");
    expect(noteLabel("Bb", { names: "solfege" })).toBe("Si♭");
    expect(noteLabel("B3", { names: "solfege-ti" })).toBe("Ti3");
    expect(noteLabel("C4", { names: "ut" })).toBe("Ut4");
    expect(noteLabel("G", { names: "ut" })).toBe("Sol");
    expect(noteLabel(62, { names: "solfege" })).toBe("Re4");
  });

  it("names movable do from the key, one syllable per pitch", () => {
    expect(noteLabel("D4", { names: "movable-do", key: "G" })).toBe("Sol");
    expect(noteLabel("G", { names: "movable-do", key: "G" })).toBe("Do");
    expect(noteLabel("G#4", { names: "movable-do", key: "G" })).toBe("Di");
    expect(noteLabel("Ab4", { names: "movable-do", key: "G" })).toBe("Di"); // spelling ignored
    expect(noteLabel(73, { names: "movable-do", key: "D" })).toBe("Ti");
    // Do-based minor: the minor key's 3rd, 6th and 7th are Me, Le, Te; the raised 7th is Ti.
    expect(
      ["A", "C", "E", "F", "G", "G#"].map((n) =>
        noteLabel(n, { names: "movable-do", key: "Am" }),
      ),
    ).toEqual(["Do", "Me", "Sol", "Le", "Te", "Ti"]);
    // La-based minor: the tonic is La, the relative major's tonic Do.
    expect(
      ["A", "B", "C", "E", "F#", "G#"].map((n) =>
        noteLabel(n, { names: "movable-do-la", key: "A minor" }),
      ),
    ).toEqual(["La", "Ti", "Do", "Mi", "Fi", "Si"]);
    expect(noteLabel("G", { names: "movable-do-la", key: "G" })).toBe("Do");
    // The octave only when asked for with "scientific".
    expect(
      noteLabel("D4", { names: "movable-do", key: "G", octave: "scientific" }),
    ).toBe("Sol4");
    expect(
      noteLabel("D4", { names: "movable-do", key: "G", octave: "helmholtz" }),
    ).toBe("Sol");
  });

  it("names chromatic do from the spelling", () => {
    const cd = (n: string | number, key: string) =>
      noteLabel(n, { names: "chromatic-do", key });
    expect(["C#", "D#", "F#", "G#", "A#"].map((n) => cd(n, "C"))).toEqual([
      "Di",
      "Ri",
      "Fi",
      "Si",
      "Li",
    ]);
    expect(["Db", "Eb", "Gb", "Ab", "Bb"].map((n) => cd(n, "C"))).toEqual([
      "Ra",
      "Me",
      "Se",
      "Le",
      "Te",
    ]);
    expect(cd("C#4", "G")).toBe("Fi");
    expect(cd("G#4", "G")).toBe("Di");
    expect(cd("E#", "C")).toBe("Mi♯");
    expect(cd(61, "C")).toBe("Di"); // MIDI numbers: sharps
    expect(cd(63, "c")).toBe("Me"); // … unless the key has the note
    expect(cd("Eb", "c")).toBe("Me");
    expect(cd("B", "c")).toBe("Ti");
  });

  it("names scale degrees and their names, against the key's major or natural minor scale", () => {
    const d = (n: string | number, key: string) =>
      noteLabel(n, { names: "degree", key });
    expect(d("G4", "G")).toBe("1");
    expect(d("F", "G")).toBe("♭7");
    expect(d("F#", "G")).toBe("7");
    expect(d("C#", "G")).toBe("♯4");
    expect(d("Eb", "c")).toBe("3");
    expect(d("E", "c")).toBe("♯3");
    expect(d("B", "c")).toBe("♯7");
    expect(d(66, "C")).toBe("♯4");
    const dn = (n: string, key: string) =>
      noteLabel(n, { names: "degree-name", key });
    expect(["C", "D", "E", "F", "G", "A", "B"].map((n) => dn(n, "C"))).toEqual([
      "tonic",
      "supertonic",
      "mediant",
      "subdominant",
      "dominant",
      "submediant",
      "leading tone",
    ]);
    expect(dn("Bb", "C")).toBe("subtonic");
    expect(dn("Bb", "c")).toBe("subtonic");
    expect(dn("B", "c")).toBe("leading tone");
    expect(dn("A", "c")).toBe("raised submediant");
    expect(dn("Ab", "C")).toBe("lowered submediant");
    expect(dn("F#", "C")).toBe("raised subdominant");
    expect(dn("Db", "C")).toBe("lowered supertonic");
    expect(
      noteLabel("G4", { names: "degree", key: "C", octave: "scientific" }),
    ).toBe("5"); // never an octave
  });

  it("numbers pitch classes with C = 0, t and e", () => {
    const i = (n: string | number) => noteLabel(n, { names: "integer" });
    expect(["C", "C#", "Db", "E", "Bb", "A#", "B", "B#"].map(i)).toEqual([
      "0",
      "1",
      "1",
      "4",
      "t",
      "t",
      "e",
      "0",
    ]);
    expect(i(71)).toBe("e");
    expect(noteLabel("C4", { names: "integer", key: "G" })).toBe("0");
  });

  it("writes Helmholtz octaves for letters and German", () => {
    const h = (n: string) => noteLabel(n, { octave: "helmholtz" });
    expect(["C0", "C1", "C2", "C3", "C4", "C5", "C6", "C7"].map(h)).toEqual([
      "C,,",
      "C,",
      "C",
      "c",
      "c′",
      "c″",
      "c‴",
      "c⁗",
    ]);
    expect(h("F#4")).toBe("f♯′");
    expect(h("Bb2")).toBe("B♭");
    expect(noteLabel("Bb3", { names: "german", octave: "helmholtz" })).toBe(
      "b",
    );
    expect(noteLabel("B4", { names: "german", octave: "helmholtz" })).toBe(
      "h′",
    );
    expect(noteLabel("C#5", { names: "german", octave: "helmholtz" })).toBe(
      "cis″",
    );
    expect(noteLabel("Eb2", { names: "german", octave: "helmholtz" })).toBe(
      "Es",
    );
    // Syllables take the scientific number instead.
    expect(noteLabel("C4", { names: "solfege", octave: "helmholtz" })).toBe(
      "Do4",
    );
    expect(noteLabel(60, { octave: "helmholtz", middleC: 3 })).toBe("c′"); // middleC only moves the number
  });

  it("moves scientific numbers with middleC", () => {
    expect(noteLabel("C4", { middleC: 3 })).toBe("C3");
    expect(noteLabel("C4", { middleC: 5 })).toBe("C5");
    expect(noteLabel(60, { middleC: 3 })).toBe("C3");
    expect(noteLabel("A4", { names: "solfege", middleC: 3 })).toBe("La3");
    expect(noteLabel("A4", { names: "german", middleC: 5 })).toBe("A5");
    expect(() => noteLabel("C4", { middleC: 6 as 5 })).toThrow(RangeError);
  });

  it("adds the octave only when the note has one, and drops it with none", () => {
    expect(noteLabel("C")).toBe("C");
    expect(noteLabel("C", { octave: "scientific" })).toBe("C");
    expect(noteLabel("C4", { octave: "none" })).toBe("C");
    expect(noteLabel(60, { octave: "none", names: "german" })).toBe("C");
  });

  it("lists every system with a label, and every example matches the output", () => {
    expect(NAMING_SYSTEMS.map((s) => s.id)).toEqual([
      "letter",
      "german",
      "solfege",
      "solfege-ti",
      "ut",
      "movable-do",
      "movable-do-la",
      "chromatic-do",
      "degree",
      "degree-name",
      "integer",
    ]);
    expect(NAMING_SYSTEMS.every((s) => s.label && s.example)).toBe(true);
    const n = (
      note: string,
      names: (typeof NAMING_SYSTEMS)[number]["id"],
      key?: string,
    ) => noteLabel(note, { names, key });
    expect(
      ["C", "D", "E", "F#", "Bb"].map((x) => n(x, "letter")).join(" "),
    ).toBe(NAMING_SYSTEMS[0]!.example);
    expect(
      ["C", "D", "E", "F#", "Bb", "B"].map((x) => n(x, "german")).join(" "),
    ).toBe(NAMING_SYSTEMS[1]!.example);
    expect(
      ["C", "D", "E", "F#", "B"].map((x) => n(x, "solfege")).join(" "),
    ).toBe(NAMING_SYSTEMS[2]!.example);
    expect(
      ["C", "D", "E", "F#", "B"].map((x) => n(x, "solfege-ti")).join(" "),
    ).toBe(NAMING_SYSTEMS[3]!.example);
    expect(
      ["C", "D", "E", "F", "G", "A", "B"].map((x) => n(x, "ut")).join(" "),
    ).toBe(NAMING_SYSTEMS[4]!.example);
    expect(
      `In G: G = ${n("G", "movable-do", "G")}, D = ${n("D", "movable-do", "G")}`,
    ).toBe(NAMING_SYSTEMS[5]!.example);
    expect(
      `In A minor: A = ${n("A", "movable-do-la", "Am")}, C = ${n("C", "movable-do-la", "Am")}`,
    ).toBe(NAMING_SYSTEMS[6]!.example);
    expect(
      `In C: C♯ = ${n("C#", "chromatic-do")}, D♭ = ${n("Db", "chromatic-do")}`,
    ).toBe(NAMING_SYSTEMS[7]!.example);
    expect(
      `In G: G = ${n("G", "degree", "G")}, F = ${n("F", "degree", "G")}`,
    ).toBe(NAMING_SYSTEMS[8]!.example);
    expect(
      `In C: G = ${n("G", "degree-name")}, B = ${n("B", "degree-name")}`,
    ).toBe(NAMING_SYSTEMS[9]!.example);
    expect(
      `C = ${n("C", "integer")}, B♭ = ${n("Bb", "integer")}, B = ${n("B", "integer")}`,
    ).toBe(NAMING_SYSTEMS[10]!.example);
  });

  it("refuses unknown systems", () => {
    expect(() => noteLabel("C", { names: "klingon" as "letter" })).toThrow(
      RangeError,
    );
  });
});

describe("octaveName", () => {
  it("names octaves 0–8, middle C one-line", () => {
    expect(
      ["C0", "A1", "E2", "G3", "C4", "D5", "C6", "B7", "C8"].map(octaveName),
    ).toEqual([
      "subcontra",
      "contra",
      "great",
      "small",
      "one-line",
      "two-line",
      "three-line",
      "four-line",
      "five-line",
    ]);
    expect(octaveName(60)).toBe("one-line");
    expect(octaveName("B#3")).toBe("small"); // the written octave
    expect(() => octaveName("C")).toThrow(RangeError);
    expect(() => octaveName("C9")).toThrow(RangeError);
  });
});
