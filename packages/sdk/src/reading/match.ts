/**
 * Did they play what's written? Lines up the notes heard (from `lab.reading.listen`, MIDI or
 * on-screen keys) with the written ones, the way a teacher listens: a wrong note in place of a
 * written one is a wrong note, not a miss plus an extra; a stray or doubled note is an extra; a
 * steady tuning offset (an instrument tuned to 442, a singer a little flat) doesn't count against
 * anyone; and a whole performance that started a little late is lined up before timing is judged.
 *
 * The alignment is Needleman–Wunsch (edit distance) over the two note sequences, with costs that
 * prefer right pitches and, when timing counts, nearby times. Pure, so it's unit-tested.
 */

export interface WrittenNote {
  /** MIDI number. */
  pitch: number;
  /** Quarters from the start of the passage (needed when timing counts). */
  start?: number;
  /** Anything; comes back on the result (e.g. the note's index in `lab.excerpt.notes`). */
  id?: unknown;
}

export interface HeardNote {
  /** `lab.clock` time of the attack. */
  time: number;
  /** MIDI number, fractional for a sung or bowed pitch (69.2 = A4, 20 cents sharp). */
  pitch: number;
  /** Seconds, when known. */
  duration?: number;
}

export interface ReadingOptions {
  /** How far from the written pitch still counts as right, in cents (default 50). */
  cents?: number;
  /** Count a right note in the wrong octave as right (default false: it's marked "octave"). */
  octaves?: boolean;
  /** Clock time of the passage's first beat (quarter 0). With `bpm`, timing counts. */
  start?: number;
  /** Quarter-note BPM the passage was played at. */
  bpm?: number;
  /** How far from the beat still counts as on time, in quarters (default 0.5: half a beat). */
  window?: number;
  /** Allow a steady tuning offset up to 40 cents (default true). */
  tune?: boolean;
  /** Line up a performance that's a little early or late throughout (default true). */
  shift?: boolean;
  /** Percent of notes right needed to pass (default 85). */
  pass?: number;
  /** Extra notes allowed before it doesn't pass (default: one per eight written, at least 2). */
  maxExtra?: number;
}

export type ReadingVerdict = "right" | "wrong" | "octave" | "early" | "late" | "missed";

export interface ReadingNoteResult {
  /** Index in the written notes. */
  index: number;
  id?: unknown;
  verdict: ReadingVerdict;
  /** What was heard for it, with its index in the heard notes; absent when missed. */
  heard?: HeardNote & { index: number };
  /** Cents from the written pitch, after the tuning offset (absent when missed). */
  cents?: number;
  /** Quarters early (−) or late (+), when timing counts. */
  offset?: number;
}

export interface ReadingResult {
  results: ReadingNoteResult[];
  extras: (HeardNote & { index: number })[];
  total: number;
  right: number;
  wrong: number;
  octave: number;
  missed: number;
  extra: number;
  /** Right notes outside the timing window. */
  early: number;
  late: number;
  /** 0–100: right notes count 1, early/late (and octave, without `octaves`) half. */
  percent: number;
  passed: boolean;
  /** The steady tuning offset taken off, in cents (positive: they were sharp). */
  tuningCents: number;
  /** How far the whole performance was shifted to line up, in quarters (positive: they were late). */
  shift: number;
  /** Whether timing was judged. */
  timed: boolean;
}

