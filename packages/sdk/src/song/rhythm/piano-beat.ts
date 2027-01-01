import type { TranscribedNote } from "@practice-lab/protocol";
import { TABLES, type BeatTables } from "./piano-beat-tables";
import { TICKS, type Meter } from "../types";

/**
 * The beat of a piano playing alone, from its notes (31 December 2026). A pianist pushes and pulls the tempo, so
 * beats laid evenly, or heard in the sound alone, put the bar lines in the wrong places. Here every chord or note
 * struck is given a place in the bar, one after the other: the best path through all places, tempos and time
 * signatures at once (Viterbi), by how likely
 *
 * - each step from place to place is in written music (tables learned from printed scores);
 * - the time it took is at the tempo there, and the tempo's change since the step before;
 * - a chord, or a new bass note, is at such a place;
 * - the beats and bar lines a beat tracker heard in the sound (when there are some) are there too.
 *
 * `sure` says how much better the winner is than the best with another kind of bar: a page with the wrong time
 * signature is worse than one that says the beat wasn't clear. Pure: no audio.
 */

/**
 * Under this, the time signature is a guess and the page says so (31 December 2026: over it 81 % of 54 pages kept aside had
 * the right kind of bar or read right, under it 68 %).
 */
export const SURE = 0.08;

export interface PianoBeat {
  meter: Meter;
  /** Seconds of every beat as `ScoreOptions.grid` takes them (every eighth in 6/8), and of every bar line. */
  beats: number[];
  downbeats: number[];
  /** Log likelihood a struck moment above the best reading with another kind of bar (0: no better). */
  sure: number;
  /** Every kind of bar tried, best first, with its log likelihood a struck moment. */
  tried: { meter: string; score: number }[];
}

/** Beats and bar lines heard in the sound (Beat This!, as our notes service sends them). */
export interface HeardBeats {
  beats: readonly number[];
  downbeats: readonly number[];
}

export interface Shape {
  meter: Meter;
  kind: "duple" | "triple" | "compound" | "nine";
  /** Ticks in a bar and in a beat. */
  bar: number;
  beat: number;
  /** Where notes may start, in ticks from the bar line, and how strong each place is (0 the bar line … 5). */
  at: number[];
  level: number[];
}

const shape = (beats: number, beatType: 4 | 8, kind: Shape["kind"]): Shape => {
  const bar = (beats * TICKS * 4) / beatType;
  const beat = beatType === 8 ? 18 : TICKS;
  const at: number[] = [];
  const level: number[] = [];
  for (let t = 0; t < bar; t++) {
    const inBeat = t % beat;
    const l =
      t === 0
        ? 0
        : inBeat === 0
          ? kind !== "triple" && kind !== "nine" && t === bar / 2
            ? 1
            : 2
          : beatType === 8
            ? inBeat % 6 === 0
              ? 3
              : inBeat % 3 === 0
                ? 4
                : -1
            : inBeat === 6
              ? 3
              : inBeat % 3 === 0
                ? 4
                : inBeat % 4 === 0
                  ? 5
                  : -1;
    if (l < 0) continue;
    at.push(t);
    level.push(l);
  }
  return { meter: { beats, beatType }, kind, bar, beat, at, level };
};
export const SHAPES: readonly Shape[] = [
  shape(4, 4, "duple"),
  shape(2, 4, "duple"),
  shape(3, 4, "triple"),
  shape(6, 8, "compound"),
  shape(9, 8, "nine"),
];
export const LEVELS = 6;

/** Notes struck together: what the reader steps over. */
export interface Struck {
  time: number;
  /** 0–8: how thick (one, two, more) by what the bass does (none, the same note again, a new one). */
  look: number;
}
const TOGETHER = 0.045;
/** A low note this near (semitones) the lowest around it is the bass. */
const BASS = 5;
const AROUND = 3;

export function struck(notes: readonly TranscribedNote[]): Struck[] {
  const sorted = [...notes].sort((a, b) => a.time - b.time);
  const groups: { time: number; low: number; count: number }[] = [];
  for (const n of sorted) {
    const last = groups.at(-1);
    if (last && n.time - last.time < TOGETHER) {
      last.low = Math.min(last.low, n.midi);
      last.count++;
    } else groups.push({ time: n.time, low: n.midi, count: 1 });
  }
  let from = 0;
  let to = 0;
  let before = -1;
  return groups.map((g) => {
    while (groups[from]!.time < g.time - AROUND) from++;
    while (to < groups.length && groups[to]!.time < g.time + AROUND) to++;
    let lowest = Infinity;
    for (let i = from; i < to; i++) lowest = Math.min(lowest, groups[i]!.low);
    const isBass = g.low <= lowest + BASS;
    const bass = !isBass ? 0 : g.low === before ? 1 : 2;
    if (isBass) before = g.low;
    return { time: g.time, look: bass * 3 + Math.min(2, g.count - 1) };
  });
}

