/**
 * Musical randomizers: progressions that move like songs, one-bar rhythms, and short scale licks.
 * Built on `lab.random`, so `lab.randomizer.seeded(seed)` repeats a roll exactly.
 *
 * A progression is built from common, good-sounding progressions (I–V–vi–IV, I–vi–IV–V, I–vi–ii–V,
 * i–VI–iv–V…), picked at random by weight, four chords to a phrase. Each phrase starts at home and
 * ends on V or IV, so it resolves into the next phrase or back to the start (V–I or IV–I), and no
 * chord comes twice in a row. Locked chords keep the phrases that fit them; when none does, the
 * phrase is filled by the usual pull (tonic, predominant, dominant) instead.
 * "color" keeps that skeleton and may swap in a secondary dominant (V7 of the next chord),
 * a borrowed iv or bVII in major, or a borrowed major IV in minor.
 */

import { Chord, Note } from "tonal";
import { formatLength } from "./notation";
import {
  createRandom,
  mulberry32,
  random,
  seedNumber,
  type Random,
} from "./random";
import { createTheory } from "./theory";

import { followsHarmony, type HarmonyOptions } from "./harmony-rules";
const theory = createTheory();

export const RANDOMIZER_KEYS = {
  major: ["C", "G", "D", "A", "E", "F", "Bb", "Eb"],
  minor: ["A", "E", "B", "D", "G", "C", "F", "Bb"],
} as const;

const LEVELS = ["simple", "diatonic", "sevenths", "color"] as const;
const SUBDIVISIONS = ["eighth", "sixteenth", "triplet"] as const;
const DENSITIES = ["sparse", "medium", "busy"] as const;
const MOTIONS = ["step", "mixed", "leap"] as const;

export type RandomizerMode = "major" | "minor";
export type RandomizerLevel = (typeof LEVELS)[number];
export type ChordFunction =
  | "tonic"
  | "predominant"
  | "dominant"
  | "secondary"
  | "borrowed";
export type RhythmSubdivision = (typeof SUBDIVISIONS)[number];
export type RhythmDensity = (typeof DENSITIES)[number];
export type MelodyMotion = (typeof MOTIONS)[number];

export interface RandomChord {
  /** Roman numeral, e.g. "IV", "V7" or "V7/ii". */
  numeral: string;
  /** Lead-sheet symbol, e.g. "F" or "A7". */
  symbol: string;
  function: ChordFunction;
  /** Scale degree 0–6 for a diatonic chord, or null for a chord from outside the key. */
  degree: number | null;
}

export interface RandomProgression {
  key: string;
  mode: RandomizerMode;
  level: RandomizerLevel;
  chords: RandomChord[];
}

export interface RhythmCell {
  /** Start, in quarter-note beats from the beginning of the bar. */
  beat: number;
  duration: number;
  rest: boolean;
}

export interface RandomRhythm {
  beats: number;
  /** Length of one grid cell in beats. Eighths and sixteenths use 1/2 and 1/4; triplets use 1/3. */
  step: number;
  cells: RhythmCell[];
  /** A `lab.patterns.rhythm` grid: "x" starts a note, "-" holds it, "." is a rest. */
  grid: string;
}

export interface MelodyNote {
  /** Scientific pitch, e.g. "E4". Null for a rest. */
  note: string | null;
  beat: number;
  duration: number;
  /** Scale degree 0–6, or null for a rest. */
  degree: number | null;
}

export interface RandomMelody {
  key: string;
  mode: RandomizerMode;
  /** Name for `lab.theory.scaleNotes`, e.g. "C major" or "A minor". */
  scale: string;
  notes: MelodyNote[];
  /** Staff tokens: "E4:1/2", "z:1/4". A quarter note omits its length. */
  staff: string[];
}

export interface RandomPrompt {
  progression: RandomProgression;
  rhythm: RandomRhythm;
  melody: RandomMelody;
}

export interface ProgressionOptions {
  /** Tonic, e.g. "Bb". Omit to pick a common key. */
  key?: string;
  mode?: RandomizerMode;
  /**
   * "simple" is I–IV–V (i–iv–V in minor). "diatonic" is every triad in the key.
   * "sevenths" is the diatonic seventh chords. "color" is diatonic triads plus a few
   * secondary dominants and borrowed chords.
   */
  level?: RandomizerLevel;
  /** How many chords. Clamped to 1–16. Default 4. */
  bars?: number;
  /** Numerals to keep, one per chord. Null (or a blank) rolls that chord again. */
  locked?: readonly (string | null)[];
  seed?: string | number;
}