const median = (values: number[]) => {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

const MISS = 1;
const EXTRA = 0.6;
const WRONG = 1.2;
const OCTAVE = 0.3;

function align(
  written: WrittenNote[],
  heard: HeardNote[],
  pitchOf: (h: HeardNote) => number,
  options: Required<Pick<ReadingOptions, "cents" | "octaves" | "window">> & { timeOf: ((w: WrittenNote) => number) | null; secondsPerQuarter: number; shift: number },
) {
  const n = written.length;
  const m = heard.length;
  const hard = Math.max(2, options.window * 4); // beyond this many quarters a pair never matches
  const pairCost = (w: WrittenNote, h: HeardNote) => {
    const diff = pitchOf(h) - w.pitch;
    const near = Math.abs(diff) * 100 <= options.cents;
    const octave = !near && Math.abs(diff - 12 * Math.round(diff / 12)) * 100 <= options.cents && Math.round(diff / 12) !== 0;
    let cost = near ? 0 : octave ? (options.octaves ? 0.05 : OCTAVE) : WRONG;
    if (options.timeOf) {
      const offset = (h.time - options.timeOf(w)) / options.secondsPerQuarter - options.shift;
      if (Math.abs(offset) > hard) return Infinity;
      // A wrong note stands in for a written one only where that one was due.
      if (cost >= WRONG && Math.abs(offset) > options.window) return Infinity;
      cost += 0.5 * Math.min(1, Math.abs(offset) / (2 * options.window));
    }
    return cost;
  };
  const cost: Float64Array[] = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
  for (let i = 1; i <= n; i++) cost[i]![0] = i * MISS;
  for (let j = 1; j <= m; j++) cost[0]![j] = j * EXTRA;
  for (let i = 1; i <= n; i++)
    for (let j = 1; j <= m; j++)
      cost[i]![j] = Math.min(
        cost[i - 1]![j - 1]! + pairCost(written[i - 1]!, heard[j - 1]!),
        cost[i - 1]![j]! + MISS,
        cost[i]![j - 1]! + EXTRA,
      );
  // Trace back: pairs first on ties, so a played note is used where it can be.
  const pairs = new Array<number>(n).fill(-1);
  let i = n;
  let j = m;
  while (i > 0 && j > 0) {
    const here = cost[i]![j]!;
    const diag = cost[i - 1]![j - 1]! + pairCost(written[i - 1]!, heard[j - 1]!);
    if (Math.abs(here - diag) < 1e-9) {
      pairs[i - 1] = j - 1;
      i--;
      j--;
    } else if (Math.abs(here - (cost[i - 1]![j]! + MISS)) < 1e-9) i--;
    else j--;
  }
  return pairs;
}

export function matchReading(
  written: WrittenNote[],
  heard: HeardNote[],
  options: ReadingOptions = {},
): ReadingResult {
  const cents = options.cents ?? 50;
  const octaves = options.octaves ?? false;
  const window = options.window ?? 0.5;
  const timed = options.start !== undefined && !!options.bpm && written.every((w) => w.start !== undefined);
  const secondsPerQuarter = timed ? 60 / options.bpm! : 1;
  const sortedHeard = heard
    .map((h, index) => ({ ...h, index }))
    .filter((h) => Number.isFinite(h.pitch) && Number.isFinite(h.time))
    .sort((a, b) => a.time - b.time);

  // A steady tuning offset: the median distance from the nearest semitone, when it's clearly one way.
  let tuning = 0;
  if (options.tune !== false && sortedHeard.length >= 3) {
    const off = median(sortedHeard.map((h) => h.pitch - Math.round(h.pitch)));
    if (Math.abs(off) <= 0.4) tuning = off;
  }
  const pitchOf = (h: HeardNote) => h.pitch - tuning;
  const timeOf = timed ? (w: WrittenNote) => options.start! + w.start! * secondsPerQuarter : null;

  let shift = 0;
  let pairs = align(written, sortedHeard, pitchOf, { cents, octaves, window, timeOf, secondsPerQuarter, shift });
  if (timed && options.shift !== false) {
    const offsets: number[] = [];
    pairs.forEach((j, i) => {
      if (j < 0) return;
      const w = written[i]!;
      if (Math.abs(pitchOf(sortedHeard[j]!) - w.pitch) * 100 <= cents)
        offsets.push((sortedHeard[j]!.time - timeOf!(w)) / secondsPerQuarter);
    });
    const typical = median(offsets);
    // Only a clear, steady lag or lead (up to a beat and a half) is lined up.
    if (offsets.length >= 3 && Math.abs(typical) > window / 2 && Math.abs(typical) <= 1.5) {
      shift = typical;
      pairs = align(written, sortedHeard, pitchOf, { cents, octaves, window, timeOf, secondsPerQuarter, shift });
    }
  }

  const used = new Set<number>();
  const results: ReadingNoteResult[] = written.map((w, index) => {
    const j = pairs[index]!;
    if (j < 0) return { index, id: w.id, verdict: "missed" };
    used.add(j);
    const h = sortedHeard[j]!;
    const diff = pitchOf(h) - w.pitch;
    const octaveOff = Math.round(diff / 12);
    const inTune = Math.abs(diff) * 100 <= cents;
    const octave = !inTune && octaveOff !== 0 && Math.abs(diff - 12 * octaveOff) * 100 <= cents;
    const result: ReadingNoteResult = {
      index,
      id: w.id,
      verdict: "right",
      heard: h,
      cents: Math.round((octave && octaves ? diff - 12 * octaveOff : diff) * 100),
    };
    if (!inTune && !(octave && octaves)) result.verdict = octave ? "octave" : "wrong";
    if (timeOf) {
      const offset = (h.time - timeOf(w)) / secondsPerQuarter - shift;
      result.offset = Math.round(offset * 100) / 100;
      if (result.verdict === "right" && Math.abs(offset) > window) result.verdict = offset < 0 ? "early" : "late";
    }
    return result;
  });
  const extras = sortedHeard.filter((_, j) => !used.has(j));
  const count = (v: ReadingVerdict) => results.filter((r) => r.verdict === v).length;
  const total = written.length;
  const right = count("right");
  const early = count("early");
  const late = count("late");
  const octave = count("octave");
  const percent = total ? Math.round(((right + 0.5 * (early + late + octave)) / total) * 100) : 0;
  const maxExtra = options.maxExtra ?? Math.max(2, Math.ceil(total / 8));
  return {
    results,
    extras,
    total,
    right,
    wrong: count("wrong"),
    octave,
    missed: count("missed"),
    extra: extras.length,
    early,
    late,
    percent,
    passed: total > 0 && percent >= (options.pass ?? 85) && extras.length <= maxExtra,
    tuningCents: Math.round(tuning * 100),
    shift: Math.round(shift * 100) / 100,
    timed,
  };
}
