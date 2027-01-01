import type { TranscribedNote } from "@practice-lab/protocol";
import { keyOfNotes } from "../key";
import { TICKS, barTicks, type Meter } from "../types";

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

/** What a hard-to-read pattern costs inside a beat, in the units of the grids above. */
const OFF_BEAT = 0.4;
/** Short before long (a sixteenth then a dotted eighth, an eighth then a quarter in 6/8). */
const SNAP = 1.2;

/**
 * What each piece of evidence says for a reading of the notes (a pulse, a feel, a meter and where the bar
 * starts): the reading with the highest sum wins. Learned from written tunes played with a person's timing
 * (tests/bench/roundtrip/learn.ts prints this table); evidence() says what each one measures.
 */
export const WEIGHTS: Record<string, number> = {
  fit: -3.18,
  empty: -7.58,
  held: -4.03,
  dense: 0.42,
  denseSquared: -0.76,
  wobble: -4.48,
  heardOctave: -1.23,
  heardOther: -2.48,
  apart: -1.94,
  fast: -0.31,
  pace: -1.86,
  sixteenths: 0.04,
  triplets: -8.66,
  offbeats: -1.69,
  rhythm1: -0.58,
  rhythm2: 3.25,
  rhythm4: 1.94,
  tune2: 0.43,
  tune4: 2.23,
  in4: 0.64,
  onset: -7.13,
  onsetMiddle: -2.67,
  span: 9.56,
  spanMiddle: 8.55,
  long: 2.66,
  longMiddle: 0.14,
  loud: -0.86,
  loudMiddle: 0.38,
  low: 0.37,
  lowMiddle: -1.55,
  leap: 0.7,
  leapMiddle: 0.08,
  home: -0.25,
  homeMiddle: 0.69,
  opens: 1.5,
  upbeat: 0.61,
  longUpbeat: -1.8,
  closes: 0.06,
  closesMiddle: -0.71,
  fours: 0.99,
  twos: -0.24,
  over: -3.01,
  swing: -1.38,
  swung: 1.57,
  unswung: -1.11,
  in2: -0.56,
  fastCompound: -0.54,
  paceCompound: -1.88,
  threes: -2.22,
  limp: 0.08,
  in6: -0.02,
  in3: -0.29,
  thick: 1,
  thickMiddle: 0.4,
  change: 3,
  changeMiddle: 1,
  chart: 0.8,
  // A drum kit says where the bar is: the kick is on the first beat, the snare on the beats between (2
  // and 4 of four). And how fast the beat is: the snare is on every other beat. Set by hand on 18 December
  // (no written tune has a kit to learn them from) and measured on eleven band songs: the four scores of
  // tests/bench/roundtrip/band.ts, read right with a backbeat of 6 to 12, and the song bench's seven with
  // drums (tests/bench/song/drums-check.ts), which chose none of them.
  kick: 3,
  kickMiddle: 0.5,
  snare: -4,
  snareMiddle: -3,
  backbeat: 8,
};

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

