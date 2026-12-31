/**
 * Builds packages/sdk/src/chords/chord-shapes.ts, the guitar and ukulele shapes `lab.voicings.guitar` gives first,
 * from chords-db (MIT, David Rubert): shapes and finger numbers people wrote down. The database has some
 * slips (wrong notes, shapes no hand holds), so each shape is screened here: only the chord's own notes,
 * every note that makes the chord, no string doubled in unison, and a grip one hand can hold.
 *
 *   npx tsx scripts/sounds/scores/build-chord-shapes.ts
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { format } from "prettier";
import {
  grip,
  GUITAR_SCALE,
  shapeRank,
  UKULELE_SCALE,
} from "../../../packages/sdk/src/chords/fretting";
import {
  chordTones,
  shapeKey,
  type ChordTones,
} from "../../../packages/sdk/src/chords/chord-tones";

interface Position {
  frets: number[];
  fingers?: number[];
  baseFret: number;
}
interface Database {
  chords: Record<
    string,
    { key: string; suffix: string; positions: Position[] }[]
  >;
}

/** chords-db's names for chord types, where the app's symbols write them another way. */
const SUFFIXES: Record<string, string> = {
  major: "",
  minor: "m",
  aug7: "7#5",
  aug9: "9#5",
  mmaj7: "mMaj7",
  mmaj7b5: "mMaj7b5",
  mmaj9: "mMaj9",
  mmaj11: "mM11",
};
const TUNINGS = { guitar: [40, 45, 50, 55, 59, 64], ukulele: [67, 60, 64, 69] };
const SCALES = { guitar: GUITAR_SCALE, ukulele: UKULELE_SCALE };
const HIGHEST_FRET = 15;

const require = createRequire(import.meta.url);

type Frets = (number | null)[];

/** The shape chord charts print first, where the order below would start with another one. */
const USUAL: Record<"guitar" | "ukulele", string[]> = {
  guitar: ["x46664", "x68886", "x32030"],
  ukulele: [],
};

/** Shapes every player knows that the database lacks. Moved up the neck, they're the rest of their kind. */
const EXTRAS: Record<"guitar" | "ukulele", [symbol: string, shape: string][]> =
  {
    guitar: [["F", "xx3211:003211"], ...powerChords()],
    ukulele: [],
  };

/** Root, 5th and octave on the three lowest strings, or the next three. */
function powerChords(): [string, string][] {
  const roots = "E F F# G G# A A# B C C# D D#".split(" ");
  return roots.flatMap((root, fret) => {
    const up = (fret + 2).toString(36);
    const at = fret.toString(36);
    const fingers = fret ? "134" : "012";
    const shape = `${at}${up}${up}`;
    return [
      [`${root}5`, `${shape}xxx:${fingers}000`],
      [`${roots[(fret + 5) % 12]}5`, `x${shape}xx:0${fingers}00`],
    ] as [string, string][];
  });
}

const parse = (text: string): Frets =>
  [...text].map((c) => (c === "x" ? null : parseInt(c, 36)));
const write = (frets: Frets) =>
  frets.map((f) => (f === null ? "x" : f.toString(36))).join("");

