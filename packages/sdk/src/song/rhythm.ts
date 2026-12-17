import type { TranscribedNote } from "@practice-lab/protocol";
import { TICKS, barTicks, type Meter } from "./types";

/**
 * Heard notes → written rhythm. A performance is never on the grid, so rounding each note to the nearest
 * sixteenth writes nonsense. Here the whole line is read at once:
 *
 * 1. The pulse. Beats heard in the audio, and beats fitted to the note onsets alone, at every likely tempo
 *    level, compete: the one whose rhythm writes most simply wins.
 * 2. The subdivision of every beat (none, eighths, sixteenths, triplets, sextuplets) by dynamic programming: a
 *    finer grid must earn its keep by fitting the onsets better, and changing grids between beats costs.
 * 3. The beats are then moved onto the notes (players drift) and step 2 runs again.
 * 4. The meter and the bar line: where long, low, loud notes and chord changes fall, and which bar length makes
 *    the rhythm repeat.
 * 5. Lengths: a note reaches the next one unless there is a real silence, and silences are written in lengths
 *    a reader expects.
 *
 * Pure: no audio.
 */

export interface RhythmNote {
  /** Index in the notes given. */
  index: number;
  /** Ticks from the first full bar line (negative in the pickup). */
  start: number;
  length: number;
}

export interface Rhythm {
  meter: Meter;
  /** Quarter notes a minute. */
  tempo: number;
  swing: boolean;
  pickup: number;
  bars: number;
  notes: RhythmNote[];
  /** Other notes of the same performance, on this same pulse and meter. */
  place(notes: readonly TranscribedNote[]): RhythmNote[];
  /** Seconds → ticks from the first full bar line. */
  ticksAt(time: number): number;
  timeOf(tick: number): number;
  /** The time of every beat the rhythm was read against, and the beat the first full bar starts on. */
  beats: number[];
  firstBeat: number;
}

/** Where the onsets of one beat may fall, as fractions of the beat, and what writing it costs. */
interface Grid {
  at: number[];
  cost: number;
}

const SIMPLE: Grid[] = [
  { at: [0], cost: 0 },
  { at: [0, 1 / 2], cost: 0.5 },
  { at: [0, 1 / 4, 1 / 2, 3 / 4], cost: 2.2 },
  { at: [0, 1 / 3, 2 / 3], cost: 2.6 },
  { at: [0, 1 / 6, 1 / 3, 1 / 2, 2 / 3, 5 / 6], cost: 7 },
];
/** Beats of three eighths (6/8, 9/8, 12/8). */
const COMPOUND: Grid[] = [
  { at: [0], cost: 0 },
  { at: [0, 1 / 3, 2 / 3], cost: 0.5 },
  { at: [0, 1 / 6, 1 / 3, 1 / 2, 2 / 3, 5 / 6], cost: 2.6 },
];
/** Swung eighths: the second one late, written straight. */
const SWUNG: Grid[] = [
  { at: [0], cost: 0 },
  { at: [0, 2 / 3], cost: 0.5 },
  { at: [0, 1 / 3, 2 / 3], cost: 1.8 },
  { at: [0, 1 / 4, 1 / 2, 3 / 4], cost: 3 },
];

/** How far (seconds) a player's onset sits from the grid, one standard deviation. */
const LOOSE = 0.022;
/** Plus this share of the beat: slow beats are looser. */
const LOOSE_SHARE = 0.03;
/** Onsets closer than this are one moment (a chord, a strum). */
export const TOGETHER = 0.045;
/** Moving to another grid between beats. */
const SWITCH = 0.35;
/** Two different moments written at one tick. */
const COLLIDE = 9;

interface Moment {
  time: number;
  weight: number;
  low: number;
  length: number;
  notes: number[];
}

