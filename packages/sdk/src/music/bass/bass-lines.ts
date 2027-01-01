import { Chord, Interval, Note } from "tonal";
import { splitSlash } from "../../chords/chord-symbol";
import { walkingBass } from "./bass";
import type { BassStyle } from "../feel";

/**
 * Bass lines by style for one chord segment: which degree on which beat, resolved against the chord
 * and the next chord (approach notes lead into it). Pure.
 */

export interface BassNote {
  /** Beats from the segment's start. */
  beat: number;
  /** MIDI note. */
  midi: number;
  /** Length in beats. */
  duration: number;
  velocity: number;
  /** A dead note (a muted thump). */
  muted?: boolean;
}

/** Bass register: E1 (28) to G3 (55). */
const LOW = 28;
const HIGH = 55;
const EPS = 1e-6;

/**
 * A degree in a rhythm cell: R root, 5 fifth, 8 octave, 3 third, 7 seventh, 6 sixth, b7 flat seventh
 * (over a major 7th chord its own, as the keys hold it), A an approach into the next chord (or the fifth when the chord doesn't change).
 */
export type Degree = "R" | "5" | "8" | "3" | "7" | "6" | "b7" | "A" | "-8";
export type BassCell = [
  beat: number,
  degree: Degree,
  duration: number,
  velocity: number,
  muted?: boolean,
];

