import { Chord, Note } from "tonal";
import { splitSlash } from "../chords/chord-symbol";
import { fitBar, type Pattern } from "./patterns";
import { mulberry32, seedNumber } from "../theory/random";
import { bassLine, chordParts, chordSteps, type BassNote } from "./bass/bass-lines";
import { drumBar } from "./drums/drummer";
import {
  shapeVelocity,
  swingBeat,
  timingOffset,
  type BassStyle,
  type Feel,
  type Role,
} from "./feel";
import {
  energyAt,
  kickBass,
  KICK_STYLES,
  pickWeighted,
  swingForTempo,
  variantWeights,
  walkingLine,
  type Form,
} from "./players";
import { recordedBar, recordedFillAt, type RecordedGroove } from "./drums/recorded";
import { compBar, type RecordedComp } from "./comping/recorded-comp";
import { findPhrase, type BassPhrases } from "./bass/walking-phrases";
import { voiceFor } from "./comping/voicing";

/**
 * The arranger: one bar of a band (drums, bass, comping) as performed events. It turns a groove, a
 * comping rhythm and the chords into what a drummer, a bassist and a pianist or guitarist would play:
 * voiced and voice-led chords, a bass line in the style, fills at phrase ends, swing, push and pull
 * against the beat and dynamics. Pure: the same bar and seed always give the same events, so it can
 * be tested, rendered offline or exported as MIDI.
 */

export interface ArrangedEvent {
  role: Role;
  /** Beats from the bar's start, swung (where the note is heard, before `nudge`). */
  beat: number;
  /** Seconds to move from the beat: the player's feel. */
  nudge: number;
  /** Length in beats. */
  duration: number;
  velocity: number;
  drum?: string;
  /** MIDI notes (one for bass, several for a chord). */
  notes?: number[];
  /** Spread the chord's notes over this many seconds, low to high (negative: high to low, an up strum). */
  strum?: number;
  muted?: boolean;
  /** The chord symbol this event plays (comping and bass). */
  chord?: string;
}

export interface ArrangeState {
  /** The last comping voicing (MIDI). */
  voicing: number[] | null;
  /** The last bass note (MIDI). */
  bass: number | undefined;
  /** The chord the last bar pushed (played early): this bar's downbeat leaves it out. "" for none. */
  pushed: string;
  /** The last bass and comping patterns chosen, newest last, so none comes round twice running. */
  recentBass?: number[];
  recentComp?: number[];
  /** The chord the last bar ended on. */
  lastChord?: string;
  /** The rest of a recorded bass phrase chosen earlier, bar after bar, with the chords it was chosen for. */
  walkPlan?: { bar: number; chords: string; notes: BassNote[] }[];
  /** Recorded bass bars heard lately, so a phrase doesn't come round again soon. */
  recentPhrases?: string[];
}

export const initialArrangeState = (): ArrangeState => ({
  voicing: null,
  bass: undefined,
  pushed: "",
});

export interface Segment {
  symbol: string;
  /** Beat in the bar where the chord starts. */
  beat: number;
  beats: number;
}

export interface ArrangeBarInput {
  bar: number;
  beats: number;
  /** The bar's chords. */
  segments: Segment[];
  /** The first chord of the next bar ("" if none). */
  next: string;
  feel: Feel;
  /** Swing to use instead of the feel's (lab.clock's, when a tool sets it). */
  swing?: number;
  groove: Pattern | null;
  /**
   * A real drummer's bars for this groove (see recorded.ts): played instead of `groove` in 4/4 when
   * the feel is on (humanize ≥ 0.5) and no swing is forced; the bass and chords take the drummer's swing.
   */
  recorded?: RecordedGroove | null;
  comping: Pattern | null;
  /**
   * A real guitarist's strumming for this style (see recorded-comp.ts): played instead of `comping`
   * in 4/4 when the players are live. The notes are still the band's voicing of each chord.
   */
  recordedComp?: RecordedComp | null;
  /** The comping instrument is a guitar: strums go down and up, and may take only some strings. */
  compGuitar?: boolean;
  /** The comping rhythm's name, so the arranger can vary it (see COMP_VARIANTS). */
  compingName?: string;
  /** The bass style, or false for none. */
  bass: BassStyle | false;
  /** Crash on the downbeat. */
  crash?: boolean;
  /** 0 = played exactly on the grid with the pattern's velocities; 1 = the full feel (default). */
  humanize?: number;
  /** Seed for the bar's variations (default: the bar number). */
  seed?: string | number;
  /**
   * Real walking-bass phrases (see walking-phrases.ts): a walking bass plays them, matched to the
   * chart, when the players are live in 4/4. Missing or no fit: the bass walks by rule.
   */
  bassPhrases?: { walking?: BassPhrases | null; twoFeel?: BassPhrases | null };
  /** The next bars' chords (up to four), so a recorded phrase can span several bars and lead into the one after. */
  upcoming?: Segment[][];
  /** Which bars those are, where they don't just count on (a loop goes back to its first bar). */
  upcomingBars?: number[];
  /** The tempo, for timing that depends on it (swing evens out as it rises). */
  bpm?: number;
  /** Where the bar sits in the chart, so the band can build over a pass and from pass to pass. */
  form?: Form;
  /**
   * false = the written parts only: one pattern by bar number, no bass on the kick (as before
   * December 2026). Default: the players choose (see players.ts), when the feel is on (humanize ≥ 0.5).
   */
  players?: boolean;
}