function build(instrument: "guitar" | "ukulele") {
  const tuning = TUNINGS[instrument];
  const scale = SCALES[instrument];
  const database = JSON.parse(
    readFileSync(
      require.resolve(`@tombatossals/chords-db/lib/${instrument}.json`),
      "utf8",
    ),
  ) as Database;
  // Chord type → root (0–11) → frets → its fingers, and how soon to offer it (lowest first).
  type Roots = Map<string, { fingers: string; rank: number }>[];
  const types = new Map<string, Roots>();
  const dropped: Record<string, number> = {};
  const drop = (reason: string) =>
    (dropped[reason] = (dropped[reason] ?? 0) + 1);
  let kept = 0;

  const lowest = (frets: Frets) =>
    Math.min(...frets.flatMap((f, i) => (f === null ? [] : [tuning[i]! + f])));
  const inside = (frets: Frets) =>
    frets.slice(
      frets.findIndex((f) => f !== null),
      frets.findLastIndex((f) => f !== null) + 1,
    );

  /** Why a shape isn't offered, or "". */
  function fault(frets: Frets, chord: ChordTones, strings: number) {
    const midis = frets.flatMap((f, i) => (f === null ? [] : [tuning[i]! + f]));
    const pcs = new Set(midis.map((m) => m % 12));
    const allowed = new Set([...chord.tones, chord.bass]);
    if ([...pcs].some((pc) => !allowed.has(pc))) return "a wrong note";
    const needed = instrument === "ukulele" ? chord.fourStrings : chord.needed;
    if (!needed.every((pc) => pcs.has(pc))) return "a missing note";
    if (Math.max(...frets.map((f) => f ?? 0)) > HIGHEST_FRET)
      return "too high up the neck";
    if (midis.length < strings) return "too few strings";
    if (instrument === "guitar" && new Set(midis).size < midis.length)
      return "two strings in unison";
    if (inside(frets).filter((f) => f === null).length > 1)
      return "two muted strings inside";
    return grip(frets, scale) ? "" : "no hand holds it";
  }

  /** The chord's bass note lowest before another one. */
  const rank = (frets: Frets, chord: ChordTones) =>
    shapeRank(frets, grip(frets, scale)!.effort) +
    (instrument === "guitar" && lowest(frets) % 12 !== chord.bass ? 6 : 0);

  function add(chord: ChordTones, frets: Frets, given: string, strings = 4) {
    const reason = fault(frets, chord, strings);
    if (reason) return drop(reason);
    const key = shapeKey(chord);
    const roots: Roots =
      types.get(key) ?? Array.from({ length: 12 }, () => new Map());
    types.set(key, roots);
    const shapes = roots[chord.root]!;
    if (shapes.has(write(frets))) return;
    // The finger numbers given, unless one is missing for a fretted note.
    const complete =
      given.length === frets.length &&
      frets.every((f, i) => !!f === given[i]! > "0");
    const fingers = complete
      ? given
      : grip(frets, scale)!
          .fingers.map((f) => f ?? 0)
          .join("");
    const usual = USUAL[instrument].includes(write(frets));
    shapes.set(write(frets), {
      fingers,
      rank: usual ? -Infinity : rank(frets, chord),
    });
    kept++;
  }

  for (const [symbol, text] of EXTRAS[instrument]) {
    const [shape, fingers] = text.split(":");
    add(chordTones(symbol)!, parse(shape!), fingers!, 3);
  }
  for (const entry of Object.values(database.chords).flat()) {
    const slash = /^(m?)\/(.+)$/.exec(entry.suffix);
    const chord = chordTones(
      slash
        ? `${entry.key}${slash[1]}/${slash[2]}`
        : `${entry.key}${SUFFIXES[entry.suffix] ?? entry.suffix}`,
    );
    for (const position of entry.positions) {
      if (!chord) {
        drop("a chord type the app doesn't know");
        continue;
      }
      const frets = position.frets.map((f) =>
        f < 0 ? null : f === 0 ? 0 : f + position.baseFret - 1,
      );
      const fingers = position.fingers?.join("") ?? "";
      if (instrument === "guitar" && lowest(frets) % 12 !== chord.bass) {
        // The database strums strings below the root (Cm as 335543); players leave them out (x35543).
        const trimmed = [...frets];
        const muted = [...fingers];
        for (let i = 0; i < 2 && lowest(trimmed) % 12 !== chord.bass; i++) {
          trimmed[i] = null;
          muted[i] = "0";
        }
        if (lowest(trimmed) % 12 === chord.bass)
          add(chord, trimmed, muted.join(""));
        if (slash) continue;
      }
      add(chord, frets, fingers);
    }
  }
  console.log(`${instrument}: ${kept} shapes kept; left out:`, dropped);
  return Object.fromEntries(
    [...types]
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([key, roots]) => [
        key,
        roots
          .map((shapes) =>
            [...shapes]
              .sort(([, a], [, b]) => a.rank - b.rank)
              .map(([frets, { fingers }]) => `${frets}:${fingers}`)
              .join(" "),
          )
          .join("|"),
      ]),
  );
}

const shapes = { guitar: build("guitar"), ukulele: build("ukulele") };
const file = join(import.meta.dirname, "../../../packages/sdk/src/chords/chord-shapes.ts");
writeFileSync(
  file,
  await format(
    `/**
 * Chord shapes people play, with their fingers: built by scripts/sounds/scores/build-chord-shapes.ts, don't edit.
 *
 * Chord type (semitones above the root, then "/" and the bass when it isn't a chord note) → the twelve
 * roots from C, split by "|" → shapes, the usual one first: frets lowest string first (base 36, x = not
 * played), ":" and the fingers (1 = index … 4 = little, 0 = none).
 *
 * From chords-db 0.5.1, https://github.com/tombatossals/chords-db
 * MIT License, Copyright (c) 2016 David Rubert
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction, including
 * without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the
 * following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or substantial
 * portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT
 * LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO
 * EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
 * IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR
 * THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */
export const CHORD_SHAPES: Record<
  "guitar" | "ukulele",
  Record<string, string>
> = ${JSON.stringify(shapes)};\n`,
    { parser: "typescript" },
  ),
);
