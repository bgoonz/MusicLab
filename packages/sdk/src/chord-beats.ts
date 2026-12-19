import type { ChordAnalysis } from "@practice-lab/protocol";

/**
 * Chords from the app's beat analysis (lab.media.analyze), one decision a beat, changes on beats
 * (Task 11 of docs/plans/template-reduction.md):
 *
 * 1. The key, from the whole passage's pitch classes (Krumhansl–Kessler profiles).
 * 2. Every beat scored against chord shapes on every root: the cosine with the treble pitch classes,
 *    a bonus when the bass is on the root, a small one for chords in the key, a small price for richer
 *    chords. Quiet beats score as "no chord".
 * 3. Viterbi over the beats. A change costs least on the first beat of a bar, more on the half bar,
 *    most elsewhere. The bar's first beat is found from a first pass: the beat (of four) where most
 *    chords change.
 * 4. Each chord keeps the runner-up and a confidence, so a chart can say "C or Am7?" where unsure.
 * 5. Once a chord's root and span are settled, its name is finished from everything that sounded over the
 *    span in the middle of the range (`colour`): a sixth, a ninth or a seventh that rings through it, with
 *    nothing else beside the chord, makes Gm6, Cadd9, G9 or F#dim7. One beat is too little to tell a chord
 *    tone from a passing note; a whole span is not.
 * 6. Roots are spelled as the key writes them (`spell`): F#dim in G minor, C#m in E major.
 */

export interface BeatChord {
  time: number;
  end: number;
  /** The chord symbol: "Cmaj7", "Am", "G/B", "Gm6", "Cadd9". */
  text: string;
  root: number;
  /**
   * Everything after the root: "", "m", "7", "maj7", "m7", "m7b5", "dim", "sus4", "sus2", and from what
   * rings through the chord "6", "m6", "add9", "m(add9)", "9", "m9", "maj9", "dim7", "7sus4", "aug".
   */
  quality: string;
  bass: number | null;
  /** The first beat (index into the analysis's beats) and how many beats it lasts. */
  beat: number;
  beats: number;
  /** 0–1: how clearly this chord beat the runner-up over its beats. */
  confidence: number;
  /** The runner-up's symbol, when it was close (confidence under 0.5), else null. */
  alternative: string | null;
}

export interface ChordKey {
  /** Pitch class of the tonic, 0 = C. */
  tonic: number;
  mode: "major" | "minor";
  /** "G major". */
  name: string;
  /** 0–1: how far ahead of the next key it was. */
  confidence: number;
}

const NAMES = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
const FLAT_NAMES = [
  "C",
  "Db",
  "D",
  "Eb",
  "E",
  "F",
  "Gb",
  "G",
  "Ab",
  "A",
  "Bb",
  "B",
];

const QUALITIES: { suffix: string; tones: number[]; prior: number }[] = [
  { suffix: "", tones: [0, 4, 7], prior: 0 },
  { suffix: "m", tones: [0, 3, 7], prior: 0 },
  { suffix: "7", tones: [0, 4, 7, 10], prior: 0.035 },
  { suffix: "maj7", tones: [0, 4, 7, 11], prior: 0.06 },
  { suffix: "m7", tones: [0, 3, 7, 10], prior: 0.035 },
  { suffix: "m7b5", tones: [0, 3, 6, 10], prior: 0.06 },
  { suffix: "dim", tones: [0, 3, 6], prior: 0.06 },
  { suffix: "sus4", tones: [0, 5, 7], prior: 0.08 },
  { suffix: "sus2", tones: [0, 2, 7], prior: 0.1 },
];

interface Shape {
  root: number;
  quality: number;
  vector: Float64Array;
  tones: number[];
}

const SHAPES: Shape[] = [];
for (let root = 0; root < 12; root++)
  QUALITIES.forEach(({ tones }, quality) => {
    const vector = new Float64Array(12);
    for (const interval of tones)
      vector[(root + interval) % 12] =
        interval === 0 ? 1 : interval === 7 ? 0.8 : 0.9;
    const norm = Math.hypot(...vector);
    for (let i = 0; i < 12; i++) vector[i]! /= norm;
    SHAPES.push({
      root,
      quality,
      vector,
      tones: tones.map((t) => (root + t) % 12),
    });
  });