/** Notes that start together, as one moment each. */
export function moments(notes: readonly TranscribedNote[]): Moment[] {
  const order = notes
    .map((_, i) => i)
    .sort((a, b) => notes[a]!.time - notes[b]!.time);
  const out: Moment[] = [];
  for (const i of order) {
    const n = notes[i]!;
    const last = out.at(-1);
    if (last && n.time - last.time < TOGETHER) {
      last.notes.push(i);
      last.weight = Math.max(last.weight, n.velocity);
      last.low = Math.min(last.low, n.midi);
      last.length = Math.max(last.length, n.duration);
    } else
      out.push({
        time: n.time,
        weight: n.velocity,
        low: n.midi,
        length: n.duration,
        notes: [i],
      });
  }
  // A moment's time is the middle of its notes, not its first.
  for (const m of out)
    m.time = m.notes.reduce((s, i) => s + notes[i]!.time, 0) / m.notes.length;
  return out;
}

interface Reading {
  cost: number;
  /** Per moment: the beat it belongs to and the fraction of that beat. */
  beat: number[];
  at: number[];
  grid: number[];
}

/** The cheapest way to write the moments on these beats with these grids. */
function read(
  list: readonly Moment[],
  beats: readonly number[],
  grids: readonly Grid[],
): Reading {
  const n = beats.length - 1;
  const G = grids.length;
  // Moments by beat: from a little before the beat to a little before the next one.
  const first = new Int32Array(n + 1);
  let k = 0;
  for (let b = 0; b <= n; b++) {
    while (k < list.length && list[k]!.time < beats[b]!) k++;
    first[b] = k;
  }
  const spot = (m: Moment, b: number, grid: Grid) => {
    const length = beats[b + 1]! - beats[b]!;
    const x = (m.time - beats[b]!) / length;
    const sigma = LOOSE + LOOSE_SHARE * length;
    let best = 1; // the next beat
    let miss = Math.abs(1 - x);
    for (const at of grid.at)
      if (Math.abs(at - x) < miss) {
        miss = Math.abs(at - x);
        best = at;
      }
    const z = (miss * length) / sigma;
    return { at: best, cost: Math.min(12, 0.5 * z * z) };
  };
  const total = Array.from({ length: n }, () => new Float64Array(G));
  const from = Array.from({ length: n }, () => new Int32Array(G));
  for (let b = 0; b < n; b++)
    for (let g = 0; g < G; g++) {
      let here =
        first[b]! === first[b + 1]! ? grids[g]!.cost * 0.6 : grids[g]!.cost;
      let last = -1;
      for (let i = first[b]!; i < first[b + 1]!; i++) {
        const s = spot(list[i]!, b, grids[g]!);
        here += s.cost;
        if (s.at === last) here += COLLIDE;
        last = s.at;
      }
      if (b === 0) {
        total[b]![g] = here;
        continue;
      }
      let best = Infinity;
      for (let p = 0; p < G; p++) {
        const c =
          total[b - 1]![p]! + (p === g || p === 0 || g === 0 ? 0 : SWITCH);
        if (c < best) {
          best = c;
          from[b]![g] = p;
        }
      }
      total[b]![g] = best + here;
    }
  const grid = new Array<number>(n).fill(0);
  let g = 0;
  if (n > 0)
    for (let i = 1; i < G; i++)
      if (total[n - 1]![i]! < total[n - 1]![g]!) g = i;
  const cost = n > 0 ? total[n - 1]![g]! : Infinity;
  for (let b = n - 1; b >= 0; b--) {
    grid[b] = g;
    g = from[b]![g]!;
  }
  const beat: number[] = [];
  const at: number[] = [];
  for (let b = 0; b < n; b++)
    for (let i = first[b]!; i < first[b + 1]!; i++) {
      const s = spot(list[i]!, b, grids[grid[b]!]!);
      beat[i] = s.at === 1 ? b + 1 : b;
      at[i] = s.at === 1 ? 0 : s.at;
    }
  return { cost, beat, at, grid };
}

