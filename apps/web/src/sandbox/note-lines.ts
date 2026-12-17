import type { TranscribedNote } from "@practice-lab/protocol";

/**
 * Lines from Basic Pitch's output (transcribe-worker.ts). The model gives, about 86 times a second, how likely
 * each of 88 notes is to be sounding and to be starting. Its own decoder takes every note above a threshold on
 * its own, so a held note breaks into pieces, repeated notes merge and overtones become notes. A melody or a bass
 * line is one note at a time, so here the whole passage is decoded at once as the single best path (Viterbi): each
 * frame earns what its note sounds above a floor, and starting a note costs, less where the model heard a start.
 *
 * Pure, so the benches run it in Node on kept model output (tests/bench/roundtrip).
 */

export const NOTES = 88;
const MIDI_LOW = 21;
/** Frames in each of the model's two-second windows, and the overlap correction (Basic Pitch's own). */
const FRAME = 256 / 22_050;
const WINDOW_FRAMES = 172;
const WINDOW_OFFSET = FRAME * (172 - (22_050 * 2 - 256) / 256) + 0.0018;

export const frameTime = (frame: number) =>
  frame * FRAME - WINDOW_OFFSET * Math.floor(frame / WINDOW_FRAMES);

/** The model's output, one row of 88 a frame. */
export interface Posterior {
  frames: Float32Array;
  onsets: Float32Array;
  /** Rows. */
  length: number;
}

export interface LineOptions {
  /** Lowest and highest MIDI note the line may use. */
  low: number;
  high: number;
  /** How likely a note must be to sound at all. */
  floor: number;
  /** The price of starting a note, and what a heard start takes off it. */
  start: number;
  onset: number;
  /** Preference per octave for higher (positive) or lower (negative) notes; 0 for an instrument alone. */
  reach: number;
  /** The price of a leap, per octave. */
  leap: number;
}

/** One instrument or voice alone. */
export const SOLO: LineOptions = {
  low: 28,
  high: 103,
  floor: 0.2,
  start: 2.2,
  onset: 3.2,
  reach: 0,
  leap: 0.4,
};
/** The top line of a whole band. */
export const MELODY: LineOptions = {
  low: 52,
  high: 98,
  floor: 0.24,
  start: 2.4,
  onset: 3,
  reach: 0.12,
  leap: 1,
};
/** The bass line of a whole band. */
export const BASS: LineOptions = {
  low: 26,
  high: 60,
  floor: 0.2,
  start: 2.2,
  onset: 3,
  reach: -0.14,
  leap: 0.6,
};

/** A start the model heard: the highest frame of each bump, so one attack counts once. */
function peaks(p: Posterior): Float32Array {
  const out = new Float32Array(p.onsets.length);
  const reach = 2;
  for (let t = 0; t < p.length; t++)
    for (let n = 0; n < NOTES; n++) {
      const v = p.onsets[t * NOTES + n]!;
      if (v < 0.08) continue;
      let top = true;
      for (let d = -reach; d <= reach && top; d++) {
        const u = t + d;
        if (d === 0 || u < 0 || u >= p.length) continue;
        const w = p.onsets[u * NOTES + n]!;
        if (w > v || (w === v && d < 0)) top = false;
      }
      if (top) out[t * NOTES + n] = v;
    }
  return out;
}

/**
 * The best single line. `offset` is added to every time. A note's velocity is how clearly it sounded.
 */
export function decodeLine(
  p: Posterior,
  options: LineOptions,
  offset = 0,
): TranscribedNote[] {
  const lo = Math.max(0, options.low - MIDI_LOW);
  const hi = Math.min(NOTES - 1, options.high - MIDI_LOW);
  const K = hi - lo + 1;
  const T = p.length;
  if (T < 3 || K < 1) return [];
  const heard = peaks(p);
  // Per frame and note: the frame its current note began at, for the path back.
  const SILENT = K;
  const began = new Int32Array(T * (K + 1));
  const before = new Int16Array(T * (K + 1)).fill(-1);
  let score = new Float64Array(K + 1).fill(-1e9);
  let next = new Float64Array(K + 1);
  score[SILENT] = 0;
  const middle = (lo + hi) / 2;
  const semitone = options.leap / 12;
  // Best previous note for each new one, with a price per semitone: two passes instead of K × K.
  const up = new Float64Array(K);
  const upFrom = new Int16Array(K);
  const down = new Float64Array(K);
  const downFrom = new Int16Array(K);
  for (let t = 0; t < T; t++) {
    for (let k = 0; k < K; k++) {
      up[k] = score[k]!;
      upFrom[k] = k;
      if (k && up[k - 1]! - semitone > up[k]!) {
        up[k] = up[k - 1]! - semitone;
        upFrom[k] = upFrom[k - 1]!;
      }
    }
    for (let k = K - 1; k >= 0; k--) {
      down[k] = score[k]!;
      downFrom[k] = k;
      if (k + 1 < K && down[k + 1]! - semitone > down[k]!) {
        down[k] = down[k + 1]! - semitone;
        downFrom[k] = downFrom[k + 1]!;
      }
    }
    let silent = score[SILENT]!;
    let silentFrom = SILENT;
    for (let k = 0; k < K; k++) {
      const at = t * NOTES + lo + k;
      const sounds =
        p.frames[at]! -
        options.floor +
        ((options.reach * (k + lo - middle)) / 12) *
          Math.min(1, p.frames[at]! * 2);
      let from = k;
      let best = score[k]!;
      let fresh = false;
      const price = options.start - options.onset * heard[at]!;
      // From another note, or the same one struck again.
      const other = up[k]! >= down[k]! ? up[k]! : down[k]!;
      if (heard[at]! > 0.12 || t === 0 || p.frames[at]! > options.floor) {
        if (other - price > best) {
          best = other - price;
          from = up[k]! >= down[k]! ? upFrom[k]! : downFrom[k]!;
          fresh = true;
        }
        if (score[SILENT]! - price > best) {
          best = score[SILENT]! - price;
          from = SILENT;
          fresh = true;
        }
      }
      next[k] = best + sounds;
      before[t * (K + 1) + k] = from;
      began[t * (K + 1) + k] = fresh
        ? t
        : t
          ? began[(t - 1) * (K + 1) + k]!
          : 0;
      if (score[k]! > silent) {
        silent = score[k]!;
        silentFrom = k;
      }
    }
    next[SILENT] = silent;
    before[t * (K + 1) + SILENT] = silentFrom;
    const swap = score;
    score = next;
    next = swap;
  }
  let state = SILENT;
  for (let k = 0; k < K; k++) if (score[k]! > score[state]!) state = k;
  const out: TranscribedNote[] = [];
  let t = T - 1;
  while (t >= 0) {
    if (state === SILENT) {
      state = before[t * (K + 1) + SILENT]!;
      t--;
      continue;
    }
    const start = began[t * (K + 1) + state]!;
    let sum = 0;
    for (let u = start; u <= t; u++) sum += p.frames[u * NOTES + lo + state]!;
    const from = frameTime(start);
    out.push({
      midi: state + lo + MIDI_LOW,
      time: Math.max(0, from) + offset,
      duration: frameTime(t + 1) - from,
      velocity: Math.min(1, sum / (t - start + 1)),
    });
    state = before[start * (K + 1) + state]!;
    t = start - 1;
  }
  out.reverse();
  // Nothing a person plays is this short.
  return out.filter((n) => n.duration >= 0.05);
}