/**
 * A comping hit: where, how long, how hard, and which of the voicing's notes ("top": the top two, as a
 * pianist's right hand fills; "low": the bottom two). The whole voicing when left out.
 */
type CompCell = [
  beat: number,
  duration: number,
  velocity: number,
  part?: "top" | "low",
];

/** Triplet eighths, for the 12/8 and shuffle cells. */
const T1 = 1 / 3;
const T2 = 2 / 3;

/** Comping rhythms a player varies between, by comping name (4/4). A cell at 3.5 anticipates the next chord. */
export const COMP_VARIANTS: Record<string, CompCell[][]> = {
  charleston: [
    [
      [0, 1.2, 0.68],
      [1.5, 0.4, 0.55],
    ],
    [
      [0.5, 0.4, 0.55],
      [2, 1.2, 0.62],
    ],
    [
      [1, 0.4, 0.55],
      [2.5, 0.9, 0.6],
    ],
    [
      [0, 0.4, 0.62],
      [2.5, 0.4, 0.55],
      [3.5, 0.5, 0.6],
    ],
    [
      [1.5, 0.4, 0.55],
      [3, 0.8, 0.6],
    ],
    [
      [1, 1.2, 0.58],
      [3.5, 0.5, 0.6],
    ],
  ],
  anticipation: [
    [
      [0, 1.4, 0.7],
      [1.5, 0.9, 0.55],
      [2.5, 0.4, 0.5],
      [3, 0.9, 0.6],
    ],
    [
      [0, 2.4, 0.7],
      [2.5, 0.4, 0.5],
      [3, 0.4, 0.55],
      [3.5, 0.5, 0.6],
    ],
    [
      [0, 0.9, 0.7],
      [1, 0.9, 0.55],
      [2, 0.9, 0.62],
      [3, 0.4, 0.55],
      [3.5, 0.5, 0.6],
    ],
    [
      [0, 0.5, 0.7],
      [2, 0.5, 0.6],
      [2.75, 0.4, 0.5],
      [3.25, 0.7, 0.55],
    ],
  ],
  pulse: [
    [
      [0, 0.45, 0.8],
      [0.5, 0.45, 0.5],
      [1, 0.45, 0.65],
      [1.5, 0.45, 0.5],
      [2, 0.45, 0.72],
      [2.5, 0.45, 0.5],
      [3, 0.45, 0.65],
      [3.5, 0.45, 0.5],
    ],
    [
      [0, 0.95, 0.8],
      [1, 0.45, 0.6],
      [1.5, 0.95, 0.6],
      [2.5, 0.45, 0.55],
      [3, 0.45, 0.62],
      [3.5, 0.5, 0.62],
    ],
  ],
  funk: [
    [
      [0.5, 0.2, 0.7],
      [1.5, 0.2, 0.6],
      [2, 0.2, 0.55],
      [2.5, 0.2, 0.7],
      [3.5, 0.2, 0.65],
    ],
    [
      [0.5, 0.2, 0.7],
      [1.25, 0.2, 0.55],
      [1.75, 0.2, 0.6],
      [2.5, 0.2, 0.7],
      [3.25, 0.2, 0.55],
      [3.75, 0.2, 0.6],
    ],
    [
      [0, 0.2, 0.7],
      [0.75, 0.2, 0.55],
      [1.5, 0.2, 0.65],
      [2.25, 0.2, 0.55],
      [3, 0.2, 0.6],
      [3.5, 0.2, 0.6],
    ],
    // Round 1: "needs to be even funkier rhythmically": sixteenth stabs with ghosted chops between.
    [
      [0, 0.15, 0.7],
      [0.5, 0.1, 0.3, "top"],
      [0.75, 0.15, 0.6],
      [1.5, 0.15, 0.62],
      [1.75, 0.1, 0.32, "top"],
      [2.5, 0.15, 0.66],
      [3.25, 0.1, 0.34, "top"],
      [3.5, 0.15, 0.62],
    ],
    [
      [0.25, 0.1, 0.34, "top"],
      [0.5, 0.2, 0.68],
      [1.25, 0.1, 0.32, "top"],
      [1.75, 0.2, 0.64],
      [2.5, 0.15, 0.62],
      [2.75, 0.1, 0.34, "top"],
      [3.5, 0.15, 0.6],
      [3.75, 0.12, 0.5],
    ],
    [
      [0, 0.25, 0.72],
      [0.5, 0.1, 0.3, "top"],
      [0.75, 0.15, 0.6],
      [1.5, 0.1, 0.34, "top"],
      [2, 0.25, 0.68],
      [2.75, 0.15, 0.6],
      [3.25, 0.1, 0.34, "top"],
      [3.75, 0.12, 0.56],
    ],
  ],
  sustain: [
    [[0, 3.9, 0.58]],
    [
      [0, 2.4, 0.58],
      [2.5, 1.4, 0.48],
    ],
    [
      [0, 1.9, 0.58],
      [2, 1.9, 0.5],
    ],
  ],
  bossa: [
    [
      [0, 0.7, 0.6],
      [0.75, 0.4, 0.5],
      [1.5, 0.9, 0.55],
      [2.5, 0.4, 0.5],
      [3.25, 0.7, 0.55],
    ],
    [
      [0, 1.4, 0.6],
      [1.5, 0.4, 0.5],
      [2.25, 0.7, 0.55],
      [3.5, 0.5, 0.55],
    ],
  ],
  "half notes": [
    [
      [0, 1.9, 0.65],
      [2, 1.9, 0.55],
    ],
    [
      [0, 1.4, 0.65],
      [1.5, 0.4, 0.5],
      [2, 1.9, 0.55],
    ],
  ],
  /**
   * Slow blues in 12/8 (round 1: "the rhythm the keyboard is playing is very boring"): held chords on
   * 1 and 3 with right-hand triplet pickups, the backbeat answered, a triplet run into the next bar.
   */
  "12/8 blues": [
    [
      [0, 1.6, 0.56],
      [1 + T2, 0.3, 0.42, "top"],
      [2, 1.6, 0.52],
      [3 + T2, 0.3, 0.42, "top"],
    ],
    [
      [0, 0.9, 0.55],
      [1, 0.3, 0.36, "top"],
      [1 + T1, 0.3, 0.4, "top"],
      [1 + T2, 0.3, 0.46],
      [2, 1.9, 0.52],
    ],
    [
      [T2, 0.3, 0.44, "top"],
      [1, 0.9, 0.54],
      [2 + T2, 0.3, 0.44, "top"],
      [3, 0.9, 0.52],
    ],
    [
      [0, 2.9, 0.5],
      [3, 0.3, 0.38, "top"],
      [3 + T1, 0.3, 0.42, "top"],
      [3 + T2, 0.3, 0.48],
    ],
    [
      [0, 0.6, 0.54],
      [T2, 0.3, 0.4, "top"],
      [1, 0.6, 0.5],
      [1 + T2, 0.3, 0.4, "top"],
      [2, 0.6, 0.52],
      [2 + T2, 0.3, 0.4, "top"],
      [3, 0.6, 0.5],
      [3 + T2, 0.3, 0.44],
    ],
  ],
  /**
   * Shuffle on keys (round 1: "boring... weird sustain on the chords"): short chops on the beat and
   * its last triplet, never held into the next one.
   */
  shuffle: [
    [
      [0, 0.45, 0.6],
      [T2, 0.22, 0.42],
      [1, 0.45, 0.55],
      [1 + T2, 0.22, 0.42],
      [2, 0.45, 0.58],
      [2 + T2, 0.22, 0.42],
      [3, 0.45, 0.55],
      [3 + T2, 0.22, 0.42],
    ],
    [
      [T2, 0.22, 0.48],
      [1, 0.45, 0.58],
      [2 + T2, 0.22, 0.48],
      [3, 0.45, 0.58],
    ],
    [
      [0, 0.45, 0.6],
      [1, 0.45, 0.52],
      [1 + T2, 0.22, 0.46, "top"],
      [2 + T2, 0.22, 0.46, "top"],
      [3, 0.45, 0.56],
    ],
    [
      [0, 1.3, 0.58],
      [1 + T2, 0.22, 0.46],
      [2 + T2, 0.22, 0.46],
      [3 + T2, 0.3, 0.52],
    ],
  ],
  /** Gospel in 12/8: triplet runs up to the backbeat, held chords, the right hand answering. */
  gospel: [
    [
      [0, 0.9, 0.64],
      [1, 0.3, 0.42, "top"],
      [1 + T1, 0.3, 0.48, "top"],
      [1 + T2, 0.3, 0.56],
      [2, 0.9, 0.62],
      [3, 0.3, 0.42, "top"],
      [3 + T1, 0.3, 0.48, "top"],
      [3 + T2, 0.3, 0.58],
    ],
    [
      [0, 1.9, 0.62],
      [2, 0.6, 0.6],
      [2 + T2, 0.3, 0.5, "top"],
      [3, 0.6, 0.58],
      [3 + T2, 0.3, 0.56],
    ],
    [
      [0, 0.6, 0.64],
      [T2, 0.3, 0.46, "top"],
      [1, 0.6, 0.6],
      [1 + T2, 0.3, 0.46, "top"],
      [2, 1.6, 0.62],
      [3 + T2, 0.3, 0.58],
    ],
    [
      [0, 1.2, 0.62],
      [1 + T2, 0.3, 0.5],
      [2, 0.3, 0.44, "top"],
      [2 + T1, 0.3, 0.48, "top"],
      [2 + T2, 0.6, 0.58],
      [3 + T2, 0.3, 0.56],
    ],
  ],
  /**
   * Disco keys (round 1: "the keyboards do not sound like disco"): pumping eighths with the off-beats
   * leaning in, and syncopated stabs that push the bar.
   */
  offbeats: [
    [
      [0, 0.35, 0.48],
      [0.5, 0.3, 0.62],
      [1, 0.35, 0.44],
      [1.5, 0.3, 0.62],
      [2, 0.35, 0.48],
      [2.5, 0.3, 0.62],
      [3, 0.35, 0.44],
      [3.5, 0.3, 0.62],
    ],
    [
      [0, 0.3, 0.56],
      [0.75, 0.2, 0.5],
      [1.5, 0.4, 0.6],
      [2.5, 0.3, 0.6],
      [3.25, 0.2, 0.48],
      [3.5, 0.4, 0.6],
    ],
    [
      [0.5, 0.3, 0.6],
      [1, 0.2, 0.4, "top"],
      [1.5, 0.3, 0.6],
      [2.5, 0.3, 0.6],
      [3, 0.2, 0.4, "top"],
      [3.5, 0.3, 0.6],
    ],
    [
      [0, 0.6, 0.56],
      [1, 0.2, 0.42, "top"],
      [1.5, 0.2, 0.55],
      [2, 0.2, 0.42, "top"],
      [2.5, 0.6, 0.6],
      [3.5, 0.3, 0.58],
    ],
  ],
  /** Fusion: held chords pushed off the beat, a different push each bar. */
  fusion: [
    [
      [0, 0.7, 0.56],
      [0.75, 1, 0.5],
      [1.75, 0.7, 0.5],
      [2.5, 0.4, 0.46],
      [3, 1, 0.5],
    ],
    [
      [0, 2, 0.56],
      [2.75, 0.5, 0.5],
      [3.5, 0.5, 0.48],
    ],
    [
      [0.5, 1, 0.54],
      [2, 0.4, 0.46],
      [2.75, 1.2, 0.54],
    ],
    [
      [0, 0.3, 0.56],
      [0.75, 0.3, 0.46],
      [1.5, 1.5, 0.54],
      [3.25, 0.6, 0.5],
    ],
  ],
  /** A ballad's held chords, a little more present than "sustain" (round 1: quiet). */
  ballad: [
    [[0, 3.9, 0.68]],
    [
      [0, 2.4, 0.68],
      [2.5, 1.4, 0.58],
    ],
    [
      [0, 1.9, 0.68],
      [2, 1.9, 0.6],
    ],
    [
      [0, 1.4, 0.66],
      [1.5, 0.5, 0.5, "top"],
      [2, 1.9, 0.6],
    ],
  ],
};