const NONE = SHAPES.length;

/** Krumhansl–Kessler key profiles. */
const MAJOR = [
  6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88,
];
const MINOR = [
  6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17,
];

function correlate(a: number[], b: number[]) {
  const ma = a.reduce((s, v) => s + v, 0) / 12;
  const mb = b.reduce((s, v) => s + v, 0) / 12;
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < 12; i++) {
    num += (a[i]! - ma) * (b[i]! - mb);
    da += (a[i]! - ma) ** 2;
    db += (b[i]! - mb) ** 2;
  }
  return da && db ? num / Math.sqrt(da * db) : 0;
}

/** The most likely key of the analysis, or null when there's nothing to go on. */
export function estimateKey(analysis: ChordAnalysis): ChordKey | null {
  const total = new Array<number>(12).fill(0);
  analysis.chroma.forEach((c, i) => {
    const e = analysis.energy[i] ?? 0;
    const b = analysis.bass[i]!;
    for (let p = 0; p < 12; p++) total[p]! += e * (c[p]! + 0.5 * b[p]!);
  });
  if (!total.some((v) => v > 0)) return null;
  const scores: { tonic: number; mode: "major" | "minor"; r: number }[] = [];
  for (let tonic = 0; tonic < 12; tonic++)
    for (const mode of ["major", "minor"] as const) {
      const profile = mode === "major" ? MAJOR : MINOR;
      const rotated = profile.map((_, i) => profile[(i - tonic + 12) % 12]!);
      scores.push({ tonic, mode, r: correlate(total, rotated) });
    }
  scores.sort((a, b) => b.r - a.r);
  const [best, next] = scores as [(typeof scores)[0], (typeof scores)[0]];
  return {
    tonic: best.tonic,
    mode: best.mode,
    name: `${keyName(best.tonic, best.mode)} ${best.mode}`,
    confidence: Math.max(0, Math.min(1, (best.r - next.r) * 5)),
  };
}

/** Flat keys spell with flats (F major, D minor, Bb…), sharp ones with sharps. */
const FLAT_KEYS_MAJOR = new Set([5, 10, 3, 8, 1]);
const FLAT_KEYS_MINOR = new Set([2, 7, 0, 5, 10]);
/** A minor key's tonic as it is written: C# and G# minor (four and five sharps), not Db and Ab minor. */
const MINOR_TONICS = [
  "C",
  "C#",
  "D",
  "Eb",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "Bb",
  "B",
];
function keyName(tonic: number, mode: "major" | "minor") {
  if (mode === "minor") return MINOR_TONICS[tonic]!;
  return (FLAT_KEYS_MAJOR.has(tonic) ? FLAT_NAMES : NAMES)[tonic]!;
}

const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];
const NATURALS = [0, 2, 4, 5, 7, 9, 11];
/**
 * The scale degree (0–6) a root is written on, by its semitones above the tonic: the scale's own notes on
 * their own letters, and between them bII, bIII, #IV, bVI and bVII (in a minor key the raised 3rd, 6th and
 * 7th keep their letters: B, E and F# in G minor).
 */
const DEGREES = [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6];
const MAJOR_STEPS = new Set([0, 2, 4, 5, 7, 9, 11]);
const MINOR_STEPS = new Set([0, 2, 3, 5, 7, 8, 10]);

/**
 * A pitch class as the key writes it: its letter from its place in the key, so E major has C#m and G#m
 * (not Dbm and Abm) and G minor has F# and Eb. `leading`: the root of a diminished chord, which leads up
 * to the next note of the key and is written below it (C#dim to Dm in C, G#dim to Am). A spelling that
 * would need E#, Cb or a double sign falls back to the plain name.
 */
