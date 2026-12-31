import { ExcerptSchema } from "@practice-lab/protocol";
import { describe, expect, it } from "vitest";
import { excerptFrom, type ParsedPart, type ParsedScore } from "./musicxml";
import { parseTextTab as readTextTab, tabLineOf, tuningOf } from "./text-tab";

/** A read tab with its notes as they sound, which is how these tests spell them (they are written an octave up). */
const asHeard = (score: ParsedScore): ParsedScore => ({
  ...score,
  parts: score.parts.map(({ transpose, ...part }) => ({
    ...part,
    notes: part.notes.map((note) => ({
      ...note,
      pitches: note.pitches.map((pitch) => pitch + (transpose ?? 0)),
    })),
  })),
});
const parseTextTab = (...args: Parameters<typeof readTextTab>) =>
  asHeard(readTextTab(...args));

const only = (text: string) => parseTextTab(text).parts[0]!;
/** [start, pitches, frets] of each note. */
const notes = (part: ParsedPart) =>
  part.notes.map((n) => [n.start, n.pitches, n.frets]);

describe("finding tab", () => {
  it("knows tab lines from lyrics, chord names and headers", () => {
    expect(tabLineOf("e|-----0---|---------|")).toMatchObject({
      label: "e",
      offset: 1,
      body: "|-----0---|---------|",
    });
    expect(tabLineOf("D#|--3--|")).toMatchObject({ label: "D#", offset: 2 });
    expect(tabLineOf("e--0--3--")).toMatchObject({
      label: "e",
      offset: 1,
      body: "--0--3--",
    });
    expect(tabLineOf("B:--1--|")).toMatchObject({ label: "B", body: "--1--|" });
    expect(tabLineOf("|--0--2--|")).toMatchObject({ label: null, offset: 0 });
    expect(tabLineOf("  e|--0--|   x2 (repeat)")).toMatchObject({
      body: "|--0--|",
    });
    for (const text of [
      "Em    G    D",
      "And I said hello - goodbye",
      "A-ha take on me",
      "Tuning: E A D G B E",
      "[Chorus]",
      "-- play softly --",
      "D|",
      "Am7|-----|",
    ]) {
      expect(tabLineOf(text), text).toBeNull();
    }
  });

  it("reads tuning from the labels, nearest to standard for that many strings", () => {
    expect(tuningOf(["e", "B", "G", "D", "A", "E"])).toEqual([
      40, 45, 50, 55, 59, 64,
    ]);
    expect(tuningOf(["E", "B", "G", "D", "A", "E"])).toEqual([
      40, 45, 50, 55, 59, 64,
    ]);
    expect(tuningOf(["e", "B", "G", "D", "A", "D"])).toEqual([
      38, 45, 50, 55, 59, 64,
    ]); // drop D
    expect(tuningOf(["d#", "A#", "F#", "C#", "G#", "D#"])).toEqual([
      39, 44, 49, 54, 58, 63,
    ]); // half step down
    expect(tuningOf(["Eb", "Bb", "Gb", "Db", "Ab", "Eb"])).toEqual([
      39, 44, 49, 54, 58, 63,
    ]);
    expect(tuningOf(["G", "D", "A", "E"])).toEqual([28, 33, 38, 43]); // bass
    expect(tuningOf(["G", "D", "A", "E", "B"])).toEqual([23, 28, 33, 38, 43]); // 5-string bass
    expect(tuningOf(["e", "B", "G", "D", "A", "E", "B"])).toEqual([
      35, 40, 45, 50, 55, 59, 64,
    ]); // 7-string
    expect(tuningOf(["A", "E", "C", "G"])).toEqual([67, 60, 64, 69]); // ukulele, G on the bottom line
    expect(tuningOf([null, null, null, null, null, null])).toEqual([
      40, 45, 50, 55, 59, 64,
    ]);
    expect(tuningOf(["E4", "B3", "G3", "D3", "A2", "C2"])).toEqual([
      36, 45, 50, 55, 59, 64,
    ]); // octaves written out
  });

  it("keeps low tunings' strings in order, each an octave where it belongs", () => {
    const lowestFirst = (labels: string) => tuningOf(labels.split(" "));
    const tunings: [string, number[]][] = [
      ["B F# D A E A", [33, 40, 45, 50, 54, 59]], // drop A
      ["A E C G D A", [33, 38, 43, 48, 52, 57]], // baritone in A
      ["B F# D A E B", [35, 40, 45, 50, 54, 59]], // baritone in B
      ["D A F C G C", [36, 43, 48, 53, 57, 62]], // drop C
      ["C# G# E B F# B", [35, 42, 47, 52, 56, 61]], // drop B
      ["D A G D A D", [38, 45, 50, 55, 57, 62]], // DADGAD
      ["D B G D G D", [38, 43, 50, 55, 59, 62]], // open G
      ["E C G C G C", [36, 43, 48, 55, 60, 64]], // open C
      ["E B E E E E", [40, 40, 52, 52, 59, 64]], // strings tuned to one note stay so
      ["E B G D A E A", [33, 40, 45, 50, 55, 59, 64]], // 7 strings, drop A
      ["E B G D A E B F#", [30, 35, 40, 45, 50, 55, 59, 64]], // 8 strings
      ["F C G C", [24, 31, 36, 41]], // bass, drop C
      ["D A E B", [23, 28, 33, 38]], // bass, BEAD
      ["C G D A E B", [23, 28, 33, 38, 43, 48]], // 6-string bass
      ["E A D G", [55, 62, 69, 76]], // mandolin
      ["D B G D G", [67, 50, 55, 59, 62]], // banjo
    ];
    for (const [labels, midi] of tunings)
      expect(lowestFirst(labels), labels).toEqual(midi);
  });

  it("reads a line with a long run of spaces quickly (bug hunt 15 December)", () => {
    const line = `e|----0---${" ".repeat(50_000)}-|`;
    const started = performance.now();
    expect(tabLineOf(line)?.body).toBe(line.slice(1));
    expect(tabLineOf("e|--0--|   x2")?.body).toBe("|--0--|");
    expect(performance.now() - started).toBeLessThan(500);
  });

  it("explains text with no tab in it", () => {
    expect(() =>
      parseTextTab("Just some words\nand a chord line\nG  C  D"),
    ).toThrow(/No tab found/);
    expect(() => parseTextTab("e|---|\nB|---|")).toThrow(/No tab found/); // two lines aren't a system
    expect(() =>
      parseTextTab(
        "e|-----|\nB|-----|\nG|-----|\nD|-----|\nA|-----|\nE|-----|",
      ),
    ).toThrow(/no notes/);
  });
});