/**
 * The boogie's upper note above the root for each shuffle eighth of a bar: 5 5 6 6 (b7 b7) 6 6. A chord
 * without a perfect fifth (m7b5, dim, aug) keeps to its own fifth.
 */
const BOOGIE: number[][] = [
  [7, 7, 9, 9, 7, 7, 9, 9],
  [7, 7, 9, 9, 10, 10, 9, 9],
  [7, 9, 7, 9, 7, 9, 10, 9],
];

/** A chord symbol's root as a pitch class (0–11), or null. */
function rootClass(symbol: string): number | null {
  if (!symbol) return null;
  const root = Chord.get(splitSlash(symbol)[0]!).tonic;
  return root ? Note.chroma(root) : null;
}

const EPS = 1e-6;

/** The chord sounding at a beat of the bar. */
const chordAt = (segments: Segment[], beat: number) =>
  segments.findLast((s) => s.beat <= beat + EPS)?.symbol ?? "";

/** The beat after `beat` where the chord changes (or stops, at N.C.), or the bar's end. */
const changeAfter = (segments: Segment[], beat: number, beats: number) => {
  const now = chordAt(segments, beat);
  return (
    segments.find((s) => s.beat > beat + EPS && s.symbol !== now)?.beat ?? beats
  );
};

/**
 * A comping rhythm fitted to the bar's chords: a hit held over a chord change ends there, and a chord
 * no hit falls on is struck where it arrives. A bar of one chord keeps its rhythm as written.
 */