function spell(pitch: number, key: ChordKey | null, leading = false): string {
  if (!key) return NAMES[pitch]!;
  const plain = (
    (key.mode === "major" ? FLAT_KEYS_MAJOR : FLAT_KEYS_MINOR).has(key.tonic)
      ? FLAT_NAMES
      : NAMES
  )[pitch]!;
  const tonic = LETTERS.indexOf(keyName(key.tonic, key.mode)[0]!);
  const step = (pitch - key.tonic + 12) % 12;
  const steps = key.mode === "major" ? MAJOR_STEPS : MINOR_STEPS;
  let degree = DEGREES[step]!;
  if (leading && !steps.has(step) && steps.has((step + 1) % 12))
    degree = (DEGREES[(step + 1) % 12]! + 6) % 7;
  const letter = (tonic + degree) % 7;
  const sign = ((pitch - NATURALS[letter]! + 18) % 12) - 6;
  if (sign === 0) return LETTERS[letter]!;
  if (Math.abs(sign) > 1) return plain;
  const name = LETTERS[letter]! + (sign > 0 ? "#" : "b");
  return ["E#", "B#", "Cb", "Fb"].includes(name) ? plain : name;
}

/** Pitch classes of the key's scale (minor adds the raised 7th, for V and V7). */
function scaleOf(key: ChordKey): Set<number> {
  const steps =
    key.mode === "major" ? [0, 2, 4, 5, 7, 9, 11] : [0, 2, 3, 5, 7, 8, 10, 11];
  return new Set(steps.map((s) => (key.tonic + s) % 12));
}

const BASS_ROOT = 0.12;
const IN_KEY = 0.03;
const CHANGE_BAR = 0.12;
const CHANGE_HALF = 0.3;
const CHANGE_BEAT = 0.6;

/** Every beat's score for every shape, and for "no chord" last. */
function emissions(
  analysis: ChordAnalysis,
  key: ChordKey | null,
): Float64Array[] {
  const scale = key ? scaleOf(key) : null;
  const inKey = SHAPES.map(
    (shape) => !!scale && shape.tones.every((t) => scale.has(t)),
  );
  return analysis.chroma.map((raw, i) => {
    // Compressed a little, so one loud sung or picked note doesn't outweigh the chord under it.
    const chroma = raw.map((v) => v ** 0.7);
    const scores = new Float64Array(SHAPES.length + 1);
    const energy = analysis.energy[i] ?? 0;
    const bass = analysis.bass[i]!;
    const norm = Math.hypot(...chroma);
    scores[NONE] = energy < 0.06 || !norm ? 2 : 0.55;
    if (!norm || energy < 0.06) return scores;
    let bassTop = 0;
    for (let p = 0; p < 12; p++) bassTop = Math.max(bassTop, bass[p]!);
    SHAPES.forEach((shape, s) => {
      let dot = 0;
      for (let p = 0; p < 12; p++) dot += shape.vector[p]! * chroma[p]!;
      let score = dot / norm - QUALITIES[shape.quality]!.prior;
      if (bassTop > 0) {
        score += BASS_ROOT * bass[shape.root]!;
        // A low note outside the chord argues against it a little.
        let outside = 0;
        for (let p = 0; p < 12; p++)
          if (!shape.tones.includes(p)) outside = Math.max(outside, bass[p]!);
        score -= 0.05 * outside;
      }
      if (inKey[s]) score += IN_KEY;
      scores[s] = score;
    });
    return scores;
  });
}

/** Viterbi through the beats; `cost(i)` is the price of changing chord at beat i. */
function decode(scores: Float64Array[], cost: (i: number) => number): number[] {
  const states = SHAPES.length + 1;
  let prev = Float64Array.from(scores[0]!);
  const back: Int16Array[] = [];
  for (let i = 1; i < scores.length; i++) {
    let best = 0;
    for (let s = 1; s < states; s++) if (prev[s]! > prev[best]!) best = s;
    const change = cost(i);
    const next = new Float64Array(states);
    const from = new Int16Array(states);
    for (let s = 0; s < states; s++) {
      const stay = prev[s]!;
      const move = prev[best]! - change;
      if (stay >= move) {
        next[s] = stay + scores[i]![s]!;
        from[s] = s;
      } else {
        next[s] = move + scores[i]![s]!;
        from[s] = best;
      }
    }
    back.push(from);
    prev = next;
  }
  let state = 0;
  for (let s = 1; s < states; s++) if (prev[s]! > prev[state]!) state = s;
  const path = [state];
  for (let i = back.length - 1; i >= 0; i--)
    path.push((state = back[i]![state]!));
  return path.reverse();
}

