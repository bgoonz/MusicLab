import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cutScript, runScript } from "./cut-script";
import { fullTheory } from "../packages/sdk/src/theory/theory-full";

/**
 * What the Theory Calculator says, checked against answers worked out here from first principles: a note is a
 * letter and a sign, an interval is a number of letters and a number of half steps. Nothing below uses tonal or
 * the SDK to work out what is expected. The audit behind it: docs/investigations/theory-calculator-audit.md.
 */
const source = readFileSync(
  new URL("./theory-calculator.html", import.meta.url),
  "utf8",
);
const part = (from: string, to: string) =>
  source.slice(
    source.indexOf(`// ---- ${from}`),
    source.indexOf(`// ---- ${to}`),
  );

interface Given {
  midi: number;
  name?: string;
}
interface TheKey {
  tonic: string;
  minor: boolean;
}
interface Answer {
  kind: string;
  title: string;
  symbol: string;
  sub: string;
  rows: [string, string][];
  names: string[];
  notes: string[];
  chord: { root: string; id: string } | null;
  keys: { key: TheKey; numeral?: string }[] | null;
  inKey: { numeral?: string; text: string } | null;
  triads?: { root: string; id: string; numeral: string }[];
}
const flats = (text: string) =>
  text
    .replace(/##/g, "𝄪")
    .replace(/([A-G])bb/g, "$1𝄫")
    .replace(/#/g, "♯")
    .replace(/([A-G])b/g, "$1♭");
const say = (note: string) => flats(note.replace(/-?\d+$/, ""));
const theory = new Function(
  "lab",
  "say",
  `${part("theory ---", "end of theory")}
   return { explain, findChord, findScale, findInterval, findNumeral, CHORDS, SCALES, KEYS, keyText, ownChords };`,
)({ theory: fullTheory() }, say) as {
  explain(notes: Given[], key: TheKey | null): Answer;
  findChord(root: string, id: string, lowest?: number): Answer;
  findScale(root: string, id: string): Answer;
  findInterval(from: string, name: string, down?: boolean): Answer;
  findNumeral(symbol: string, key: TheKey): Answer;
  CHORDS: { id: string; words: string; tones: string[] }[];
  SCALES: { id: string; words: string; tones: string[] }[];
  KEYS: TheKey[];
  keyText(key: TheKey): string;
  ownChords(key: TheKey): string;
};

// ---------- first principles ----------
const LETTERS = "CDEFGAB";
const NATURAL = [0, 2, 4, 5, 7, 9, 11];
const SIGNS: Record<string, number> = { "": 0, "#": 1, b: -1, "##": 2, bb: -2 };
const midiOf = (note: string) => {
  const [, letter, sign, octave] = /^([A-G])([#b]*)(-?\d+)$/.exec(note)!;
  return (
    12 * (Number(octave) + 1) +
    NATURAL[LETTERS.indexOf(letter!)]! +
    SIGNS[sign!]!
  );
};
/** The note `letters` letter names and `half` half steps above another: (C, 2, 3) → "Eb"; null past a double sign. */
function above(root: string, letters: number, half: number): string | null {
  const at = LETTERS.indexOf(root[0]!);
  const rootPitch = NATURAL[at]! + SIGNS[root.slice(1)]!;
  const natural =
    NATURAL[(at + letters) % 7]! + 12 * Math.floor((at + letters) / 7);
  const sign = rootPitch + half - natural;
  const text = { "-2": "bb", "-1": "b", "0": "", "1": "#", "2": "##" }[sign];
  return text === undefined ? null : LETTERS[(at + letters) % 7]! + text;
}
/** Names stacked upward, lowest first, from octave 3. */
function stacked(names: string[]): string[] {
  let last = -1;
  return names.map((name) => {
    let octave = 3;
    while (midiOf(name + octave) <= last) octave++;
    last = midiOf(name + octave);
    return name + octave;
  });
}
const written = (notes: string | string[]): Given[] =>
  (typeof notes === "string" ? notes.split(" ") : notes).map((name) => ({
    name,
    midi: midiOf(name),
  }));
const pressed = (notes: string | string[]): Given[] =>
  written(notes).map(({ midi }) => ({ midi }));
const key = (text: string): TheKey => ({
  tonic: text.replace(/m$/, ""),
  minor: text.endsWith("m"),
});
const row = (answer: Answer, label: string) =>
  answer.rows.find(([l]) => l === label)?.[1];

const ROOTS = "C C# Db D D# Eb E F F# Gb G G# Ab A A# Bb B".split(" ");
const turned = <T>(list: T[], by: number) => [
  ...list.slice(by),
  ...list.slice(0, by),
];
/** Chords as textbooks build them: [letters, half steps] above the root. */
const CHORD_TONES: Record<string, [number, number][]> = {
  M: [
    [0, 0],
    [2, 4],
    [4, 7],
  ],
  m: [
    [0, 0],
    [2, 3],
    [4, 7],
  ],
  dim: [
    [0, 0],
    [2, 3],
    [4, 6],
  ],
  aug: [
    [0, 0],
    [2, 4],
    [4, 8],
  ],
  sus2: [
    [0, 0],
    [1, 2],
    [4, 7],
  ],
  sus4: [
    [0, 0],
    [3, 5],
    [4, 7],
  ],
  "7": [
    [0, 0],
    [2, 4],
    [4, 7],
    [6, 10],
  ],
  maj7: [
    [0, 0],
    [2, 4],
    [4, 7],
    [6, 11],
  ],
  m7: [
    [0, 0],
    [2, 3],
    [4, 7],
    [6, 10],
  ],
  m7b5: [
    [0, 0],
    [2, 3],
    [4, 6],
    [6, 10],
  ],
  dim7: [
    [0, 0],
    [2, 3],
    [4, 6],
    [6, 9],
  ],
  mMaj7: [
    [0, 0],
    [2, 3],
    [4, 7],
    [6, 11],
  ],
  "maj7#5": [
    [0, 0],
    [2, 4],
    [4, 8],
    [6, 11],
  ],
  "7#5": [
    [0, 0],
    [2, 4],
    [4, 8],
    [6, 10],
  ],
  "7b5": [
    [0, 0],
    [2, 4],
    [4, 6],
    [6, 10],
  ],
  "7sus4": [
    [0, 0],
    [3, 5],
    [4, 7],
    [6, 10],
  ],
  "6": [
    [0, 0],
    [2, 4],
    [4, 7],
    [5, 9],
  ],
  m6: [
    [0, 0],
    [2, 3],
    [4, 7],
    [5, 9],
  ],
  add9: [
    [0, 0],
    [2, 4],
    [4, 7],
    [1, 2],
  ],
  madd9: [
    [0, 0],
    [2, 3],
    [4, 7],
    [1, 2],
  ],
  add11: [
    [0, 0],
    [2, 4],
    [4, 7],
    [3, 5],
  ],
  "6/9": [
    [0, 0],
    [2, 4],
    [4, 7],
    [5, 9],
    [1, 2],
  ],
  "9sus4": [
    [0, 0],
    [3, 5],
    [4, 7],
    [6, 10],
    [1, 2],
  ],
  "9": [
    [0, 0],
    [2, 4],
    [4, 7],
    [6, 10],
    [1, 2],
  ],
  maj9: [
    [0, 0],
    [2, 4],
    [4, 7],
    [6, 11],
    [1, 2],
  ],
  m9: [
    [0, 0],
    [2, 3],
    [4, 7],
    [6, 10],
    [1, 2],
  ],
  "7b9": [
    [0, 0],
    [2, 4],
    [4, 7],
    [6, 10],
    [1, 1],
  ],
  "7#9": [
    [0, 0],
    [2, 4],
    [4, 7],
    [6, 10],
    [1, 3],
  ],
  "7#11": [
    [0, 0],
    [2, 4],
    [4, 7],
    [6, 10],
    [1, 2],
    [3, 6],
  ],
  "maj7#11": [
    [0, 0],
    [2, 4],
    [4, 7],
    [6, 11],
    [1, 2],
    [3, 6],
  ],
  "11": [
    [0, 0],
    [2, 4],
    [4, 7],
    [6, 10],
    [1, 2],
    [3, 5],
  ],
  m11: [
    [0, 0],
    [2, 3],
    [4, 7],
    [6, 10],
    [1, 2],
    [3, 5],
  ],
  "13": [
    [0, 0],
    [2, 4],
    [4, 7],
    [6, 10],
    [1, 2],
    [5, 9],
  ],
  maj13: [
    [0, 0],
    [2, 4],
    [4, 7],
    [6, 11],
    [1, 2],
    [5, 9],
  ],
  m13: [
    [0, 0],
    [2, 3],
    [4, 7],
    [6, 10],
    [1, 2],
    [5, 9],
  ],
};
/** null when the chord needs a triple sign (nobody writes it). */
function spell(root: string, id: string): string[] | null {
  const notes = CHORD_TONES[id]!.map(([l, h]) => above(root, l, h));
  return notes.every((n) => n !== null) ? (notes as string[]) : null;
}

describe("chords", () => {
  it("builds every chord on every root with the letters a textbook uses", () => {
    expect(theory.CHORDS.map((c) => c.id).sort()).toEqual(
      Object.keys(CHORD_TONES).sort(),
    );
    for (const id of Object.keys(CHORD_TONES))
      for (const root of ROOTS) {
        const notes = spell(root, id);
        if (!notes) continue;
        notes.forEach((_, lowest) => {
          const found = theory.findChord(root, id, lowest);
          expect(found.names, `${root} ${id}`).toEqual(turned(notes, lowest));
        });
      }
  }, 30_000);

  it("names every written triad and seventh, in every inversion, with its figures", () => {
    const FIGURES: Record<number, string[]> = {
      3: ["5/3", "6", "6/4"],
      4: ["7", "6/5", "4/3", "4/2"],
    };
    const SIXTHS: Record<string, string> = { m7: "6", m7b5: "m6" };
    const PLACES = [
      "root position",
      "first inversion",
      "second inversion",
      "third inversion",
    ];
    for (const id of [
      "M",
      "m",
      "dim",
      "aug",
      "7",
      "maj7",
      "m7",
      "m7b5",
      "dim7",
      "mMaj7",
      "maj7#5",
    ])
      for (const root of ROOTS) {
        const notes = spell(root, id);
        if (!notes) continue;
        notes.forEach((bass, at) => {
          const answer = theory.explain(
            written(stacked(turned(notes, at))),
            null,
          );
          const where = `${root} ${id} over ${bass}`;
          // Over its 3rd a minor 7th has the notes of a 6th chord, and is called that: Cm7/E♭ is E♭6.
          if (at === 1 && SIXTHS[id]) {
            expect(answer.chord, where).toMatchObject({
              root: bass,
              id: SIXTHS[id],
            });
            expect(row(answer, "Also"), where).toContain(`${say(root)}m7`);
            return;
          }
          expect(answer.chord, where).toMatchObject({ root, id });
          expect(answer.sub, where).toContain(
            `${PLACES[at]} (${FIGURES[notes.length]![at]})`,
          );
          expect(answer.sub, where).toContain(say(bass));
          expect(answer.symbol.includes("/"), where).toBe(at > 0);
        });
      }
  }, 30_000);

  it("names every other written chord from its root", () => {
    for (const id of Object.keys(CHORD_TONES))
      for (const root of ROOTS) {
        const notes = spell(root, id);
        if (!notes) continue;
        const answer = theory.explain(written(stacked(notes)), null);
        // Six different notes climbing by step are a scale only when they're written close together.
        expect(answer.chord, `${root} ${id}`).toMatchObject({ root, id });
      }
  }, 30_000);

  it("names the same chords from keys and frets, where nothing says how they're written", () => {
    for (const id of Object.keys(CHORD_TONES))
      for (let half = 0; half < 12; half++) {
        const midis = CHORD_TONES[id]!.map(
          ([l, h]) =>
            48 +
            half +
            h +
            (l % 2 && h < 7 && CHORD_TONES[id]!.length > 3 ? 12 : 0),
        );
        const answer = theory.explain(
          midis.map((midi) => ({ midi })),
          null,
        );
        expect(answer.chord?.id, `${half} ${id}`).toBe(id);
        expect(midiOf(`${answer.chord!.root}3`) % 12, `${half} ${id}`).toBe(
          half,
        );
      }
  });

  it("writes a pressed chord's root the usual way", () => {
    const spelled = (shape: number[]) =>
      Array.from(
        { length: 12 },
        (_, half) =>
          theory.explain(
            shape.map((h) => ({ midi: 60 + half + h })),
            null,
          ).chord!.root,
      ).join(" ");
    expect(spelled([0, 4, 7])).toBe("C Db D Eb E F F# G Ab A Bb B");
    expect(spelled([0, 3, 7])).toBe("C C# D Eb E F F# G G# A Bb B");
    expect(spelled([0, 3, 6])).toBe("C C# D D# E F F# G G# A A# B");
    expect(spelled([0, 4, 7, 10])).toBe("C Db D Eb E F F# G Ab A Bb B");
  });

  it.each([
    // C E G A is C6 or Am7, C D G is Csus2 or Gsus4: the lowest note decides, and the other name is given.
    ["C4 E4 G4 A4", "C6", "Am7/C"],
    ["A3 C4 E4 G4", "Am7", "C6/A"],
    ["E3 G3 A3 C4", "Am7/E", "C6/E"],
    ["C4 F4 G4", "Csus4", "Fsus2/C"],
    ["F3 G3 C4", "Fsus2", "Csus4/F"],
    ["G3 C4 F4", "Csus4/G", "Fsus2/G"],
    ["C4 Eb4 G4 A4", "Cm6", "Am7♭5/C"],
    ["A3 C4 Eb4 G4", "Am7♭5", "Cm6/A"],
  ])("gives both names of %s", (notes, symbol, other) => {
    for (const answer of [
      theory.explain(written(notes), null),
      theory.explain(pressed(notes), null),
    ]) {
      expect(answer.symbol).toBe(symbol);
      expect(row(answer, "Also")).toContain(other);
    }
  });

  it.each([
    // [notes, symbol pressed on keys]: chords with the 5th or 9th left out, as players leave them out.
    ["C3 E3 Bb3", "C7"],
    ["C3 E3 B3", "Cmaj7"],
    ["C3 Eb3 Bb3", "Cm7"],
    ["E3 Bb3 C4", "C7/E"],
    ["C3 E3 Bb3 D4", "C9"],
    ["G3 F4 B4 E5", "G13"],
    ["E3 G#3 D4 G4", "E7♯9"],
    ["G3 F4 A4 C5", "G9sus4"],
    ["C3 E3 G3 A3 D4", "C6/9"],
    ["F3 C4 F4", "F5"],
    ["C3 F3 C4", "F5/C"],
  ])("reads %s as %s", (notes, symbol) => {
    expect(theory.explain(pressed(notes), null).symbol).toBe(symbol);
  });

  it("says which note is missing, and doesn't call two-finger shapes major or minor", () => {
    expect(theory.explain(pressed("C3 E3 Bb3"), null).sub).toContain("No G");
    expect(theory.explain(pressed("F3 C4 F4"), null).sub).toContain(
      "neither major nor minor",
    );
  });

  it("finds the same chord in any order, octave and doubling", () => {
    for (const notes of [
      "G5 E4 C3",
      "C3 C4 E4 G4 C5 E5",
      "C2 G2 E5",
      "E5 G2 C2 C2",
    ])
      expect(theory.explain(written(notes), null).symbol).toBe("C");
    expect(theory.explain(written("C5 G4 E3"), null).symbol).toBe("C/E");
  });

  it("says when a chord is only written like another, not spelled as one", () => {
    const answer = theory.explain(written("C4 D#4 G4"), null);
    expect(answer.title).toBe("C minor");
    expect(row(answer, "Spelling")).toBe(
      "written C D♯ G, it only sounds like Cm (C E♭ G)",
    );
    expect(
      row(theory.explain(written("D3 Gb3 A3 C4"), null), "Spelling"),
    ).toContain("D F♯ A C");
    expect(
      row(theory.explain(written("C4 Eb4 G4"), null), "Spelling"),
    ).toBeUndefined();
  });

  it("says any note of a diminished 7th or an augmented chord can be its root", () => {
    const dim = theory.explain(pressed("B3 D4 F4 G#4"), null);
    expect(dim.symbol).toBe("Bdim7");
    for (const root of ["Bdim7", "Ddim7", "Fdim7", "dim7 sound the same"])
      expect(row(dim, "Root")).toContain(root);
    expect(row(theory.explain(pressed("C4 E4 G#4"), null), "Root")).toContain(
      "Eaug",
    );
    // A minor's own are G♯dim7 and Caug, whatever is at the bottom.
    const inA = theory.explain(pressed("B3 D4 F4 G#4"), key("Am"));
    expect([inA.symbol, inA.inKey?.numeral]).toEqual(["G♯dim7/B", "vii°65"]);
    const inC = theory.explain(pressed("B3 D4 F4 G#4"), key("Cm"));
    expect([inC.symbol, inC.inKey?.numeral]).toEqual(["Bdim7", "vii°7"]);
    const plus = theory.explain(pressed("E4 G#4 C5"), key("Am"));
    expect([plus.symbol, plus.inKey?.numeral]).toEqual(["Caug/E", "III+6"]);
  });

  it("doesn't make up names: clusters have none, and the nearest chord is a hint", () => {
    for (const notes of [
      "C4 Db4 E4",
      "C4 D4 E4",
      "C4 C#4 D4",
      "B3 C4 D4 Eb4",
    ]) {
      const answer = theory.explain(pressed(notes), null);
      expect(answer.title, notes).toBe("No common name");
      expect(answer.symbol, notes).toBe("");
    }
    expect(row(theory.explain(pressed("C3 E3 G3 Db4"), null), "Closest")).toBe(
      "C with C♯ added",
    );
  });
});

describe("intervals", () => {
  /** [name, words, letters up, half steps]. */
  const TABLE: [string, string, number, number][] = [
    ["1A", "augmented unison", 0, 1],
    ["2m", "minor 2nd", 1, 1],
    ["2M", "major 2nd", 1, 2],
    ["2A", "augmented 2nd", 1, 3],
    ["3d", "diminished 3rd", 2, 2],
    ["3m", "minor 3rd", 2, 3],
    ["3M", "major 3rd", 2, 4],
    ["4d", "diminished 4th", 3, 4],
    ["4P", "perfect 4th", 3, 5],
    ["4A", "augmented 4th", 3, 6],
    ["5d", "diminished 5th", 4, 6],
    ["5P", "perfect 5th", 4, 7],
    ["5A", "augmented 5th", 4, 8],
    ["6m", "minor 6th", 5, 8],
    ["6M", "major 6th", 5, 9],
    ["6A", "augmented 6th", 5, 10],
    ["7d", "diminished 7th", 6, 9],
    ["7m", "minor 7th", 6, 10],
    ["7M", "major 7th", 6, 11],
    ["8P", "octave", 7, 12],
    ["9m", "minor 9th", 8, 13],
    ["9M", "major 9th", 8, 14],
    ["10m", "minor 10th", 9, 15],
    ["10M", "major 10th", 9, 16],
    ["11P", "perfect 11th", 10, 17],
    ["11A", "augmented 11th", 10, 18],
    ["12P", "perfect 12th", 11, 19],
    ["13m", "minor 13th", 12, 20],
    ["13M", "major 13th", 12, 21],
    ["15P", "double octave", 14, 24],
  ];
  const high = (root: string, letters: number, half: number) => {
    const name = above(root, letters, half);
    if (!name) return null;
    const midi = midiOf(`${root}3`) + half;
    for (let octave = 2; octave < 8; octave++)
      if (midiOf(name + octave) === midi) return name + octave;
    return null;
  };

  it("names every written interval from every root, both ways round", () => {
    for (const [name, words, letters, half] of TABLE)
      for (const root of ROOTS) {
        const top = high(root, letters, half);
        if (!top) continue;
        for (const notes of [
          [`${root}3`, top],
          [top, `${root}3`],
        ]) {
          const answer = theory.explain(written(notes), null);
          const title = words === "double octave" ? "2 octaves" : words;
          expect(answer.title.toLowerCase(), `${root} ${name}`).toBe(title);
          expect(answer.sub, `${root} ${name}`).toContain(`${half} half step`);
        }
        const found = theory.findInterval(root, name);
        expect(found.title, `${root} ${name}`).toBe(say(top));
        // And down: the same interval below the top note is the root again.
        expect(
          theory.findInterval(
            say(top)
              .replace("♯", "#")
              .replace("♭", "b")
              .replace("𝄪", "##")
              .replace("𝄫", "bb"),
            name,
            true,
          ).title,
        ).toBe(say(root));
      }
  });

  it("turns them over: the sizes add up to 9 and the half steps to 12", () => {
    const simple = TABLE.filter(([, , letters]) => letters > 0 && letters < 7);
    for (const [name, , letters, half] of simple) {
      const over = simple.find(
        ([, , l, h]) => l === 7 - letters && h === 12 - half,
      );
      const top = high("D", letters, half)!;
      expect(
        row(theory.explain(written(["D3", top]), null), "Turned over"),
        name,
      ).toContain(over![1]);
    }
  });

  it.each([
    ["C3 E4", "Major 10th", "a major 3rd plus an octave"],
    ["C3 D4", "Major 9th", "a major 2nd plus an octave"],
    ["C3 B4", "Major 14th", "a major 7th plus an octave"],
    ["C2 E4", "Major 17th", "a major 3rd plus 2 octaves"],
  ])("splits %s", (notes, title, same) => {
    for (const given of [written(notes), pressed(notes)]) {
      const answer = theory.explain(given, null);
      expect([answer.title, row(answer, "The same as")]).toEqual([title, same]);
    }
  });

  it("calls six pressed half steps a tritone, and a written one by its spelling", () => {
    expect(theory.explain(pressed("C4 F#4"), null).title).toBe("Tritone");
    expect(theory.explain(written("C4 F#4"), null).title).toBe("Augmented 4th");
    expect(theory.explain(written("C4 Gb4"), null).title).toBe(
      "Diminished 5th",
    );
    expect(theory.explain(pressed("B3 F4"), key("C")).names).toEqual([
      "B",
      "F",
    ]);
  });

  it("spells a pressed tritone the plain way, with or without a key", () => {
    const spelled = (notes: string, k: string | null = null) =>
      theory.explain(pressed(notes), k ? key(k) : null).names.join(" ");
    expect(
      ["B3 F4", "E4 Bb4", "A3 Eb4", "F4 B4", "C4 F#4", "Bb3 E4"].map((notes) =>
        spelled(notes),
      ),
    ).toEqual(["B F", "E Bb", "A Eb", "F B", "C F#", "Bb E"]);
    expect(spelled("E4 Bb4", "B")).toBe("E A#");
    expect(spelled("E4 Bb4", "C")).toBe("E Bb");
  });

  it("hears through the spelling, and knows enharmonic notes are two notes on paper", () => {
    expect(row(theory.explain(written("C4 D#4"), null), "Sounds like")).toBe(
      "a minor 3rd",
    );
    expect(row(theory.explain(written("C4 B#4"), null), "Sounds like")).toBe(
      "an octave",
    );
    expect(theory.explain(written("B#3 C4"), null).title).toBe(
      "Diminished 2nd",
    );
  });

  it("takes one note, none, and octaves", () => {
    expect(theory.explain([], null).title).toBe("Press some notes");
    expect(theory.explain(pressed("C4"), null).title).toBe("C");
    expect(theory.explain(pressed("C4 C4"), null).title).toBe("C");
    expect(theory.explain(pressed("C#4"), null).title).toBe("C♯ or D♭");
    expect(theory.explain(pressed("C#4"), key("A")).title).toBe("C♯");
    expect(theory.explain(pressed("C4 C5"), null).title).toBe("Octave");
    expect(theory.explain(pressed("C4 E4 C5"), null).title).toBe("Major 3rd");
  });
});

/** A key's notes from its tonic: whole and half steps. Minor: natural, then the raised 7th. */
const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11];
const MINOR_STEPS = [0, 2, 3, 5, 7, 8, 10];
const scaleOf = ({ tonic, minor }: TheKey) =>
  (minor ? MINOR_STEPS : MAJOR_STEPS).map((h, i) => above(tonic, i, h)!);
const raised = (k: TheKey) => above(k.tonic, 6, 11)!;

describe("keys and Roman numerals", () => {
  it("has the fifteen major and fifteen minor keys", () => {
    expect(theory.KEYS.map(theory.keyText).join(" ")).toBe(
      "C G D A E B F# C# F Bb Eb Ab Db Gb Cb A minor E minor B minor F# minor C# minor G# minor D# minor A# minor D minor G minor C minor F minor Bb minor Eb minor Ab minor",
    );
  });

  /** Each key's own chords: [numeral, degree 0–6, chord, root is the raised 7th?]. */
  const OWN: Record<"major" | "minor", [string, number, string, boolean?][]> = {
    major: [
      ["I", 0, "M"],
      ["ii", 1, "m"],
      ["iii", 2, "m"],
      ["IV", 3, "M"],
      ["V", 4, "M"],
      ["vi", 5, "m"],
      ["vii°", 6, "dim"],
      ["IM7", 0, "maj7"],
      ["ii7", 1, "m7"],
      ["iii7", 2, "m7"],
      ["IVM7", 3, "maj7"],
      ["V7", 4, "7"],
      ["vi7", 5, "m7"],
      ["viiø7", 6, "m7b5"],
    ],
    minor: [
      ["i", 0, "m"],
      ["ii°", 1, "dim"],
      ["III", 2, "M"],
      ["iv", 3, "m"],
      ["v", 4, "m"],
      ["V", 4, "M"],
      ["VI", 5, "M"],
      ["VII", 6, "M"],
      ["vii°", 6, "dim", true],
      ["III+", 2, "aug"],
      ["i7", 0, "m7"],
      ["iiø7", 1, "m7b5"],
      ["IIIM7", 2, "maj7"],
      ["iv7", 3, "m7"],
      ["v7", 4, "m7"],
      ["V7", 4, "7"],
      ["VIM7", 5, "maj7"],
      ["VII7", 6, "7"],
      ["vii°7", 6, "dim7", true],
      ["iM7", 0, "mMaj7"],
      ["III+M7", 2, "maj7#5"],
    ],
  };
  const FIGURES: Record<number, string[]> = {
    3: ["", "6", "64"],
    4: ["7", "65", "43", "42"],
  };

  it("numbers every chord of every key, in every inversion, written and pressed", () => {
    for (const k of theory.KEYS)
      for (const [numeral, degree, id, sharp] of OWN[
        k.minor ? "minor" : "major"
      ]) {
        const root = sharp ? raised(k) : scaleOf(k)[degree]!;
        const notes = spell(root, id)!;
        notes.forEach((_, at) => {
          const expected =
            numeral.replace(/7?$/, "") + FIGURES[notes.length]![at];
          const pitches = stacked(turned(notes, at));
          const where = `${expected} in ${theory.keyText(k)} (${pitches.join(" ")})`;
          const answer = theory.explain(written(pitches), k);
          expect(answer.inKey?.numeral, where).toBe(expected);
          const heard = theory.explain(pressed(pitches), k);
          expect(heard.inKey?.numeral, `${where} pressed`).toBe(expected);
          if (/^(M|m|dim|7|maj7|dim7|aug)$/.test(id))
            expect(heard.names, `${where} pressed`).toEqual(turned(notes, at));
        });
      }
  }, 30_000);

  it("finds every key a triad or seventh belongs to, and no other", () => {
    for (const id of ["M", "m", "dim", "aug", "7", "maj7", "m7b5", "dim7"])
      for (const root of ROOTS) {
        const notes = spell(root, id);
        if (!notes) continue;
        const expected = theory.KEYS.flatMap((k) => {
          const own = OWN[k.minor ? "minor" : "major"].find(
            ([, degree, chord, sharp]) =>
              chord === id && (sharp ? raised(k) : scaleOf(k)[degree]) === root,
          );
          return own ? [`${theory.keyText(k)} ${own[0]}`] : [];
        });
        const answer = theory.explain(written(stacked(notes)), null);
        expect(
          answer
            .keys!.map((h) => `${theory.keyText(h.key)} ${h.numeral}`)
            .sort(),
          `${root} ${id}`,
        ).toEqual(expected.sort());
      }
  });

  it("puts C major in seven keys: I, IV, V, III, VI, VII, and V of F minor", () => {
    // The old screen's "VII in D minor" and "V in F minor" are both right: D minor's own C major chord, and
    // F minor's dominant, which takes the raised 7th (E natural).
    const { keys } = theory.explain(written("C4 E4 G4"), null);
    expect(keys!.map((h) => `${theory.keyText(h.key)} ${h.numeral}`)).toEqual([
      "C I",
      "G IV",
      "F V",
      "A minor III",
      "E minor VI",
      "D minor VII",
      "F minor V",
    ]);
  });

  it("lists the keys that hold notes without a numeral of their own", () => {
    const sus = theory.explain(pressed("G3 C4 D4"), null).keys!;
    const expected = theory.KEYS.filter((k) =>
      ["G", "C", "D"].every((n) => scaleOf(k).includes(n)),
    ).map(theory.keyText);
    expect(sus.map((h) => theory.keyText(h.key)).sort()).toEqual(
      expected.sort(),
    );
    // C6 is not Am7's vi7: it's listed by its key alone.
    expect(theory.explain(pressed("C4 E4 G4 A4"), null).keys![0]).toEqual({
      key: key("C"),
    });
  });

  it.each([
    // [key, notes, numeral, words]
    ["C", "D3 F#3 A3 C4", "V7/V", "it leads to G (V)"],
    ["C", "F#3 A3 C4 D4", "V65/V", "it leads to G (V)"],
    ["C", "E3 G#3 B3 D4", "V7/vi", "it leads to Am (vi)"],
    ["C", "A3 C#4 E4", "V/ii", "it leads to Dm (ii)"],
    ["C", "C4 E4 G4 Bb4", "V7/IV", "it leads to F (IV)"],
    ["C", "F#3 A3 C4 Eb4", "vii°7/V", "it leads to G (V)"],
    ["Am", "B3 D#4 F#4 A4", "V7/V", "it leads to E (V)"],
    ["C", "F3 Ab3 C4", "iv", "borrowed from C minor"],
    ["C", "Bb3 D4 F4", "♭VII", "borrowed from C minor"],
    ["C", "Ab3 C4 Eb4", "♭VI", "borrowed from C minor"],
    ["Cm", "C4 E4 G4", "V/iv", "leads to Fm (iv). Or I, borrowed from C major"],
    ["Cm", "E4 G4 C5", "V6/iv", "Or I6, borrowed"],
    [
      "Cm",
      "F3 A3 C4",
      "V/VII",
      "leads to B♭ (VII). Or IV, with the raised 6th",
    ],
    ["Cm", "F3 A3 C4 Eb4", "V7/VII", "leads to B♭"],
    ["Cm", "D4 F4 A4", "ii", "raised 6th"],
    ["C", "F3 Ab3 Db4", "N6", "leads to G"],
    ["Gm", "C4 Eb4 Ab4", "N6", "leads to D"],
    ["C", "G3 B3 D4 F4", "V7", "pulls home"],
    ["C", "B3 D4 F4", "vii°", "pulls home"],
    ["C", "C4 E4 G4", "I", "the home chord"],
  ])("in %s, %s is %s", (k, notes, numeral, words) => {
    for (const given of [written(notes), pressed(notes)]) {
      const { inKey } = theory.explain(given, key(k));
      expect(inKey?.numeral).toBe(numeral);
      expect(inKey?.text).toContain(words);
    }
  });

  it("names the augmented 6ths in every key, by their spelling", () => {
    // ♭6, 1, (2, ♭3 or ♯2) and ♯4 of the key.
    const MIDDLE: Record<string, [number, number][]> = {
      Italian: [],
      French: [[1, 2]],
      German: [[2, 3]],
      Swiss: [[1, 3]],
    };
    for (const k of theory.KEYS)
      for (const [name, middle] of Object.entries(MIDDLE)) {
        const tones = (
          [[5, 8], [0, 0], ...middle, [3, 6]] as [number, number][]
        ).map(([l, h]) => above(k.tonic, l, h));
        if (tones.some((n) => n === null || n.length > 2)) continue;
        const answer = theory.explain(written(stacked(tones as string[])), k);
        expect(answer.title, `${name} in ${theory.keyText(k)}`).toBe(
          `${name} augmented 6th`,
        );
        expect(answer.inKey?.text).toContain(
          `outward to ${say(scaleOf(k)[4]!)}`,
        );
      }
    // Without a key it's still one, and it's an A♭7 when nothing says F♯.
    expect(theory.explain(written("Ab3 C4 Eb4 F#4"), null).title).toBe(
      "German augmented 6th",
    );
    expect(theory.explain(written("F#3 Ab3 C4"), key("Cm")).title).toBe(
      "Italian augmented 6th",
    );
    // What it sounds like keeps the written name of its root.
    expect(
      row(theory.explain(written("Ab3 C4 D4 F#4"), null), "Sounds like"),
    ).toMatch(/^A♭7♭5,/);
    const heard = theory.explain(pressed("Ab3 C4 Eb4 F#4"), key("C"));
    expect(heard.symbol).toBe("A♭7");
    expect(heard.inKey).toMatchObject({ numeral: "Ger65" });
    expect(heard.inKey?.text).toContain("written A♭ C E♭ F♯");
    // D F♯ A♭ C is D7♭5 with its root at the bottom.
    expect(theory.explain(written("D3 F#3 Ab3 C4"), null).symbol).toBe("D7♭5");
  });

  it("says plainly when notes aren't in the key, or are but have no numeral", () => {
    expect(theory.explain(written("B3 D4 F#4 A4"), key("C")).inKey!.text).toBe(
      "F♯ isn't in this key",
    );
    expect(theory.explain(written("C#4 E#4 G#4"), key("C")).inKey!.text).toBe(
      "C♯, E♯ and G♯ aren't in this key",
    );
    expect(
      theory.explain(written("G3 B3 D4 F4 A4"), key("C")).inKey!.text,
    ).toBe("all in the key, built on its 5th note");
    expect(theory.explain(written("G#4"), key("Am")).inKey!.text).toBe(
      "the 7th note of the key",
    );
    expect(
      theory.explain(pressed("C4 E4 G4 A4"), key("C")).inKey,
    ).toMatchObject({ numeral: "vi65" });
    expect(
      theory.explain(pressed("C4 E4 G4 A4"), key("C")).inKey!.text,
    ).toContain("heard as Am7/C");
  });

  it("lists a key's own chords", () => {
    expect(theory.ownChords(key("C"))).toBe("C  Dm  Em  F  G  Am  Bdim");
    expect(theory.ownChords(key("Am"))).toBe("Am  Bdim  C  Dm  Em  E  F  G");
    expect(theory.ownChords(key("Eb"))).toBe("E♭  Fm  Gm  A♭  B♭  Cm  Ddim");
  });

  it("writes out a numeral in a key", () => {
    expect(theory.findNumeral("V65/V", key("C"))).toMatchObject({
      names: ["F#", "A", "C", "D"],
      symbol: "D7/F♯",
    });
    expect(theory.findNumeral("Ger65", key("Gm"))).toMatchObject({
      names: ["Eb", "G", "Bb", "C#"],
    });
    expect(theory.findNumeral("vii°7", key("Cm"))).toMatchObject({
      names: ["B", "D", "F", "Ab"],
      symbol: "Bdim7",
    });
  });
});

describe("scales", () => {
  /** [letters, half steps] above the tonic. */
  const steps = (text: string, letters = "0123456") =>
    text
      .split(" ")
      .map((h, i) => [Number(letters[i]), Number(h)] as [number, number]);
  const TONES: Record<string, [number, number][]> = {
    major: steps("0 2 4 5 7 9 11"),
    minor: steps("0 2 3 5 7 8 10"),
    "harmonic minor": steps("0 2 3 5 7 8 11"),
    "melodic minor": steps("0 2 3 5 7 9 11"),
    "major pentatonic": steps("0 2 4 7 9", "01245"),
    "minor pentatonic": steps("0 3 5 7 10", "02346"),
    "minor blues": steps("0 3 5 6 7 10", "023446"),
    dorian: steps("0 2 3 5 7 9 10"),
    phrygian: steps("0 1 3 5 7 8 10"),
    lydian: steps("0 2 4 6 7 9 11"),
    mixolydian: steps("0 2 4 5 7 9 10"),
    locrian: steps("0 1 3 5 6 8 10"),
    "phrygian dominant": steps("0 1 4 5 7 8 10"),
    "lydian dominant": steps("0 2 4 6 7 9 10"),
    altered: steps("0 1 3 4 6 8 10"),
    "harmonic major": steps("0 2 4 5 7 8 11"),
    "whole tone": steps("0 2 4 6 8 10", "012346"),
    diminished: steps("0 2 3 5 6 8 9 11", "01234556"),
  };
  // The whole–half diminished scale has eight notes, so one letter comes twice.
  it("writes every scale on every root", () => {
    expect(theory.SCALES.map((s) => s.id).sort()).toEqual(
      Object.keys(TONES).sort(),
    );
    for (const [id, tones] of Object.entries(TONES))
      for (const root of ROOTS) {
        const notes = tones.map(([l, h]) => above(root, l, h));
        if (notes.includes(null)) continue;
        expect(theory.findScale(root, id).names, `${root} ${id}`).toEqual(
          notes,
        );
      }
  });

  it("recognises every scale played from its root, on any key", () => {
    for (const [id, tones] of Object.entries(TONES))
      for (let half = 0; half < 12; half++) {
        const answer = theory.explain(
          tones.map(([, h]) => ({ midi: 48 + half + h })),
          null,
        );
        const words = theory.SCALES.find((s) => s.id === id)!.words;
        expect(answer.kind, `${half} ${id}`).toBe("scale");
        expect(answer.title, `${half} ${id}`).toContain(`${words} scale`);
        expect(midiOf(`${answer.names[0]}3`) % 12, `${half} ${id}`).toBe(half);
      }
  });

  it("says which scale a mode shares its notes with, and where it starts", () => {
    expect(theory.explain(pressed("D4 E4 F4 G4 A4 B4 C5"), null)).toMatchObject(
      {
        title: "D Dorian scale",
        sub: "The same notes as C major",
      },
    );
    expect(
      theory.explain(pressed("A3 B3 C4 D4 E4 F4 G4 A4"), null),
    ).toMatchObject({
      title: "A natural minor scale",
      sub: "The same notes as C major",
    });
    const fromE = theory.explain(pressed("E4 G4 A4 C5 D5"), null);
    expect([fromE.title, row(fromE, "Starts on")]).toEqual([
      "C major pentatonic scale",
      "E",
    ]);
  });

  it("hears the same notes stacked wide as a chord", () => {
    expect(theory.explain(pressed("C3 E3 G3 A3 D4"), null).symbol).toBe("C6/9");
    expect(theory.explain(pressed("C4 D4 E4 G4 A4"), null).title).toBe(
      "C major pentatonic scale",
    );
  });

  it("gives each scale's steps and the chord on each note", () => {
    expect(row(theory.findScale("C", "major"), "Steps")).toBe(
      "W W H W W W H (whole and half steps)",
    );
    expect(row(theory.findScale("A", "harmonic minor"), "Steps")).toBe(
      "W H W W H 1½ H (whole and half steps)",
    );
    const triads = (root: string, id: string) =>
      theory
        .findScale(root, id)
        .triads!.map((t) => `${t.numeral} ${t.root}${t.id === "M" ? "" : t.id}`)
        .join(", ");
    expect(triads("C", "major")).toBe(
      "I C, ii Dm, iii Em, IV F, V G, vi Am, vii° Bdim",
    );
    expect(triads("A", "harmonic minor")).toBe(
      "i Am, ii° Bdim, III+ Caug, iv Dm, V E, VI F, vii° G#dim",
    );
    expect(triads("D", "dorian")).toBe(
      "i Dm, ii Em, III F, IV G, v Am, vi° Bdim, VII C",
    );
    for (const { id, tones } of theory.SCALES)
      if (tones.length === 7)
        expect(
          theory.findScale("C", id).triads!.every((t) => t.id),
          id,
        ).toBe(true);
  });
});

describe("where the notes go", () => {
  const places = new Function(
    "Note",
    "withOctave",
    "pc",
    "$",
    "FRETS",
    "STAFF_LOWEST",
    `let instrument; const INSTRUMENTS = ${/const INSTRUMENTS = (\{[\s\S]*?\n {2}\});/.exec(source)![1]};
     const strings = () => INSTRUMENTS[instrument].strings?.map((n) => Note.midi(n));
     ${part("where notes go", "the instrument")}
     return (on, notes) => { instrument = on; return placed(notes); };`,
  )(
    fullTheory().Note,
    (midi: number, name: string) => {
      for (let o = 0; ; o++) if (midiOf(name + o) === midi) return name + o;
    },
    (n: string) => n.replace(/\d+$/, ""),
    () => ({ value: "treble" }),
    12,
    { treble: 60 },
  ) as (
    on: string,
    notes: Given[],
  ) => (Given & { string?: number; fret?: number })[];

  it("puts a keyboard chord on a guitar, a string for each note, where it sounds the same", () => {
    const open = [40, 45, 50, 55, 59, 64];
    for (const notes of [
      "C4 E4 G4",
      "G3 D4 F4 B4",
      "C3 G3 E4",
      "C4 E4 G4 B4",
    ]) {
      const shape = places("guitar", written(notes));
      expect(new Set(shape.map((p) => p.string)).size).toBe(shape.length);
      for (const p of shape) expect(open[p.string!]! + p.fret!).toBe(p.midi);
      const frets = shape.map((p) => p.fret!).filter(Boolean);
      expect(Math.max(...frets) - Math.min(...frets)).toBeLessThan(5);
      expect(shape.map((p) => p.midi % 12)).toEqual(
        written(notes).map((n) => n.midi % 12),
      );
    }
  });

  it("moves notes into a bass's range by whole octaves", () => {
    const line = places("bass", written("C4 E4 G4 B4"));
    expect(line.map((p) => p.midi)).toEqual([36, 40, 43, 47]);
    expect(line.map((p) => p.name)).toEqual(["C2", "E2", "G2", "B2"]);
    expect(line.every((p) => p.fret! >= 0 && p.fret! <= 12)).toBe(true);
  });

  it("gives back notes no hand could hold, without a place", () => {
    expect(
      places("guitar", pressed("C4 C#4 D4 D#4 E4 F4 F#4")).every(
        (p) => p.string === undefined,
      ),
    ).toBe(true);
  });
});

describe("where Find it puts an interval", () => {
  const FILE = "theory-calculator.html";
  const functions = [
    "const { Note, Interval, Key } =",
    "function withOctave(",
    "function findInterval(",
    "const INSTRUMENTS =",
    "const FRETS =",
    "const STAFF_LOWEST =",
    "const strings = () =>",
    "const fretted = () =>",
    "function stack(",
    "function moved(",
    "function fitted(",
    "function onStrings(",
    "function alongNeck(",
    "function placed(",
    "function spaced(",
    "function show(",
  ].map((head) => cutScript(FILE, head));
  type Place = { midi: number; name: string; string?: number };
  /** An interval looked up on an instrument: its notes there, what is ringed, and the line beside Play. */
  const look = (
    instrument: string,
    from: string,
    interval: string,
    { down = false, clef = "treble" } = {},
  ) => {
    let ringed: string[] = [];
    let line = "";
    const places = runScript(
      `${functions.join("\n")}
       const result = findInterval(from, interval, down);
       return show(result.names, result.chord, result.size);`,
      {
        ...{ instrument, from, interval, down, shape: 0 },
        lab: { theory: fullTheory() },
        $: () => ({ value: clef }),
        showBoard: () => {},
        light: (_: unknown, __: unknown, rest: string[]) => (ringed = rest),
        legend: (text: string) => (line = text),
        ...{ capital: String, a: String, intervalWords: String, say: String },
      },
    ) as Place[];
    return { places, ringed, line };
  };
  const names = (places: Place[]) => places.map((n) => n.name);
  // Half steps, by hand: an octave is 12, so a 10th is an octave and a 3rd.
  const SIZES: Record<string, number> = {
    "2m": 1,
    "3M": 4,
    "5P": 7,
    "7M": 11,
    "8P": 12,
    "9m": 13,
    "9M": 14,
    "10m": 15,
    "10M": 16,
    "11P": 17,
    "11A": 18,
    "12P": 19,
    "13m": 20,
    "13M": 21,
    "15P": 24,
    "1A": 1,
    "7d": 9,
    "5A": 8,
  };
  const ROOTS = "C C# Db D D# Eb E F F# Gb G G# Ab A A# Bb B".split(" ");

  it("plays a major 10th as a 10th, not a 3rd", () => {
    expect(names(look("keyboard", "C", "10M").places)).toEqual(["C4", "E5"]);
    expect(names(look("keyboard", "C", "3M").places)).toEqual(["C4", "E4"]);
    expect(names(look("staff", "C", "9m").places)).toEqual(["C4", "Db5"]);
    expect(names(look("staff", "Eb", "12P").places)).toEqual(["Eb4", "Bb5"]);
    // Down from E, a major 10th: C.
    expect(names(look("keyboard", "E", "10M", { down: true }).places)).toEqual([
      "C4",
      "E5",
    ]);
    // Two octaves from B would leave the three octaves on screen: an octave lower.
    expect(names(look("keyboard", "B", "15P").places)).toEqual(["B3", "B5"]);
  });
  it("has the right distance from every note, up and down, everywhere it can be shown", () => {
    for (const from of ROOTS)
      for (const [interval, size] of Object.entries(SIZES))
        for (const down of [false, true])
          for (const instrument of ["keyboard", "guitar", "bass", "staff"]) {
            const { places, ringed, line } = look(instrument, from, interval, {
              down,
            });
            const [low, high] = places.map((n) => n.midi) as [number, number];
            const which = `${instrument}: ${interval} ${down ? "down" : "up"} from ${from}`;
            expect(high - low, which).toBe(size);
            if (instrument === "keyboard") {
              expect(low, which).toBeGreaterThanOrEqual(48);
              expect(high, which).toBeLessThanOrEqual(83);
            } else if (instrument !== "staff") {
              const lost = places.some((n) => n.string === undefined);
              if (instrument === "guitar") expect(lost, which).toBe(false);
              // Too wide for a bass from here: both notes are ringed, and the line says so.
              expect(ringed.length, which).toBe(lost ? 2 : 0);
              expect(line !== "", which).toBe(lost);
            }
          }
  });
});

describe("what is typed, and what is reported", () => {
  const FILE = "theory-calculator.html";
  it("reads back the double sharps and flats it writes itself", () => {
    const { pretty, readTyped, scope } = (() => {
      const scope: Record<string, any> = {
        unread: [],
        Note: fullTheory().Note,
        instrument: "keyboard",
        INSTRUMENTS: { keyboard: { lowest: 48 } },
        stack: (names: string[]) => names.map((name) => ({ name })),
      };
      const tool = runScript(
        `${cutScript(FILE, "const pretty =")} ${cutScript(FILE, "function lettered(")} ${cutScript(FILE, "function readTyped(")} return { pretty, readTyped };`,
        scope,
      );
      return { ...tool, scope };
    })();
    for (const names of [
      ["G#", "B#", "D##"],
      ["Cb", "Ebb", "Gbb", "Bbb"],
    ]) {
      const read = readTyped(names.map(pretty).join(" "));
      expect(read.map((n: Given) => n.name)).toEqual(names);
      expect(scope.unread).toEqual([]);
    }
  });
  it("tells what was looked up, and no score", () => {
    let sent = {};
    runScript(
      `${cutScript(FILE, "const looked =")} ${cutScript(FILE, "function report(")} report({ kind: "chord", title: "C", sub: "" });`,
      {
        starting: false,
        example: false,
        lab: { result: (result: object) => (sent = result) },
      },
    );
    expect(sent).toEqual({ summary: "Looked up 1 chord" });
  });
});

it("Theory Calculator reads typed notes in the note names chosen, and its own box back", () => {
  const FILE = "theory-calculator.html";
  const theory = fullTheory();
  const names = { value: "letter" };
  const scope: Record<string, any> = {
    unread: [],
    Note: theory.Note,
    lab: { theory },
    $: () => names,
    instrument: "keyboard",
    INSTRUMENTS: { keyboard: { lowest: 48 } },
    stack: (list: string[]) => list.map((name) => ({ name })),
  };
  const { readTyped, say } = runScript(
    `${["const pc =", "const pretty =", "function say(", "function lettered(", "function readTyped("].map((head) => cutScript(FILE, head)).join("\n")} return { readTyped, say };`,
    scope,
  );
  const read = (system: string, text: string) =>
    readTyped(text, system)
      .map((n: Given) => n.name)
      .join(" ");
  expect(read("german", "G B D")).toBe("G Bb D");
  expect(read("german", "h D fis")).toBe("B D F#");
  expect(read("german", "Es4 As4 H4 Cis5")).toBe("Eb4 Ab4 B4 C#5");
  expect(read("german", "F# Eb Bb B# H#")).toBe("F# Eb Bb B B#");
  expect(read("solfege", "Do Mi♭ sol")).toBe("C Eb G");
  expect(read("solfege", "Fa#3 La3 Si3")).toBe("F#3 A3 B3");
  expect(read("solfege-ti", "Ti Re C")).toBe("B D C");
  expect(read("letter", "G B D")).toBe("G B D");
  expect(scope.unread).toEqual([]);
  expect(read("german", "C Bis Cs X")).toBe("C");
  expect(scope.unread).toEqual(["Bis", "Cs", "X"]);
  // Every note it can write in its box reads back as itself.
  const all = [..."CDEFGAB"].flatMap((l) =>
    ["", "#", "b", "##", "bb"].map((sign) => l + sign),
  );
  for (const system of ["letter", "german", "solfege", "solfege-ti"]) {
    names.value = system;
    expect(read(system, all.map((n) => say(n)).join(" "))).toBe(all.join(" "));
  }
  // What was saved or a routine gives is in letters, whatever the names.
  expect(readTyped("B3")[0].name).toBe("B3");
});