function fitToChords(
  cells: readonly CompCell[],
  segments: Segment[],
  beats: number,
): CompCell[] {
  if (!cells.length) return [];
  const fitted = cells.map(([beat, duration, velocity, part]): CompCell => {
    const change = changeAfter(segments, beat, beats);
    const length =
      change < beats ? Math.min(duration, change - beat) : duration;
    return part ? [beat, length, velocity, part] : [beat, length, velocity];
  });
  const loudest = Math.max(...cells.map(([, , velocity]) => velocity));
  const longest = Math.max(...cells.map(([, duration]) => duration));
  segments.forEach((segment, i) => {
    if (!i || !segment.symbol || segment.symbol === segments[i - 1]!.symbol)
      return;
    const end = changeAfter(segments, segment.beat, beats);
    if (cells.some(([beat]) => beat >= segment.beat - EPS && beat < end - EPS))
      return;
    fitted.push([
      segment.beat,
      Math.min(longest, (end - segment.beat) * 0.95),
      loudest * 0.95,
    ]);
  });
  return fitted.sort((a, b) => a[0] - b[0]);
}

/** A hit this many beats ahead of its beat still belongs to it (a drummer's own time). */
const AHEAD = 0.13;

/**
 * An arranged bar played only from beat `from` up to beat `to` (Infinity: to its end), for a loop that starts
 * or ends inside it. A chord or bass note already sounding at `from` is struck there. Beats stay the bar's. Pure.
 */
