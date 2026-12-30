/**
 * The round-trip bench's pieces: short scores with known notation, each written as a `SongScore` (ticks,
 * 12 a quarter; packages/sdk/src/song/types.ts). Melody and bass lines are ABC (read with the SDK's own
 * `parseAbc`): excerpts of the bundled public-domain and CC0 tunes in apps/sandbox/public/scores/abc
 * (licences in that folder's CREDITS.md), or tunes written here (CC0, Practice Lab). Comping, bass
 * patterns and drums are generated from a chord chart, so a band piece stays short to write.
 *
 * A third of the pieces are held out (`heldOut`): the report shows them apart, so a writer tuned on the
 * rest can't fool us. Don't tune on them, and don't move a piece between the two sets.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { ChordKey } from "../../../packages/sdk/src/recordings/chord-beats";
import { parseAbc } from "../../../packages/sdk/src/reading/abc";
import {
  barTicks,
  TICKS,
  type DrumName,
  type Meter,
  type ScoreNote,
  type ScorePart,
  type SongScore,
} from "../../../packages/sdk/src/song/types";

const ABC_DIR = fileURLToPath(
  new URL("../../../apps/sandbox/public/scores/abc/", import.meta.url),
);

export type Kind = "melody" | "bass" | "piano" | "band";
/** melody and bass are scored note by note; comp (chords, strums) is scored by its chord symbols only. */
export type Role = "melody" | "bass" | "comp";

export interface PartSpec {
  name: string;
  clef: "treble" | "bass";
  /** A sampled instrument of apps/sandbox/public/sounds/ms-basic. */
  instrument: string;
  role: Role;
  /** A bundled ABC file (cut to the piece's bars) or ABC text. */
  abc?: { file: string } | { text: string };
  /** Generated from the chord chart. */
  gen?: "block" | "strum" | "offbeat" | "bass-rock" | "bass-walk";
  /** Mix level (active RMS before the mix is normalised). */
  level?: number;
}

export interface Piece {
  id: string;
  title: string;
  kind: Kind;
  heldOut: boolean;
  /** Where the notes come from, with the licence. */
  source: string;
  /** Quarter notes a minute. */
  tempo: number;
  /** Full bars to keep (the pickup not counted). */
  bars: number;
  swing?: boolean;
  /** One entry a bar: "C" or two halves "C G". */
  chords?: string[];
  drums?: "rock" | "swing";
  parts: PartSpec[];
}

/** ABC header for the tunes written here. */
const tune = (
  meter: string,
  unit: string,
  key: string,
  body: string,
  tempo = 100,
) => `X:1\nM:${meter}\nL:${unit}\nQ:1/4=${tempo}\nK:${key}\n${body}`;