export interface Moment {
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

export interface Reading {
  cost: number;
  /** Per moment: the beat it belongs to and the fraction of that beat. */
  beat: number[];
  at: number[];
  grid: number[];
}

/** What a beat's pattern costs beyond its grid: rhythms that are hard to read are rarely what was meant. */
function pattern(mask: number, onBeat: boolean): number {
  if (!mask) return 0;
  // Bits are twelfths of the beat: 3 a sixteenth, 4 a triplet eighth, 6 the half, 8, 9.
  const has = (t: number) => (mask >> t) & 1;
  let cost = onBeat ? 0 : OFF_BEAT;
  if (has(3) && !has(6)) cost += SNAP;
  if (has(4) && !has(8)) cost += SNAP;
  return cost;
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
      let mask = 0;
      // A note just before the beat is on it.
      const before = list[first[b]! - 1];
      let onBeat =
        !!before &&
        b > 0 &&
        beats[b]! - before.time < 0.15 * (beats[b]! - beats[b - 1]!);
      for (let i = first[b]!; i < first[b + 1]!; i++) {
        const s = spot(list[i]!, b, grids[g]!);
        here += s.cost;
        if (s.at === 0) onBeat = true;
        else if (s.at < 1) mask |= 1 << Math.round(s.at * 12);
        if (s.at === last) here += COLLIDE;
        last = s.at;
      }
      here += pattern(mask, onBeat);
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

/**
 * Carrying known beats on: how much of the way a beat goes to the notes around it, and how much of that
 * the pace takes up. Following harder (0.6, 0.12, as pulse() does) lost the click on 3.4% of GuitarSet's
 * beats with 16 of them known, a loose soloist pulling the beat about; more gently (0.3, 0.03) a song that
 * slows 15% is lost every time. At these, 2.0% and one run in 135 (20 December 2026).
 */
const FOLLOW = 0.4;
const TURN = 0.1;

/**
 * Known beats carried on past their ends, when they cover only part of the notes (a stretch the musician
 * tapped). The known stretch first says where this player's notes sit in a beat (on it, halfway, late as
 * a swung eighth, on the sixteenths, each with the player's own lean); then each next beat is expected
 * one step on and pulled toward the notes around it, read at those places. Following only the notes on
 * the beat loses a syncopated line within a few bars.
 */
function carry(list: readonly Moment[], known: readonly number[]): number[] {
  const beats = [...known];
  const first = list[0]!.time;
  const last = list.at(-1)!;
  const until = last.time + last.length;
  // The pace at an end: over eight beats, so one beat a little off (a tap) hardly tilts it.
  const pace = (from: readonly number[]) =>
    (from.at(-1)! - from[0]!) / (from.length - 1);
  // Where in the beat the notes of the known stretch fall: the places at least a tenth of them use.
  const inside: number[] = [];
  let k = 0;
  for (const m of list) {
    while (k + 2 < known.length && known[k + 1]! <= m.time) k++;
    if (m.time < known[0]! || m.time >= known.at(-1)!) continue;
    inside.push((m.time - known[k]!) / (known[k + 1]! - known[k]!));
  }
  const places = [0];
  if (inside.length >= 6)
    for (const at of [1 / 4, 1 / 3, 1 / 2, 2 / 3, 3 / 4]) {
      const near = inside.filter((x) => Math.abs(x - at) < 0.06);
      // A place between two others (a swung eighth at 0.6) is found by the nearer of them: once.
      if (near.length >= 0.1 * inside.length)
        places.push(near.reduce((sum, x) => sum + x, 0) / near.length);
    }
  const onBeat = inside.filter((x) => x < 0.08 || x > 0.92);
  if (onBeat.length >= 3)
    places[0] =
      onBeat.reduce((sum, x) => sum + (x > 0.5 ? x - 1 : x), 0) / onBeat.length;
  for (const way of [1, -1] as const) {
    const end = way > 0 ? beats.slice(-9) : beats.slice(0, 9);
    const period = pace(end);
    let step = period;
    let t = way > 0 ? beats.at(-1)! : beats[0]!;
    const more = () => (way > 0 ? t < until + step * 0.1 : t > first - 0.02);
    let from = way > 0 ? 0 : list.length;
    while (more() && beats.length < 5000) {
      t += way * step;
      let pull = 0;
      let weight = 0;
      // The notes are in time order and the beats move one way: the scan starts where the last one did.
      if (way > 0)
        while (from < list.length && list[from]!.time < t - step * 0.6) from++;
      else while (from > 0 && list[from - 1]!.time >= t - step * 0.6) from--;
      for (let i = from; i < list.length; i++) {
        const m = list[i]!;
        if (m.time < t - step * 0.6) continue;
        if (m.time > t + step * 0.6) break;
        // The place this note is nearest to, in the beat before or the one that starts here.
        let d = Infinity;
        let on = false;
        for (let p = 0; p < places.length; p++)
          for (const beat of [-1, 0]) {
            const miss = m.time - (t + (beat + places[p]!) * step);
            if (Math.abs(miss) < Math.abs(d)) {
              d = miss;
              on = p === 0;
            }
          }
        if (Math.abs(d) > step * 0.12) continue;
        const w =
          (0.4 + m.weight + Math.min(1, m.length / period) * 0.6) *
          (on ? 1 : 0.6) *
          Math.exp(-0.5 * (d / (step * 0.06)) ** 2);
        pull += w * d;
        weight += w;
      }
      const shift = weight > 0.05 ? (pull / weight) * FOLLOW : 0;
      t += shift;
      step += way * shift * TURN;
      step = Math.min(period * 1.15, Math.max(period * 0.87, step));
      if (way > 0) beats.push(t);
      else beats.unshift(t);
    }
  }
  return beats;
}

/** The beats carried out to other notes that start outside them, and how many were put before the first. */
function reach(
  list: readonly Moment[],
  beats: readonly number[],
  also: readonly TranscribedNote[],
): { beats: readonly number[]; ahead: number } {
  const others = moments(also);
  if (
    !others.length ||
    (others[0]!.time >= beats[0]! && others.at(-1)!.time < beats.at(-1)!)
  )
    return { beats, ahead: 0 };
  const all = carry(
    [...list, ...others].sort((a, b) => a.time - b.time),
    beats,
  );
  return { beats: all, ahead: all.indexOf(beats[0]!) };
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

export interface RhythmHints {
  /** Beats heard in the audio (lab.media.analyze). */
  beats?: readonly number[];
  /** Beats (indexes into `beats`) a bar starts on, from the chord chart; a hint, not a rule. */
  bars?: readonly number[];
  /** Seconds where the chord changes. */
  changes?: readonly number[];
  /** A drum kit's hits (a separated drum part): where the kick and the snare fall says where the bar is. */
  drums?: readonly { time: number; drum: string }[];
  /** Known answers: a musician's own choice wins. */
  meter?: Meter;
  tempo?: number;
  /** Bar lines moved this many beats later (negative: earlier) than where they were heard. */
  shift?: number;
  /**
   * Notes that will be placed on this pulse without a say in it (`Rhythm.place`). Where they start before
   * the notes read or go on after them (a guitar's intro), the beats are carried out to them.
   */
  also?: readonly TranscribedNote[];
  /**
   * Beats that are known, not guessed: a beat tracker's, or ones the musician tapped. The pulse is then not
   * searched for (no half or double tempo, no beats moved onto the notes); only how the beats divide
   * (straight, swung, in three) is read from the notes. With `downbeats` (seconds, each on a beat) the
   * meter and the bar lines are theirs too; one downbeat alone moves the bar lines and leaves the tempo
   * and the meter as they are read without it. Beats that cover only part of the notes (a tapped stretch)
   * are carried on from there by following the notes. `beats` are then not used.
   */
  grid?: {
    beats: readonly number[];
    downbeats?: readonly number[];
    /**
     * Seconds each known beat may move toward the notes (at most 0.08). 0, the default, for a click track
     * or a beat tracker; about 0.045 for a person's taps, which are right about the pulse and a little
     * off on every beat.
     */
    loose?: number;
  };
  /**
   * What a beat tracker heard in the recording: a second opinion on which beat starts a bar and on three beats
   * to it, never on the beats themselves (`withHeardBars`). `grid`, beats that are known, leaves no room for it.
   */
  heard?: HeardBars;
}

export interface HeardBars {
  beats: readonly number[];
  downbeats: readonly number[];
}

const METERS: { meter: Meter; beats: number; compound: boolean }[] = [
  { meter: { beats: 4, beatType: 4 }, beats: 4, compound: false },
  { meter: { beats: 3, beatType: 4 }, beats: 3, compound: false },
  { meter: { beats: 2, beatType: 4 }, beats: 2, compound: false },
  { meter: { beats: 6, beatType: 8 }, beats: 2, compound: true },
];

/** Accents that are counted on every beat, not only where a note begins. */
const ANY_BEAT = new Set(["onset", "span", "change", "chart", "kick", "snare"]);

/** One way to write the notes: a pulse, how its beats divide, a meter and the beat the first bar starts on. */
export interface Hypothesis {
  pulse: Candidate;
  meter: (typeof METERS)[number];
  /** The first beat (index into the pulse's beats) that starts a bar. */
  phase: number;
  evidence: Record<string, number>;
  score: number;
}

const total = (evidence: Record<string, number>) => {
  let sum = 0;
  for (const key in evidence) sum += evidence[key]! * (WEIGHTS[key] ?? 0);
  return sum;
};

/** Every meter and bar line a pulse could have, each with its evidence. */
function hypotheses(
  list: readonly Moment[],
  pulse: Candidate,
  hints: RhythmHints,
): Hypothesis[] {
  const { beats, r, compound } = pulse;
  const n = beats.length;
  const period = (beats.at(-1)! - beats[0]!) / Math.max(1, n - 1);
  const lows = list.map((m) => m.low).sort((a, b) => a - b);
  const lowLine = lows[Math.floor(lows.length * 0.2)] ?? 0;
  const spread = Math.max(5, (lows.at(-1) ?? 0) - lowLine);
  const loudness =
    list.reduce((sum, m) => sum + m.weight, 0) / Math.max(1, list.length) || 1;
  // Tunes rest on their home note, its fifth and its third where the bar is strong.
  const key = keyOfNotes(
    list.map((m) => ({ midi: m.low, length: m.length * 24 })),
  );
  const home = (midi: number) => {
    if (!key) return 0;
    const step = (midi - key.tonic + 120) % 12;
    return step === 0
      ? 1
      : step === 7
        ? 0.6
        : step === (key.mode === "major" ? 4 : 3)
          ? 0.5
          : 0;
  };
  // What happens on each beat, one channel a kind of accent.
  const channels: Record<string, Float64Array> = {};
  for (const name of [
    "onset",
    "span",
    "long",
    "loud",
    "low",
    "leap",
    "thick",
    "home",
    "change",
    "chart",
    "kick",
    "snare",
  ])
    channels[name] = new Float64Array(n);
  const rhythm: Set<number>[] = Array.from({ length: n }, () => new Set());
  const tune: Set<number>[] = Array.from({ length: n }, () => new Set());
  // How long each one really lasts (to the next one, at most), beside this tune's usual length: counted in
  // beats, every accent would look bigger the faster the pulse.
  const lasts = list.map((m, i) =>
    Math.log2(
      Math.max(
        0.05,
        Math.min(
          (list[i + 1]?.time ?? m.time + m.length) - m.time,
          m.length * 1.4,
        ),
      ),
    ),
  );
  const usual = lasts.reduce((sum, v) => sum + v, 0) / Math.max(1, list.length);
  list.forEach((m, i) => {
    const b = r.beat[i];
    if (b === undefined) return;
    const spot = Math.round(r.at[i]! * 12);
    rhythm[b]!.add(spot);
    tune[b]!.add(spot * 128 + m.low);
    if (r.at[i] !== 0) return;
    channels.onset![b] = 1;
    channels.span![b] = Math.min(3, 2 ** lasts[i]! / period) / 2;
    channels.long![b] = Math.max(-1, Math.min(1, (lasts[i]! - usual) / 2));
    channels.loud![b] = Math.max(-0.5, Math.min(1, m.weight / loudness - 1));
    channels.low![b] = Math.max(
      0,
      1 - Math.max(0, m.low - lowLine) / (spread * 0.5),
    );
    const before = list[i - 1];
    channels.leap![b] = before
      ? Math.min(1, Math.abs(m.low - before.low) / 9)
      : 0;
    channels.home![b] = home(m.low);
    channels.thick![b] = Math.min(3, m.notes.length - 1) / 3;
  });
  const nearest = (t: number) => {
    let b = 0;
    while (b + 1 < n && Math.abs(beats[b + 1]! - t) < Math.abs(beats[b]! - t))
      b++;
    return Math.abs(beats[b]! - t) < period * 0.35 ? b : -1;
  };
  for (const t of hints.changes ?? []) {
    const b = nearest(t);
    if (b >= 0) channels.change![b] = 1;
  }
  for (const i of hints.bars ?? []) {
    const t = hints.beats?.[i];
    const b = t === undefined ? -1 : nearest(t);
    if (b >= 0) channels.chart![b] = 1;
  }
  // A drum struck on the beat itself (one a sixteenth away is not on it).
  let at = 0;
  for (const hit of hints.drums ?? []) {
    const channel =
      hit.drum === "kick" || hit.drum === "snare" ? channels[hit.drum]! : null;
    if (!channel) continue;
    while (
      at + 1 < n &&
      Math.abs(beats[at + 1]! - hit.time) <= Math.abs(beats[at]! - hit.time)
    )
      at++;
    while (
      at > 0 &&
      Math.abs(beats[at - 1]! - hit.time) < Math.abs(beats[at]! - hit.time)
    )
      at--;
    if (Math.abs(beats[at]! - hit.time) < period * 0.17) channel[at] = 1;
  }
  // The share of the snare's hits that are on a beat with another two beats on: all of them at the right
  // pulse, few at half, double or two thirds of it.
  const snares = (hints.drums ?? []).filter((h) => h.drum === "snare").length;
  let paired = 0;
  for (let b = 0; b + 2 < n; b++)
    if (channels.snare![b] && channels.snare![b + 2]) paired++;
  const backbeat = snares >= 8 ? Math.min(1, paired / snares) : 0;
  const alike = (shape: readonly Set<number>[], lag: number) => {
    let sum = 0;
    let count = 0;
    for (let b = 0; b + lag < n; b++) {
      const a = shape[b]!;
      const z = shape[b + lag]!;
      if (!a.size && !z.size) continue;
      let both = 0;
      for (const x of a) if (z.has(x)) both++;
      sum += both / (a.size + z.size - both);
      count++;
    }
    return count ? sum / count : 0;
  };
  let usualRhythm = 0;
  let usualTune = 0;
  for (let lag = 1; lag <= 8; lag++) {
    usualRhythm += alike(rhythm, lag) / 8;
    usualTune += alike(tune, lag) / 8;
  }
  const first = r.beat[0]! + r.at[0]!;
  const lastBeat = r.beat.at(-1)!;
  const last = lastBeat + r.at.at(-1)!;
  const ends = last + Math.max(0.5, list.at(-1)!.length / period);
  const played = Math.max(1, last - first);
  const out: Hypothesis[] = [];
  for (const meter of METERS) {
    if (meter.compound !== compound) continue;
    if (
      hints.meter &&
      (hints.meter.beats !== meter.meter.beats ||
        hints.meter.beatType !== meter.meter.beatType)
    )
      continue;
    const M = meter.beats;
    const repeats = {
      rhythm1: alike(rhythm, M) - usualRhythm,
      rhythm2: alike(rhythm, M * 2) - usualRhythm,
      rhythm4: alike(rhythm, M * 4) - usualRhythm,
      tune2: alike(tune, M * 2) - usualTune,
      tune4: alike(tune, M * 4) - usualTune,
    };
    for (let phase = 0; phase < M; phase++) {
      const evidence: Record<string, number> = {
        ...pulse.evidence,
        ...repeats,
        backbeat,
      };
      evidence[`in${meter.meter.beats}`] = 1;
      for (const [name, channel] of Object.entries(channels)) {
        let on = 0;
        let count = 0;
        let middle = 0;
        let middles = 0;
        let all = 0;
        let every = 0;
        // An accent is heard among the notes: a beat with no note is the onset channel's business alone.
        const noted = !ANY_BEAT.has(name);
        for (let b = Math.floor(first); b <= lastBeat; b++) {
          if (b < 0 || (noted && !channels.onset![b])) continue;
          const v = channel[b]!;
          all += v;
          every++;
          const place = (((b - phase) % M) + M) % M;
          if (place === 0) {
            on += v;
            count++;
          } else if (M === 4 && place === 2) {
            middle += v;
            middles++;
          }
        }
        const mean = every ? all / every : 0;
        // A bar or two proves little: pulled toward nothing.
        evidence[name] = (on - count * mean) / (count + 1);
        if (M === 4)
          evidence[`${name}Middle`] = (middle - middles * mean) / (middles + 1);
      }
      // Beats from the first note to the first bar line, and how the tune ends.
      const lead = (((phase - first) % M) + M) % M;
      evidence.opens = lead < 0.01 ? 1 : 0;
      evidence.upbeat = lead >= 0.01 && lead <= 1.01 ? 1 : 0;
      evidence.longUpbeat = lead > 1.01 && lead <= M / 2 + 0.01 ? 1 : 0;
      const close = (((last - phase) % M) + M) % M;
      evidence.closes = close < 0.01 ? 1 : 0;
      evidence.closesMiddle = M === 4 && Math.abs(close - 2) < 0.01 ? 1 : 0;
      // Phrases come in fours.
      const start = first + lead - (lead > M / 2 + 0.01 ? M : 0);
      const bars = Math.max(1, Math.ceil((ends - start) / M - 0.3));
      evidence.fours = bars % 4 === 0 ? 1 : 0;
      evidence.twos = bars % 2 === 0 ? 1 : 0;
      // Notes held over the bar line from before it.
      let over = 0;
      for (let b = phase; b <= lastBeat; b += M)
        if (b > first && !channels.onset![b]) over++;
      evidence.over = (over * M) / played;
      out.push({
        pulse,
        meter,
        phase,
        evidence,
        score: total(evidence),
      });
    }
  }
  return out;
}

/** One pulse the notes could be written on. */
export interface Candidate {
  beats: number[];
  compound: boolean;
  swing: boolean;
  r: Reading;
  bpm: number;
  /** What the pulse itself says, before any bars. */
  evidence: Record<string, number>;
}

/**
 * Known beats made ready: in order, and with the bar they give when there are downbeats. Six beats to a
 * bar are eighths of a 6/8: its two beats are every third one, counted in three.
 */
function knownGrid(
  grid: RhythmHints["grid"],
  extend: (beats: number[]) => number[],
) {
  const given = [...(grid?.beats ?? [])]
    .filter((t) => Number.isFinite(t))
    .sort((a, b) => a - b)
    .filter((t, i, all) => !i || t - all[i - 1]! > 0.05);
  if (given.length < 3) return null;
  // Carried over all the notes first, so a downbeat marked outside a tapped stretch finds its own beat.
  const beats = extend(given);
  const span = [
    given[0]!,
    given.at(-1)!,
    Math.min(0.08, Math.max(0, grid?.loose ?? 0)),
  ] as const;
  const nearest = (t: number) => {
    let b = 0;
    while (
      b + 1 < beats.length &&
      Math.abs(beats[b + 1]! - t) < Math.abs(beats[b]! - t)
    )
      b++;
    return b;
  };
  const downs = [...new Set((grid?.downbeats ?? []).map(nearest))].sort(
    (a, b) => a - b,
  );
  const gaps = downs
    .slice(1)
    .map((d, i) => d - downs[i]!)
    .sort((a, b) => a - b);
  const bar = gaps.length ? gaps[Math.floor(gaps.length / 2)]! : 0;
  const downbeats = downs.map((b) => beats[b]!);
  if (bar === 6) {
    const first = downs[0]! % 3;
    return {
      beats: beats.filter((_, i) => i % 3 === first),
      bar: 2,
      compound: true,
      downbeats,
      span,
    };
  }
  return {
    beats,
    bar: METERS.some((m) => m.beats === bar && !m.compound) ? bar : 0,
    compound: false,
    downbeats,
    span,
  };
}

/** Every way to write the notes that is worth considering, best first. */
export function readings(
  list: readonly Moment[],
  hints: RhythmHints = {},
): Hypothesis[] {
  const last = list.at(-1)!;
  const until = last.time + last.length;
  const found: Hypothesis[] = [];
  const spaces = (hints.beats ?? [])
    .slice(1)
    .map((t, i) => t - hints.beats![i]!)
    .sort((a, b) => a - b);
  const heardPeriod =
    spaces.length > 3 ? spaces[Math.floor(spaces.length / 2)]! : 0;
  /** Beats added at either end until every onset has one on each side. */
  const cover = (given: readonly number[]) => {
    const beats = [...given];
    const a = beats[1]! - beats[0]!;
    while (beats[0]! > list[0]!.time - 0.02) beats.unshift(beats[0]! - a);
    const z = beats.at(-1)! - beats.at(-2)!;
    while (beats.at(-1)! < until + z * 0.1) beats.push(beats.at(-1)! + z);
    return beats;
  };
  /** How the pulse sits against the beats heard in the audio, which are often twice or half the real ones. */
  const againstHeard = (
    mine: readonly number[],
    period: number,
  ): Record<string, number> => {
    if (!heardPeriod) return {};
    const ratio = Math.abs(Math.log2(period / heardPeriod));
    const octave = Math.abs(ratio - 1) < 0.1;
    let apart = 0;
    let k = 0;
    const given = hints.beats!;
    for (const t of mine) {
      while (
        k + 1 < given.length &&
        Math.abs(given[k + 1]! - t) < Math.abs(given[k]! - t)
      )
        k++;
      apart += Math.min(0.5, Math.abs(given[k]! - t) / heardPeriod);
    }
    return {
      heardOctave: octave ? 1 : 0,
      heardOther: ratio > 0.1 && !octave ? 1 : 0,
      apart: ratio < 0.1 || octave ? apart / mine.length : 0.25,
    };
  };
  const settled: { kind: readonly Grid[]; beats: number[] }[] = [];
  const same = (a: readonly number[], b: readonly number[], period: number) => {
    const near = Math.round((b[0]! - a[0]!) / period);
    let off = 0;
    let count = 0;
    for (let i = Math.max(0, -near); i < b.length; i++) {
      const t = a[i + near];
      if (t === undefined) break;
      off += Math.abs(t - b[i]!);
      count++;
    }
    return count > 0 && off / count < period * 0.02;
  };
  const consider = (
    start: number[],
    /**
     * Beats from here to here (seconds) are known: they stay where they are, or within `loose` seconds
     * of it (a person's taps are right about the pulse and 20 to 50 ms off on each beat).
     */
    fixed: readonly [number, number, number] | null = null,
    only?: "simple" | "compound",
  ) => {
    if (start.length < 3) return;
    const beats = cover(start);
    for (const [grids, compound, swing] of [
      [SIMPLE, false, false],
      [COMPOUND, true, false],
      [SWUNG, false, true],
    ] as const) {
      if (only && (only === "compound") !== compound) continue;
      let mine = beats;
      let r = read(list, mine, grids);
      // Where each known beat was given (null: a beat carried past them, free to move onto the notes).
      let given: (number | null)[] = mine.map((t) =>
        fixed && t >= fixed[0] - 0.001 && t <= fixed[1] + 0.001 ? t : null,
      );
      for (const width of [3, 2, 1.5]) {
        const fitted = refit(list, mine, r, width);
        if (fixed) {
          if (!fixed[2] && given.every((t) => t !== null)) break;
          for (let b = 0; b < fitted.length; b++) {
            const t = given[b];
            if (t === null || t === undefined) continue;
            fitted[b] = Math.min(
              t + fixed[2],
              Math.max(t - fixed[2], fitted[b]!),
            );
          }
          let rising = true;
          for (let b = 1; b < fitted.length; b++)
            if (fitted[b]! <= fitted[b - 1]! + 0.05) rising = false;
          if (!rising) break;
        }
        const moved = cover(fitted);
        if (fixed) {
          const added = moved.indexOf(fitted[0]!);
          given = moved.map((_, b) => given[b - added] ?? null);
        }
        const again = read(list, moved, grids);
        if (again.cost >= r.cost + 0.5) break;
        mine = moved;
        r = again;
      }
      const period = (mine.at(-1)! - mine[0]!) / (mine.length - 1);
      // Different starts often settle on the same beats: weighed once.
      if (
        settled.some(
          (p) =>
            p.kind === grids &&
            Math.abs(p.beats.length - mine.length) < 2 &&
            same(p.beats, mine, period),
        )
      )
        continue;
      settled.push({ kind: grids, beats: mine });
      const bpm = (60 / period) * (compound ? 1.5 : 1);
      // Beats with nothing on them, and ones a note begun between beats is held over.
      const used = new Set(r.beat.filter((_, i) => r.at[i] === 0));
      let empty = 0;
      let held = 0;
      let before = 0;
      for (let b = r.beat[0]!; b <= r.beat.at(-1)!; b++) {
        while (before + 1 < list.length && r.beat[before + 1]! < b) before++;
        if (used.has(b)) continue;
        if (r.at[before]! > 0) held++;
        else empty++;
      }
      const span = Math.max(1, r.beat.at(-1)! - r.beat[0]! + 1);
      const at = (x: number) =>
        r.at.filter((a) => Math.abs(a - x) < 0.01).length / list.length;
      const middle = at(1 / 3);
      const late = at(2 / 3);
      // Uneven beats are a wrong pulse.
      let wobble = 0;
      for (let b = 2; b < mine.length; b++)
        wobble +=
          Math.log((mine[b]! - mine[b - 1]!) / (mine[b - 1]! - mine[b - 2]!)) **
          2;
      const speed = Math.log2(compound ? bpm / 1.5 / 75 : bpm / 100);
      const evidence: Record<string, number> = {
        fit: r.cost / list.length,
        empty: empty / span,
        held: held / span,
        dense: Math.log2(list.length / span),
        denseSquared: Math.log2(list.length / span) ** 2,
        wobble: Math.min(2, (12 * wobble) / mine.length),
        ...againstHeard(mine, period),
        ...(compound
          ? {
              fastCompound: speed,
              paceCompound: speed ** 2,
              // Three in a beat must show: its middle note, and not just long and short.
              threes: middle,
              limp: middle < 0.15 * late || middle + late < 0.2 ? 1 : 0,
            }
          : {
              fast: speed,
              pace: speed ** 2,
              sixteenths: at(1 / 4) + at(3 / 4),
              triplets: middle,
              ...(swing
                ? { swing: 1, swung: late, unswung: late < 0.15 ? 1 : 0 }
                : { offbeats: at(1 / 2) }),
            }),
      };
      const pulse = { beats: mine, compound, swing, r, bpm, evidence };
      // A tempo the musician chose is a rule, not a hint.
      const chosen = hints.tempo ? -60 * Math.log2(bpm / hints.tempo) ** 2 : 0;
      for (const h of hypotheses(list, pulse, hints))
        found.push({ ...h, score: h.score + chosen });
    }
  };
  const known = knownGrid(hints.grid, (beats) => carry(list, beats));
  if (known) {
    consider(
      known.beats,
      known.span,
      known.compound ? "compound" : known.bar ? "simple" : undefined,
    );
    // One downbeat alone says where a bar starts and nothing else: the pulse and the meter stay the ones read
    // without it. Choosing again among the readings with that bar line could end in another tempo.
    const plain =
      known.downbeats.length === 1
        ? choose([...found].sort((a, b) => b.score - a.score))
        : undefined;
    const fits = found.filter((h) => {
      if (!known.downbeats.length) return true;
      if (plain && (h.pulse !== plain.pulse || h.meter !== plain.meter))
        return false;
      // The bar's length is the downbeats' when there are enough to tell.
      if (
        known.bar &&
        (h.meter.beats !== known.bar || h.meter.compound !== known.compound)
      )
        return false;
      const bar = h.meter.beats;
      // The bar lines are the downbeats': most of them fall a whole number of bars from the first.
      let on = 0;
      for (const t of known.downbeats) {
        let b = 0;
        const all = h.pulse.beats;
        while (
          b + 1 < all.length &&
          Math.abs(all[b + 1]! - t) < Math.abs(all[b]! - t)
        )
          b++;
        if ((((b - h.phase) % bar) + bar) % bar === 0) on++;
      }
      return on >= 0.6 * known.downbeats.length;
    });
    return (fits.length ? fits : found).sort((a, b) => b.score - a.score);
  }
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
  const spans: number[] = [];
  for (const s of periods(list).flatMap((s) => [
    s,
    s * 2,
    s / 2,
    s * 1.5,
    s / 1.5,
  ]))
    if (
      s >= 0.28 &&
      s <= 1.7 &&
      !spans.some((x) => Math.abs(Math.log(x / s)) < 0.03)
    )
      spans.push(s);
  for (const s of spans) consider(pulse(list, s));
  return found.sort((a, b) => b.score - a.score);
}

/**
 * The reading to write. The scores are log likelihoods (learn.ts fits them as such), and one tempo has many
 * readings (each meter, each bar line), so the tempo is chosen by what all its readings say together, then the
 * meter the same way, then the bar line: the single best reading is often a lone outlier at double the tempo.
 */
export function choose(found: readonly Hypothesis[]): Hypothesis | undefined {
  const top = found[0];
  if (!top) return undefined;
  const periodOf = (h: Hypothesis) => {
    const b = h.pulse.beats;
    return (b.at(-1)! - b[0]!) / (b.length - 1);
  };
  const best = (groups: Hypothesis[][]) => {
    let pick = groups[0]!;
    let most = -Infinity;
    for (const group of groups) {
      // The same bar lines found from two starting points are one reading.
      const seen = new Map<string, number>();
      for (const h of group) {
        const M = h.meter.beats;
        const period = periodOf(h);
        const from = h.pulse.beats[h.phase]! - top.pulse.beats[0]!;
        const line = ((Math.round(from / period) % M) + M) % M;
        const key = `${h.meter.meter.beats}/${h.meter.meter.beatType} ${line}`;
        seen.set(key, Math.max(seen.get(key) ?? -Infinity, h.score));
      }
      let sum = 0;
      for (const v of seen.values()) sum += Math.exp(v - top.score);
      if (sum > most) {
        most = sum;
        pick = group;
      }
    }
    return pick;
  };
  const tempos: Hypothesis[][] = [];
  for (const h of found) {
    const group = tempos.find(
      ([g]) =>
        g!.pulse.compound === h.pulse.compound &&
        g!.pulse.swing === h.pulse.swing &&
        Math.abs(Math.log(periodOf(g!) / periodOf(h))) < 0.04,
    );
    if (group) group.push(h);
    else tempos.push([h]);
  }
  const meters = new Map<unknown, Hypothesis[]>();
  for (const h of best(tempos))
    meters.set(h.meter, [...(meters.get(h.meter) ?? []), h]);
  return best([...meters.values()])[0];
}

/** Three beats to the bar. */
const WALTZ = METERS.find((m) => m.beats === 3)!;

/**
 * The reading with the tracker's bar lines: the beat a bar starts on, and three beats to the bar where it counts
 * three and the page counted four. The reading as it is where the tracker counts other beats than the page does, or
 * its bar lines don't keep to one beat of the page's bar. On its own the tracker is no better than the page (20 of
 * 23 songs each, 31 December 2026), but it never counted three in a song that isn't.
 */
function withHeardBars(
  best: Hypothesis,
  { beats, downbeats }: HeardBars,
  /** The musician chose the meter. */
  chosen: boolean,
): Hypothesis {
  const mine = best.pulse.beats;
  if (beats.length < 8 || downbeats.length < 4) return best;
  const from = Math.max(mine[0]!, beats[0]!) - 0.07;
  const to = Math.min(mine.at(-1)!, beats.at(-1)!) + 0.07;
  const within = (t: number) => t >= from && t <= to;
  const shared = mine.filter(within);
  const theirs = beats.filter(within).length;
  if (shared.length < 8 || Math.abs(theirs / shared.length - 1) > 0.1)
    return best;
  const met = shared.filter(
    (t) => Math.abs(beats[nearestTo(beats, t)]! - t) < 0.07,
  ).length;
  if (met < 0.9 * shared.length) return best;
  const downs = downbeats.filter(within).map((t) => nearestTo(mine, t));
  if (downs.length < 4) return best;
  const threes = downs.filter((b, i) => i && b - downs[i - 1]! === 3).length;
  const meter =
    !chosen && best.meter.beats === 4 && threes >= 0.9 * (downs.length - 1)
      ? WALTZ
      : best.meter;
  const votes = new Array<number>(meter.beats).fill(0);
  for (const b of downs) votes[b % meter.beats]!++;
  const most = Math.max(...votes);
  return most >= 0.8 * downs.length
    ? { ...best, meter, phase: votes.indexOf(most) }
    : best;
}

/** Which of `list` (in order) is nearest to `t`. */
function nearestTo(list: readonly number[], t: number) {
  let low = 0;
  let high = list.length - 1;
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (list[mid]! <= t) low = mid;
    else high = mid;
  }
  return t - list[low]! <= list[high]! - t ? low : high;
}

/** The written rhythm of heard notes, or null when there are too few to read. */
export function findRhythm(
  notes: readonly TranscribedNote[],
  hints: RhythmHints = {},
): Rhythm | null {
  const list = moments(notes);
  if (!list.length || (list.length < 3 && (hints.beats?.length ?? 0) < 5))
    return null;
  const chosen = choose(readings(list, hints));
  if (!chosen) return null;
  const best =
    hints.heard && !hints.grid
      ? withHeardBars(chosen, hints.heard, !!hints.meter)
      : chosen;
  const { compound, swing, r } = best.pulse;
  const meter = best.meter.meter;
  const perBeat = compound ? TICKS * 1.5 : TICKS;
  const perBar = barTicks(meter);
  const M = best.meter.beats;
  const firstOnset = r.beat[0]! + r.at[0]!;
  // The first full bar: the bar line at or after the first note, unless most of the bar before it is played.
  let firstBeat = best.phase + Math.round(hints.shift ?? 0);
  while (firstBeat >= M) firstBeat -= M;
  while (firstBeat < 0) firstBeat += M;
  while (firstBeat < firstOnset) firstBeat += M;
  while (firstBeat - M >= firstOnset) firstBeat -= M;
  const lead = firstBeat - firstOnset;
  if (lead > M / 2) firstBeat -= M;
  const { beats, ahead } = reach(list, best.pulse.beats, hints.also ?? []);
  firstBeat += ahead;
  const grids = compound ? COMPOUND : swing ? SWUNG : SIMPLE;
  /** The beat is read in three: a triplet, not a swung pair. */
  const inThree = (grid: number) =>
    !compound &&
    (grids[grid]?.at.some((x) => Math.abs(x - 1 / 3) < 0.01) ?? false);
  const tickOf = (beat: number, at: number, grid: number) => {
    // A swung pair is written as straight eighths; the last note of a triplet stays where it is.
    const frac =
      swing && !inThree(grid) && Math.abs(at - 2 / 3) < 0.01 ? 0.5 : at;
    return Math.round((beat - firstBeat + frac) * perBeat);
  };
  const ticksAt = (time: number) => {
    const n = beats.length;
    let b = 0;
    while (b + 2 < n && beats[b + 1]! <= time) b++;
    const x = (time - beats[b]!) / (beats[b + 1]! - beats[b]!);
    return (b + x - firstBeat) * perBeat;
  };
  const place = (
    given: readonly TranscribedNote[],
    group = moments(given),
    r = read(group, beats, grids),
  ): RhythmNote[] => {
    const starts = group.map((_, i) =>
      r.beat[i] === undefined
        ? NaN
        : tickOf(r.beat[i]!, r.at[i]!, r.grid[r.beat[i]!] ?? 0),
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
          if (end - start > bar * 0.7 && end - start < bar * 1.3) {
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
            inThree(r.grid[r.beat[i]!] ?? 0),
            compound,
          ),
        });
      }
    });
    return placed;
  };
  const out = place(notes, list, {
    ...r,
    beat: r.beat.map((b) => b + ahead),
    grid: [...new Array<number>(ahead).fill(0), ...r.grid],
  });
  // From the written notes: a swung pickup is played later than it is written.
  const pickup = Math.max(0, -Math.min(...out.map((n) => n.start)));
  const lastEnd = Math.max(...out.map((n) => n.start + n.length));
  const own = best.pulse.beats;
  const period = (own.at(-1)! - own[0]!) / (own.length - 1);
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
    beats: [...beats],
    firstBeat,
  };
}

/** Lengths that print as one plain or dotted note (8, 4 and 2 inside a triplet). */
const PLAIN = [48, 36, 24, 18, 12, 9, 8, 6, 4, 3, 2];

/**
 * A written length. Players let go early and models hear the tail end early, so a note that fills most of the
 * space to the next one fills all of it; a real silence is kept, and the note then ends on a plain length.
 */
function writtenLength(
  start: number,
  heardEnd: number,
  next: number,
  perBeat: number,
  triplet: boolean,
  compound: boolean,
): number {
  const heard = Math.max(1, heardEnd - start);
  const space = next - start;
  if (space !== Infinity && (heard >= space * 0.62 || space <= perBeat / 2))
    return space;
  // The end on the beat's own grid, nearest to what was heard in proportion.
  let best = space === Infinity ? perBeat : space;
  let miss = Infinity;
  for (const length of PLAIN) {
    if (length > space) continue;
    const end = start + length;
    // On the beat's own grid: eighths and sixteenths, or the thirds of a triplet.
    if (compound ? length % 3 || length === 9 : triplet && end % 4) continue;
    if (!triplet && !compound && [8, 4, 2].includes(length)) continue;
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