/** Beats moved onto the notes: each beat becomes a weighted local line through what was written near it. */
function refit(
  list: readonly Moment[],
  beats: readonly number[],
  r: Reading,
  width: number,
): number[] {
  const pos = list.map((_, i) => (r.beat[i] ?? -1) + (r.at[i] ?? 0));
  const out: number[] = [];
  let lo = 0;
  for (let b = 0; b < beats.length; b++) {
    while (lo < pos.length && pos[lo]! < b - width * 2.5) lo++;
    let sw = 0.15;
    let sx = 0;
    let sy = 0.15 * beats[b]!;
    let sxx = 0;
    let sxy = 0;
    const step =
      b + 1 < beats.length
        ? beats[b + 1]! - beats[b]!
        : beats[b]! - beats[b - 1]!;
    for (let i = lo; i < pos.length && pos[i]! <= b + width * 2.5; i++) {
      if (r.beat[i] === undefined) continue;
      const x = pos[i]! - b;
      // Onsets on the beat say most about where the beat is.
      const w =
        Math.exp(-0.5 * (x / width) ** 2) *
        (r.at[i] === 0 ? 1 : r.at[i] === 0.5 ? 0.6 : 0.35);
      const y = list[i]!.time;
      sw += w;
      sx += w * x;
      sy += w * y;
      sxx += w * x * x;
      sxy += w * x * y;
    }
    // A slope close to the beats' own (a prior), so a lone note can't bend the tempo.
    const prior = 2;
    const mx = sx / sw;
    const my = sy / sw;
    const slope =
      (sxy - sw * mx * my + prior * step) / (sxx - sw * mx * mx + prior);
    out.push(my - slope * mx);
  }
  for (let b = 1; b < out.length; b++)
    if (out[b]! <= out[b - 1]! + 0.05) return [...beats];
  return out;
}

/** Evenly spaced beats fitted to the onsets: the best period near `period` and its phase, then followed. */
function pulse(list: readonly Moment[], period: number): number[] {
  const start = list[0]!.time;
  const end = list.at(-1)!.time + Math.max(list.at(-1)!.length, period);
  const strength = (m: Moment) =>
    0.4 + m.weight + Math.min(1, m.length / period) * 0.6;
  let best = { score: -Infinity, phase: 0 };
  for (let p = 0; p < 24; p++) {
    const phase = (p / 24) * period;
    let score = 0;
    for (const m of list) {
      const x = (m.time - start - phase) / period;
      const d = Math.abs(x - Math.round(x)) * period;
      score += strength(m) * Math.exp(-0.5 * (d / 0.04) ** 2);
    }
    if (score > best.score) best = { score, phase };
  }
  // Follow the onsets: each beat is pulled toward a strong onset near where it is expected.
  const beats: number[] = [];
  let t = start + best.phase;
  while (t - period > start - period * 0.6) t -= period;
  let step = period;
  let k = 0;
  while (t < end + period * 1.01) {
    while (k < list.length && list[k]!.time < t - step * 0.2) k++;
    let pull = 0;
    let weight = 0;
    for (let i = k; i < list.length && list[i]!.time < t + step * 0.2; i++) {
      const d = list[i]!.time - t;
      const w = strength(list[i]!) * Math.exp(-0.5 * (d / (step * 0.09)) ** 2);
      pull += w * d;
      weight += w;
    }
    const shift = weight > 0.05 ? (pull / weight) * 0.6 : 0;
    t += shift;
    step += shift * 0.12;
    step = Math.min(period * 1.15, Math.max(period * 0.87, step));
    beats.push(t);
    t += step;
  }
  return beats;
}