export const PIECES: Piece[] = [
  // ----- single melody lines -----
  {
    id: "ode-flute",
    title: "Ode to Joy",
    kind: "melody",
    heldOut: false,
    source: "pl-ode-to-joy.abc (Beethoven, CC0 Practice Lab)",
    tempo: 90,
    bars: 8,
    parts: [
      {
        name: "Flute",
        clef: "treble",
        instrument: "flute",
        role: "melody",
        abc: { file: "pl-ode-to-joy.abc" },
      },
    ],
  },
  {
    id: "amazing-grace-violin",
    title: "Amazing Grace",
    kind: "melody",
    heldOut: true,
    source: "pl-amazing-grace.abc (traditional, CC0 Practice Lab)",
    tempo: 84,
    bars: 16,
    parts: [
      {
        name: "Violin",
        clef: "treble",
        instrument: "violin",
        role: "melody",
        abc: { file: "pl-amazing-grace.abc" },
      },
    ],
  },
  {
    id: "greensleeves-sax",
    title: "Greensleeves (6/8)",
    kind: "melody",
    heldOut: false,
    source: "pl-greensleeves.abc (traditional, CC0 Practice Lab)",
    tempo: 75,
    bars: 8,
    parts: [
      {
        name: "Alto sax",
        clef: "treble",
        instrument: "alto-sax",
        role: "melody",
        abc: { file: "pl-greensleeves.abc" },
      },
    ],
  },
  {
    id: "soldiers-joy-violin",
    title: "Soldier's Joy (fast sixteenths)",
    kind: "melody",
    heldOut: false,
    source: "soldiers-joy-fiddle.abc (traditional; Mutopia, public domain)",
    tempo: 120,
    bars: 8,
    parts: [
      {
        name: "Violin",
        clef: "treble",
        instrument: "violin",
        role: "melody",
        abc: { file: "soldiers-joy-fiddle.abc" },
      },
    ],
  },
  {
    id: "fur-elise-piano",
    title: "Für Elise (3/8, right hand)",
    kind: "melody",
    heldOut: false,
    source: "pl-fur-elise.abc (Beethoven, CC0 Practice Lab)",
    tempo: 60,
    bars: 8,
    parts: [
      {
        name: "Piano",
        clef: "treble",
        instrument: "piano",
        role: "melody",
        abc: { file: "pl-fur-elise.abc" },
      },
    ],
  },
  {
    id: "auld-lang-syne-clarinet",
    title: "Auld Lang Syne (slow, pickup, dotted)",
    kind: "melody",
    heldOut: true,
    source: "pl-auld-lang-syne.abc (traditional, CC0 Practice Lab)",
    tempo: 60,
    bars: 8,
    parts: [
      {
        name: "Clarinet",
        clef: "treble",
        instrument: "clarinet",
        role: "melody",
        abc: { file: "pl-auld-lang-syne.abc" },
      },
    ],
  },
  {
    id: "triplets-trumpet",
    title: "Triplet tune",
    kind: "melody",
    heldOut: false,
    source: "written for the bench (CC0)",
    tempo: 132,
    bars: 8,
    parts: [
      {
        name: "Trumpet",
        clef: "treble",
        instrument: "trumpet",
        role: "melody",
        abc: {
          text: tune(
            "4/4",
            "1/8",
            "F",
            "F2 A2 c2 (3cdc | B2 G2 E2 C2 | (3DEF (3GAB c4 | A4 z2 F2 |\n" +
              "G2 (3GAG F2 E2 | F2 A2 (3c=Bc d2 | c2 (3BAG F2 E2 | F6 z2 |]",
          ),
        },
      },
    ],
  },
  {
    id: "swing-sax",
    title: "Swing line (swung eighths)",
    kind: "melody",
    heldOut: true,
    source: "written for the bench (CC0)",
    tempo: 144,
    bars: 8,
    swing: true,
    parts: [
      {
        name: "Tenor sax",
        clef: "treble",
        instrument: "tenor-sax",
        role: "melody",
        abc: {
          text: tune(
            "4/4",
            "1/8",
            "Bb",
            "z B, D F G F D B, | C D E G F2 D2 | z F G A B A G F | G4- G2 z2 |\n" +
              "z B, D F G B A G | F D E C D2 B,2 | C E D C B, A, G, B, | B,6 z2 |]",
          ),
        },
      },
    ],
  },
  {
    id: "syncopation-guitar",
    title: "Syncopated line",
    kind: "melody",
    heldOut: false,
    source: "written for the bench (CC0)",
    tempo: 104,
    bars: 8,
    parts: [
      {
        name: "Electric guitar",
        clef: "treble",
        instrument: "electric-guitar",
        role: "melody",
        abc: {
          text: tune(
            "4/4",
            "1/8",
            "G",
            "G2 B3 d2 B | c2 e3 d2 c | B A G- G4 A | B6 z2 |\n" +
              "z G B d- d2 e2 | d B G A- A2 F2 | G A B c- c2 A2 | G6 z2 |]",
          ),
        },
      },
    ],
  },
  {
    id: "leaps-flute",
    title: "Fast: repeated notes, leaps, rests",
    kind: "melody",
    heldOut: false,
    source: "written for the bench (CC0)",
    tempo: 168,
    bars: 8,
    parts: [
      {
        name: "Flute",
        clef: "treble",
        instrument: "flute",
        role: "melody",
        abc: {
          text: tune(
            "4/4",
            "1/8",
            "D",
            "d d d z A A A z | d' a f d A2 z2 | B B B z e e e z | g' e c A E2 z2 |\n" +
              "F F F z d d d z | a f d A F2 z2 | G B e g b2 a2 | d'2 z2 d2 z2 |]",
          ),
        },
      },
    ],
  },
  // ----- bass lines -----
  {
    id: "ode-bass",
    title: "Ode to Joy (bass clef)",
    kind: "bass",
    heldOut: false,
    source: "pl-ode-bass.abc (Beethoven, CC0 Practice Lab)",
    tempo: 90,
    bars: 8,
    parts: [
      {
        name: "Bass",
        clef: "bass",
        instrument: "electric-bass",
        role: "bass",
        abc: { file: "pl-ode-bass.abc" },
      },
    ],
  },
  {
    id: "menuet-cello",
    title: "Bach, Cello Suite 1, Menuet I (3/4)",
    kind: "bass",
    heldOut: true,
    source: "bach-cello-suite-1-menuet-1.abc (Mutopia, public domain)",
    tempo: 120,
    bars: 8,
    parts: [
      {
        name: "Cello",
        clef: "bass",
        instrument: "cello",
        role: "bass",
        abc: { file: "bach-cello-suite-1-menuet-1.abc" },
      },
    ],
  },
  {
    id: "walking-bass",
    title: "Walking bass",
    kind: "bass",
    heldOut: false,
    source: "written for the bench (CC0)",
    tempo: 112,
    bars: 8,
    parts: [
      {
        name: "Bass",
        clef: "bass",
        instrument: "acoustic-bass",
        role: "bass",
        abc: {
          text: tune(
            "4/4",
            "1/4",
            "C clef=bass",
            "C,, E,, G,, A,, | F,, A,, C, E, | A,, C, E, G, | D, A,, F,, G,, |\n" +
              "C,, E,, G,,/A,,/ B,, | A,, F,, D,, F,, | G,, B,, D, F, | E, z C,,2 |]",
          ),
        },
      },
    ],
  },
  // ----- solo piano, two hands -----
  {
    id: "minuet-piano",
    title: "Minuet in G, two hands (3/4)",
    kind: "piano",
    heldOut: false,
    source:
      "pl-minuet-in-g.abc (Petzold, CC0 Practice Lab); left hand written for the bench (CC0)",
    tempo: 100,
    bars: 8,
    parts: [
      {
        name: "Right hand",
        clef: "treble",
        instrument: "piano",
        role: "melody",
        abc: { file: "pl-minuet-in-g.abc" },
      },
      {
        name: "Left hand",
        clef: "bass",
        instrument: "piano",
        role: "bass",
        level: 0.07,
        abc: {
          text: tune(
            "3/4",
            "1/4",
            "G clef=bass",
            "G,,2 A,, | B,,3 | C,3 | B,,3 | A,,3 | G,,3 | D, B,, G,, | D,2 D,, |]",
          ),
        },
      },
    ],
  },
  {
    id: "ballad-piano",
    title: "Ballad, melody over broken chords",
    kind: "piano",
    heldOut: true,
    source: "written for the bench (CC0)",
    tempo: 72,
    bars: 8,
    chords: ["C", "Am", "F", "G", "C", "Am", "Dm G", "C"],
    parts: [
      {
        name: "Right hand",
        clef: "treble",
        instrument: "piano",
        role: "melody",
        abc: {
          text: tune(
            "4/4",
            "1/4",
            "C",
            "E2 G2 | A3 G | F A c A | G4 | e d c G | A3/2 G/ E2 | F E D G | C4 |]",
          ),
        },
      },
      {
        name: "Left hand",
        clef: "bass",
        instrument: "piano",
        role: "bass",
        level: 0.06,
        abc: {
          text: tune(
            "4/4",
            "1/8",
            "C clef=bass",
            "C,, G,, E, G,, C,, G,, E, G,, | A,,, E,, C, E,, A,,, E,, C, E,, | F,,, C,, A,, C,, F,,, C,, A,, C,, | G,,, D,, B,, D,, G,,, D,, B,, D,, |\n" +
              "C,, G,, E, G,, C,, G,, E, G,, | A,,, E,, C, E,, A,,, E,, C, E,, | D,, A,, F, A,, G,,, D,, B,, D,, | C,, G,, C,4 z2 |]",
          ),
        },
      },
    ],
  },
  // ----- guitar strum with a melody -----
  {
    id: "strum-melody",
    title: "Strummed guitar with a melody",
    kind: "band",
    heldOut: false,
    source: "written for the bench (CC0)",
    tempo: 96,
    bars: 8,
    chords: ["G", "D", "Em", "C", "G", "D", "C D", "G"],
    parts: [
      {
        name: "Melody",
        clef: "treble",
        instrument: "nylon-guitar",
        role: "melody",
        level: 0.12,
        abc: {
          text: tune(
            "4/4",
            "1/8",
            "G",
            "B2 d2 d2 B2 | A2 F2 A4 | G2 B2 e2 d2 | c4 E4 |\n" +
              "B2 d2 g2 f2 | e2 d2 A4 | c2 B2 A2 F2 | G6 z2 |]",
          ),
        },
      },
      {
        name: "Strum",
        clef: "treble",
        instrument: "steel-guitar",
        role: "comp",
        gen: "strum",
        level: 0.06,
      },
    ],
  },
  // ----- melody, bass, chords and drums -----
  {
    id: "band-pop",
    title: "Band: melody, bass, piano, drums",
    kind: "band",
    heldOut: false,
    source: "written for the bench (CC0)",
    tempo: 112,
    bars: 12,
    chords: ["D", "A", "Bm", "G", "D", "A", "G", "A", "D", "Bm", "G A", "D"],
    drums: "rock",
    parts: [
      {
        name: "Alto sax",
        clef: "treble",
        instrument: "alto-sax",
        role: "melody",
        level: 0.12,
        abc: {
          text: tune(
            "4/4",
            "1/8",
            "D",
            "z2 F2 A2 F2 | E2 E2 E4 | F2 D2 B,2 D2 | D4 z4 |\n" +
              "z2 F2 A2 d2 | c2 B A- A4 | B2 A2 G2 F2 | E6 z2 |\n" +
              "F2 F2 F E D2 | D2 F2 B2 A2 | G2 B2 A2 c2 | d6 z2 |]",
          ),
        },
      },
      {
        name: "Bass",
        clef: "bass",
        instrument: "electric-bass",
        role: "bass",
        gen: "bass-rock",
      },
      {
        name: "Piano",
        clef: "treble",
        instrument: "piano",
        role: "comp",
        gen: "block",
        level: 0.05,
      },
    ],
  },
  {
    id: "band-shuffle",
    title: "Band: swung blues, walking bass",
    kind: "band",
    heldOut: true,
    source: "written for the bench (CC0)",
    tempo: 120,
    bars: 12,
    swing: true,
    chords: [
      "F7",
      "Bb7",
      "F7",
      "F7",
      "Bb7",
      "Bb7",
      "F7",
      "F7",
      "C7",
      "Bb7",
      "F7",
      "C7",
    ],
    drums: "swing",
    parts: [
      {
        name: "Trumpet",
        clef: "treble",
        instrument: "trumpet",
        role: "melody",
        level: 0.12,
        abc: {
          text: tune(
            "4/4",
            "1/8",
            "F",
            "z2 F A c2 A F | =B c B G F4 | z2 F A c2 d c | A6 z2 |\n" +
              "z2 B d f2 d B | d c B G F4 | z2 F A c2 A F | A6 z2 |\n" +
              "G2 A B c2 e2 | d c B A G4 | F2 A c F2 z2 | z8 |]",
          ),
        },
      },
      {
        name: "Bass",
        clef: "bass",
        instrument: "acoustic-bass",
        role: "bass",
        gen: "bass-walk",
      },
      {
        name: "Electric piano",
        clef: "treble",
        instrument: "electric-piano",
        role: "comp",
        gen: "offbeat",
        level: 0.05,
      },
    ],
  },
];

