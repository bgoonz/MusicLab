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
  /** How far the sound rises at each row, dB (`rises`): for one instrument alone, where a rise is an attack. */
  rise?: Float32Array;
  /** How loud the sound is at each row, dB (`loudness`): one instrument alone stops when its sound does. */
  level?: Float32Array;
}

/**
 * How loud the recording is at each row of the model's output, dB (only differences mean anything).
 * `samples` at the model's own rate (22 050 Hz).
 */
export function loudness(samples: Float32Array, rows: number): Float32Array {
  const out = new Float32Array(rows);
  for (let t = 0; t < rows; t++) {
    const at = Math.round(frameTime(t) * 22_050);
    let s = 1e-7;
    for (let j = Math.max(0, at - 128); j < at + 256 + 128; j++) {
      const x = samples[j] ?? 0;
      s += x * x;
    }
    out[t] = 10 * Math.log10(s);
  }
  return out;
}
/**
 * One instrument alone: a note starts where its sound rises and ends where its sound dies, whatever the
 * model made of it. Measured on four band scores (18 December, tests/bench/roundtrip/band-report.ts): the
 * model hears a bass note 27 to 53 ms after it is struck, more than half a sixteenth in a fast song, and
 * goes on hearing it through a short rest, so eighth notes with eighth rests came out as quarter notes.
 * `rows` in time order, first and last row of each note; changed in place.
 */
function fitToSound(
  rows: { start: number; end: number }[],
  level: Float32Array,
) {
  const T = level.length;
  // Starts: the biggest jump in the sound just before the start the model heard, if there is a real one.
  rows.forEach((r, i) => {
    const earliest = Math.max(
      1,
      r.start - BACK,
      i ? rows[i - 1]!.start + SHORTEST_ROWS : 0,
    );
    let jump = 0;
    let at = r.start;
    for (let u = earliest; u <= Math.min(T - 1, r.start + 1); u++)
      if (level[u]! - level[u - 1]! > jump) {
        jump = level[u]! - level[u - 1]!;
        at = u;
      }
    // Only a note that is struck or plucked: it is at its loudest at once. A bowed or blown note swells,
    // and is heard to start when its pitch is there, which is where the model puts it.
    let top = -Infinity;
    for (let u = at; u <= Math.min(T - 1, at + ATTACK_ROWS); u++)
      top = Math.max(top, level[u]!);
    let soon = -Infinity;
    for (let u = at; u <= Math.min(T - 1, at + SOON_ROWS); u++)
      soon = Math.max(soon, level[u]!);
    if (jump >= JUMP && soon >= top - STRIKE_DB) r.start = at;
    if (i) rows[i - 1]!.end = Math.min(rows[i - 1]!.end, r.start - 1);
  });
  // Ends: where the sound falls away to nothing, from the row its fall began.
  for (const r of rows) {
    let top = -Infinity;
    for (let u = r.start; u <= Math.min(r.end, r.start + ATTACK_ROWS); u++)
      top = Math.max(top, level[u]!);
    for (let u = r.start + 2; u <= r.end; u++) {
      if (level[u]! >= top - GONE) continue;
      let fell = u;
      while (fell - 1 > r.start && level[fell - 1]! - level[fell]! >= FALL)
        fell--;
      // Never longer than the model heard it: a note cut too short is still dropped as too short.
      r.end = Math.min(r.end, Math.max(r.start + SHORTEST_ROWS - 1, fell - 1));
      break;
    }
  }
}
/** How far back the sound's own rise is looked for, rows (70 ms), and how big a jump is one, dB a row. */
const BACK = 6;
const JUMP = 6;
/**
 * A struck or plucked note is within this of its loudest, dB, this many rows after its sound jumps. Moving
 * every start instead put bowed and blown notes too early (36 solo clips, 18 December: onset F 83.5 to
 * 81.2; with this test 83.9, and onset-and-offset F 65 to 69).
 */
const STRIKE_DB = 6;
const SOON_ROWS = 2;
/** A note's loudest moment is in its first rows (140 ms), unless it swells. */
const ATTACK_ROWS = 12;
/** The sound is gone this far under the note's loudest moment, dB: a note left to ring dies far more slowly. */
const GONE = 35;
/** A damped note falls at least this fast, dB a row (170 dB a second); a room's echo falls more slowly. */
const FALL = 2;
/** The fewest rows a note keeps (about 60 ms). */
const SHORTEST_ROWS = 5;

/**
 * How far the recording rises out of the dip before it at each row of the model's output, dB, the smaller
 * of the whole sound's rise and its bright part's. A note struck or tongued again dips and rises by 6 dB or
 * more; vibrato and breath stay under that. `samples` at the model's own rate (22 050 Hz).
 */