export interface RhythmOptions {
  /** Beats in the bar. Clamped to 1–12. Default 4. */
  beats?: number;
  subdivision?: RhythmSubdivision;
  density?: RhythmDensity;
  /** Allow rests. Default true. */
  rests?: boolean;
  /** Allow a note to spill across a beat (up to two beats; a whole bar when sparse). Default true. */
  ties?: boolean;
  seed?: string | number;
}

export interface MelodyOptions {
  key?: string;
  mode?: RandomizerMode;
  /** Lowest and highest MIDI note, inclusive. Default C4–C5 (60–72). */
  range?: readonly [number, number];
  motion?: MelodyMotion;
  /** Rhythm to set the notes to. Default: one note per beat. */
  rhythm?: RandomRhythm;
  /** Land the last note on the tonic when the range has one. Default true. */
  endOnTonic?: boolean;
  seed?: string | number;
}

export interface PromptOptions extends ProgressionOptions, RhythmOptions {
  motion?: MelodyMotion;
  range?: readonly [number, number];
  endOnTonic?: boolean;
}

interface DegreeSpec {
  numeral: string;
  degree: number;
  function: ChordFunction;
}

const TRIADS: Record<RandomizerMode, readonly DegreeSpec[]> = {
  major: [
    { numeral: "I", degree: 0, function: "tonic" },
    { numeral: "ii", degree: 1, function: "predominant" },
    { numeral: "iii", degree: 2, function: "tonic" },
    { numeral: "IV", degree: 3, function: "predominant" },
    { numeral: "V", degree: 4, function: "dominant" },
    { numeral: "vi", degree: 5, function: "tonic" },
    { numeral: "vii°", degree: 6, function: "dominant" },
  ],
  minor: [
    { numeral: "i", degree: 0, function: "tonic" },
    { numeral: "ii°", degree: 1, function: "predominant" },
    { numeral: "III", degree: 2, function: "tonic" },
    { numeral: "iv", degree: 3, function: "predominant" },
    { numeral: "V", degree: 4, function: "dominant" },
    { numeral: "VI", degree: 5, function: "tonic" },
    { numeral: "vii°", degree: 6, function: "dominant" },
  ],
};

/** Seventh-chord numerals, same degree order as TRIADS. Minor i7 is written "im7", as elsewhere. */
const SEVENTHS: Record<RandomizerMode, readonly string[]> = {
  major: ["Imaj7", "ii7", "iii7", "IVmaj7", "V7", "vi7", "viiø7"],
  minor: ["im7", "iiø7", "IIImaj7", "iv7", "V7", "VImaj7", "vii°7"],
};

const REST_CHANCE: Record<RhythmDensity, number> = {
  sparse: 0.34,
  medium: 0.16,
  busy: 0.06,
};

const STEP_WEIGHTS: Record<
  MelodyMotion,
  { steps: number[]; weights: number[] }
> = {
  step: { steps: [1, -1, 2, -2, 0, 3, -3], weights: [5, 5, 2, 2, 1, 0.3, 0.3] },
  mixed: {
    steps: [1, -1, 2, -2, 3, -3, 0, 4, -4],
    weights: [4, 4, 3, 3, 2, 2, 1, 1, 1],
  },
  leap: {
    steps: [3, -3, 4, -4, 5, -5, 2, -2, 7, -7],
    weights: [3, 3, 3, 3, 2, 2, 1, 1, 1, 1],
  },
};

function oneOf<T extends string>(
  value: T | undefined,
  allowed: readonly T[],
  label: string,
): T {
  const picked = value ?? allowed[0]!;
  if (!allowed.includes(picked))
    throw new RangeError(`randomizer: ${label} must be ${allowed.join(", ")}`);
  return picked;
}

