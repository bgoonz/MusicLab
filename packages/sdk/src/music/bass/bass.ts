import { Chord, Interval, Note } from "tonal";
import { splitSlash } from "../../chords/chord-symbol";

/** The bass register: E1 (a bass's open E) to G3. */
const LOW = 28;
const HIGH = 55;

function chromaOf(name: string | undefined): number | null {
  if (!name) return null;
  const chroma = Note.chroma(name);
  return chroma === undefined || Number.isNaN(chroma) ? null : chroma;
}

/** The bass note's pitch class: the slash bass if there is one, else the chord's root. */
function rootOf(symbol: string): number | null {
  const [main, slash] = splitSlash(symbol);
  const chord = Chord.get(main!);
  if (chord.empty) return null;
  return chromaOf(slash ?? chord.tonic ?? undefined);
}

/** The octave of `chroma` nearest `near`, kept in the bass register. */
function nearest(chroma: number, near: number) {
  let best = LOW + ((((chroma - LOW) % 12) + 12) % 12);
  for (let midi = best; midi <= HIGH; midi += 12)
    if (Math.abs(midi - near) < Math.abs(best - near)) best = midi;
  return best;
}

/** Semitones above the chord's root of each of its tones (0 = root), from the symbol. */
function toneSet(symbol: string): Set<number> {
  const chord = Chord.get(splitSlash(symbol)[0]);
  return new Set(
    chord.intervals.map(
      (interval) => (((Interval.semitones(interval) ?? 0) % 12) + 12) % 12,
    ),
  );
}

/**
 * The scale a bass player walks through over a chord, as semitones above its root (7 notes, or fewer
 * for odd chords): major and maj7 chords Ionian (Lydian with #11), dominants Mixolydian, minor chords
 * Dorian, half-diminished Locrian, diminished the whole-half scale's first seven notes. Tones written in
 * the symbol win (C7b9 has a b2, Cm6 a major 6th, C7#9 both a b2 and a #2, C7alt the altered scale). [] for something that isn't a chord. Pure.
 */
export function chordScale(symbol: string): number[] {
  if (Chord.get(splitSlash(symbol)[0]).empty) return [];
  const has = toneSet(symbol);
  const minor = has.has(3) && !has.has(4);
  const fifth = has.has(7) ? 7 : has.has(6) ? 6 : has.has(8) ? 8 : 7;
  const diminished = minor && fifth === 6;
  const seventh = has.has(11)
    ? 11
    : has.has(10)
      ? 10
      : diminished && has.has(9)
        ? 9
        : minor
          ? 10
          : 11;
  const halfDiminished = diminished && seventh === 10;
  // 7#9 and 7alt have both thirds (the #9 is the lower): the b9 comes with it, and over a sharp fifth the
  // #11 too (the altered scale).
  const sharpNine = has.has(3) && has.has(4);
  const altered = sharpNine && fifth === 8;
  const second = has.has(1) || halfDiminished || sharpNine ? 1 : 2;
  const third = minor ? 3 : 4;
  const fourth = (has.has(6) && has.has(7)) || altered ? 6 : 5; // a #11 over a natural fifth: Lydian
  const sixth =
    has.has(9) && seventh !== 9
      ? 9
      : (has.has(8) && fifth !== 8) || altered
        ? 8
        : halfDiminished || diminished
          ? 8
          : 9;
  return [
    ...new Set([
      0,
      second,
      ...(sharpNine ? [3] : []),
      third,
      fourth,
      fifth,
      sixth,
      seventh,
    ]),
  ].sort((a, b) => a - b);
}

/** Every MIDI note around the bass register whose pitch class is in `chromas`, low to high. */
function ladder(chromas: Iterable<number>): number[] {
  const set = new Set(chromas);
  const notes: number[] = [];
  for (let midi = LOW - 12; midi <= HIGH + 12; midi++)
    if (set.has(midi % 12)) notes.push(midi);
  return notes;
}

/** `count` notes stepping along `rungs` from `from` (exclusive), up (1) or down (-1). */
function climb(
  rungs: readonly number[],
  from: number,
  count: number,
  direction: 1 | -1,
): number[] {
  const notes: number[] = [];
  let current = from;
  for (let i = 0; i < count; i++) {
    const next =
      direction > 0
        ? rungs.find((n) => n > current)
        : rungs.findLast((n) => n < current);
    if (next === undefined) break;
    notes.push(next);
    current = next;
  }
  return notes;
}

export interface WalkingOptions {
  /** Notes to make (one a beat). Default 4. */
  beats?: number;
  /** The last note played (MIDI), so the line moves by small steps. */
  previous?: number;
  /** The bar number: varies the shape and the approach so bars don't repeat exactly. */
  bar?: number;
  /** Only chord tones between the root and the approach (the simpler, older line). */
  chordTonesOnly?: boolean;
  /**
   * How the last note leads into the next chord's root: a half step "below" or "above", a whole
   * "step" from this chord's side, or the next chord's "fifth". Default: turns with `bar`.
   */
  approach?: "below" | "above" | "step" | "fifth";
  /** Which way through the chord to try first (any whole number). Default: turns with `bar`. */
  shape?: number;
}