// ---------------------------------------------------------------------------------------------------

const LETTERS: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};
const pcOf = (name: string) =>
  (LETTERS[name[0]!]! + (name[1] === "#" ? 1 : name[1] === "b" ? 11 : 0)) %
  12;
const NAMES = [
  "C",
  "C#",
  "D",
  "Eb",
  "E",
  "F",
  "F#",
  "G",
  "Ab",
  "A",
  "Bb",
  "B",
];

/** "G" → G major, "Am" → A minor (a piece's key as `parseAbc` names it). */
export function keyOf(name: string | null): ChordKey | null {
  if (!name) return null;
  const m = /^([A-G][#b]?)(m?)/.exec(name);
  if (!m) return null;
  const tonic = pcOf(m[1]!);
  const mode = m[2] ? "minor" : "major";
  return { tonic, mode, name: `${NAMES[tonic]} ${mode}`, confidence: 1 };
}

interface ReadLine {
  meter: Meter;
  key: string | null;
  /** Ticks. */
  pickup: number;
  notes: ScoreNote[];
}

function readAbc(source: { file: string } | { text: string }): ReadLine {
  const text =
    "file" in source
      ? readFileSync(join(ABC_DIR, source.file), "utf8")
      : source.text;
  const tune = parseAbc(text);
  if (tune.meter.unit !== 4 && tune.meter.unit !== 8)
    throw new Error(`${tune.title}: meter /${tune.meter.unit}`);
  const meter: Meter = { beats: tune.meter.beats, beatType: tune.meter.unit };
  const bar = barTicks(meter);
  const first = Math.round((tune.barStarts?.[0] ?? 0) * TICKS);
  const pickup = first > 0 && first < bar ? first : 0;
  const notes = tune.notes.map((n) => {
    const start = n.start * TICKS;
    const length = n.length * TICKS;
    if (
      Math.abs(start - Math.round(start)) > 1e-6 ||
      Math.abs(length - Math.round(length)) > 1e-6
    )
      throw new Error(`${tune.title}: a note off the 12-tick grid`);
    return {
      start: Math.round(start) - pickup,
      length: Math.round(length),
      midi: n.midi,
    };
  });
  return { meter, key: tune.key, pickup, notes };
}

interface Chord {
  root: number;
  tones: number[];
}
function chordOf(symbol: string): Chord {
  const m = /^([A-G][#b]?)(m7|maj7|m|7)?$/.exec(symbol);
  if (!m) throw new Error(`Unknown chord ${symbol}`);
  const root = pcOf(m[1]!);
  const q = m[2] ?? "";
  const tones =
    q === "m"
      ? [0, 3, 7]
      : q === "7"
        ? [0, 4, 7, 10]
        : q === "m7"
          ? [0, 3, 7, 10]
          : q === "maj7"
            ? [0, 4, 7, 11]
            : [0, 4, 7];
  return { root, tones };
}

/** Each chord of a chart with its span in ticks: a bar, or its two halves. */
export function chordSpans(chords: string[], meter: Meter) {
  const bar = barTicks(meter);
  const spans: { start: number; length: number; text: string }[] = [];
  chords.forEach((cell, b) => {
    const parts = cell.split(" ");
    const each = bar / parts.length;
    parts.forEach((text, i) =>
      spans.push({ start: b * bar + i * each, length: each, text }),
    );
  });
  return spans;
}

/** The chord's tones as close as possible around `centre`, one each. */
function voicing(chord: Chord, centre: number) {
  return chord.tones
    .map((t) => {
      const pc = (chord.root + t) % 12;
      let m = centre - 6 + ((pc - (centre - 6) + 120) % 12);
      if (m > centre + 6) m -= 12;
      return m;
    })
    .sort((a, b) => a - b);
}

/** Open-guitar-like voicing: root low, then fifth, root, third, fifth (six strings, E2 to E4). */
function guitarVoicing(chord: Chord) {
  const root = 40 + ((chord.root - 4 + 12) % 12); // E2..D#3
  const third = chord.tones[1]!;
  return [root, root + 7, root + 12, root + 12 + third, root + 19, root + 24];
}

function generate(
  gen: NonNullable<PartSpec["gen"]>,
  chords: string[],
  meter: Meter,
): ScoreNote[] {
  const out: ScoreNote[] = [];
  const add = (start: number, length: number, midis: number[]) => {
    for (const midi of midis) out.push({ start, length, midi });
  };
  for (const span of chordSpans(chords, meter)) {
    const chord = chordOf(span.text);
    const bassRoot = 28 + ((chord.root - 4 + 12) % 12); // E1..D#2
    const { start: s, length: len } = span;
    switch (gen) {
      case "block": {
        const v = voicing(chord, 58);
        for (let t = 0; t < len; t += 24) add(s + t, Math.min(24, len - t), v);
        break;
      }
      case "strum": {
        const v = guitarVoicing(chord);
        // Down, down-up, up, down-up across a 4/4 bar (half of it for a half-bar chord).
        const pattern =
          len >= 48
            ? [
                [0, 12],
                [12, 6],
                [18, 12],
                [30, 6],
                [36, 6],
                [42, 6],
              ]
            : [
                [0, 12],
                [12, 6],
                [18, 6],
              ];
        for (const [at, l] of pattern) add(s + at!, l!, v);
        break;
      }
      case "offbeat": {
        const v = voicing(chord, 62);
        for (let t = 12; t < len; t += 24) add(s + t, 6, v);
        break;
      }
      case "bass-rock": {
        if (len >= 48) {
          add(s, 18, [bassRoot]);
          add(s + 18, 6, [bassRoot]);
          add(s + 24, 12, [bassRoot + 7]);
          add(s + 36, 12, [bassRoot + 12]);
        } else {
          add(s, 12, [bassRoot]);
          add(s + 12, 12, [bassRoot + 7]);
        }
        break;
      }
      case "bass-walk": {
        const steps = [0, chord.tones[1]!, 7, 9];
        for (let i = 0; i * 12 < len; i++)
          add(s + i * 12, 12, [bassRoot + steps[i % 4]!]);
        break;
      }
    }
  }
  return out.sort((a, b) => a.start - b.start || a.midi - b.midi);
}

const DRUMS: Record<"rock" | "swing", { at: number; drums: DrumName[] }[]> = {
  rock: [
    { at: 0, drums: ["kick", "hat"] },
    { at: 6, drums: ["hat"] },
    { at: 12, drums: ["snare", "hat"] },
    { at: 18, drums: ["hat"] },
    { at: 24, drums: ["kick", "hat"] },
    { at: 30, drums: ["kick", "hat"] },
    { at: 36, drums: ["snare", "hat"] },
    { at: 42, drums: ["hat"] },
  ],
  swing: [
    { at: 0, drums: ["kick", "hat"] },
    { at: 12, drums: ["snare", "hat"] },
    { at: 18, drums: ["hat"] },
    { at: 24, drums: ["kick", "hat"] },
    { at: 36, drums: ["snare", "hat"] },
    { at: 42, drums: ["hat"] },
  ],
};

export interface TruthPart extends ScorePart {
  role: Role | "drums";
  instrument: string;
  level?: number;
}

export interface PieceTruth {
  piece: Piece;
  score: SongScore & { parts: TruthPart[] };
  /** Names of the parts scored note by note (melody and bass roles). */
  scored: string[];
}

/** The piece as written: its SongScore, with each part's role and instrument. */
export function truthOf(piece: Piece): PieceTruth {
  const lines = piece.parts.map((p) => (p.abc ? readAbc(p.abc) : null));
  const lead = lines.find(Boolean);
  if (!lead) throw new Error(`${piece.id}: no ABC part`);
  const meter = lead.meter;
  const bar = barTicks(meter);
  const end = piece.bars * bar;
  const pickup = lead.pickup;
  const parts: TruthPart[] = piece.parts.map((spec, i) => {
    let notes: ScoreNote[];
    const line = lines[i];
    if (line) {
      if (line.meter.beats !== meter.beats || line.pickup !== pickup)
        throw new Error(`${piece.id}: parts disagree on meter or pickup`);
      notes = line.notes;
    } else {
      if (!spec.gen || !piece.chords)
        throw new Error(`${piece.id}: ${spec.name} has no notes`);
      notes = generate(spec.gen, piece.chords, meter);
    }
    notes = notes
      .filter((n) => n.start < end && n.start >= -pickup)
      .map((n) => ({ ...n, length: Math.min(n.length, end - n.start) }));
    return {
      name: spec.name,
      clef: spec.clef,
      notes,
      role: spec.role,
      instrument: spec.instrument,
      level: spec.level,
    };
  });
  if (piece.drums) {
    const hits: { start: number; drums: DrumName[] }[] = [];
    for (let b = 0; b < piece.bars; b++)
      for (const h of DRUMS[piece.drums])
        hits.push({ start: b * bar + h.at, drums: h.drums });
    parts.push({
      name: "Drums",
      clef: "percussion",
      notes: [],
      hits,
      role: "drums",
      instrument: "drums",
    });
  }
  const chords: SongScore["chords"] = [];
  if (piece.chords)
    for (const span of chordSpans(piece.chords, meter))
      if (chords.at(-1)?.text !== span.text)
        chords.push({ start: span.start, text: span.text });
  return {
    piece,
    scored: parts
      .filter((p) => p.role === "melody" || p.role === "bass")
      .map((p) => p.name),
    score: {
      title: piece.title,
      key: keyOf(lead.key),
      tempo: piece.tempo,
      meter,
      pickup,
      bars: piece.bars,
      parts,
      chords,
      sections: [],
      ...(piece.swing ? { swing: true } : {}),
    },
  };
}