/** Which beat of four starts a bar (0–3): where the first pass changes chord most often. */
function barPhase(path: number[], analysis: ChordAnalysis): number {
  const votes = [0, 0, 0, 0];
  for (let i = 1; i < path.length; i++)
    if (path[i] !== path[i - 1] && path[i] !== NONE) votes[i % 4]! += 1;
  // Ties: the beat after the music starts.
  const first = analysis.energy.findIndex((e) => e >= 0.06);
  let phase = Math.max(0, first) % 4;
  for (let p = 0; p < 4; p++) if (votes[p]! > votes[phase]!) phase = p;
  return phase;
}

export interface BeatDecoding {
  chords: BeatChord[];
  key: ChordKey | null;
  /** The beat (index) that starts the first full bar. */
  phase: number;
}

/** Chords from a beat analysis; see the file comment. */
export function decodeBeats(analysis: ChordAnalysis): BeatDecoding {
  const n = analysis.beats.length;
  if (!n) return { chords: [], key: null, phase: 0 };
  const key = estimateKey(analysis);
  const scores = emissions(analysis, key);
  const first = decode(scores, () => CHANGE_HALF);
  const phase = barPhase(first, analysis);
  const path = decode(scores, (i) => {
    const position = (((i - phase) % 4) + 4) % 4;
    return position === 0
      ? CHANGE_BAR
      : position === 2
        ? CHANGE_HALF
        : CHANGE_BEAT;
  });
  const endOf = (i: number) =>
    analysis.beats[i + 1] ?? analysis.end ?? analysis.beats[i]! + 0.5;
  const chords: BeatChord[] = [];
  let start = 0;
  for (let i = 1; i <= n; i++) {
    if (i < n && path[i] === path[start]) continue;
    const state = path[start]!;
    if (state !== NONE)
      for (const part of coloured(SHAPES[state]!, start, i, phase, analysis))
        chords.push(
          named(state, part, scores, analysis, key, endOf(part.to - 1)),
        );
    start = i;
  }
  return { chords, key: tonicKey(key, chords), phase };
}

interface Part {
  from: number;
  to: number;
  quality: string;
}

/**
 * One chord's span as the stretches that share a colour: C for a bar and then C6 is two chords, Gm6 for
 * four bars is one. The longest stretch of half bars with a colour of its own (more than the plain
 * chord) is named, then the same on either side of it; what is left keeps the plain name, unless it is
 * too little to judge (a bass note before the strum, a chord left ringing), which belongs to the
 * coloured stretch beside it.
 */