/** Rhythm cells per style, one bar of 4/4. Several per style; the bar number picks one. */
const CELLS: Partial<Record<BassStyle, BassCell[][]>> = {
  pop: [
    [
      [0, "R", 0.9, 0.85],
      [1, "R", 0.45, 0.6],
      [1.5, "R", 0.45, 0.55],
      [2, "5", 0.9, 0.7],
      [3, "R", 0.45, 0.65],
      [3.5, "A", 0.45, 0.6],
    ],
    [
      [0, "R", 1.4, 0.85],
      [1.5, "R", 0.45, 0.55],
      [2, "R", 0.9, 0.7],
      [3, "8", 0.45, 0.6],
      [3.5, "A", 0.45, 0.6],
    ],
    [
      [0, "R", 0.9, 0.85],
      [1, "5", 0.9, 0.6],
      [2, "8", 0.9, 0.7],
      [3, "5", 0.45, 0.6],
      [3.5, "A", 0.45, 0.62],
    ],
  ],
  rock: [
    [
      [0, "R", 0.45, 0.9],
      [0.5, "R", 0.45, 0.6],
      [1, "R", 0.45, 0.7],
      [1.5, "R", 0.45, 0.6],
      [2, "R", 0.45, 0.8],
      [2.5, "R", 0.45, 0.6],
      [3, "R", 0.45, 0.7],
      [3.5, "R", 0.45, 0.6],
    ],
    [
      [0, "R", 0.45, 0.9],
      [0.5, "R", 0.45, 0.6],
      [1, "R", 0.45, 0.7],
      [1.5, "R", 0.45, 0.6],
      [2, "R", 0.45, 0.8],
      [2.5, "R", 0.45, 0.6],
      [3, "5", 0.45, 0.7],
      [3.5, "A", 0.45, 0.65],
    ],
  ],
  funk: [
    [
      [0, "R", 0.4, 0.95],
      [0.75, "R", 0.2, 0.3, true],
      [1, "8", 0.2, 0.7],
      [1.5, "R", 0.2, 0.55],
      [1.75, "b7", 0.2, 0.6],
      [2.5, "R", 0.4, 0.75],
      [3, "R", 0.2, 0.3, true],
      [3.25, "5", 0.2, 0.6],
      [3.5, "8", 0.2, 0.7],
      [3.75, "A", 0.2, 0.55],
    ],
    [
      [0, "R", 0.6, 0.95],
      [0.75, "R", 0.2, 0.55],
      [1.25, "R", 0.2, 0.3, true],
      [1.5, "8", 0.2, 0.75],
      [2, "R", 0.2, 0.3, true],
      [2.25, "R", 0.4, 0.7],
      [3, "b7", 0.2, 0.6],
      [3.25, "8", 0.2, 0.65],
      [3.5, "5", 0.2, 0.55],
      [3.75, "A", 0.2, 0.55],
    ],
  ],
  bossa: [
    [
      [0, "R", 1.4, 0.8],
      [1.5, "R", 0.45, 0.55],
      [2, "5", 1.4, 0.7],
      [3.5, "5", 0.45, 0.55],
    ],
    [
      [0, "R", 1.4, 0.8],
      [1.5, "R", 0.45, 0.55],
      [2, "-8", 1.4, 0.7],
      [3.5, "A", 0.45, 0.55],
    ],
  ],
  latin: [
    [
      [0, "R", 0.9, 0.8],
      [1.5, "5", 0.9, 0.65],
      [2.5, "R", 0.45, 0.6],
      [3, "8", 0.45, 0.65],
      [3.5, "A", 0.45, 0.6],
    ],
  ],
  reggae: [
    [
      [0, "R", 0.7, 0.8],
      [1.5, "5", 0.45, 0.6],
      [2.5, "R", 0.45, 0.65],
      [3, "3", 0.45, 0.6],
      [3.5, "5", 0.45, 0.55],
    ],
    [
      [0, "R", 1.4, 0.8],
      [2, "8", 0.45, 0.6],
      [2.5, "b7", 0.45, 0.55],
      [3, "5", 0.9, 0.6],
    ],
  ],
  motown: [
    [
      [0, "R", 0.7, 0.85],
      [0.75, "R", 0.2, 0.55],
      [1.5, "5", 0.45, 0.6],
      [2, "8", 0.7, 0.7],
      [2.75, "8", 0.2, 0.5],
      [3, "5", 0.45, 0.6],
      [3.5, "A", 0.45, 0.6],
    ],
    [
      [0, "R", 0.9, 0.85],
      [1, "3", 0.45, 0.6],
      [1.5, "5", 0.45, 0.6],
      [2, "6", 0.9, 0.65],
      [3, "5", 0.45, 0.6],
      [3.5, "A", 0.45, 0.6],
    ],
  ],
  ballad: [
    [
      [0, "R", 1.9, 0.75],
      [2, "5", 1.4, 0.6],
      [3.5, "A", 0.45, 0.55],
    ],
    [
      [0, "R", 2.9, 0.75],
      [3, "8", 0.9, 0.55],
    ],
  ],
  disco: [
    [
      [0, "R", 0.4, 0.85],
      [0.5, "8", 0.4, 0.7],
      [1, "R", 0.4, 0.75],
      [1.5, "8", 0.4, 0.7],
      [2, "R", 0.4, 0.8],
      [2.5, "8", 0.4, 0.7],
      [3, "R", 0.4, 0.75],
      [3.5, "8", 0.4, 0.7],
    ],
    [
      [0, "R", 0.4, 0.85],
      [0.5, "8", 0.4, 0.7],
      [1, "R", 0.4, 0.75],
      [1.5, "8", 0.4, 0.7],
      [2, "5", 0.4, 0.8],
      [2.5, "8", 0.4, 0.7],
      [3, "b7", 0.4, 0.72],
      [3.5, "A", 0.4, 0.7],
    ],
  ],
  boogie: [
    [
      [0, "R", 0.45, 0.85],
      [0.5, "3", 0.45, 0.6],
      [1, "5", 0.45, 0.7],
      [1.5, "6", 0.45, 0.6],
      [2, "b7", 0.45, 0.75],
      [2.5, "6", 0.45, 0.6],
      [3, "5", 0.45, 0.7],
      [3.5, "3", 0.45, 0.6],
    ],
    [
      [0, "R", 0.45, 0.85],
      [0.5, "R", 0.45, 0.55],
      [1, "3", 0.45, 0.7],
      [1.5, "3", 0.45, 0.55],
      [2, "5", 0.45, 0.75],
      [2.5, "5", 0.45, 0.55],
      [3, "6", 0.45, 0.7],
      [3.5, "5", 0.45, 0.6],
    ],
    [
      [0, "R", 0.45, 0.85],
      [0.5, "3", 0.45, 0.6],
      [1, "5", 0.45, 0.7],
      [1.5, "6", 0.45, 0.6],
      [2, "8", 0.45, 0.75],
      [2.5, "6", 0.45, 0.6],
      [3, "5", 0.45, 0.7],
      [3.5, "A", 0.45, 0.62],
    ],
  ],
  "hip-hop": [
    [
      [0, "R", 1.6, 0.85],
      [1.75, "R", 0.2, 0.55],
      [2.5, "R", 0.9, 0.7],
      [3.5, "-8", 0.45, 0.6],
    ],
    [
      [0, "R", 2.2, 0.85],
      [2.5, "R", 0.4, 0.6],
      [3, "b7", 0.45, 0.6],
      [3.5, "A", 0.45, 0.6],
    ],
    [
      [0, "R", 0.9, 0.85],
      [1.5, "R", 0.9, 0.65],
      [2.75, "8", 0.2, 0.55],
      [3, "R", 0.9, 0.7],
    ],
  ],
};