/** Likely beat lengths (seconds) from the spaces between onsets, best first. */
function periods(list: readonly Moment[]): number[] {
  const lo = 0.3;
  const hi = 1.35;
  const bins = 160;
  const hist = new Float64Array(bins);
  const bin = (s: number) =>
    (Math.log(s / lo) / Math.log(hi / lo)) * (bins - 1);
  for (let i = 0; i < list.length; i++)
    for (let j = i + 1; j < Math.min(list.length, i + 9); j++) {
      const gap = list[j]!.time - list[i]!.time;
      if (gap > hi * 4) break;
      for (const [div, w] of [
        [1, 1],
        [2, 0.6],
        [3, 0.3],
        [4, 0.35],
        [0.5, 0.35],
      ] as const) {
        const s = gap / div;
        if (s < lo || s > hi) continue;
        const c = bin(s);
        for (
          let b = Math.max(0, Math.floor(c - 4));
          b <= Math.min(bins - 1, c + 4);
          b++
        )
          hist[b]! +=
            (w / (j - i) ** 0.5) * Math.exp(-0.5 * ((b - c) / 1.4) ** 2);
      }
    }
  const out: { s: number; v: number }[] = [];
  for (let b = 1; b + 1 < bins; b++)
    if (hist[b]! > hist[b - 1]! && hist[b]! >= hist[b + 1]!)
      out.push({ s: lo * (hi / lo) ** (b / (bins - 1)), v: hist[b]! });
  return out
    .sort((a, b) => b.v - a.v)
    .slice(0, 5)
    .map((o) => o.s);
}

/** Notation is read at about 100 a minute; a pulse far from it is usually half or double the real one. */
const tempoPrior = (bpm: number, centre = 100) =>
  1.1 * Math.log2(bpm / centre) ** 2;

export interface RhythmHints {
  /** Beats heard in the audio (lab.media.analyze). */
  beats?: readonly number[];
  /** Beats (indexes into `beats`) a bar starts on, from the chord chart; a hint, not a rule. */
  bars?: readonly number[];
  /** Seconds where the chord changes. */
  changes?: readonly number[];
  /** Known answers: a musician's own choice wins. */
  meter?: Meter;
  tempo?: number;
}

const METERS: {
  meter: Meter;
  beats: number;
  compound: boolean;
  prior: number;
}[] = [
  { meter: { beats: 4, beatType: 4 }, beats: 4, compound: false, prior: 0.2 },
  { meter: { beats: 3, beatType: 4 }, beats: 3, compound: false, prior: 0 },
  { meter: { beats: 2, beatType: 4 }, beats: 2, compound: false, prior: -0.5 },
  { meter: { beats: 6, beatType: 8 }, beats: 2, compound: true, prior: 0.05 },
];