describe("text tab", () => {
  it("writes guitar and bass an octave above where they sound, as they are read", () => {
    const written = (text: string) => {
      const part = readTextTab(text).parts[0]!;
      return [part.notes[0]!.pitches, part.transpose];
    };
    expect(
      written("e|-----|\nB|-----|\nG|-----|\nD|-----|\nA|-----|\nE|--0--|"),
    ).toEqual([[52], -12]);
    expect(written("G|-----|\nD|-----|\nA|-----|\nE|--0--|")).toEqual([
      [40],
      -12,
    ]);
  });

  it("places notes by column, groups chords and reads hammer-ons and pull-offs", () => {
    const score = parseTextTab(`My Riff
e|-----0---|---------|
B|---1---1-|-3h5p3---|
G|-2-------|-------2-|
D|-2-------|---------|
A|-0-------|---------|
E|---------|---------|`);
    expect(score.title).toBe("My Riff");
    const part = score.parts[0]!;
    expect(part).toMatchObject({
      id: "tab",
      name: "Text tab",
      tuning: [40, 45, 50, 55, 59, 64],
      tempoMarks: [],
    });
    expect(part.capo).toBeUndefined();
    expect(
      part.measures.map((m) => [
        m.number,
        m.start,
        m.length,
        `${m.meter.beats}/${m.meter.unit}`,
        m.key,
        m.clef,
      ]),
    ).toEqual([
      ["1", 0, 4, "4/4", null, "treble"],
      ["2", 4, 4, "4/4", null, "treble"],
    ]);
    expect(
      part.notes.map((n) => [n.start, n.length, n.measure, n.pitches, n.frets]),
    ).toEqual([
      [
        0,
        1,
        0,
        [45, 52, 57],
        [
          { string: 5, fret: 0 },
          { string: 4, fret: 2 },
          { string: 3, fret: 2 },
        ],
      ],
      [1, 1, 0, [60], [{ string: 2, fret: 1 }]],
      [2, 1, 0, [64], [{ string: 1, fret: 0 }]],
      [3, 1, 0, [60], [{ string: 2, fret: 1 }]],
      [4, 1, 1, [62], [{ string: 2, fret: 3, hammer: true }]],
      [5, 1, 1, [64], [{ string: 2, fret: 5, pull: true }]],
      [6, 1, 1, [62], [{ string: 2, fret: 3 }]],
      [7, 1, 1, [57], [{ string: 3, fret: 2 }]],
    ]);
    expect(ExcerptSchema.parse(excerptFrom(part, "My Riff"))).toMatchObject({
      part: "Text tab",
      tuning: [40, 45, 50, 55, 59, 64],
      tempo: null,
    });
  });

  it("reads a messy song: headers, chord lines, lyrics, sections, capo, tempo and several systems", () => {
    const score = parseTextTab(`Smoke Signals - The Example Band
Tabbed by someone
Tuning: Standard (E A D G B E)
Capo 2
Tempo: 120

[Intro]
   G                  D
e|---------3-------|---------2-------|
B|-------0---0-----|-------3---3-----|
G|-----0-------0---|-----2-------2---|
D|-------------0---|---0-------------|
A|-----------------|-----------------|
E|-3---------------|-----------------|

[Verse 1]
G                    D
  I walked along the river, la la
Em             C
  Something something lyrics here

   Em                 C
e|-----------------|---------------0-|
B|-----------------|-------1---1-----|
G|-------0---0-----|-----0-------0---|
D|-----2-------2---|-----------------|
A|---2-------------|---3-------------|
E|-0---------------|-----------------|

// play twice
`);
    expect(score.title).toBe("Smoke Signals - The Example Band");
    const part = score.parts[0]!;
    expect(part.capo).toBe(2);
    expect(part.tempoMarks).toEqual([{ start: 0, bpm: 120 }]);
    expect(part.measures.map((m) => m.number)).toEqual(["1", "2", "3", "4"]);
    // Frets count from the capo; pitches sound 2 semitones higher.
    expect(part.notes[0]).toMatchObject({
      start: 0,
      length: 1,
      pitches: [45],
      frets: [{ string: 6, fret: 3 }],
    });
    // Columns 1, 5, 7, 9, 11 and 13 of 17 (after one dash of padding): beats 1, 2, 2½, 3, 3½, 4.
    expect(
      part.notes
        .filter((n) => n.measure === 0)
        .map((n) => [
          n.start,
          n.frets!.map((f) => `${f!.fret}@${f!.string}`).join(" "),
        ]),
    ).toEqual([
      [0, "3@6"],
      [1, "0@3"],
      [1.5, "0@2"],
      [2, "3@1"],
      [2.5, "0@2"],
      [3, "0@4 0@3"],
    ]);
    expect(
      part.notes
        .filter((n) => n.measure === 2)
        .map((n) => [n.start - 8, n.frets![0]!.fret]),
    ).toEqual([
      [0, 0],
      [0.5, 2],
      [1, 2],
      [1.5, 0],
      [2.5, 0],
      [3, 2],
    ]);
    expect(part.notes.at(-1)).toMatchObject({
      start: 15.5,
      length: 0.5,
      measure: 3,
      pitches: [66],
      frets: [{ string: 1, fret: 0 }],
    });
  });

  it("never takes the capo's fret from the line below", () => {
    const tab = "e|--0--|\nB|-----|\nG|-----|\nD|-----|\nA|-----|\nE|-----|";
    const plain = notes(only(tab));
    for (const header of ["No capo\n120 bpm", "Capo: no capo\n4/4", "Capo:\n3"])
      expect(notes(only(`${header}\n\n${tab}`)), header).toEqual(plain);
    expect(notes(only(`Capo: 3\n\n${tab}`))).not.toEqual(plain);
  });

  it("reads the capo however it is worded", () => {
    const tab = "e|--0--|\nB|-----|\nG|-----|\nD|-----|\nA|-----|\nE|-----|";
    for (const [header, capo] of [
      ["Capo on the 2nd fret", 2],
      ["Capo fret 2", 2],
      ["capo on fret 2", 2],
      ["Capo at the 3rd fret", 3],
      ["Capo: fret 4", 4],
      ["Capo = 2", 2],
      ["Capo on 2nd fret", 2],
      ["No capo, 120 bpm", undefined],
    ] as const)
      expect(only(`${header}\n\n${tab}`).capo, header).toBe(capo);
  });

  it("reads every technique", () => {
    const part = only(` PM-
e|-------------------------|
B|-------------------------|
G|-7b9-7b--5b6r5-----------|
D|-5/7-7\\5-5s7-7~~-x-------|
A|-<12>-[7]-(5)-12-10------|
E|-0-----------------------|`);
    const byString = (string: number) =>
      part.notes.flatMap((n) => n.frets!.filter((f) => f?.string === string));
    expect(byString(3)).toEqual([
      { string: 3, fret: 7, bend: 2, palmMute: true }, // 7b9: up to fret 9's pitch
      { string: 3, fret: 7, bend: 2 }, // 7b: a whole step
      { string: 3, fret: 5, bend: 1 }, // 5b6r5: the release isn't a note
    ]);
    expect(byString(4)).toEqual([
      { string: 4, fret: 5, slide: true, palmMute: true },
      { string: 4, fret: 7 },
      { string: 4, fret: 7, slide: true },
      { string: 4, fret: 5 },
      { string: 4, fret: 5, slide: true },
      { string: 4, fret: 7 },
      { string: 4, fret: 7, vibrato: true },
      { string: 4, fret: 0, mute: true },
    ]);
    expect(byString(5)).toEqual([
      { string: 5, fret: 12, harmonic: true, palmMute: true },
      { string: 5, fret: 7, harmonic: true },
      { string: 5, fret: 5 }, // a ghost note is kept as a note
      { string: 5, fret: 12 }, // two-digit frets
      { string: 5, fret: 10 },
    ]);
    // The palm-mute line covers the first column only.
    expect(byString(6)).toEqual([{ string: 6, fret: 0, palmMute: true }]);
    expect(part.notes[0]).toMatchObject({
      start: 0,
      pitches: [40, 55, 57, 62],
    }); // E 0, D 5, A <12>, G 7
    // Harmonics sound their harmonic: 12 an octave up, 7 an octave and a fifth.
    expect(
      part.notes.find((n) => n.frets?.some((f) => f?.harmonic && f.fret === 7))!
        .pitches,
    ).toContain(45 + 19);
    // The dead note sounds its open string, in a chord with the 10 in its column.
    expect(
      part.notes.find((n) => n.frets?.some((f) => f?.mute))!.pitches,
    ).toEqual([50, 55]);
  });

  it("writes guitar and bass an octave up, and a cello where it sounds", () => {
    const first = (labels: string[]) => {
      const [part] = readTextTab(
        labels
          .map((label, i) => `${label}|-${i === 3 ? 0 : "-"}---|`)
          .join("\n"),
      ).parts;
      return [part!.tuning![0], part!.notes[0]!.pitches[0], part!.transpose];
    };
    expect(first(["G", "D", "A", "E"])).toEqual([28, 40, -12]);
    expect(first(["A3", "D3", "G2", "C2"])).toEqual([36, 36, undefined]);
    // A bass in fifths is still a bass.
    expect(first(["A2", "D2", "G1", "C1"])).toEqual([24, 36, -12]);
  });

  it("reads bass tab, drop D, 7-string and unlabeled tab", () => {
    const bass = only(`G|-----------------|
D|-----------------|
A|-----3-------3---|
E|-0-------0-----5-|`);
    expect(bass).toMatchObject({ tuning: [28, 33, 38, 43] });
    expect(bass.measures[0]!.clef).toBe("bass");
    expect(notes(bass)).toEqual([
      [0, [28], [{ string: 4, fret: 0 }]],
      [1, [36], [{ string: 3, fret: 3 }]],
      [2, [28], [{ string: 4, fret: 0 }]],
      [3, [36], [{ string: 3, fret: 3 }]],
      [3.5, [33], [{ string: 4, fret: 5 }]],
    ]);

    const dropD = only(`e|---------|
B|---------|
G|---------|
D|-0-0-----|
A|-0-0-----|
D|-0-0-3-5-|`);
    expect(dropD.tuning).toEqual([38, 45, 50, 55, 59, 64]);
    expect(dropD.notes[0]!.pitches).toEqual([38, 45, 50]);
    expect(dropD.notes.at(-1)!.pitches).toEqual([43]);

    const seven = only(`e|-------|
B|-------|
G|-------|
D|-------|
A|-------|
E|-------|
B|-0-2-3-|`);
    expect(seven.tuning).toEqual([35, 40, 45, 50, 55, 59, 64]);
    expect(seven.notes.map((n) => [n.pitches[0], n.frets![0]!.string])).toEqual(
      [
        [35, 7],
        [37, 7],
        [38, 7],
      ],
    );

    const unlabeled = only(`|-------0-|
|-----0---|
|---1-----|
|-2-------|
|---------|
|---------|`);
    expect(unlabeled.tuning).toEqual([40, 45, 50, 55, 59, 64]);
    expect(
      notes(unlabeled).map(([start, pitches]) => [start, pitches]),
    ).toEqual([
      [0, [52]],
      [1, [56]],
      [2, [59]],
      [3, [64]],
    ]);
  });

  it("joins systems written with no blank line between, and skips a dashed rule beside them", () => {
    const part = only(`-------------------
e|--0--|
B|--1--|
G|--0--|
D|--2--|
A|--3--|
E|-----|
e|--3--|
B|--0--|
G|--0--|
D|--0--|
A|--2--|
E|--3--|
-------------------`);
    expect(part.measures).toHaveLength(2);
    expect(part.notes.map((n) => [n.start, n.pitches])).toEqual([
      [0, [48, 52, 55, 60, 64]],
      [4, [43, 47, 50, 55, 59, 67]],
    ]);
  });

  it("joins systems with no blank line between when the top and bottom strings are both labelled E", () => {
    const system = "E|--0--|\nB|--1--|\nG|--0--|\nD|--2--|\nA|--3--|\nE|-----|";
    const part = only(`${system}\n${system}\n${system}`);
    expect(part.measures).toHaveLength(3);
    expect(part.notes.map((n) => [n.start, n.pitches])).toEqual(
      [0, 4, 8].map((start) => [start, [48, 52, 55, 60, 64]]),
    );
  });

  it("uses a written time signature, and triplets when they fit", () => {
    const waltz = only(
      `Time: 3/4
e|-0-----0-----|
B|---1-----1---|
G|-----2-----2-|
D|-------------|`.replace(
        /^D.*$/m,
        "D|-------------|\nA|-------------|\nE|-------------|",
      ),
    );
    expect(waltz.measures.map((m) => [m.length, m.meter])).toEqual([
      [3, { beats: 3, unit: 4 }],
    ]);
    expect(waltz.notes.map((n) => n.start)).toEqual([0, 0.5, 1, 1.5, 2, 2.5]);

    const triplets = only(`e|-0-0-0-0-0-0-0-0-0-0-0-0-|
B|-------------------------|
G|-------------------------|
D|-------------------------|
A|-------------------------|
E|-------------------------|`);
    expect(triplets.notes.map((n) => Math.round(n.start * 3))).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11,
    ]);
    expect(triplets.notes[0]!.length).toBeCloseTo(1 / 3, 5);
  });

  it("treats a single-digit fret written one column right of a two-digit fret as one chord", () => {
    const part = only(`e|-12----|
B|--5----|
G|-14----|
D|-------|
A|-------|
E|-------|`);
    expect(notes(part)).toEqual([
      [
        0,
        [64, 69, 76],
        [
          { string: 2, fret: 5 },
          { string: 3, fret: 14 },
          { string: 1, fret: 12 },
        ],
      ],
    ]);
  });

  it("reads tab without bar lines, repeat signs and dense technique runs", () => {
    const unbarred = only(`e-----------------
b-----------------
g-----------------
d-----------------
a---------2---4---
e-0---3-----------`);
    expect(unbarred.tuning).toEqual([40, 45, 50, 55, 59, 64]);
    expect(unbarred.measures).toHaveLength(1);
    expect(notes(unbarred).map(([start, pitches]) => [start, pitches])).toEqual(
      [
        [0, [40]],
        [1, [43]],
        [2, [47]],
        [3, [49]],
      ],
    );

    const repeats = only(`e||:-------------:||-----|  x2
B||:--3h5p3------:||-----|
G||:---------2---:||-----|
D||:-------------:||--0--|
A||:-------------:||-----|
E||:-------------:||-----|`);
    expect(repeats.measures).toHaveLength(2);
    expect(repeats.notes.map((n) => [n.start, n.frets![0]])).toEqual([
      [0, { string: 2, fret: 3, hammer: true }],
      [0.75, { string: 2, fret: 5, pull: true }],
      [1.5, { string: 2, fret: 3 }],
      [2.5, { string: 3, fret: 2 }],
      [4, { string: 4, fret: 0 }],
    ]);
    expect(() =>
      ExcerptSchema.parse(excerptFrom(repeats, "Repeats")),
    ).not.toThrow();
  });

  it("names an untitled paste, and leaves out a passage for another instrument", () => {
    const score = parseTextTab(`e|--0--|
B|--1--|
G|--0--|
D|--2--|
A|--3--|
E|-----|

G|--0--|
D|--2--|
A|--3--|
E|-----|`);
    expect(score.title).toBe("Pasted tab");
    expect(score.parts[0]!.measures).toHaveLength(1);
    expect(
      parseTextTab("e|--0--|\nB|-----|\nG|-----|\nD|-----|", "riff").title,
    ).toBe("riff");
  });
});

describe("what a text tab leaves out", () => {
  it("lists repeats, bend releases and tapping, and nothing for plain tab", () => {
    const part = only(
      [
        "e|-----------------|",
        "B|--------t12p5----|",
        "G|---7b9r7---------|  x2",
        "D|-----------------|",
        "A|-----------------|",
        "E|-0---------------|",
      ].join("\n"),
    );
    expect(part.skipped).toEqual([
      "repeats (bars play once, in order)",
      "1 tapped note",
      "1 bend release",
    ]);
    expect(
      only("e|--0--|\nB|-----|\nG|-----|\nD|-----|\nA|-----|\nE|-----|")
        .skipped,
    ).toBeUndefined();
  });
});
