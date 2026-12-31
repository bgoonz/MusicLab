import { describe, expect, it } from "vitest";
import {
  LessonReadingSchema,
  type LessonReading,
} from "../../../protocol/src/ai/lesson-picture";
import { checkReading, needsALook, type CheckOptions } from "./checks";

const read = (...blocks: object[]): LessonReading =>
  LessonReadingSchema.parse({
    title: null,
    lessonDate: null,
    blocks: blocks.map((b) => ({
      ...{ picture: 1, at: [0, 0, 500, 100], sure: true },
      ...b,
    })),
  });
/** The problems of one block, as "code what". */
const found = (block: object, options?: CheckOptions) =>
  checkReading(read(block), options)[0]!.map((p) => `${p.code} ${p.what}`);
const x = null;
const grid = (name: string | null, ...frets: (number | null)[]) =>
  found({ kind: "grid", name, frets });
const tab = (notes: string, rhythm = false) =>
  found({ kind: "tab", label: null, notes, rhythm });
const scale = (name: string | null, notes: string) =>
  found({ kind: "scale", name, notes });
const chords = (...bars: string[]) => found({ kind: "chords", bars });

describe("chords", () => {
  it("lets names, repeats, beats and no-chord bars through", () => {
    expect(chords("Cm7", "F7 / / /", "B♭maj7", "%", "N.C.")).toEqual([]);
  });
  it("finds a name it can't read, a crowded bar and a repeat of nothing", () => {
    expect(chords("Cm7", "Fz7")).toEqual(["chord-unknown Fz7"]);
    expect(chords("C D E F G")).toEqual(["bar-crowded C D E F G"]);
    expect(chords("%", "C")).toEqual(["repeat-first %"]);
  });
});

describe("grids", () => {
  it("takes a D7 without its fifth, which chordOf has no name for", () => {
    expect(grid("D7", x, 5, 4, 5, 3, x)).toEqual([]);
    expect(grid("Aø7", 5, x, 5, 5, 4, x)).toEqual([]);
  });
  it("finds the investigation's misread D7: fret 4 instead of 3", () => {
    expect(grid("D7", x, 5, 4, 5, 4, x)).toEqual(["outside Eb"]);
  });
  it("finds a missing third or seventh", () => {
    expect(grid("C", x, 3, x, 0, x, 3)).toEqual(["lacks E"]);
    expect(grid("Cmaj7", x, 3, 2, 0, 1, 0)).toEqual(["lacks B"]);
    expect(grid("C5", x, 3, 5, x, x, x)).toEqual([]);
    expect(grid("Dsus4", x, x, 0, 2, 3, 3)).toEqual([]);
    expect(grid("Bdim7", x, 2, 3, 1, 3, x)).toEqual([]);
  });
  it("finds a grip no hand holds", () => {
    expect(grid("C", x, 3, 2, 12, 1, 0)).toContain("grip x 3 2 12 1 0");
  });
  it("finds the wrong bass, strings that aren't there, and nothing played", () => {
    expect(grid("C/E", 0, 3, 2, 0, 1, 0)).toEqual([]);
    expect(grid("C/E", x, 3, 2, 0, 1, 0)).toEqual(["bass C/E"]);
    expect(grid("C", 0, 0, 0, 3)).toEqual(["strings 0 0 0 3"]);
    expect(grid("C", x, x, x, x, x, x)).toEqual(["empty x x x x x x"]);
  });
  it("asks about a grid without a name", () => {
    expect(grid(null, x, 3, 2, 0, 1, 0)).toEqual(["no-name x 3 2 0 1 0"]);
  });
  it("reads a grid's German name by the rest of the page", () => {
    const bFlat = { kind: "grid", name: "B", frets: [x, 1, 3, 3, 3, 1] };
    const line = (...bars: string[]) => ({ kind: "chords", bars });
    expect(checkReading(read(line("F", "H7"), bFlat))[1]).toEqual([]);
    expect(checkReading(read(line("F", "C7"), bFlat))[1]).not.toEqual([]);
  });
  it("takes another tuning", () => {
    const ukulele = { tuning: ["G4", "C4", "E4", "A4"] };
    const c = { kind: "grid", name: "C", frets: [0, 0, 0, 3] };
    expect(found(c, ukulele)).toEqual([]);
  });
});

describe("tab", () => {
  it("lets ordinary tab through", () => {
    expect(tab("5@3h 7@3 8@2 7@3b | 5@3h 7@3 5@4")).toEqual([]);
    expect(tab("8@2p 5@2 7@4v x@5 5@3s 7@3 5@3+5@2")).toEqual([]);
  });
  it("finds every word parseTab leaves out without saying so", () => {
    expect(tab("5@3 77 8@2")).toEqual(["word 77"]);
    expect(tab("5@3 5@7 25@1 5@3q ||")).toEqual([
      ...["word 5@7", "word 25@1", "word 5@3q", "word ||"],
    ]);
  });
  it("finds a pitch where a place belongs, and a length nobody wrote", () => {
    expect(tab("5@3 G3")).toEqual(["word G3"]);
    expect(tab("5@3+G3")).toEqual(["word 5@3+G3"]);
    expect(tab("5@3:2")).toEqual(["word 5@3:2"]);
  });
  it("finds two frets on one string and a stretch no hand makes", () => {
    expect(tab("5@3+7@3")).toEqual(["string-twice 5@3+7@3"]);
    expect(tab("1@6+12@1")).toEqual(["grip 1@6+12@1"]);
  });
  it("wants a hammer-on to go up and a pull-off to go down, on the same string", () => {
    expect(tab("7@3h 5@3")).toEqual(["hammer 7@3h"]);
    expect(tab("5@3p 7@3")).toEqual(["pull 5@3p"]);
    expect(tab("5@3h 7@2")).toEqual(["hammer 5@3h"]);
    expect(tab("5@3h 8@2 | 7@3")).toEqual([]);
  });
  it("wants bars of one length, but for the first and last", () => {
    expect(tab("5@3 | 5@3:2 7@3:2 | 5@3:4 | 5@3:1", true)).toEqual([]);
    expect(tab("5@3 | 5@3:2 7@3:2 | 5@3:3 | 5@3:1", true)).toEqual([
      "bars 4 3",
    ]);
  });
  it("finds tab with nothing to play", () => {
    expect(tab("| |")).toEqual(["empty | |"]);
  });
});

describe("scales", () => {
  it("lets a scale through that is what it says", () => {
    expect(scale("A minor pentatonic", "5@6 8@6 5@5 7@5")).toEqual([]);
    expect(scale("B♭ Major", "1@5 3@5")).toEqual([]);
    expect(scale("a minor scale", "5@6 7@6")).toEqual([]);
  });
  it("finds a note outside it, a word it can't read and a name it doesn't know", () => {
    expect(scale("A minor pentatonic", "5@6 9@6")).toEqual(["outside 9@6"]);
    expect(scale("C major", "3@5 5")).toEqual(["word 5"]);
    expect(scale("a-Moll", "5@6")).toEqual(["scale-unknown a-Moll"]);
    expect(scale(null, "5@6")).toEqual(["no-name 5@6"]);
  });
});

it("wants a look when the reader has a doubt or a check fails", () => {
  const [sure, unsure] = read(
    { kind: "text", text: "a" },
    { kind: "text", text: "a", sure: false },
  ).blocks;
  expect(needsALook(sure!, [])).toBe(false);
  expect(needsALook(unsure!, [])).toBe(true);
  expect(needsALook(sure!, [{ code: "word", what: "77" }])).toBe(true);
});