/** Bar length and the beat the first bar line falls on. */
function findBars(
  list: readonly Moment[],
  beats: readonly number[],
  r: Reading,
  compound: boolean,
  hints: RhythmHints,
) {
  const n = beats.length;
  const strength = new Float64Array(n);
  const filled = new Uint8Array(n);
  const period = (beats.at(-1)! - beats[0]!) / Math.max(1, n - 1);
  const lows = list.map((m) => m.low).sort((a, b) => a - b);
  const lowLine = lows[Math.floor(lows.length * 0.25)] ?? 0;
  const spread = Math.max(5, (lows.at(-1) ?? 0) - lowLine);
  // How long each moment really lasts: to the next one, at most.
  list.forEach((m, i) => {
    if (r.beat[i] === undefined || r.at[i] !== 0) return;
    const b = r.beat[i]!;
    const next = list[i + 1]?.time ?? m.time + m.length;
    const lasts = Math.min(next - m.time, m.length * 1.4);
    filled[b] = 1;
    strength[b]! +=
      0.6 +
      0.55 * Math.min(2, lasts / period) +
      0.5 * m.weight +
      0.6 *
        Math.max(0, 1 - Math.max(0, m.low - lowLine) / (spread * 0.6)) *
        (spread > 12 ? 1 : 0.3) +
      0.12 * Math.min(4, m.notes.length - 1);
  });
  for (const t of hints.changes ?? []) {
    let b = 0;
    while (b + 1 < n && Math.abs(beats[b + 1]! - t) < Math.abs(beats[b]! - t))
      b++;
    if (Math.abs(beats[b]! - t) < period * 0.4) strength[b]! += 1.1;
  }
  const heard = new Set<number>();
  for (const i of hints.bars ?? []) {
    const t = hints.beats?.[i];
    if (t === undefined) continue;
    const b = beats.findIndex((x) => Math.abs(x - t) < period * 0.3);
    if (b >= 0) heard.add(b);
  }
  // Each beat's rhythm as a mask, for how well the bars repeat.
  const shape: Set<number>[] = Array.from({ length: n }, () => new Set());
  list.forEach((_, i) => {
    if (r.beat[i] !== undefined)
      shape[r.beat[i]!]!.add(Math.round(r.at[i]! * 12));
  });
  const alike = (lag: number) => {
    let s = 0;
    let c = 0;
    for (let b = 0; b + lag < n; b++) {
      const a = shape[b]!;
      const z = shape[b + lag]!;
      if (!a.size && !z.size) continue;
      let both = 0;
      for (const x of a) if (z.has(x)) both++;
      s += both / (a.size + z.size - both);
      c++;
    }
    return c ? s / c : 0;
  };
  const mean = strength.reduce((a, b) => a + b, 0) / n || 1;
  const firstOnset = r.beat.find((b) => b !== undefined) ?? 0;
  let best = { score: -Infinity, meter: METERS[0]!, phase: 0 };
  for (const option of METERS) {
    if (option.compound !== compound) continue;
    if (
      hints.meter &&
      (hints.meter.beats !== option.meter.beats ||
        hints.meter.beatType !== option.meter.beatType)
    )
      continue;
    const M = option.beats;
    const same = alike(M) + 0.5 * alike(M * 2) + 0.5 * alike(M * 4);
    for (let phase = 0; phase < M; phase++) {
      let on = 0;
      let count = 0;
      let half = 0;
      let agree = 0;
      for (let b = phase; b < n; b += M) {
        on += strength[b]!;
        count++;
        if (M === 4 && b + 2 < n) half += strength[b + 2]!;
        if (heard.has(b)) agree++;
      }
      if (!count) continue;
      const contrast = on / count / mean - 1;
      // In four, the third beat is the next strongest.
      const middle = M === 4 ? 0.25 * (half / count / mean - 1) : 0;
      // Most tunes start on the bar or just before it, not two beats into an empty one.
      const lead = (firstOnset - phase + M * 8) % M;
      const opening = lead === 0 ? 0.3 : lead === M - 1 ? 0.06 : 0;
      const score =
        contrast +
        middle +
        0.8 * same +
        option.prior +
        opening +
        (heard.size ? 0.35 * (agree / Math.max(1, heard.size)) : 0);
      if (score > best.score) best = { score, meter: option, phase };
    }
  }
  return best;
}