export function clipBar(
  events: readonly ArrangedEvent[],
  from: number,
  to: number,
): ArrangedEvent[] {
  const clipped = events
    .filter((e) => (from === 0 || e.beat >= from - AHEAD) && e.beat < to - 0.05)
    .map((e) => {
      const beat = from === 0 ? e.beat : Math.max(from, e.beat);
      return { ...e, beat, duration: Math.min(e.duration, to - beat) };
    });
  if (from > 0)
    for (const role of ["bass", "comp"] as const) {
      if (clipped.some((e) => e.role === role && e.beat < from + AHEAD))
        continue;
      const held = events.findLast(
        (e) => e.role === role && e.beat < from - AHEAD,
      );
      const until = held ? Math.min(to, held.beat + held.duration) : 0;
      if (held && until > from + 0.2)
        clipped.push({ ...held, beat: from, duration: until - from });
    }
  return clipped.sort((a, b) => a.beat - b.beat);
}

export function arrangeBar(
  input: ArrangeBarInput,
  state: ArrangeState = initialArrangeState(),
): { events: ArrangedEvent[]; state: ArrangeState } {
  const { bar, beats, feel, segments } = input;
  const amount = Math.min(1, Math.max(0, input.humanize ?? 1));
  const recorded =
    input.recorded &&
    input.groove &&
    beats === 4 &&
    amount >= 0.5 &&
    input.swing === undefined
      ? input.recorded
      : null;
  const lively = amount >= 0.5 && input.players !== false;
  const energy = lively ? energyAt(input.form) : 0.6;
  const swing =
    (input.swing ??
      recorded?.swing ??
      (lively ? swingForTempo(feel.swing, input.bpm) : feel.swing)) * amount;
  const random = mulberry32(seedNumber(`${input.seed ?? ""}:${bar}`));
  const events: ArrangedEvent[] = [];
  const place = (beat: number) => swingBeat(beat, swing, feel.swingStep);
  const nudge = (role: Role) =>
    amount > 0 ? timingOffset(feel, role, random, amount) : 0;
  const velocity = (v: number, beat: number) =>
    amount > 0 ? shapeVelocity(v, beat, beats, feel, random, amount) : v;
  const next = { ...state };
  // Louder as the band opens up; a small range, so a tool's own volumes still decide the mix.
  const lift = lively ? 0.93 + 0.12 * energy : 1;
  const remember = (list: number[] | undefined, value: number) => [
    ...(list ?? []).slice(-2),
    value,
  ];
  let drumHits: ReturnType<typeof recordedBar> | null = null;

  // Drums: the recorded drummer as played (their own time and dynamics), else the pattern with a feel.
  if (recorded) {
    drumHits = recordedBar(recorded, {
      bar,
      next: random,
      crash: input.crash,
    });
    for (const hit of drumHits) {
      // A touch of spread so a bar never comes round exactly the same.
      const spread = (random() * 2 - 1) * (hit.velocity <= 0.35 ? 0.015 : 0.03);
      events.push({
        role: "drums",
        // Nothing sounds before the band's first downbeat.
        beat: bar === 0 ? Math.max(0, hit.beat) : hit.beat,
        nudge: 0,
        duration: 0.25,
        velocity: Math.min(1, Math.max(0.05, hit.velocity + spread)),
        drum: hit.drum,
      });
    }
  } else if (input.groove) {
    for (const hit of drumBar(input.groove, {
      beats,
      bar,
      feel,
      next: random,
      crash: input.crash,
    })) {
      // A drummer's hands are steadier than the rest of the band, and the kick sits right on the beat.
      // On the downbeat the drummer is the anchor: never early.
      const offset =
        hit.drum === "kick" ? nudge("drums") * 0.5 : nudge("drums");
      events.push({
        role: "drums",
        beat: place(hit.beat),
        nudge: hit.beat < 1e-6 ? Math.max(0, offset) : offset,
        duration: 0.25,
        velocity: velocity(hit.velocity, hit.beat),
        drum: hit.drum,
      });
    }
  }

  // Bass: on the drummer's kick where the style does that, else a line in the style, chord by chord.
  if (input.bass) {
    const style = input.bass as BassStyle;
    // A written line still leans on the notes the drummer's kick lands with.
    const withKick = (beat: number) =>
      lively && drumHits
        ? drumHits.some(
            (hit) =>
              hit.drum === "kick" &&
              hit.velocity >= 0.4 &&
              Math.abs(hit.beat - beat) < 0.13,
          )
          ? 0.07
          : -0.02
        : 0;
    const pushBass = (
      note: BassNote,
      beat: number,
      chord: string,
      played: boolean,
    ) => {
      events.push({
        role: "bass",
        beat: played ? (bar === 0 ? Math.max(0, beat) : beat) : place(beat),
        // With the kick: only a hair of spread, the drummer's time is already in the beat.
        nudge: played
          ? (random() * 2 - 1) * 0.003
          : nudge("bass") -
            (lively && style === "walking" && (input.bpm ?? 0) > 160
              ? Math.min(0.008, (input.bpm! - 160) / 15000)
              : 0),
        duration: note.duration,
        velocity: Math.min(
          1,
          velocity(note.velocity, beat) * lift + (played ? 0 : withKick(beat)),
        ),
        notes: [note.midi],
        chord,
        ...(note.muted ? { muted: true } : {}),
      });
    };
    const named = segments
      .map((segment, i) => ({
        ...segment,
        next: segments[i + 1]?.symbol || input.next || segment.symbol,
      }))
      .filter((segment) => segment.symbol);
    const locked =
      lively && drumHits && beats === 4 && KICK_STYLES.has(style)
        ? kickBass(drumHits, named, {
            style,
            previous: next.bass,
            energy,
            fill: Boolean(recorded && recordedFillAt(recorded, bar)),
            next: random,
          })
        : [];
    // A walking bass in 4/4: a real player's phrase that fits the chart, when there is one.
    let phrased: BassNote[] | null = null;
    if (
      lively &&
      style === "walking" &&
      beats === 4 &&
      !locked.length &&
      // A recorded phrase covers the whole bar, so a bar with N.C. in it is walked by rule.
      named.length === segments.length &&
      input.bassPhrases
    ) {
      const form = input.form;
      const twoFeel = Boolean(
        feel.fills === "jazz" &&
        form &&
        form.pass === 0 &&
        form.length >= 8 &&
        form.index < form.length - 2,
      );
      const library = twoFeel
        ? input.bassPhrases.twoFeel
        : input.bassPhrases.walking;
      const key = (list: { symbol: string; beat: number }[]) =>
        list.map((s) => `${s.beat}:${s.symbol}`).join(" ");
      const planned = state.walkPlan?.[0];
      if (planned?.bar === bar && planned.chords === key(named)) {
        phrased = planned.notes;
        next.walkPlan = state.walkPlan!.slice(1);
      } else if (library) {
        next.walkPlan = undefined;
        // The chart's next bars, as far as they are plain 4/4 bars with chords.
        const bars: { symbol: string; beat: number }[][] = [named];
        const barAfter = (i: number) => input.upcomingBars?.[i] ?? bar + i + 1;
        for (const upcoming of input.upcoming ?? []) {
          const known = upcoming.filter((s) => s.symbol);
          if (
            !known.length ||
            known.length !== upcoming.length ||
            bars.length >= 4
          )
            break;
          // A two-feel phrase stops where the band starts walking.
          if (
            twoFeel &&
            form &&
            form.index + barAfter(bars.length - 1) - bar >= form.length - 2
          )
            break;
          bars.push(known);
        }
        const chords = bars.flatMap((list, i) =>
          list.map((s) => ({ beat: i * 4 + s.beat, symbol: s.symbol })),
        );
        // One entry per chord change: a chord held over a bar line is one chord.
        const changes = chords.filter(
          (c, i) => i === 0 || c.symbol !== chords[i - 1]!.symbol,
        );
        const choice = findPhrase(library, {
          chords: changes,
          bars: bars.length,
          // The chord the phrase leads into: the first one of the bar after it.
          after: (length) =>
            input.upcoming?.[length - 1]?.find((s) => s.symbol)?.symbol ??
            (length > 1 ? "" : input.next),
          previous: next.bass,
          recent: state.recentPhrases,
          bpm: input.bpm,
          next: random,
        });
        if (choice) {
          next.recentPhrases = [
            ...(state.recentPhrases ?? []),
            ...choice.bars,
          ].slice(-32);
          phrased = choice.notes.filter((n) => n.beat < 3.8);
          next.walkPlan = Array.from({ length: choice.length - 1 }, (_, i) => ({
            bar: barAfter(i),
            chords: key(bars[i + 1]!),
            notes: choice.notes
              .filter(
                (n) =>
                  n.beat >= (i + 1) * 4 - 0.2 && n.beat < (i + 2) * 4 - 0.2,
              )
              .map((n) => ({ ...n, beat: n.beat - (i + 1) * 4 })),
          }));
        }
      }
    }
    if (locked.length) {
      for (const note of locked)
        pushBass(note, note.beat, note.chord, Boolean(note.played));
      next.bass = locked.findLast((note) => !note.muted)?.midi ?? next.bass;
    } else {
      for (const segment of named) {
        let line: BassNote[];
        const form = input.form;
        // A swing band's first time round is in two, walking from the last two bars on.
        const twoFeel = Boolean(
          feel.fills === "jazz" &&
          form &&
          form.pass === 0 &&
          form.length >= 8 &&
          form.index < form.length - 2,
        );
        if (phrased) {
          // A recorded phrase covers the whole bar: played as the bassist played it.
          for (const note of phrased)
            pushBass(note, note.beat, segment.symbol, true);
          next.bass = phrased.at(-1)?.midi ?? next.bass;
          break;
        }
        if (lively && style === "walking") {
          line = walkingLine(segment.symbol, segment.next, {
            beats: segment.beats,
            previous: next.bass,
            held: segment.beat < EPS && state.lastChord === segment.symbol,
            energy,
            twoFeel,
            bpm: input.bpm,
            next: random,
          });
        } else {
          line = bassLine(style, segment.symbol, segment.next, {
            beats: segment.beats,
            bar,
            previous: next.bass,
            ...(lively
              ? {
                  choose: (cells) => {
                    const chosen = pickWeighted(
                      variantWeights(
                        cells.map((cell) => ({
                          notes: cell.length,
                          leads: cell.some(([, degree]) => degree === "A"),
                        })),
                        { bar, energy, recent: next.recentBass ?? [] },
                      ),
                      random,
                    );
                    next.recentBass = remember(next.recentBass, chosen);
                    return chosen;
                  },
                }
              : {}),
          });
        }
        for (const note of line)
          pushBass(note, segment.beat + note.beat, segment.symbol, false);
        const last = line.findLast((note) => !note.muted);
        if (last) next.bass = last.midi;
      }
    }
  }

  // Comping: a rhythm (varied bar to bar when the feel asks), voiced and voice-led. A chord the last bar
  // pushed isn't struck again; another one there (the key changed, or play jumped) is.
  const cameEarly =
    Boolean(state.pushed) && state.pushed === chordAt(segments, 0);
  const strums =
    lively && input.comping && input.recordedComp && beats === 4
      ? compBar(input.recordedComp, bar)
      : null;
  if (strums?.length) {
    // A real player's bar: their rhythm, strum and time, on our voicing of the chart's chords.
    const guitar = input.compGuitar === true;
    let pushedOut = "";
    for (const strum of strums) {
      // A thumbed bass note or a low chug belongs to a guitar; keys leave it to the bass player.
      if (!guitar && (strum.part === "low" || strum.part === "low-pair"))
        continue;
      if (Math.abs(strum.beat) < 0.13 && cameEarly) continue;
      const at = Math.max(0, strum.beat);
      const anticipates = Boolean(
        strum.beat >= beats - 0.6 &&
        strum.duration > 0.6 &&
        input.next &&
        input.next !== chordAt(segments, at),
      );
      const symbol = anticipates ? input.next : chordAt(segments, at);
      if (!symbol) continue;
      const voicing = voiceFor(symbol, {
        style: feel.voicing,
        range: feel.compRange,
        previous: next.voicing,
      });
      if (!voicing.length) continue;
      next.voicing = voicing;
      if (anticipates) pushedOut = symbol;
      const change = changeAfter(segments, at, beats);
      const notes =
        strum.part === "low"
          ? voicing.slice(0, 1)
          : strum.part === "low-pair"
            ? voicing.slice(0, 2)
            : strum.part === "high"
              ? voicing.slice(-3)
              : voicing;
      events.push({
        role: "comp",
        beat: bar === 0 ? at : strum.beat,
        nudge: (random() * 2 - 1) * 0.004,
        duration: anticipates
          ? Math.max(strum.duration, 1)
          : change < beats
            ? Math.min(strum.duration, change - at)
            : strum.duration,
        velocity: Math.min(
          0.85,
          Math.max(
            0.2,
            strum.weight * (strum.spread < 0 ? 0.9 : 1) * lift +
              (random() * 2 - 1) * 0.04,
          ),
        ),
        notes,
        chord: symbol,
        strum: guitar ? strum.spread || 0.008 : (feel.strum * amount) / 1000,
      });
    }
    next.pushed = pushedOut;
  } else if (
    input.comping &&
    feel.guitar === "boogie" &&
    input.compGuitar === true &&
    beats === 4 &&
    lively
  ) {
    // A blues guitarist's shuffle (round 1: Shuffle and Blues sounded like a keyboard): the root on a
    // low string with its fifth, rocking to the sixth (and the flat seventh in some bars), a chug on
    // each beat and its last triplet. Swing comes from the triplet grid.
    const tops =
      BOOGIE[
        pickWeighted(
          variantWeights(
            BOOGIE.map((cells) => ({ notes: new Set(cells).size })),
            { bar, energy, recent: next.recentComp ?? [] },
          ),
          random,
        )
      ]!;
    next.recentComp = remember(next.recentComp, BOOGIE.indexOf(tops));
    for (let i = 0; i < 8; i++) {
      const beat = Math.floor(i / 2) + (i % 2 ? T2 : 0);
      const symbol = chordAt(segments, beat);
      const root = rootClass(symbol);
      if (root === null) continue;
      // The root on the low E or A string: E2 (40) up to D#3 (51).
      const low = 40 + ((root - 4 + 12) % 12);
      const own = chordParts(symbol);
      const fifth = own ? chordSteps(own).fifth : 7;
      // No flat seventh over a major 7th chord: it stays on the sixth.
      const major7 = own?.semis.has(11) && !own.semis.has(10);
      const top = major7 ? Math.min(tops[i]!, 9) : tops[i]!;
      events.push({
        role: "comp",
        beat,
        nudge: nudge("comp"),
        duration: i % 2 ? 0.26 : 0.5,
        velocity: Math.min(
          0.85,
          velocity(i % 2 ? 0.46 : i % 4 === 2 ? 0.62 : 0.58, beat) * lift,
        ),
        notes: [low, low + (fifth === 7 ? top : fifth)],
        chord: symbol,
        strum: 0.006 * amount,
      });
    }
    next.pushed = "";
  } else if (input.comping) {
    const variants =
      feel.varyComping && beats === 4 && input.compingName
        ? COMP_VARIANTS[input.compingName]
        : undefined;
    let cells: CompCell[];
    if (variants && lively) {
      // Chosen as a style engine does: the written rhythm leads each phrase, busier ones as the band
      // opens up, never the same twice running.
      const chosen = pickWeighted(
        variantWeights(
          variants.map((cell) => ({
            notes: cell.length,
            leads: cell.some(([beat]) => beat >= beats - 0.5 - EPS),
          })),
          { bar, energy, recent: next.recentComp ?? [] },
        ),
        random,
      );
      next.recentComp = remember(next.recentComp, chosen);
      cells = variants[chosen]!;
    } else if (variants && amount > 0) {
      // Play the written rhythm two bars in three, so the style stays recognisable.
      const pick = random();
      cells =
        pick < 0.34
          ? variants[0]!
          : variants[Math.floor(random() * variants.length)]!;
    } else {
      cells = fitBar(input.comping, beats)
        .events.filter((e) => e.chord !== undefined)
        .map((e, i, all) => {
          const end =
            e.duration ?? Math.min(1, (all[i + 1]?.beat ?? beats) - e.beat);
          return [e.beat, end, e.velocity ?? 0.7] as CompCell;
        });
    }
    let pushedOut = "";
    for (const [beat, duration, v, part] of fitToChords(
      cells,
      segments,
      beats,
    )) {
      if (beat < EPS && cameEarly) continue;
      const anticipates =
        beat >= beats - 0.5 - EPS &&
        duration <= 0.6 &&
        input.next &&
        input.next !== chordAt(segments, beat) &&
        amount > 0;
      const symbol = anticipates ? input.next : chordAt(segments, beat);
      if (!symbol) continue;
      // A gospel player slides into the next chord from a half step above, on the triplet before it.
      const approaching =
        feel.approach &&
        lively &&
        !anticipates &&
        beat >= beats - 0.7 &&
        beat < beats - 0.5 &&
        duration <= 0.6 &&
        Boolean(input.next) &&
        input.next !== symbol;
      const target = approaching ? input.next : symbol;
      const voiced = voiceFor(target, {
        style: feel.voicing,
        range: feel.compRange,
        previous: next.voicing,
      });
      if (!voiced.length) continue;
      const voicing = approaching ? voiced.map((m) => m + 1) : voiced;
      if (!approaching) next.voicing = voicing;
      if (anticipates) pushedOut = symbol;
      const notes =
        part === "top"
          ? voicing.slice(-2)
          : part === "low"
            ? voicing.slice(0, 2)
            : voicing;
      events.push({
        role: "comp",
        beat: place(beat),
        nudge: nudge("comp"),
        duration: anticipates ? Math.max(duration, 1) : duration,
        velocity: Math.min(0.85, velocity(v, beat) * lift),
        notes,
        chord: symbol,
        strum: (feel.strum * amount) / 1000,
      });
    }
    next.pushed = pushedOut;
  }
  next.lastChord =
    segments.findLast((s) => s.symbol)?.symbol ?? state.lastChord;
  if (feel.level && feel.level !== 1) {
    for (const event of events)
      event.velocity = Math.min(1, event.velocity * feel.level);
  }
  return { events: events.sort((a, b) => a.beat - b.beat), state: next };
}
