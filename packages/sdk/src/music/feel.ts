/**
 * How a style is played: swing, where each player sits against the beat, how loose they are, how
 * chords are voiced and spread. The arranger (arrange.ts) reads these; pure data and maths, no audio.
 */

export type Role = "drums" | "bass" | "comp";

/** How the comping instrument voices chords (see voicing.ts). */
export type VoicingStyle =
  | "rootless"
  | "shell"
  | "triads"
  | "open"
  | "power"
  | "quartal"
  | "close";

/** How the bass plays (see bass-lines.ts); "roots", "walking" and "two-beat" are the band's older ones. */
export type BassStyle =
  | "roots"
  | "walking"
  | "two-beat"
  | "pop"
  | "rock"
  | "funk"
  | "bossa"
  | "reggae"
  | "motown"
  | "ballad"
  | "disco"
  | "boogie"
  | "latin"
  | "hip-hop";

export interface Feel {
  /** 0 = straight, 1 = full triplet swing; applied to the off-beat of each pair of `swingStep`s. */
  swing: number;
  /** The subdivision swing applies to, in beats: 0.5 (eighths) or 0.25 (sixteenths). */
  swingStep: 0.5 | 0.25;
  /** Milliseconds each player sits behind (+) or ahead of (−) the beat. */
  push: Record<Role, number>;
  /** Random timing spread in milliseconds (one standard deviation) per player. */
  loose: Record<Role, number>;
  /** Random velocity spread (0–1 scale) per hit. */
  velocitySpread: number;
  voicing: VoicingStyle;
  /** Lowest and highest MIDI notes for comping voicings. */
  compRange: [number, number];
  bass: BassStyle;
  /** Spread a chord's notes over this many ms, low to high (a strum or a rolled chord). */
  strum: number;
  /** Drum fills at the end of 4- and 8-bar phrases. */
  fills: "rock" | "jazz" | "funk" | "latin" | "none";
  /** Vary the comping rhythm bar to bar (from comp-rhythms.ts) instead of one pattern every bar. */
  varyComping: boolean;
  /** A little room reverb on the band (0–1). */
  room: number;
  /** Overdrive on an electric guitar comping in this style (0–1; 0 = clean). */
  drive: number;
  /** A guitar comping in this style plays a part of its own instead of chords: "boogie" (blues shuffle). */
  guitar?: "boogie";
  /** Slide into a new chord from a half step above, on the last triplet before it (gospel). */
  approach?: boolean;
  /**
   * Every player's velocity is multiplied by this (capped at 1), for styles that came out much quieter
   * than the rest (round 1: ballad and gospel about 4 LU under the median).
   */
  level?: number;
}

const base: Feel = {
  swing: 0,
  swingStep: 0.5,
  push: { drums: 0, bass: 0, comp: 0 },
  loose: { drums: 4, bass: 5, comp: 7 },
  velocitySpread: 0.06,
  voicing: "triads",
  compRange: [52, 79],
  bass: "pop",
  strum: 6,
  fills: "rock",
  varyComping: true,
  room: 0.16,
  drive: 0,
};
const feel = (changes: Partial<Feel>): Feel => ({ ...base, ...changes });