function chroma(name: string | undefined) {
  if (!name) return null;
  const c = Note.chroma(name);
  return c === undefined || Number.isNaN(c) ? null : c;
}

/** Root (or slash bass) pitch class, and the chord's tones as semitones above its root. */
export function chordParts(symbol: string) {
  const [main, slash] = splitSlash(symbol);
  const chord = Chord.get(main!);
  if (chord.empty || !chord.tonic) return null;
  const tonic = chroma(chord.tonic)!;
  const semis = new Set(
    chord.intervals.map((i) => (((Interval.semitones(i) ?? 0) % 12) + 12) % 12),
  );
  return { tonic, bass: chroma(slash) ?? tonic, semis };
}

/**
 * The chord's own third and fifth, as semitones above its root: a sus chord's fourth or second stands in
 * for the third, a power chord has only its fifth, and the fifth is flat or sharp when the chord's is.
 */
export function chordSteps({ semis }: { semis: ReadonlySet<number> }) {
  const fifth = [7, 6, 8].find((s) => semis.has(s)) ?? 7;
  const third = [4, 3, 5, 2].find((s) => semis.has(s)) ?? fifth;
  return { third, fifth };
}

/**
 * The note that answers the root in a two-beat bass: the chord's own fifth (flat or sharp when the chord
 * has it so), or, over a slash bass (A7/C#), the chord's root. Below `root`, or above it when that would
 * go under `low`. Pure.
 */
export function answerBelow(symbol: string, root: number, low = LOW): number {
  const p = chordParts(symbol);
  const fifth = p ? chordSteps(p).fifth : 7;
  const pc = !p || p.bass === p.tonic ? root + fifth : p.tonic;
  const up = (((pc - root) % 12) + 12) % 12;
  return root - (12 - up) >= low ? root - (12 - up) : root + up;
}

/** The octave of `pc` nearest `near`, inside the bass register. */
export function nearestInBass(pc: number, near: number) {
  let best = LOW + ((((pc - LOW) % 12) + 12) % 12);
  for (let m = best; m <= HIGH; m += 12)
    if (Math.abs(m - near) < Math.abs(best - near)) best = m;
  return best;
}

export interface BassBarOptions {
  /** Beats in the segment (default 4). */
  beats?: number;
  /** The bar number (picks a cell, turns the walking shapes). */
  bar?: number;
  /** The last bass note played (MIDI), so lines stay in one place. */
  previous?: number;
  /** Picks the rhythm cell (an index into the style's cells) instead of the bar number. */
  choose?: (cells: readonly BassCell[][]) => number;
}

/** One line, one note at a time: none rings into the note after it, or past the end of its chord. */
export function oneAtATime(notes: BassNote[], beats: number): BassNote[] {
  const line = [...notes].sort((a, b) => a.beat - b.beat);
  return line.map((note, i) => ({
    ...note,
    duration: Math.min(
      note.duration,
      (line[i + 1]?.beat ?? Math.max(beats, note.beat + EPS)) - note.beat,
    ),
  }));
}

/**
 * A cell in a longer segment (5/4, 6/8): it begins again after its four beats, and its approach into the
 * next chord waits for the end (the root holds its place in the middle).
 */
function longCell(cell: BassCell[], beats: number): BassCell[] {
  const lead = cell.find(([, degree]) => degree === "A");
  const leadAt = lead ? beats - 4 + lead[0] : beats;
  const notes: BassCell[] = [];
  for (let from = 0; from < beats; from += 4)
    for (const [beat, degree, ...rest] of cell)
      if (from + beat < leadAt - EPS)
        notes.push([from + beat, degree === "A" ? "R" : degree, ...rest]);
  if (lead) notes.push([leadAt, "A", lead[2], lead[3]]);
  return notes;
}

/**
 * The bass notes for one chord segment in a style. Cells are written for 4/4: a shorter segment keeps
 * the notes that fit and ends on an approach, a longer one begins the cell again. Pure.
 */