function coloured(
  shape: Shape,
  from: number,
  to: number,
  phase: number,
  analysis: ChordAnalysis,
): Part[] {
  const base = QUALITIES[shape.quality]!.suffix;
  if (!analysis.middle) return [{ from, to, quality: base }];
  // Half bars for a span of up to eight bars, whole bars for a longer one (a vamp), 32 at a time.
  const every = to - from > 32 ? 4 : 2;
  const cuts = [from];
  for (let at = from + 1; at < to; at++)
    if ((((at - phase) % every) + every) % every === 0) cuts.push(at);
  cuts.push(to);
  const split = (a: number, b: number): Part[] => {
    if (a >= b) return [];
    for (let length = b - a; length >= 1; length--)
      for (let i = a; i + length <= b; i++) {
        const quality = colour(shape, cuts[i]!, cuts[i + length]!, analysis);
        if (quality !== null && quality !== base)
          return [
            ...split(a, i),
            { from: cuts[i]!, to: cuts[i + length]!, quality },
            ...split(i + length, b),
          ];
      }
    return [{ from: cuts[a]!, to: cuts[b]!, quality: base }];
  };
  const parts: Part[] = [];
  for (let a = 0; a < cuts.length - 1; a += 32)
    parts.push(...split(a, Math.min(cuts.length - 1, a + 32)));
  // Plain stretches with too little in them to judge join the coloured stretch beside them (the longer one).
  const weak = parts.map(
    (part) =>
      part.quality === base &&
      (evidence(shape.root, part.from, part.to, analysis)?.beats ?? 0) < 3,
  );
  const settled = parts.map((part, i) => {
    if (!weak[i]) return part;
    const sides = [parts[i - 1], parts[i + 1]].filter(
      (side): side is Part => !!side && side.quality !== base,
    );
    if (!sides.length) return part;
    sides.sort((x, y) => y.to - y.from - (x.to - x.from));
    return { ...part, quality: sides[0]!.quality };
  });
  const joined: Part[] = [];
  for (const part of settled) {
    const last = joined.at(-1);
    if (last && last.quality === part.quality) last.to = part.to;
    else joined.push({ ...part });
  }
  return joined;
}

/**
 * A major key and its relative minor share their chords, so the profiles alone often can't tell C major
 * from A minor. The tonic chord decides: the one heard longer, and first or last.
 */
function tonicKey(key: ChordKey | null, chords: BeatChord[]): ChordKey | null {
  if (!key || !chords.length) return key;
  const relative: ChordKey =
    key.mode === "major"
      ? { ...key, tonic: (key.tonic + 9) % 12, mode: "minor" }
      : { ...key, tonic: (key.tonic + 3) % 12, mode: "major" };
  const weight = (k: ChordKey) => {
    const minor = k.mode === "minor";
    const isTonic = (c: BeatChord) =>
      c.root === k.tonic && thirdOf(c.quality) === (minor ? 3 : 4);
    let w = 0;
    for (const c of chords) if (isTonic(c)) w += c.beats;
    const total = chords.reduce((sum, c) => sum + c.beats, 0);
    if (isTonic(chords[0]!)) w += total * 0.1;
    if (isTonic(chords.at(-1)!)) w += total * 0.15;
    return w;
  };
  const pick = weight(relative) > weight(key) * 1.2 ? relative : key;
  return { ...pick, name: `${keyName(pick.tonic, pick.mode)} ${pick.mode}` };
}

/** A chord's second tone, in semitones above its root: 3 for minor and diminished, 4 for major, 5 and 2 for sus. */
function thirdOf(quality: string) {
  if (quality.includes("sus4")) return 5;
  if (quality.includes("sus2")) return 2;
  return /^(m(?!aj)|dim)/.test(quality) ? 3 : 4;
}

function symbol(
  root: number,
  quality: string,
  key: ChordKey | null,
  bass: number | null = null,
) {
  return (
    spell(root, key, quality.startsWith("dim")) +
    quality +
    (bass === null ? "" : "/" + spell(bass, key))
  );
}

/** How strongly a tone must ring, against the chord's strongest tone above its root, to be in its name. */
const RINGS = 0.35;
/** …and in what share of the chord's beats: a passing or sung note comes and goes. */
const THROUGH = 0.75;
/**
 * …and how little anything else outside the chord may sound. A tune over plain chords dwells on the
 * sixth and the ninth, but it moves, so other notes sound as well; a guitar holding Gm6 plays nothing
 * but Gm6. (On eight band songs with a tune, RINGS and THROUGH alone named a ninth over one plain chord
 * in three; with this, one in 250.)
 */
const CLEAN = 0.25;
/**
 * A seventh the beats didn't settle on. A third's third harmonic sits on the seventh above it (Bb's on
 * F over Gm, B's on F# over G) and on a bright guitar reaches half the chord's strength, so only a
 * seventh well clear of that is named; nothing does that to the minor seventh over a major chord (G7),
 * which needs less.
 */