/** A feel for each lab.patterns style. Swing is the arranger's own; lab.clock.setSwing overrides it. */
export const FEELS: Record<string, Feel> = {
  "medium swing": feel({
    swing: 0.62,
    voicing: "rootless",
    compRange: [50, 77],
    bass: "walking",
    push: { drums: 0, bass: -4, comp: 10 },
    loose: { drums: 5, bass: 4, comp: 10 },
    fills: "jazz",
    strum: 10,
    room: 0.2,
  }),
  "jazz waltz": feel({
    swing: 0.55,
    voicing: "rootless",
    compRange: [50, 77],
    bass: "walking",
    push: { drums: 0, bass: -3, comp: 8 },
    fills: "jazz",
    strum: 10,
    room: 0.2,
  }),
  bossa: feel({
    voicing: "rootless",
    compRange: [52, 76],
    bass: "bossa",
    fills: "latin",
    loose: { drums: 3, bass: 4, comp: 6 },
    strum: 12,
    room: 0.18,
  }),
  samba: feel({
    voicing: "rootless",
    compRange: [52, 76],
    bass: "latin",
    fills: "latin",
    loose: { drums: 3, bass: 3, comp: 5 },
  }),
  "cha-cha": feel({ voicing: "close", bass: "latin", fills: "latin" }),
  "afro 6/8": feel({
    voicing: "open",
    bass: "roots",
    fills: "latin",
    varyComping: false,
  }),
  gospel: feel({
    voicing: "open",
    approach: true,
    compRange: [48, 81],
    bass: "ballad",
    fills: "rock",
    push: { drums: 0, bass: 6, comp: 4 },
    strum: 8,
    room: 0.22,
    level: 1.3,
  }),
  "slow blues": feel({
    voicing: "shell",
    compRange: [48, 76],
    bass: "boogie",
    fills: "rock",
    push: { drums: 0, bass: 6, comp: 6 },
    room: 0.2,
  }),
  shuffle: feel({
    voicing: "shell",
    guitar: "boogie",
    compRange: [48, 74],
    bass: "walking",
    fills: "rock",
    push: { drums: 0, bass: 3, comp: 6 },
  }),
  rock: feel({
    voicing: "power",
    compRange: [40, 67],
    bass: "rock",
    strum: 14,
    loose: { drums: 3, bass: 4, comp: 6 },
    // Bryan, round 1: "Not enough distortion on guitar."
    drive: 0.85,
  }),
  pop: feel({ voicing: "triads", bass: "pop", strum: 6 }),
  ballad: feel({
    voicing: "open",
    compRange: [48, 81],
    bass: "ballad",
    strum: 12,
    fills: "rock",
    room: 0.24,
    loose: { drums: 6, bass: 6, comp: 9 },
    level: 1.45,
  }),
  funk: feel({
    swing: 0.18,
    swingStep: 0.25,
    voicing: "close",
    compRange: [55, 76],
    bass: "funk",
    fills: "funk",
    strum: 5,
    loose: { drums: 2, bass: 3, comp: 4 },
    room: 0.12,
  }),
  "hip-hop": feel({
    swing: 0.35,
    swingStep: 0.25,
    // Neo-soul keys: rootless ninths in the middle of the keyboard (round 1: "does not sound like hip hop").
    voicing: "rootless",
    compRange: [50, 74],
    varyComping: false,
    bass: "hip-hop",
    fills: "none",
    push: { drums: 6, bass: 8, comp: 12 },
    loose: { drums: 6, bass: 6, comp: 9 },
  }),
  motown: feel({ voicing: "triads", bass: "motown", strum: 8 }),
  disco: feel({
    voicing: "close",
    compRange: [55, 79],
    bass: "disco",
    fills: "funk",
    loose: { drums: 2, bass: 3, comp: 5 },
  }),
  reggae: feel({
    swing: 0.15,
    voicing: "close",
    compRange: [55, 76],
    bass: "reggae",
    fills: "none",
    push: { drums: 4, bass: 8, comp: 2 },
  }),
  country: feel({ voicing: "triads", bass: "two-beat", strum: 14 }),
  train: feel({ voicing: "triads", bass: "two-beat", strum: 14 }),
  waltz: feel({
    voicing: "triads",
    bass: "roots",
    fills: "none",
    varyComping: false,
  }),
  fusion: feel({
    swing: 0.08,
    swingStep: 0.25,
    voicing: "quartal",
    compRange: [52, 79],
    bass: "funk",
    fills: "funk",
    strum: 6,
    loose: { drums: 3, bass: 3, comp: 6 },
    room: 0.2,
  }),
  blues: feel({
    swing: 0.6,
    voicing: "shell",
    guitar: "boogie",
    compRange: [48, 74],
    bass: "boogie",
    fills: "rock",
    push: { drums: 0, bass: 3, comp: 6 },
  }),
};

/** The feel for a style name, else one guessed from the groove's name, else pop. Pure. */
export function feelFor(style?: string, groove?: string): Feel {
  if (style && FEELS[style]) return FEELS[style]!;
  const byGroove: Record<string, string> = {
    swing: "medium swing",
    "jazz waltz": "jazz waltz",
    bossa: "bossa",
    samba: "samba",
    "cha-cha": "cha-cha",
    "afro 6/8": "afro 6/8",
    gospel: "gospel",
    "12/8 blues": "slow blues",
    shuffle: "shuffle",
    rock: "rock",
    pop: "pop",
    ballad: "ballad",
    funk: "funk",
    "hip-hop": "hip-hop",
    motown: "motown",
    disco: "disco",
    reggae: "reggae",
    country: "country",
    train: "train",
    waltz: "waltz",
    fusion: "fusion",
  };
  return FEELS[byGroove[groove ?? ""] ?? "pop"]!;
}

const EPS = 1e-6;

/**
 * Where an event `beat` (from the bar's start) is heard once swung: the off-beat of each pair of
 * `step`s moves late by up to a third of a step (1 = triplet feel). Triplet grids are left alone. Pure.
 */
export function swingBeat(
  beat: number,
  swing: number,
  step: 0.5 | 0.25,
): number {
  if (!(swing > 0)) return beat;
  const pair = step * 2;
  const within = ((beat % pair) + pair) % pair;
  if (Math.abs(within - step) > EPS) return beat;
  return beat + (step / 3) * Math.min(1, swing);
}

/** A normally distributed number (mean 0, sd 1) from a uniform source. */
export function gaussian(next: () => number): number {
  const u = Math.max(1e-9, next());
  const v = next();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/**
 * Seconds to move an event from the grid: the player's push plus a little spread, clamped so it is
 * never more than 20 ms early or 35 ms late. Pure given `next`.
 */
export function timingOffset(
  feel: Feel,
  role: Role,
  next: () => number,
  amount = 1,
): number {
  const ms = (feel.push[role] + gaussian(next) * feel.loose[role]) * amount;
  return Math.min(35, Math.max(-20, ms)) / 1000;
}

/**
 * A velocity shaped by where it falls in the bar: downbeats lean in, the middle of the bar a little,
 * off-beats sit back, plus a little random spread. Ghost notes (≤ 0.35) stay soft. Pure given `next`.
 */
export function shapeVelocity(
  velocity: number,
  beat: number,
  beats: number,
  feel: Feel,
  next: () => number,
  amount = 1,
): number {
  const ghost = velocity <= 0.35;
  let accent = 0;
  if (!ghost) {
    if (Math.abs(beat) < EPS) accent = 0.08;
    else if (beats % 2 === 0 && Math.abs(beat - beats / 2) < EPS) accent = 0.04;
    else if (Math.abs(beat - Math.round(beat)) > EPS) accent = -0.05;
  }
  const spread = (next() * 2 - 1) * feel.velocitySpread * (ghost ? 0.5 : 1);
  return Math.min(1, Math.max(0.05, velocity + (accent + spread) * amount));
}