/** 0 no beat heard here, 1 a beat, 2 a bar line. */
export function heardAt(time: number, heard: HeardBeats | null): number {
  if (!heard) return 0;
  const near = (list: readonly number[]) => {
    let a = 0;
    let b = list.length;
    while (a < b) {
      const m = (a + b) >> 1;
      if (list[m]! < time) a = m + 1;
      else b = m;
    }
    return Math.min(
      Math.abs((list[a] ?? Infinity) - time),
      Math.abs((list[a - 1] ?? Infinity) - time),
    );
  };
  return near(heard.downbeats) < 0.07 ? 2 : near(heard.beats) < 0.07 ? 1 : 0;
}

/** Log probability of the next note's place given this one's, for every step up to two bars: [from][step in places]. */
export function steps(s: Shape, t: BeatTables): Float64Array[] {
  const n = s.at.length;
  return s.at.map((_, p) => {
    const out = new Float64Array(2 * n + 1);
    out[0] = -Infinity;
    let passed = 0;
    let sum = 0;
    for (let d = 1; d <= 2 * n; d++) {
      const q = (p + d) % n;
      const level = s.level[q]!;
      const inBeat = (i: number) => Math.floor(s.at[i % n]! / s.beat);
      const mixed =
        d < n &&
        inBeat(p) === inBeat(q) &&
        s.level[p] !== s.level[q] &&
        (s.level[p] === 5 || s.level[q] === 5) &&
        s.at[p]! % s.beat !== 0
          ? 1
          : 0;
      const thirds = level === 5 && s.level[p] === 5 ? 1 : 0;
      const score =
        t.land[s.beat === 18 ? 1 : 0]![level]! +
        passed +
        mixed * t.mixed +
        thirds * t.thirds;
      out[d] = score;
      sum += Math.exp(score);
      passed += t.skip[s.beat === 18 ? 1 : 0]![level]!;
    }
    const whole = Math.log(sum);
    for (let d = 1; d <= 2 * n; d++) out[d]! -= whole;
    return out;
  });
}

/** Tempos tried: a quarter (or a dotted one) from 28 to 230 a minute, 4 % apart. */
const STEP = 0.04;
const SLOWEST = 28;
const TEMPOS = Math.ceil(Math.log(230 / SLOWEST) / STEP) + 1;

/** A path this far behind the best (log likelihood) is not followed on. */
const BEHIND = 13;

interface Path {
  score: number;
  shape: Shape;
  /** Each struck moment's place: ticks from the first bar line used, or null when it was passed over. */
  ticks: (number | null)[];
}