const CLEAR_SEVENTH = 0.6;
const DOMINANT_SEVENTH = 0.45;

/**
 * The chord's full name from everything that sounded over its beats, in the middle of the range where
 * chords are played (`analysis.middle`): the triad or seventh the beats agreed on, with the sixth or the
 * ninth that rings through it (Gm6, Cadd9, G9, Cmaj9), a diminished chord's seventh (F#dim7, Bm7b5) and
 * a suspended one's (A7sus4). Null when there is too little to go on: an analysis from an older app,
 * beats where the root sounds alone (a bass note before the strum), or too few beats to tell a chord
 * tone from a passing note.
 */
interface Evidence {
  /** By semitones above the root: how strongly each tone sounded over the beats, and in how many. */
  strength: Float64Array;
  heard: Float64Array;
  /** Beats where more than the root sounds. */
  beats: number;
}

/** What sounded above a root over some beats, in the middle of the range; null from an older app. */
function evidence(
  root: number,
  from: number,
  to: number,
  analysis: ChordAnalysis,
): Evidence | null {
  const middle = analysis.middle;
  if (!middle) return null;
  const strength = new Float64Array(12);
  const heard = new Float64Array(12);
  let beats = 0;
  for (let i = from; i < to; i++) {
    const energy = analysis.energy[i] ?? 0;
    const chroma = middle[i];
    if (energy < 0.06 || !chroma) continue;
    let top = 0;
    for (let s = 1; s < 12; s++) top = Math.max(top, chroma[(root + s) % 12]!);
    if (top < 0.15) continue;
    beats++;
    for (let s = 1; s < 12; s++) {
      const v = chroma[(root + s) % 12]!;
      strength[s]! += v * energy;
      if (v >= 0.25 * top) heard[s]! += 1;
    }
  }
  return { strength, heard, beats };
}

function colour(
  shape: Shape,
  from: number,
  to: number,
  analysis: ChordAnalysis,
): string | null {
  const found = evidence(shape.root, from, to, analysis);
  if (!found) return null;
  const { strength, heard, beats } = found;
  const base = QUALITIES[shape.quality]!.suffix;
  let top = 0;
  for (let s = 1; s < 12; s++) top = Math.max(top, strength[s]!);
  if (beats < 2 || !top) return null;
  const rings = (step: number, least = RINGS, through = THROUGH) =>
    strength[step]! / top >= least && heard[step]! / beats >= through;
  // A diminished or suspended chord's seventh is no tune's resting note: half its beats are enough.
  if (base === "dim")
    return rings(9, RINGS, 0.5) ? "dim7" : rings(10, RINGS, 0.5) ? "m7b5" : base;
  if (base === "sus4") return rings(10, RINGS, 0.5) ? "7sus4" : base;
  // Two beats of a sung or passing note would pass for a sixth or a ninth: those need three.
  if (beats < 3) return null;
  const minor = base === "m" || base === "m7";
  if (!minor && base !== "" && base !== "7" && base !== "maj7") return base;
  // The chord's own tones, and both sevenths: a seventh is the beats' business or a third's overtone.
  const own = new Set([minor ? 3 : 4, 7, 10, 11]);
  const clean = (...named: number[]) => {
    for (let s = 1; s < 12; s++)
      if (!own.has(s) && !named.includes(s) && strength[s]! / top >= CLEAN)
        return false;
    return true;
  };
  const both = rings(9) && rings(2) && clean(9, 2);
  const sixth = both || (rings(9) && clean(9));
  const ninth = both || (rings(2) && clean(2));
  switch (base) {
    case "m":
      if (sixth) return "m6";
      if (rings(10, CLEAR_SEVENTH) && clean(2)) return ninth ? "m9" : "m7";
      return ninth ? "m(add9)" : base;
    case "m7":
      // A sixth as strong as the seventh: the seventh is the third's overtone, and the chord is Gm6.
      if (sixth && strength[9]! >= 0.75 * strength[10]!) return "m6";
      return ninth ? "m9" : base;
    case "7":
      return ninth ? "9" : base;
    case "maj7":
      if (sixth && strength[9]! >= 0.75 * strength[11]!) return "6";
      return ninth ? "maj9" : base;
    default:
      // A raised fifth in place of the fifth: C E G#.
      if (rings(8, 0.5) && strength[7]! / top < 0.2 && clean(8)) return "aug";
      if (sixth) return "6";
      if (rings(10, DOMINANT_SEVENTH) && clean(2)) return ninth ? "9" : "7";
      if (rings(11, CLEAR_SEVENTH) && clean(2)) return ninth ? "maj9" : "maj7";
      return ninth ? "add9" : base;
  }
}