/**
 * A walking bass line for one chord: MIDI notes, one per beat. The root on the downbeat, then a way
 * from it to an approach note on the last beat that leads into the next chord's root: a half step
 * below or above, or the next chord's fifth. In between it climbs or falls through chord tones, steps
 * through the chord's scale (see chordScale), or ends with two chromatic steps into the approach; it
 * picks the first of those (in an order that turns with `bar`) that stays in the bass register and
 * leads smoothly into the approach. Pure.
 */
export function walkingBass(
  symbol: string,
  next: string,
  options: WalkingOptions = {},
): number[] {
  const beats = Math.max(1, Math.floor(options.beats ?? 4));
  const rootChroma = rootOf(symbol);
  if (rootChroma === null) return [];
  const root = nearest(rootChroma, options.previous ?? 40);
  if (beats === 1) return [root];
  const bar = Math.max(0, Math.floor(options.bar ?? 0));

  // The chord's own root (not a slash bass) anchors its tones and scale.
  const tonic =
    chromaOf(Chord.get(splitSlash(symbol)[0]).tonic ?? undefined) ?? rootChroma;
  const chordTones = ladder([
    rootChroma,
    ...[...toneSet(symbol)].map((t) => (tonic + t) % 12),
  ]);
  const scaleTones = ladder([
    rootChroma,
    ...chordScale(symbol).map((t) => (tonic + t) % 12),
  ]);

  // Where the line is going: the next chord's root nearest this one, approached by a half step from
  // below or above on alternate bars, or from its fifth every fourth bar.
  const nextChroma = rootOf(next) ?? rootChroma;
  const target = nearest(nextChroma, root);
  const kind =
    options.approach ??
    (bar % 4 === 3 && !options.chordTonesOnly
      ? "fifth"
      : bar % 2 === 0
        ? "below"
        : "above");
  let approach =
    kind === "below"
      ? target - 1
      : kind === "above"
        ? target + 1
        : kind === "step"
          ? target > root
            ? target - 2
            : target + 2
          : target + 7 <= HIGH &&
              Math.abs(target + 7 - root) < Math.abs(target - 5 - root)
            ? target + 7
            : target - 5;
  if (approach < LOW) approach += 12;
  if (approach > HIGH) approach -= 12;
  if (beats === 2) return [root, approach];

  const middle = beats - 2;
  const toward: 1 | -1 = approach >= root ? 1 : -1;
  type Shape = { name: string; notes: number[] };
  const chromaticInto = (): number[] => {
    // Scale steps toward the approach, then the half step before it: two chromatic steps in.
    const lead = approach - toward;
    const steps = climb(scaleTones, root, middle - 1, toward).filter((n) =>
      toward > 0 ? n < lead : n > lead,
    );
    return steps.length === middle - 1 ? [...steps, lead] : [];
  };
  const shapes: Shape[] = options.chordTonesOnly
    ? [
        { name: "chord up", notes: climb(chordTones, root, middle, 1) },
        { name: "chord down", notes: climb(chordTones, root, middle, -1) },
      ]
    : [
        { name: "chord up", notes: climb(chordTones, root, middle, 1) },
        {
          name: "scale toward",
          notes: climb(scaleTones, root, middle, toward),
        },
        { name: "chromatic", notes: chromaticInto() },
        { name: "chord down", notes: climb(chordTones, root, middle, -1) },
        {
          name: "scale away",
          notes: climb(scaleTones, root, middle, toward > 0 ? -1 : 1),
        },
      ];

  /** How well a middle leads from the root into the approach: lower is smoother; Infinity can't be used. */
  const cost = (notes: number[]) => {
    if (notes.length !== middle) return Infinity;
    const line = [root, ...notes, approach];
    if (line.some((n) => n < LOW || n > HIGH)) return Infinity;
    let worst = 0;
    for (let i = 1; i < line.length; i++) {
      const leap = Math.abs(line[i]! - line[i - 1]!);
      if (leap === 0) return Infinity; // no repeated notes
      worst = Math.max(worst, leap);
    }
    return worst;
  };
  // Turn the order with the bar, and take the first shape that moves no more than a fourth at a time.
  const turn = Math.abs(Math.floor(options.shape ?? bar));
  const start = turn % shapes.length;
  const ordered = [...shapes.slice(start), ...shapes.slice(0, start)];
  const chosen =
    ordered.find((shape) => cost(shape.notes) <= 5) ??
    ordered.reduce((best, shape) =>
      cost(shape.notes) < cost(best.notes) ? shape : best,
    );
  if (cost(chosen.notes) === Infinity) {
    // Nothing fits (a cramped register): fall back to the root's octave and fifth.
    const fill = Array.from({ length: middle }, (_, i) =>
      i % 2 === 0 ? root + 7 : root + 12,
    ).map((n) => (n > HIGH ? n - 12 : n));
    return [root, ...fill, approach];
  }
  return [root, ...chosen.notes, approach];
}