/** The written rhythm of heard notes, or null when there are too few to read. */
export function findRhythm(
  notes: readonly TranscribedNote[],
  hints: RhythmHints = {},
): Rhythm | null {
  const list = moments(notes);
  if (!list.length || (list.length < 3 && (hints.beats?.length ?? 0) < 5))
    return null;
  const last = list.at(-1)!;
  const until = last.time + last.length;
  type Candidate = {
    beats: number[];
    compound: boolean;
    swing: boolean;
    r: Reading;
    score: number;
  };
  const candidates: Candidate[] = [];
  const consider = (start: number[]) => {
    if (start.length < 3) return;
    let beats = [...start];
    // Cover every onset.
    const stepA = beats[1]! - beats[0]!;
    while (beats[0]! > list[0]!.time - 0.02) beats.unshift(beats[0]! - stepA);
    const stepZ = beats.at(-1)! - beats.at(-2)!;
    while (beats.at(-1)! < until + stepZ * 0.1)
      beats.push(beats.at(-1)! + stepZ);
    for (const [grids, compound, swing] of [
      [SIMPLE, false, false],
      [COMPOUND, true, false],
      [SWUNG, false, true],
    ] as const) {
      let mine = beats;
      let r = read(list, mine, grids);
      for (const width of [3, 2, 1.5]) {
        const moved = refit(list, mine, r, width);
        const again = read(list, moved, grids);
        if (again.cost >= r.cost + 0.5) break;
        mine = moved;
        r = again;
      }
      const period = (mine.at(-1)! - mine[0]!) / (mine.length - 1);
      const bpm = (60 / period) * (compound ? 1.5 : 1);
      // Per moment, so levels with more or fewer beats compare; a beat with nothing on it costs a little.
      const used = new Set(r.beat.filter((_, i) => r.at[i] === 0));
      // and more when a note begun between beats is held over it: the pulse is probably elsewhere.
      let empty = 0;
      let before = 0;
      for (let b = r.beat[0]!; b <= r.beat.at(-1)!; b++) {
        while (before + 1 < list.length && r.beat[before + 1]! < b) before++;
        if (!used.has(b)) empty += r.at[before]! > 0 ? 2.4 : 0.7;
      }
      // Triplet feel must show its middle note to be compound; swing must not.
      const middle = r.at.filter((a) => Math.abs(a - 1 / 3) < 0.01).length;
      const late = r.at.filter((a) => Math.abs(a - 2 / 3) < 0.01).length;
      const feel = compound
        ? middle < 0.15 * late || middle + late < 0.2 * list.length
          ? 0.6
          : 0
        : swing
          ? late < 0.15 * list.length
            ? 0.8
            : 0.12
          : 0;
      // Uneven beats are a wrong pulse.
      let wobble = 0;
      for (let b = 2; b < mine.length; b++)
        wobble +=
          Math.log((mine[b]! - mine[b - 1]!) / (mine[b - 1]! - mine[b - 2]!)) **
          2;
      const score =
        r.cost / list.length +
        0.45 * (empty / list.length) +
        tempoPrior(
          hints.tempo ? (bpm * 100) / hints.tempo : compound ? bpm / 1.2 : bpm,
        ) *
          (hints.tempo ? 6 : 0.55) +
        feel +
        Math.min(2, (12 * wobble) / mine.length);
      candidates.push({ beats: mine, compound, swing, r, score });
    }
  };
  const heard = hints.beats ? [...hints.beats] : [];
  if (heard.length > 4) {
    consider(heard);
    consider(heard.filter((_, i) => i % 2 === 0));
    consider(heard.filter((_, i) => i % 2 === 1));
    consider(
      heard.flatMap((t, i) =>
        i + 1 < heard.length ? [t, (t + heard[i + 1]!) / 2] : [t],
      ),
    );
    for (let p = 0; p < 3; p++) consider(heard.filter((_, i) => i % 3 === p));
  }
  for (const s of periods(list)) consider(pulse(list, s));
  if (!candidates.length) return null;
  candidates.sort((a, b) => a.score - b.score);
  const { beats, compound, swing, r } = candidates[0]!;
  const found = findBars(list, beats, r, compound, hints);
  const meter = found.meter.meter;
  const perBeat = compound ? TICKS * 1.5 : TICKS;
  const perBar = barTicks(meter);
  const M = found.meter.beats;
  const firstOnset = r.beat[0]! + r.at[0]!;
  // The first full bar: the bar line at or after the first note, unless most of the bar before it is played.
  let firstBeat = found.phase;
  while (firstBeat < firstOnset) firstBeat += M;
  while (firstBeat - M >= firstOnset) firstBeat -= M;
  const lead = firstBeat - firstOnset;
  if (lead > M / 2) firstBeat -= M;
  const pickup = Math.max(0, Math.round((firstBeat - firstOnset) * perBeat));
  const tickOf = (beat: number, at: number) => {
    // Swung eighths are written straight.
    const frac = swing && Math.abs(at - 2 / 3) < 0.01 ? 0.5 : at;
    return Math.round((beat - firstBeat + frac) * perBeat);
  };
  const ticksAt = (time: number) => {
    const n = beats.length;
    let b = 0;
    while (b + 2 < n && beats[b + 1]! <= time) b++;
    const x = (time - beats[b]!) / (beats[b + 1]! - beats[b]!);
    return (b + x - firstBeat) * perBeat;
  };
  const grids = compound ? COMPOUND : swing ? SWUNG : SIMPLE;
  const place = (
    given: readonly TranscribedNote[],
    group = moments(given),
    r = read(group, beats, grids),
  ): RhythmNote[] => {
    const starts = group.map((_, i) =>
      r.beat[i] === undefined ? NaN : tickOf(r.beat[i]!, r.at[i]!),
    );
    const placed: RhythmNote[] = [];
    group.forEach((m, i) => {
      const start = starts[i]!;
      if (Number.isNaN(start)) return;
      const nextStart =
        starts.slice(i + 1, i + 12).find((s) => s > start) ?? Infinity;
      for (const index of m.notes) {
        const end = ticksAt(given[index]!.time + given[index]!.duration);
        if (nextStart === Infinity) {
          // The last note: to the end of its bar when it was held most of the way there.
          const bar = (Math.floor(start / perBar) + 1) * perBar - start;
          if (end - start > bar * 0.6 && end - start < bar * 1.3) {
            placed.push({ index, start, length: bar });
            continue;
          }
        }
        placed.push({
          index,
          start,
          length: writtenLength(
            start,
            end,
            nextStart,
            perBeat,
            r.grid[r.beat[i]!] ?? 0,
            compound,
          ),
        });
      }
    });
    return placed;
  };
  const out = place(notes, list, r);
  const lastEnd = Math.max(...out.map((n) => n.start + n.length));
  const period = (beats.at(-1)! - beats[0]!) / (beats.length - 1);
  return {
    meter,
    tempo: Math.round((60 / period) * (perBeat / TICKS)),
    swing,
    pickup,
    bars: Math.max(1, Math.ceil(lastEnd / perBar)),
    notes: out,
    place: (given) => place(given),
    ticksAt,
    timeOf: (tick) => {
      const at = tick / perBeat + firstBeat;
      const b = Math.min(beats.length - 2, Math.max(0, Math.floor(at)));
      return beats[b]! + (at - b) * (beats[b + 1]! - beats[b]!);
    },
    beats,
    firstBeat,
  };
}