function named(
  state: number,
  part: Part,
  scores: Float64Array[],
  analysis: ChordAnalysis,
  key: ChordKey | null,
  end: number,
): BeatChord {
  const { from, to } = part;
  const shape = SHAPES[state]!;
  // The runner-up: the other shape with the best total over these beats (a different root or quality).
  const totals = new Float64Array(SHAPES.length);
  const bassTotals = new Float64Array(12);
  for (let i = from; i < to; i++) {
    for (let s = 0; s < SHAPES.length; s++) totals[s]! += scores[i]![s]!;
    const e = analysis.energy[i] ?? 0;
    for (let p = 0; p < 12; p++) bassTotals[p]! += analysis.bass[i]![p]! * e;
  }
  // Only a real alternative counts: another root, or another third (Am for C, not C7 or Cmaj7).
  const family = (s: number) => QUALITIES[SHAPES[s]!.quality]!.tones[1];
  let runner = -1;
  for (let s = 0; s < SHAPES.length; s++)
    if (
      (SHAPES[s]!.root !== shape.root || family(s) !== family(state)) &&
      (runner < 0 || totals[s]! > totals[runner]!)
    )
      runner = s;
  const beats = to - from;
  const margin = (totals[state]! - (runner >= 0 ? totals[runner]! : 0)) / beats;
  const confidence = Math.max(0, Math.min(1, margin / 0.08));
  // An inversion: the bass clearly on another chord tone (the third or fifth).
  let low = 0;
  for (let p = 1; p < 12; p++) if (bassTotals[p]! > bassTotals[low]!) low = p;
  const sum = bassTotals.reduce((a, b) => a + b, 0);
  let slash =
    low !== shape.root &&
    shape.tones.includes(low) &&
    sum > 0 &&
    bassTotals[low]! / sum > 0.35 &&
    bassTotals[low]! > 2 * bassTotals[shape.root]!
      ? low
      : null;
  let root = shape.root;
  let quality = part.quality;
  // A minor seventh whose bass keeps to its third and never its root is the sixth chord on that bass:
  // Am7 over C is C6, Em7b5 over G is Gm6.
  const third = (root + 3) % 12;
  if (
    (quality === "m7" || quality === "m7b5") &&
    sum > 0 &&
    bassTotals[third]! / sum > 0.25 &&
    bassTotals[third]! > 2 * bassTotals[root]!
  ) {
    root = third;
    quality = quality === "m7" ? "6" : "m6";
    slash = slash === root ? null : slash;
  }
  const other = runner >= 0 ? SHAPES[runner]! : null;
  return {
    time: analysis.beats[from]!,
    end: Math.round(end * 1000) / 1000,
    text: symbol(root, quality, key, slash),
    root,
    quality,
    bass: slash,
    beat: from,
    beats,
    confidence: Math.round(confidence * 100) / 100,
    alternative:
      confidence < 0.5 && other
        ? symbol(other.root, QUALITIES[other.quality]!.suffix, key)
        : null,
  };
}

// ---------- the chart ----------