export function bassLine(
  style: BassStyle,
  symbol: string,
  next: string,
  options: BassBarOptions = {},
): BassNote[] {
  const beats = Math.max(1, options.beats ?? 4);
  const bar = Math.max(0, Math.floor(options.bar ?? 0));
  const p = chordParts(symbol);
  if (!p) return [];
  // Near the last note, but pulled toward the middle of the bass (D2) so lines don't drift up or down.
  const root = nearestInBass(
    p.bass,
    options.previous === undefined ? 38 : (options.previous + 38) / 2,
  );

  if (style === "walking") {
    const line = walkingBass(symbol, next || symbol, {
      beats: Math.max(1, Math.round(beats)),
      previous: options.previous,
      bar,
    });
    const notes = line.map((midi, i) => ({
      beat: i,
      midi,
      duration: 0.95,
      velocity: i === 0 ? 0.8 : 0.66,
    }));
    return oneAtATime(notes, beats);
  }
  if (style === "roots" || style === "two-beat" || !CELLS[style]) {
    const notes: BassNote[] = [
      {
        beat: 0,
        midi: root,
        duration: Math.min(beats, 2) * 0.95,
        velocity: 0.8,
      },
    ];
    // Every second beat, to the end of a longer bar (5/4, 6/8).
    for (let beat = 2; beats >= 4 && beat < beats - EPS; beat += 2) {
      notes.push({
        beat,
        midi:
          style === "two-beat" && beat % 4 === 2
            ? answerBelow(symbol, root)
            : root,
        duration: Math.min(1.9, (beats - beat) * 0.95),
        velocity: 0.62,
      });
    }
    return notes;
  }

  const n = chordParts(next) ?? p;
  const changes = n.bass !== p.bass || next !== symbol;
  const target = nearestInBass(n.bass, root);
  const { third, fifth } = chordSteps(p);
  const seventh = p.semis.has(10) ? 10 : p.semis.has(11) ? 11 : 10;
  // Over a slash chord (C/G) the bass is already a chord tone: it stays on it, as a pedal.
  const pedal = p.bass !== p.tonic;
  const up = (semitones: number) => {
    const m = pedal ? root : root + semitones;
    return m > HIGH ? m - 12 : m;
  };
  const resolve = (degree: Degree, at: number): number => {
    switch (degree) {
      case "R":
        return root;
      case "5":
        return up(fifth);
      case "8":
        return root + 12 <= HIGH + 5 ? root + 12 : root;
      case "-8":
        return root - 12 >= LOW
          ? root - 12
          : root + 7 <= HIGH
            ? root + 7
            : root;
      case "3":
        return up(third);
      case "6":
        return up(9);
      case "7":
        return up(seventh);
      case "b7":
        return up(seventh);
      case "A": {
        if (!changes)
          return bar % 2
            ? up(fifth)
            : root + 12 <= HIGH + 5
              ? root + 12
              : up(fifth);
        // A half step below or above the next root, or its fifth, by the bar.
        const choice = (bar + Math.round(at * 2)) % 3;
        const approach =
          choice === 0
            ? target - 1
            : choice === 1
              ? target + 1
              : target + 7 <= HIGH
                ? target + 7
                : target - 5;
        return approach < LOW
          ? approach + 12
          : approach > HIGH + 5
            ? approach - 12
            : approach;
      }
    }
  };
  const cells = CELLS[style]!;
  const chosen = options.choose ? options.choose(cells) : bar;
  const cell =
    cells[((Math.floor(chosen) % cells.length) + cells.length) % cells.length]!;
  const fitted =
    beats > 4
      ? longCell(cell, beats)
      : beats === 4
        ? cell
        : cell.filter(([b]) => b < beats - 1e-6);
  const notes = fitted.map(([beat, degree, duration, velocity, muted]) => ({
    beat,
    midi: resolve(degree, beat),
    duration: Math.min(duration, beats - beat),
    velocity,
    ...(muted ? { muted: true } : {}),
  }));
  // A short segment (two chords in a bar) still leads into the next one on its last half beat.
  if (
    beats < 4 &&
    changes &&
    beats >= 1.5 &&
    !notes.some((note) => note.beat >= beats - 0.5 - 1e-6)
  ) {
    notes.push({
      beat: beats - 0.5,
      midi: resolve("A", beats - 0.5),
      duration: 0.45,
      velocity: 0.6,
    });
  }
  return oneAtATime(notes, beats);
}