function clampInt(
  value: number | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  const number = value === undefined ? fallback : Math.trunc(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

function weighted<T>(
  rng: Random,
  items: readonly T[],
  weights: readonly number[],
): T {
  let total = 0;
  for (const weight of weights) total += Math.max(0, weight);
  if (!(total > 0)) return rng.pick(items);
  let roll = rng.next() * total;
  for (let i = 0; i < items.length; i++) {
    roll -= Math.max(0, weights[i] ?? 0);
    if (roll < 0) return items[i] as T;
  }
  return items[items.length - 1] as T;
}

function diatonicSymbol(
  tonic: string,
  mode: RandomizerMode,
  degree: number,
  sevenths: boolean,
): string {
  if (mode === "major") {
    const key = theory.Key.majorKey(tonic);
    const list = sevenths ? key.chords : key.triads;
    if (!list?.length)
      throw new RangeError(`randomizer: unknown key "${tonic}"`);
    return list[degree]!;
  }
  const key = theory.Key.minorKey(tonic);
  const natural = sevenths ? key.natural.chords : key.natural.triads;
  const harmonic = sevenths ? key.harmonic.chords : key.harmonic.triads;
  if (!natural?.length || !harmonic?.length)
    throw new RangeError(`randomizer: unknown key "${tonic}"`);
  // The raised leading tone: minor music uses a major V and a diminished vii°.
  return degree === 4 || degree === 6 ? harmonic[degree]! : natural[degree]!;
}

function realize(
  tonic: string,
  mode: RandomizerMode,
  spec: DegreeSpec,
  sevenths: boolean,
): RandomChord {
  return {
    numeral: sevenths ? SEVENTHS[mode][spec.degree]! : spec.numeral,
    symbol: diatonicSymbol(tonic, mode, spec.degree, sevenths),
    function: spec.function,
    degree: spec.degree,
  };
}

function chordFromNumeral(
  tonic: string,
  mode: RandomizerMode,
  numeral: string,
  depth = 0,
): RandomChord {
  if (depth > 2)
    throw new RangeError(`randomizer: unknown numeral "${numeral}"`);
  const written = numeral.trim();
  const triad = TRIADS[mode].find((spec) => spec.numeral === written);
  if (triad) return realize(tonic, mode, triad, false);
  const seventh = SEVENTHS[mode].indexOf(written);
  if (seventh >= 0) return realize(tonic, mode, TRIADS[mode][seventh]!, true);

  if (written === "iv" && mode === "major") {
    return {
      numeral: "iv",
      symbol: `${Note.transpose(tonic, "4P")}m`,
      function: "borrowed",
      degree: 3,
    };
  }
  if (written === "IV" && mode === "minor") {
    return {
      numeral: "IV",
      symbol: Note.transpose(tonic, "4P"),
      function: "borrowed",
      degree: 3,
    };
  }
  if (written === "bVII") {
    return {
      numeral: "bVII",
      symbol: Note.transpose(tonic, "7m"),
      function: "borrowed",
      degree: null,
    };
  }
  if (written === "bVI") {
    return {
      numeral: "bVI",
      symbol: Note.transpose(tonic, "6m"),
      function: "borrowed",
      degree: null,
    };
  }

  const secondary = /^(V7|V)\/(.+)$/.exec(written);
  if (secondary) {
    const target = chordFromNumeral(tonic, mode, secondary[2]!, depth + 1);
    const root = Chord.get(target.symbol).tonic;
    if (!root) throw new RangeError(`randomizer: unknown numeral "${numeral}"`);
    const fifth = Note.transpose(root, "5P");
    return {
      numeral: written,
      symbol: secondary[1] === "V7" ? `${fifth}7` : fifth,
      function: "secondary",
      degree: null,
    };
  }
  throw new RangeError(`randomizer: unknown numeral "${numeral}"`);
}

/**
 * Common progressions, as triad numerals with a weight: how often each comes up. Every one starts on
 * the tonic and ends on V or IV, so it resolves back to the tonic when it repeats or the next phrase
 * starts; none has the same chord twice in a row. I–V–vi–IV also covers vi–IV–I–V and IV–I–V–vi,
 * which are the same loop started elsewhere.
 */
const PATTERNS: Record<
  RandomizerMode,
  Record<number, readonly (readonly [readonly string[], number])[]>
> = {
  major: {
    4: [
      [["I", "V", "vi", "IV"], 6],
      [["I", "vi", "IV", "V"], 5],
      [["I", "vi", "ii", "V"], 4],
      [["I", "IV", "vi", "V"], 3],
      [["I", "IV", "I", "V"], 3],
      [["I", "IV", "ii", "V"], 2],
      [["I", "ii", "IV", "V"], 2],
      [["I", "IV", "V", "IV"], 2],
      [["I", "V", "IV", "V"], 1.5],
      [["I", "iii", "IV", "V"], 1.5],
      [["I", "iii", "vi", "IV"], 1],
      // Above, V–IV (outside "simple"), ii–IV and IV–vi break harmony-rules.ts and only roll where
      // they don't; these two keep the variety.
      [["I", "vi", "iii", "IV"], 1],
      [["I", "iii", "ii", "V"], 1],
    ],
    3: [
      [["I", "IV", "V"], 3],
      [["I", "ii", "V"], 3],
      [["I", "V", "IV"], 2],
      [["I", "vi", "V"], 1.5],
      [["I", "vi", "IV"], 1.5],
    ],
    2: [
      [["I", "V"], 3],
      [["I", "IV"], 2],
    ],
  },
  minor: {
    4: [
      [["i", "VI", "iv", "V"], 5],
      [["i", "iv", "VI", "V"], 4],
      [["i", "iv", "i", "V"], 3],
      [["i", "VI", "ii°", "V"], 3],
      [["i", "III", "iv", "V"], 3],
      [["i", "V", "VI", "iv"], 2.5],
      [["i", "VI", "III", "V"], 2],
      [["i", "iv", "V", "iv"], 1.5],
    ],
    3: [
      [["i", "iv", "V"], 3],
      [["i", "ii°", "V"], 2],
      [["i", "VI", "V"], 2],
      [["i", "VI", "iv"], 1.5],
    ],
    2: [
      [["i", "V"], 3],
      [["i", "iv"], 2],
    ],
  },
};

/** Phrase lengths for `bars` chords: fours, then a three or a two (5 = 3 + 2). */
function phraseLengths(bars: number): number[] {
  const lengths: number[] = [];
  let left = bars;
  while (left > 0) {
    const next = left === 5 ? 3 : left >= 4 ? 4 : left;
    lengths.push(next);
    left -= next;
  }
  return lengths;
}

function poolFor(mode: RandomizerMode, level: RandomizerLevel): DegreeSpec[] {
  if (level === "simple")
    return TRIADS[mode].filter(
      (spec) => spec.degree === 0 || spec.degree === 3 || spec.degree === 4,
    );
  return [...TRIADS[mode]];
}

/** Which diatonic chord pulls toward `target` when the progression loops. */
function cadence(target: RandomChord, pool: readonly DegreeSpec[]): DegreeSpec {
  const prefer: ChordFunction[] =
    target.function === "predominant" || target.numeral === "iv"
      ? ["tonic", "dominant"]
      : target.function === "dominant" || target.function === "secondary"
        ? ["predominant", "tonic"]
        : ["dominant", "predominant"];
  for (const family of prefer) {
    const found = pool.find(
      (spec) => spec.function === family && spec.degree !== target.degree,
    );
    if (found) return found;
  }
  return pool.find((spec) => spec.degree !== target.degree) ?? pool[0]!;
}

function motionFamily(
  chord: RandomChord,
): "tonic" | "predominant" | "dominant" {
  if (chord.function === "secondary" || chord.numeral === "bVII")
    return "dominant";
  if (chord.function === "borrowed") return "predominant";
  return chord.function === "dominant" || chord.function === "predominant"
    ? chord.function
    : "tonic";
}

function motionWeight(from: RandomChord, spec: DegreeSpec): number {
  const left = motionFamily(from);
  const right =
    spec.function === "dominant"
      ? "dominant"
      : spec.function === "predominant"
        ? "predominant"
        : "tonic";
  const table: Record<string, number> = {
    "tonic|predominant": 5,
    "tonic|dominant": 3,
    "tonic|tonic": 2,
    "predominant|dominant": 6,
    "predominant|predominant": 1.4,
    "predominant|tonic": 1,
    "dominant|tonic": 6,
    "dominant|predominant": 0.55,
    "dominant|dominant": 0.3,
  };
  let weight = table[`${left}|${right}`] ?? 0.4;
  if (spec.degree === 6) weight *= 0.4;
  if (spec.degree === 2) weight *= 0.55;
  if (from.degree === spec.degree && from.function === spec.function)
    weight *= 0.12;
  return weight;
}

function lockedNumeral(
  locked: readonly (string | null)[] | undefined,
  index: number,
): string | null {
  const value = locked?.[index];
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function applyColor(
  chords: RandomChord[],
  tonic: string,
  mode: RandomizerMode,
  locked: readonly (string | null)[] | undefined,
  rng: Random,
  rules: HarmonyOptions,
) {
  // An outside chord goes in only where it breaks no rule of harmony (harmony-rules.ts).
  const fits = (index: number, chord: RandomChord) => {
    const before = followsHarmony(chords, rules).length;
    const old = chords[index]!;
    chords[index] = chord;
    if (followsHarmony(chords, rules).length <= before) return true;
    chords[index] = old;
    return false;
  };
  const protect = new Set<number>();
  let placed = 0;
  const cap = Math.max(1, Math.floor(chords.length / 2));
  // The first chord stays home, so the last one still resolves into it.
  for (let i = 1; i < chords.length - 1; i++) {
    if (protect.has(i) || lockedNumeral(locked, i) || placed >= cap) continue;
    const next = chords[i + 1]!;
    if (next.degree === null || next.degree === 0 || next.degree === 6)
      continue;
    if (!rng.chance(0.55)) continue;
    if (!fits(i, chordFromNumeral(tonic, mode, `V7/${next.numeral}`))) continue;
    protect.add(i + 1);
    placed++;
  }
  if (mode === "major") {
    if (rng.chance(0.65)) {
      const iv = chordFromNumeral(tonic, mode, "iv");
      chords.some(
        (chord, i) =>
          chord.numeral === "IV" &&
          !lockedNumeral(locked, i) &&
          !protect.has(i) &&
          fits(i, iv),
      );
    }
    if (rng.chance(0.4)) {
      for (let i = chords.length - 1; i >= 0; i--) {
        const next = chords[i + 1] ?? chords[0]!;
        if (
          next.degree === 0 &&
          !lockedNumeral(locked, i) &&
          !protect.has(i) &&
          chords[i]!.function === "dominant" &&
          fits(i, chordFromNumeral(tonic, mode, "bVII"))
        )
          break;
      }
    }
    return;
  }
  if (rng.chance(0.65)) {
    const IV = chordFromNumeral(tonic, mode, "IV");
    chords.some(
      (chord, i) =>
        chord.numeral === "iv" &&
        !lockedNumeral(locked, i) &&
        !protect.has(i) &&
        fits(i, IV),
    );
  }
}

function buildProgression(
  options: ProgressionOptions,
  rng: Random,
): RandomProgression {
  const mode = oneOf(options.mode, ["major", "minor"] as const, "mode");
  const level = oneOf(options.level, LEVELS, "level");
  const bars = clampInt(options.bars, 4, 1, 16);
  const tonic = options.key?.trim() || rng.pick(RANDOMIZER_KEYS[mode]);
  const pool = poolFor(mode, level);
  const sevenths = level === "sevenths";
  const home = pool.find((spec) => spec.degree === 0) ?? pool[0]!;
  // Reject an unknown tonic before any chord is chosen.
  diatonicSymbol(tonic, mode, 0, sevenths);
  const rules: HarmonyOptions = { mode, level, locked: options.locked };
  // Spelling a chord asks tonal for the key each time; the rules check many candidates, so remember them.
  const spelled = new Map<string, RandomChord>();
  const spell = (spec: DegreeSpec, sevenths: boolean) => {
    const key = `${spec.numeral}|${sevenths}`;
    let chord = spelled.get(key);
    if (!chord)
      spelled.set(key, (chord = realize(tonic, mode, spec, sevenths)));
    return { ...chord };
  };
  /** Whether these chords, side by side, keep every rule about one chord leading to the next. */
  const flows = (run: readonly RandomChord[]) =>
    followsHarmony(run, { mode, level }).every(
      (broken) => broken.rule === "ends-leading-home",
    );

  const chords: RandomChord[] = new Array(bars);
  const place = (index: number, spec: DegreeSpec) => {
    chords[index] = spell(spec, sevenths);
  };
  const held = (index: number) => {
    const numeral = lockedNumeral(options.locked, index);
    if (!numeral) return false;
    chords[index] = chordFromNumeral(tonic, mode, numeral);
    return true;
  };
  const specOf = (numeral: string) =>
    TRIADS[mode].find((spec) => spec.numeral === numeral)!;
  const inPool = (numeral: string) =>
    pool.some((spec) => spec.numeral === numeral);
  // The chord a phrase leads into: the next phrase's first (home unless locked), or the first chord.
  const startOf = (index: number) => {
    const numeral = lockedNumeral(options.locked, index);
    return numeral
      ? chordFromNumeral(tonic, mode, numeral)
      : spell(home, sevenths);
  };

  let start = 0;
  let previous: readonly string[] | null = null;
  for (const length of phraseLengths(bars)) {
    const end = start + length - 1;
    if (length === 1) {
      if (!held(start)) place(start, home);
      start += 1;
      continue;
    }
    // Common progressions in this level that agree with every chord locked in this phrase.
    const fits = (PATTERNS[mode][length] ?? []).filter(
      ([numerals]) =>
        numerals.every((numeral, offset) => {
          if (!inPool(numeral)) return false;
          const lock = lockedNumeral(options.locked, start + offset);
          return !lock || spell(specOf(numeral), sevenths).numeral === lock;
        }) &&
        // In this level, every chord leads where harmony expects (V–IV only in "simple").
        flows(numerals.map((numeral) => spell(specOf(numeral), sevenths))),
    );
    if (fits.length) {
      // A second phrase is usually a different progression, sometimes the same one again.
      let choices = fits;
      if (previous && fits.length > 1 && rng.chance(0.7))
        choices = fits.filter(([numerals]) => numerals !== previous);
      const [numerals] = weighted(
        rng,
        choices,
        choices.map(([, weight]) => weight),
      );
      numerals.forEach((numeral, offset) => {
        if (!held(start + offset)) place(start + offset, specOf(numeral));
      });
      previous = numerals;
    } else {
      // Nothing common fits the locks: start at home, end on a chord that leads on, and fill the
      // middle by the usual pull, never the same chord twice in a row.
      if (!held(start)) place(start, home);
      const after = end === bars - 1 ? chords[0]! : startOf(end + 1);
      if (!held(end)) place(end, cadence(after, pool));
      for (let i = start + 1; i < end; i++) {
        if (held(i)) continue;
        const before = chords[i - 1]!;
        const following = i === end - 1 ? chords[end]! : null;
        const weights = pool.map((spec): number => {
          const symbol = diatonicSymbol(tonic, mode, spec.degree, sevenths);
          if (symbol === before.symbol || symbol === following?.symbol)
            return 0;
          const chord = spell(spec, sevenths);
          if (!flows(following ? [before, chord, following] : [before, chord]))
            return 0;
          return motionWeight(before, spec);
        });
        // Nothing flows (locks on both sides): any chord but a repeat; the mending below decides.
        if (!weights.some((weight) => weight > 0))
          pool.forEach((spec, n) => {
            const symbol = diatonicSymbol(tonic, mode, spec.degree, sevenths);
            if (symbol !== before.symbol && symbol !== following?.symbol)
              weights[n] = motionWeight(before, spec);
          });
        place(i, weighted(rng, pool, weights));
      }
      previous = null;
    }
    start += length;
  }
  // Mend what the phrases broke where they meet (a lock, a cadence into the next phrase): change an
  // unlocked chord (never the first) to the diatonic chord that breaks the fewest rules. No random
  // draws, so a seed still gives the same roll.
  for (let pass = 0; pass < chords.length; pass++) {
    const broken = followsHarmony(chords, rules);
    if (!broken.length) break;
    let mended = false;
    for (const rule of broken) {
      for (const index of [...rule.spot].reverse()) {
        if (index === 0 || lockedNumeral(options.locked, index)) continue;
        const old = chords[index]!;
        let best: RandomChord | null = null;
        let fewest = broken.length;
        for (const spec of pool) {
          const chord = spell(spec, sevenths);
          chords[index] = chord;
          const count = followsHarmony(chords, rules).length;
          if (count < fewest) {
            best = chord;
            fewest = count;
          }
        }
        chords[index] = best ?? old;
        if (best) {
          mended = true;
          break;
        }
      }
      if (mended) break;
    }
    if (!mended) break;
  }
  if (level === "color")
    applyColor(chords, tonic, mode, options.locked, rng, rules);
  return { key: tonic, mode, level, chords };
}

function stepSize(subdivision: RhythmSubdivision): number {
  if (subdivision === "sixteenth") return 0.25;
  if (subdivision === "triplet") return 1 / 3;
  return 0.5;
}

function durationWeight(steps: number, density: RhythmDensity): number {
  if (density === "busy") return steps === 1 ? 6 : steps === 2 ? 2 : 0.45;
  if (density === "sparse")
    return steps >= 4 ? 4 : steps === 3 ? 3 : steps === 2 ? 2 : 1;
  return steps === 2 ? 4 : steps === 1 ? 2.2 : steps === 3 ? 1.6 : 0.8;
}

function buildRhythm(options: RhythmOptions, rng: Random): RandomRhythm {
  const beats = clampInt(options.beats, 4, 1, 12);
  const subdivision = oneOf(options.subdivision, SUBDIVISIONS, "subdivision");
  const density = oneOf(options.density, DENSITIES, "density");
  const rests = options.rests ?? true;
  const ties = options.ties ?? true;
  const step = stepSize(subdivision);
  const total = Math.round(beats / step);
  const perBeat = Math.round(1 / step);
  const cells: RhythmCell[] = [];
  let index = 0;
  while (index < total) {
    const room = total - index;
    const withinBeat = perBeat - (index % perBeat);
    // Tied notes may cross the beat, up to two beats (a whole bar when sparse): with every longer
    // length a choice of equal weight, they would otherwise win and a busy bar became one long note.
    const longest = perBeat * (density === "sparse" ? 4 : 2);
    const max = ties ? Math.min(room, longest) : Math.min(room, withinBeat);
    const choices: number[] = [];
    for (let steps = 1; steps <= max; steps++) choices.push(steps);
    const chosen = weighted(
      rng,
      choices,
      // Past a beat each longer length is rarer, so together they don't outweigh the short ones.
      choices.map(
        (steps) =>
          durationWeight(steps, density) /
          Math.max(1, steps - Math.max(perBeat, 2) + 1),
      ),
    );
    const rest = rests && rng.chance(REST_CHANCE[density]);
    cells.push({ beat: index * step, duration: chosen * step, rest });
    index += chosen;
  }
  if (cells.every((cell) => cell.rest)) cells[0]!.rest = false;
  let grid = "";
  for (const cell of cells) {
    const span = Math.max(1, Math.round(cell.duration / step));
    grid += (cell.rest ? "." : "x") + (cell.rest ? "." : "-").repeat(span - 1);
  }
  return { beats, step, cells, grid };
}

/** A length in beats: 1.5 → "3/2", 1/3 → "1/3". */
function formatBeats(value: number): string {
  const binary = formatLength(value);
  if (!binary.includes(".")) return binary;
  const thirds = value * 3;
  if (Math.abs(thirds - Math.round(thirds)) < 1e-6) {
    const numerator = Math.round(thirds);
    return numerator % 3 === 0 ? String(numerator / 3) : `${numerator}/3`;
  }
  return binary;
}

interface ScalePitch {
  note: string;
  midi: number;
  degree: number;
}

function scalePitches(
  tonic: string,
  mode: RandomizerMode,
  low: number,
  high: number,
): { scale: string; pitches: ScalePitch[] } {
  const scale = mode === "major" ? `${tonic} major` : `${tonic} minor`;
  const info = theory.Scale.get(scale);
  if (info.empty) throw new RangeError(`randomizer: unknown key "${tonic}"`);
  const chromas = info.notes.map((note) => Note.chroma(note) ?? -1);
  const pitches: ScalePitch[] = [];
  for (const note of theory.scaleNotes(scale, 0, 9)) {
    const midi = Note.midi(note);
    if (midi === null || midi < low || midi > high) continue;
    const degree = chromas.indexOf(midi % 12);
    if (degree < 0) continue;
    pitches.push({ note, midi, degree });
  }
  if (pitches.length === 0)
    throw new RangeError(
      `randomizer: no notes of ${scale} between MIDI ${low} and ${high}`,
    );
  return { scale, pitches };
}

function nearestTonic(pitches: readonly ScalePitch[], index: number): number {
  let best = index;
  let distance = Infinity;
  pitches.forEach((pitch, i) => {
    if (pitch.degree !== 0) return;
    const away = Math.abs(i - index);
    if (away < distance) {
      distance = away;
      best = i;
    }
  });
  return best;
}

function buildMelody(options: MelodyOptions, rng: Random): RandomMelody {
  const mode = oneOf(options.mode, ["major", "minor"] as const, "mode");
  const motion = oneOf(options.motion, MOTIONS, "motion");
  const tonic = options.key?.trim() || rng.pick(RANDOMIZER_KEYS[mode]);
  const [rawLow, rawHigh] = options.range ?? [60, 72];
  const low = Math.min(rawLow, rawHigh);
  const high = Math.max(rawLow, rawHigh);
  const { scale, pitches } = scalePitches(tonic, mode, low, high);
  const rhythm =
    options.rhythm ??
    buildRhythm(
      {
        beats: 4,
        subdivision: "eighth",
        density: "sparse",
        rests: false,
        ties: false,
      },
      rng,
    );
  const endOnTonic = options.endOnTonic ?? true;
  const contour = STEP_WEIGHTS[motion];
  let index = nearestTonic(pitches, Math.floor(pitches.length / 2));
  const sounding: number[] = [];
  const notes: MelodyNote[] = rhythm.cells.map((cell) => {
    if (cell.rest)
      return {
        note: null,
        beat: cell.beat,
        duration: cell.duration,
        degree: null,
      };
    if (sounding.length) {
      const step = weighted(rng, contour.steps, contour.weights);
      const next = index + step;
      if (next >= 0 && next < pitches.length) index = next;
      else if (index - step >= 0 && index - step < pitches.length)
        index = index - step;
      else index = Math.max(0, Math.min(pitches.length - 1, next));
    }
    sounding.push(index);
    const pitch = pitches[index]!;
    return {
      note: pitch.note,
      beat: cell.beat,
      duration: cell.duration,
      degree: pitch.degree,
    };
  });
  if (endOnTonic && sounding.length > 1) {
    const last = sounding.length - 1;
    const contour = sounding[last]!;
    let resolved = nearestTonic(pitches, contour);
    // Two notes that both land on the same tonic aren't a lick. Keep the step, or take one.
    const opening = pitches[sounding[0]!]!.midi;
    if (sounding.length === 2 && pitches[resolved]!.midi === opening) {
      if (pitches[contour]!.midi !== opening) resolved = contour;
      else if (contour + 1 < pitches.length) resolved = contour + 1;
      else if (contour > 0) resolved = contour - 1;
    }
    sounding[last] = resolved;
    const cell = notes.filter(
      (note): note is MelodyNote & { note: string } => note.note !== null,
    )[last]!;
    const pitch = pitches[resolved]!;
    cell.note = pitch.note;
    cell.degree = pitch.degree;
  }
  const staff = notes.map((note) => {
    const length = formatBeats(note.duration);
    const body = note.note ?? "z";
    return length === "1" ? body : `${body}:${length}`;
  });
  return { key: tonic, mode, scale, notes, staff };
}

function streamFor(source: Random, seed: string | number | undefined): Random {
  return seed === undefined
    ? source
    : createRandom(mulberry32(seedNumber(seed)));
}

export function createRandomizer(source: Random = random) {
  const api = {
    /** A chord progression in one key. The same seed and options always return the same chords. */
    progression(options: ProgressionOptions = {}): RandomProgression {
      return buildProgression(options, streamFor(source, options.seed));
    },

    /** One bar of rhythm, as cells and as a `lab.patterns.rhythm` grid. */
    rhythm(options: RhythmOptions = {}): RandomRhythm {
      return buildRhythm(options, streamFor(source, options.seed));
    },

    /**
     * A short scale melody. Major uses the major scale, minor the natural minor.
     * With a `rhythm`, rests in the rhythm are rests in the melody.
     */
    melody(options: MelodyOptions = {}): RandomMelody {
      return buildMelody(options, streamFor(source, options.seed));
    },

    /**
     * One practice roll: a progression, a one-bar rhythm to play it with, and a lick on that
     * rhythm. One seed drives all three, in that order. Call `seeded(seed)` again for the next
     * roll; a second `prompt()` on the same object continues the sequence.
     */
    prompt(options: PromptOptions = {}): RandomPrompt {
      const rng = streamFor(source, options.seed);
      const progression = buildProgression(options, rng);
      const rhythm = buildRhythm(options, rng);
      const melody = buildMelody(
        {
          key: progression.key,
          mode: progression.mode,
          motion: options.motion,
          range: options.range,
          endOnTonic: options.endOnTonic,
          rhythm,
        },
        rng,
      );
      return { progression, rhythm, melody };
    },

    /**
     * The same randomizer driven by a seed. Make a new one for each roll you want to repeat,
     * e.g. `lab.randomizer.seeded(passage).prompt({ key, level })`.
     */
    seeded(seed: string | number) {
      return createRandomizer(createRandom(mulberry32(seedNumber(seed))));
    },
  };
  return api;
}

export const randomizer = createRandomizer();
export type Randomizer = ReturnType<typeof createRandomizer>;