/** Lengths that print as one plain or dotted note. */
const PLAIN = [48, 36, 24, 18, 12, 9, 6, 4, 3, 2];

/**
 * A written length. Players let go early and models hear the tail end early, so a note that fills most of the
 * space to the next one fills all of it; a real silence is kept, and the note then ends on a plain length.
 */
function writtenLength(
  start: number,
  heardEnd: number,
  next: number,
  perBeat: number,
  grid: number,
  compound: boolean,
): number {
  const heard = Math.max(1, heardEnd - start);
  const space = next - start;
  if (space !== Infinity && (heard >= space * 0.62 || space <= perBeat / 2))
    return space;
  // The end on the beat's own grid, nearest to what was heard in proportion.
  const triplet = !compound && grid === 3;
  let best = space === Infinity ? perBeat : space;
  let miss = Infinity;
  for (const length of PLAIN) {
    if (length > space) continue;
    if (!triplet && !compound && (length === 4 || length === 2)) continue;
    if (compound && length === 9) continue;
    const end = start + length;
    // Ending on a beat is how a reader expects a silence to begin.
    const off =
      end % perBeat === 0 ? 0 : end % (perBeat / 2) === 0 ? 0.12 : 0.3;
    const m = Math.abs(Math.log2(length / heard)) + off;
    if (m < miss) {
      miss = m;
      best = length;
    }
  }
  return best;
}