/** The best path for one kind of bar. */
function follow(
  list: readonly Struck[],
  heard: readonly number[],
  s: Shape,
  t: BeatTables,
): Path {
  const P = s.at.length;
  const N = list.length;
  const S = P * TEMPOS;
  const step = steps(s, t);
  const slot = (tempo: number) =>
    60 / (SLOWEST * Math.exp(STEP * tempo)) / s.beat; // seconds a tick
  const seconds = Array.from({ length: TEMPOS }, (_, i) => slot(i));
  /** How far each step of places goes, in ticks. */
  const far = s.at.map((a, p) =>
    Array.from(
      { length: 2 * P + 1 },
      (_, d) => s.at[(p + d) % P]! + s.bar * Math.floor((p + d) / P) - a,
    ),
  );
  const emit = (i: number, p: number) =>
    t.look[s.level[p]!]![list[i]!.look]! + t.heard[s.level[p]!]![heard[i]!]!;
  const score: Float64Array[] = [];
  const back: Int32Array[] = [];
  const first = new Float64Array(S).fill(-Infinity);
  for (let p = 0; p < P; p++)
    for (let k = 0; k < TEMPOS; k++) {
      const bpm = SLOWEST * Math.exp(STEP * k);
      first[p * TEMPOS + k] =
        t.first[s.level[p]!]! +
        emit(0, p) -
        0.5 * (Math.log(bpm / t.usual) / t.spread) ** 2;
    }
  score.push(first);
  back.push(new Int32Array(S).fill(-1));
  const change: number[] = [];
  for (let c = 0; c <= 6; c++) change.push(-0.5 * ((c * STEP) / t.sway) ** 2);
  const still = Math.log(
    change.reduce((a, v, c) => a + (c ? 2 : 1) * Math.exp(v), 0),
  );
  /** The best score at each moment: paths far behind it are let go. */
  const tops: number[] = [Math.max(...first)];
  for (let i = 1; i < N; i++) {
    const now = new Float64Array(S).fill(-Infinity);
    const from = new Int32Array(S).fill(-1);
    // From the moment before, or past up to two that were ornaments (or a chord spread wide).
    for (let over = 0; over <= 2 && i - 1 - over >= 0; over++) {
      const j = i - 1 - over;
      const gap = list[i]!.time - list[j]!.time;
      if (over && gap > 1.2) break;
      const was = score[j]!;
      for (let k = 0; k < TEMPOS; k++) {
        const ticks = gap / seconds[k]!;
        for (let p = 0; p < P; p++) {
          const base = was[p * TEMPOS + k]!;
          if (base < tops[j]! - BEHIND) continue;
          const reach = far[p]!;
          for (let d = 1; d <= 2 * P; d++) {
            const want = reach[d]!;
            if (want < ticks * 0.62 - 2) continue;
            if (want > ticks * 1.5 + 2) break;
            const q = (p + d) % P;
            // The new tempo is the one that explains the step, as far as a player would go.
            for (let c = -6; c <= 6; c++) {
              const nk = k + c;
              if (nk < 0 || nk >= TEMPOS) continue;
              const length = want * seconds[nk]!;
              const sd = t.jitter + t.loose * length;
              const z = (gap - length) / sd;
              if (z > 4 || z < -4) continue;
              const v =
                base +
                step[p]![d]! +
                change[Math.abs(c)]! -
                still -
                0.5 * z * z -
                Math.log(sd) +
                emit(i, q) +
                over * t.over;
              const at = q * TEMPOS + nk;
              if (v > now[at]!) {
                now[at] = v;
                from[at] = j * S + p * TEMPOS + k;
              }
            }
          }
        }
      }
    }
    // A pause longer than two bars, or a break the player made: start again at any later place there was time for, at a price.
    let best = -Infinity;
    let bestAt = 0;
    for (let x = 0; x < S; x++)
      if (score[i - 1]![x]! > best) {
        best = score[i - 1]![x]!;
        bestAt = x;
      }
    const gone =
      (list[i]!.time - list[i - 1]!.time) / seconds[bestAt % TEMPOS]!;
    // Nowhere else to go on from here: any place is better than none.
    const reached = now.some((v) => v > -Infinity);
    const left = Math.floor(bestAt / TEMPOS);
    for (let p = 0; p < P; p++) {
      const least = s.at[p]! - s.at[left]! + (p > left ? 0 : s.bar);
      if (gone < 0.5 * least && reached) continue;
      const at = p * TEMPOS + (bestAt % TEMPOS);
      const v = best + t.broken + emit(i, p);
      if (v > now[at]!) {
        now[at] = v;
        from[at] = (i - 1) * S + bestAt;
      }
    }
    let top = -Infinity;
    for (let x = 0; x < S; x++) if (now[x]! > top) top = now[x]!;
    tops.push(top);
    score.push(now);
    back.push(from);
  }
  let end = 0;
  const last = score[N - 1]!;
  for (let x = 1; x < S; x++) if (last[x]! > last[end]!) end = x;
  const ticks = new Array<number | null>(N).fill(null);
  const chain: [number, number][] = [];
  for (let i = N - 1, x = end; ; ) {
    chain.push([i, x]);
    const b = back[i]![x]!;
    if (b < 0) break;
    i = Math.floor(b / S);
    x = b % S;
  }
  chain.reverse();
  let tick = s.at[Math.floor(chain[0]![1] / TEMPOS)]!;
  ticks[chain[0]![0]] = tick;
  for (let c = 1; c < chain.length; c++) {
    const [i, x] = chain[c]!;
    const [j, y] = chain[c - 1]!;
    const p = Math.floor(y / TEMPOS);
    const q = Math.floor(x / TEMPOS);
    const gone = (list[i]!.time - list[j]!.time) / seconds[x % TEMPOS]!;
    const inBar = s.at[q]! - s.at[p]!;
    // The whole bars between them.
    const bars = Math.max(
      inBar > 0 ? 0 : 1,
      Math.round((gone - inBar) / s.bar),
    );
    tick += inBar + bars * s.bar;
    ticks[i] = tick;
  }
  return { score: last[end]! + t.meter[SHAPES.indexOf(s)]!, shape: s, ticks };
}