export function rises(samples: Float32Array, rows: number): Float32Array {
  const hop = 256;
  const whole = new Float32Array(rows);
  const bright = new Float32Array(rows);
  for (let t = 0; t < rows; t++) {
    const at = Math.round(frameTime(t) * 22_050);
    let s = 1e-7;
    let d = 1e-8;
    for (let j = Math.max(1, at - 128); j < at + hop + 128; j++) {
      const x = samples[j] ?? 0;
      const step = x - (samples[j - 1] ?? 0);
      s += x * x;
      d += step * step;
    }
    whole[t] = 10 * Math.log10(s);
    bright[t] = 10 * Math.log10(d);
  }
  const rise = (e: Float32Array, t: number) => {
    let low = Infinity;
    let high = -Infinity;
    for (let u = Math.max(0, t - 7); u <= Math.min(rows - 1, t + 1); u++)
      low = Math.min(low, e[u]!);
    for (let u = t; u <= Math.min(rows - 1, t + 5); u++)
      high = Math.max(high, e[u]!);
    return high - low;
  };
  const each = new Float32Array(rows);
  for (let t = 0; t < rows; t++)
    each[t] = Math.min(rise(whole, t), rise(bright, t));
  // The model's start and the sound's rise may be a few rows apart.
  const out = new Float32Array(rows);
  for (let t = 0; t < rows; t++)
    for (let u = Math.max(0, t - 3); u <= Math.min(rows - 1, t + 3); u++)
      out[t] = Math.max(out[t]!, each[u]!);
  return out;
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
  /**
   * How far a start must stand out of the sound around it to strike the same note again (0–1). Going on
   * costs nothing and sounds the same, so without this two equal notes in a row are always one long one.
   */
  again: number;
  /** A rise in the sound (dB) that is as likely an attack as not, and what each further 6 dB is worth. */
  rise: number;
  strike: number;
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
  start: 2.8,
  onset: 3.2,
  again: 0.6,
  rise: 7,
  strike: 1,
  reach: 0,
  leap: 0.4,
};
/** The soonest the same note is struck again, rows (about an eighth of a second). */
const STRIKE_GAP = 11;
/** The top line of a whole band. */
export const MELODY: LineOptions = {
  low: 52,
  high: 98,
  floor: 0.24,
  start: 2.4,
  onset: 3,
  again: 0.5,
  rise: 7,
  strike: 2,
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
  again: 0.5,
  rise: 7,
  strike: 2,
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
 * How far each start stands out: its height over the usual level of the starts heard in the quarter second
 * around it. A note with vibrato or breath murmurs all the way through; a new attack is a spike.
 */
function standing(p: Posterior, heard: Float32Array): Float32Array {
  const out = new Float32Array(heard.length);
  const reach = 11;
  for (let n = 0; n < NOTES; n++) {
    let sum = 0;
    const at = (t: number) =>
      t < 0 || t >= p.length ? 0 : p.onsets[t * NOTES + n]!;
    for (let u = -reach; u <= reach; u++) sum += at(u);
    for (let t = 0; t < p.length; t++) {
      const i = t * NOTES + n;
      if (heard[i]!) {
        const near = at(t - 2) + at(t - 1) + at(t) + at(t + 1) + at(t + 2);
        out[i] = heard[i]! - (sum - near) / (reach * 2 - 4);
      }
      sum += at(t + reach + 1) - at(t - reach);
    }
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
  const spike = standing(p, heard);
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
        // The same note struck again.
        const gain =
          options.onset * (spike[at]! - options.again) +
          (p.rise
            ? options.strike *
              Math.max(-1, Math.min(1.5, (p.rise[t]! - options.rise) / 6))
            : 0);
        if (
          heard[at]! > 0 &&
          gain > 0 &&
          // Still sounding a moment later: otherwise it is the next note's attack.
          t + STRIKE_GAP < T &&
          p.frames[at + STRIKE_GAP * NOTES]! > 0.6 * p.frames[at]! &&
          t - began[(t - 1) * (K + 1) + k]! >= STRIKE_GAP &&
          score[k]! + gain > best
        ) {
          best = score[k]! + gain;
          from = k;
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
  const found: {
    start: number;
    end: number;
    midi: number;
    velocity: number;
  }[] = [];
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
    found.push({
      start,
      end: t,
      midi: state + lo + MIDI_LOW,
      velocity: Math.min(1, sum / (t - start + 1)),
    });
    state = before[start * (K + 1) + state]!;
    t = start - 1;
  }
  found.reverse();
  if (p.level) fitToSound(found, p.level);
  const out: TranscribedNote[] = found.map((n) => ({
    midi: n.midi,
    time: Math.max(0, frameTime(n.start)) + offset,
    duration: frameTime(n.end + 1) - frameTime(n.start),
    velocity: n.velocity,
  }));
  // Nothing a person plays is this short.
  return out.filter((n) => n.duration >= 0.05);
}

export interface PolyOptions {
  onset: number;
  frame: number;
  /** Shortest note, in frames. */
  shortest: number;
}
export const POLY: PolyOptions = { onset: 0.25, frame: 0.25, shortest: 5 };
/**
 * Only the notes whose attack is sure (`lines.struck`): the model's own start has to reach 0.6 (and the sound
 * 0.4), where POLY takes 0.25. POLY finds 91 % of real guitar attacks but 57 % of what it writes was never
 * struck (a ringing string the model starts again); this finds 95 % of the strikes of a strummed guitar at
 * 83 % precision, with far fewer false notes (tests/bench/strums/report.md, decode 0.6,0.4; the sweep over
 * 72 decodes is tests/bench/guitarset/decoder-sweep.md). `songScore` writes every struck note from it.
 */
export const STRUCK: PolyOptions = { onset: 0.6, frame: 0.4, shortest: 5 };
/** Frames a note may dip under the floor and go on. */
const TOLERANCE = 11;

/**
 * Every note heard, several at a time: Basic Pitch's own decoder (outputToNotesPoly: notes from starts, then from
 * what sound is left over), on flat arrays and with the leftovers sorted once. Its way rescans the whole song for
 * every note, which takes minutes on a long one.
 */
export function decodePoly(
  p: Posterior,
  options: PolyOptions = POLY,
  offset = 0,
): TranscribedNote[] {
  const T = p.length;
  const { frames } = p;
  // Starts the model heard, or that the sound's own rise shows.
  const starts = new Float32Array(T * NOTES);
  let onsetTop = 0;
  let riseTop = 0;
  for (let i = 0; i < T * NOTES; i++)
    onsetTop = Math.max(onsetTop, p.onsets[i]!);
  for (let t = 2; t < T; t++)
    for (let n = 0; n < NOTES; n++) {
      const i = t * NOTES + n;
      const rise = Math.max(
        0,
        Math.min(
          frames[i]! - frames[i - NOTES]!,
          frames[i]! - frames[i - 2 * NOTES]!,
        ),
      );
      starts[i] = rise;
      riseTop = Math.max(riseTop, rise);
    }
  for (let i = 0; i < T * NOTES; i++)
    starts[i] = Math.max(
      p.onsets[i]!,
      riseTop ? (starts[i]! * onsetTop) / riseTop : 0,
    );
  const left = frames.slice(0, T * NOTES);
  const out: TranscribedNote[] = [];
  const keep = (from: number, to: number, n: number) => {
    let sum = 0;
    for (let t = from; t < to; t++) sum += frames[t * NOTES + n]!;
    const time = frameTime(from);
    out.push({
      midi: n + MIDI_LOW,
      time: Math.max(0, time) + offset,
      duration: frameTime(to) - time,
      velocity: Math.min(1, sum / (to - from)),
    });
  };
  const clear = (t: number, n: number) => {
    left[t * NOTES + n] = 0;
    if (n + 1 < NOTES) left[t * NOTES + n + 1] = 0;
    if (n > 0) left[t * NOTES + n - 1] = 0;
  };
  for (let t = T - 2; t >= 0; t--)
    for (let n = NOTES - 1; n >= 0; n--) {
      const v = starts[t * NOTES + n]!;
      if (v <= options.onset) continue;
      if (t > 0 && starts[(t - 1) * NOTES + n]! >= v) continue;
      if (starts[(t + 1) * NOTES + n]! >= v) continue;
      let i = t + 1;
      let k = 0;
      while (i < T - 1 && k < TOLERANCE) {
        k = left[i * NOTES + n]! < options.frame ? k + 1 : 0;
        i++;
      }
      i -= k;
      if (i - t <= options.shortest) continue;
      for (let u = t; u < i; u++) clear(u, n);
      keep(t, i, n);
    }
  const rest: number[] = [];
  for (let i = 0; i < left.length; i++)
    if (left[i]! > options.frame) rest.push(i);
  rest.sort((a, b) => left[b]! - left[a]!);
  const value = left.slice();
  for (const at of rest) {
    if (left[at] !== value[at]) continue; // already part of a note
    const n = at % NOTES;
    const mid = (at - n) / NOTES;
    left[at] = 0;
    const walk = (step: 1 | -1) => {
      let i = mid + step;
      let k = 0;
      while (i > 0 && i < T - 1 && k < TOLERANCE) {
        k = left[i * NOTES + n]! < options.frame ? k + 1 : 0;
        clear(i, n);
        i += step;
      }
      return i - step * (1 + k);
    };
    const to = walk(1);
    const from = walk(-1);
    if (to - from > options.shortest) keep(from, to, n);
  }
  return out.sort((a, b) => a.time - b.time || a.midi - b.midi);
}