/** The analysis as if played `semitones` higher (the player's Transpose): every pitch class moves. */
function transposed(analysis: ChordAnalysis, semitones: number): ChordAnalysis {
  const shift = ((Math.round(semitones) % 12) + 12) % 12;
  if (!shift) return analysis;
  const turn = (v: number[]) => v.map((_, p) => v[(p - shift + 12) % 12]!);
  return {
    ...analysis,
    chroma: analysis.chroma.map(turn),
    bass: analysis.bass.map(turn),
    ...(analysis.middle ? { middle: analysis.middle.map(turn) } : {}),
  };
}

export interface ChartBar {
  /** When the bar starts, seconds in the file. */
  time: number;
  /** The bar's first beat: an index into the analysis's beats. */
  beat: number;
  /** One chord, or two when it changes on the half bar ("-" carries the previous one on). */
  chords: { text: string; alternative: string | null }[];
}

export interface ChordChart {
  key: ChordKey | null;
  /** Beats a minute, rounded. */
  tempo: number;
  beatsPerBar: 4;
  bars: ChartBar[];
  /** The chart as text, four bars a line: "| C | G | Am | F G |". */
  text: string;
}

/**
 * A chord chart from a beat analysis: bars of four beats from the first bar line, a chord a bar or two
 * a bar (on the half bar), the key and tempo, and the text for Copy chart or another tool.
 * `transpose` names it all that many semitones higher (as the media player's Transpose sounds).
 */
export function chordChart(
  input: ChordAnalysis,
  options: { transpose?: number } = {},
): ChordChart {
  const analysis = transposed(input, options.transpose ?? 0);
  const { chords, key, phase } = decodeBeats(analysis);
  const n = analysis.beats.length;
  const atBeat: (BeatChord | null)[] = new Array(n).fill(null);
  for (const chord of chords)
    for (let i = chord.beat; i < chord.beat + chord.beats; i++)
      atBeat[i] = chord;
  // Bars from the first bar line before the music, through the last chord.
  const firstChord = chords[0]?.beat ?? 0;
  const lastBeat = chords.length
    ? chords.at(-1)!.beat + chords.at(-1)!.beats - 1
    : -1;
  let start = phase;
  while (start - 4 >= 0 && start > firstChord) start -= 4;
  while (start + 4 <= firstChord) start += 4;
  if (start > firstChord) start -= 4;
  const bars: ChartBar[] = [];
  const pick = (from: number, to: number) => {
    // The chord heard longest in these beats (the earlier one on a tie).
    const counts = new Map<BeatChord, number>();
    for (let i = Math.max(0, from); i < Math.min(n, to); i++) {
      const c = atBeat[i];
      if (c) counts.set(c, (counts.get(c) ?? 0) + 1);
    }
    let best: BeatChord | null = null;
    for (const [c, count] of counts)
      if (!best || count > counts.get(best)!) best = c;
    return best;
  };
  for (let b = start; b <= lastBeat; b += 4) {
    const first = pick(b, b + 2);
    const second = pick(b + 2, b + 4);
    const whole = pick(b, b + 4);
    const time = analysis.beats[Math.max(0, b)] ?? analysis.beats[0]!;
    const entry = (c: BeatChord | null) => ({
      text: c ? c.text : "N.C.",
      alternative: c?.alternative ?? null,
    });
    // A bar at either end with under two beats of music is a pickup or a ringing end, not a bar of its own.
    let heard = 0;
    for (let i = Math.max(0, b); i < Math.min(n, b + 4); i++)
      if (atBeat[i]) heard++;
    if ((b === start || b + 4 > lastBeat) && heard < 2) continue;
    if (first && second && first.text !== second.text)
      bars.push({ time, beat: b, chords: [entry(first), entry(second)] });
    else bars.push({ time, beat: b, chords: [entry(whole)] });
  }
  const tempo = Math.round(analysis.tempo);
  const lines: string[] = [];
  for (let i = 0; i < bars.length; i += 4)
    lines.push(
      "| " +
        bars
          .slice(i, i + 4)
          .map((bar) => bar.chords.map((c) => c.text).join(" "))
          .join(" | ") +
        " |",
    );
  return { key, tempo, beatsPerBar: 4, bars, text: lines.join("\n") };
}