/** The beat of these notes, or null when there are too few to tell. `known`: what the musician says it is. */
export function pianoBeat(
  notes: readonly TranscribedNote[],
  heard: HeardBeats | null = null,
  known: { meter?: Meter; tempo?: number } = {},
  given: BeatTables = TABLES,
): PianoBeat | null {
  const tables = known.tempo
    ? { ...given, usual: known.tempo, spread: 0.06 }
    : given;
  const list = struck(notes);
  if (list.length < 8) return null;
  const near = list.map((m) => heardAt(m.time, heard));
  const asked = known.meter;
  // Asked for 3/4: three plain beats, not the three of three that is only written so.
  const like = SHAPES.filter(
    ({ kind, meter }) =>
      !asked ||
      (kind !== "nine" &&
        meter.beats === asked.beats &&
        meter.beatType === asked.beatType),
  );
  if (!like.length) return null;
  const paths = like
    .map((s) => follow(list, near, s, tables))
    .sort((a, b) => b.score - a.score);
  const best = paths[0]!;
  const sort = (p: Path) => (p.shape.kind === "nine" ? "triple" : p.shape.kind);
  const other = paths.find((p) => sort(p) !== sort(best));
  const written = values(list, best, heard, asked);
  const { beats, downbeats } = lay(list, best, written);
  return {
    meter: written.meter,
    beats,
    downbeats,
    tried: paths.map((p) => ({
      meter: p.shape.kind + p.shape.meter.beats,
      score: p.score / list.length,
    })),
    sure: other ? (best.score - other.score) / list.length : Infinity,
  };
}

/** How a kind of bar is put on the page: its meter, and the ticks of its bars and of `ScoreOptions.grid`'s beats. */
interface Written {
  meter: Meter;
  bar: number;
  beat: number;
}
const own = ({ kind, meter, bar }: Shape): Written =>
  // Three beats of three: 3/4, with triplets.
  kind === "nine"
    ? { meter: { beats: 3, beatType: 4 }, bar, beat: 18 }
    : { meter, bar, beat: kind === "compound" ? TICKS / 2 : TICKS };

/**
 * The same bars in the values a musician would count: a slow 2/4 whose beat the tracker heard twice as fast is 4/4 at
 * that tempo, and a 6/8 or 3/4 with a bar line heard at each half is two bars of 3/4.
 */
function values(
  list: readonly Struck[],
  path: Path,
  heard: HeardBeats | null,
  asked?: Meter,
): Written {
  const { shape } = path;
  const plain = own(shape);
  if (!heard) return plain;
  if (shape.kind === "duple" && shape.bar === 2 * TICKS && !asked) {
    const twice = middle(lay(list, path, plain).beats) / middle(heard.beats);
    if (twice > 1.7 && twice < 2.3)
      return {
        meter: { beats: 4, beatType: 4 },
        bar: shape.bar,
        beat: TICKS / 2,
      };
  }
  if (
    (shape.kind === "triple" || (shape.kind === "compound" && !asked)) &&
    halfBars(lay(list, path, plain), heard)
  )
    return { meter: { beats: 3, beatType: 4 }, bar: 18, beat: TICKS / 2 };
  return plain;
}
/** The usual time from one to the next. */
const middle = (times: readonly number[]) =>
  times
    .slice(1)
    .map((t, i) => t - times[i]!)
    .sort((a, b) => a - b)[(times.length - 1) >> 1] ?? NaN;
/** Whether a bar line was heard halfway through most of these bars as well as at their start. */
function halfBars(
  { downbeats }: { downbeats: readonly number[] },
  heard: HeardBeats,
) {
  const near = (t: number, within: number) =>
    heard.downbeats.some((h) => Math.abs(h - t) < within);
  let both = 0;
  for (let i = 0; i + 1 < downbeats.length; i++) {
    const gap = downbeats[i + 1]! - downbeats[i]!;
    if (
      near(downbeats[i]!, 0.12 * gap) &&
      near(downbeats[i]! + gap / 2, 0.12 * gap)
    )
      both++;
  }
  return both > 0.6 * (downbeats.length - 1);
}

/** Every beat's second, between the moments the path placed. */
function lay(
  list: readonly Struck[],
  path: Path,
  { bar, beat }: Pick<Written, "bar" | "beat">,
) {
  const known = path.ticks
    .map((tick, i) => [tick, list[i]!.time] as const)
    .filter((k): k is readonly [number, number] => k[0] !== null);
  const beats: number[] = [];
  const downbeats: number[] = [];
  const from = Math.floor(known[0]![0] / beat) * beat;
  const to = Math.ceil(known.at(-1)![0] / beat) * beat;
  let k = 0;
  for (let tick = from; tick <= to; tick += beat) {
    while (k + 2 < known.length && known[k + 1]![0] <= tick) k++;
    const [a, b] = [known[k]!, known[k + 1]!];
    const time = a[1] + ((tick - a[0]) * (b[1] - a[1])) / (b[0] - a[0]);
    beats.push(time);
    if (((tick % bar) + bar) % bar === 0) downbeats.push(time);
  }
  return { beats, downbeats };
}
