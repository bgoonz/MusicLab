import { ANALYZE_LIMITS, type ChordAnalysis } from "@practice-lab/protocol";

/**
 * What a chord chart needs from a recording, heard by the app (lab.media.analyze, Task 11 of
 * docs/plans/template-reduction.md): the tuning, the beats and, for every beat, how strongly each of
 * the twelve pitch classes sounds above (treble) and in the bass. lab.theory.chordTimeline names the
 * chords from these. Our own code, after the method published for NNLS-Chroma (Mauch and Dixon 2010):
 *
 * 1. Tuning: where the spectrum's peaks sit against A = 440, as an average angle (cents mod 100).
 * 2. A semitone spectrum (spectral peaks only, so one note's leakage doesn't light its neighbours),
 *    from a long window for the bass and a shorter one above, both tuned.
 * 3. Note activations: the spectrum explained as notes with decaying overtones, solved with
 *    non-negative multiplicative updates, so a note's 3rd and 5th harmonics don't read as a fifth and
 *    a third of their own.
 * 4. Treble and bass chroma from the activations (the bass weighted to the low notes).
 * 5. An onset envelope (spectral flux) → tempo (autocorrelation, with a prior near 120 BPM) → beats
 *    (Ellis's dynamic programming).
 * 6. The frames averaged beat by beat.
 *
 * Pure and synchronous per block, so it runs in a worker (chord-worker.ts) and in Node (the accuracy
 * script). It works through the samples block by block, keeping only a few numbers per frame, reports
 * progress and stops when asked. Samples are mono at about 22 050 Hz (transcribe.ts's SAMPLE_RATE).
 */

export interface AnalyseOptions {
  /** Seconds added to every time (the passage's start in the file). */
  offset?: number;
  /** Called with 0–1 as the work goes on. */
  onProgress?: (fraction: number) => void;
  /** Stops the work between blocks with an AbortError. */
  signal?: AbortSignal;
}

/** Why an analysis can't give chords; `reason` is for the tool's message. */
export class AnalysisError extends Error {
  constructor(
    readonly reason: "short" | "quiet",
    message: string,
  ) {
    super(message);
  }
}

/** Shortest passage worth charting, seconds. */
export const MIN_SECONDS = ANALYZE_LIMITS.minSeconds;

const LOW = 33; // A1: lowest semitone bin
const HIGH = 104; // G#7: highest bin (overtones of the top notes)
const BINS = HIGH - LOW + 1;
const NOTE_LOW = 33;
const NOTE_HIGH = 90;
const NOTES = NOTE_HIGH - NOTE_LOW + 1;
/** Bins below this come from the long window (finer in frequency), the rest from the short one. */
const SPLIT = 57;
const PARTIALS = 8;
/**
 * The middle chroma: notes in full up to E4 (a guitar's top string), fading out by C5. Above that are
 * mostly a bright instrument's overtones, which read as notes of their own (a fifth's third harmonic is
 * the chord's ninth, a third's is its seventh), and the top of a tune.
 */
const MIDDLE_FULL = 64;
const MIDDLE_END = 72;
const ITERATIONS = 30;

// ---------- FFT ----------

class FFT {
  readonly re: Float64Array;
  readonly im: Float64Array;
  readonly #rev: Uint32Array;
  readonly #cos: Float64Array;
  readonly #sin: Float64Array;
  constructor(readonly size: number) {
    this.re = new Float64Array(size);
    this.im = new Float64Array(size);
    this.#rev = new Uint32Array(size);
    const bits = Math.log2(size);
    for (let i = 0; i < size; i++) {
      let r = 0;
      for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b);
      this.#rev[i] = r;
    }
    this.#cos = new Float64Array(size / 2);
    this.#sin = new Float64Array(size / 2);
    for (let i = 0; i < size / 2; i++) {
      this.#cos[i] = Math.cos((-2 * Math.PI * i) / size);
      this.#sin[i] = Math.sin((-2 * Math.PI * i) / size);
    }
  }
  /** In place on re/im (im should start at zero for real input). */
  run() {
    const { re, im, size } = this;
    for (let i = 0; i < size; i++) {
      const j = this.#rev[i]!;
      if (j > i) {
        const tr = re[i]!;
        re[i] = re[j]!;
        re[j] = tr;
        const ti = im[i]!;
        im[i] = im[j]!;
        im[j] = ti;
      }
    }
    for (let len = 2; len <= size; len <<= 1) {
      const half = len >> 1;
      const step = size / len;
      for (let i = 0; i < size; i += len) {
        for (let k = 0; k < half; k++) {
          const wr = this.#cos[k * step]!;
          const wi = this.#sin[k * step]!;
          const a = i + k;
          const b = a + half;
          const xr = re[b]! * wr - im[b]! * wi;
          const xi = re[b]! * wi + im[b]! * wr;
          re[b] = re[a]! - xr;
          im[b] = im[a]! - xi;
          re[a]! += xr;
          im[a]! += xi;
        }
      }
    }
  }
}

/** A Hann-windowed magnitude spectrum of the frame centred on `centre`, scaled so a sine of amplitude A peaks near A. */
export class Spectrum {
  readonly fft: FFT;
  readonly window: Float64Array;
  readonly mag: Float64Array;
  readonly scale: number;
  constructor(readonly size: number) {
    this.fft = new FFT(size);
    this.window = new Float64Array(size);
    let sum = 0;
    for (let i = 0; i < size; i++) {
      this.window[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size);
      sum += this.window[i]!;
    }
    this.scale = 2 / sum;
    this.mag = new Float64Array(size / 2);
  }
  at(samples: Float32Array, centre: number) {
    const { re, im } = this.fft;
    const start = centre - this.size / 2;
    for (let i = 0; i < this.size; i++) {
      const s = start + i;
      re[i] = s >= 0 && s < samples.length ? samples[s]! * this.window[i]! : 0;
      im[i] = 0;
    }
    this.fft.run();
    for (let k = 0; k < this.mag.length; k++)
      this.mag[k] = Math.hypot(re[k]!, im[k]!) * this.scale;
    return this.mag;
  }
}

const midiHz = (midi: number, cents: number) =>
  440 * 2 ** ((midi - 69 + cents / 100) / 12);

// ---------- tuning ----------

/** Cents off A = 440 (−50 to 50), from where spectral peaks sit, on every 4th frame. */
export function estimateTuning(samples: Float32Array, rate: number): number {
  const spectrum = new Spectrum(8192);
  const hop = 4096;
  const binHz = rate / spectrum.size;
  let x = 0;
  let y = 0;
  for (let centre = hop; centre < samples.length; centre += hop * 2) {
    const mag = spectrum.at(samples, centre);
    let loudest = 0;
    for (let k = 4; k < mag.length; k++) loudest = Math.max(loudest, mag[k]!);
    if (loudest < 1e-4) continue;
    const top = Math.min(mag.length - 1, Math.floor(1500 / binHz));
    for (let k = Math.ceil(70 / binHz); k < top; k++) {
      const m = mag[k]!;
      if (m < loudest * 0.1 || m <= mag[k - 1]! || m < mag[k + 1]!) continue;
      const a = Math.log(mag[k - 1]! + 1e-12);
      const b = Math.log(m);
      const c = Math.log(mag[k + 1]! + 1e-12);
      const offset = (0.5 * (a - c)) / (a - 2 * b + c);
      const hz = (k + (Number.isFinite(offset) ? offset : 0)) * binHz;
      const cents = 1200 * Math.log2(hz / 440);
      const angle = (2 * Math.PI * cents) / 100;
      x += m * Math.cos(angle);
      y += m * Math.sin(angle);
    }
  }
  if (!x && !y) return 0;
  return Math.round((Math.atan2(y, x) / (2 * Math.PI)) * 100 * 10) / 10;
}

// ---------- the note dictionary ----------

/** Bins × notes: each note's partials, decaying, split between the two nearest semitone bins. */
function dictionary() {
  const w = new Float64Array(BINS * NOTES);
  for (let n = 0; n < NOTES; n++) {
    for (let p = 1; p <= PARTIALS; p++) {
      const at = n + NOTE_LOW - LOW + 12 * Math.log2(p);
      const lo = Math.floor(at);
      const frac = at - lo;
      const amp = 0.7 ** (p - 1);
      if (lo >= 0 && lo < BINS) w[lo * NOTES + n]! += amp * (1 - frac);
      if (lo + 1 >= 0 && lo + 1 < BINS) w[(lo + 1) * NOTES + n]! += amp * frac;
    }
  }
  // WᵀW for the multiplicative updates.
  const wtw = new Float64Array(NOTES * NOTES);
  for (let a = 0; a < NOTES; a++)
    for (let b = 0; b < NOTES; b++) {
      let s = 0;
      for (let k = 0; k < BINS; k++) s += w[k * NOTES + a]! * w[k * NOTES + b]!;
      wtw[a * NOTES + b] = s;
    }
  return { w, wtw };
}

/**
 * The FFT bins of each semitone bin: every FFT bin belongs to the one semitone it is nearest, so a
 * peak is never counted for two neighbours (an F2 lighting E2 too, at the bottom of the range).
 * A semitone narrower than a bin gets none.
 */
function binRanges(size: number, rate: number, cents: number) {
  const binHz = rate / size;
  const ranges: [number, number][] = [];
  for (let m = LOW; m <= HIGH; m++) {
    const lo = Math.max(1, Math.floor(midiHz(m - 0.5, cents) / binHz) + 1);
    const hi = Math.min(
      size / 2 - 2,
      Math.floor(midiHz(m + 0.5, cents) / binHz),
    );
    ranges.push([lo, hi]);
  }
  return ranges;
}

/** The largest spectral peak in each semitone bin's range (0 when there's none). */
function semitones(
  mag: Float64Array,
  ranges: [number, number][],
  out: Float64Array,
  from: number,
  to: number,
) {
  for (let i = from; i < to; i++) {
    const [lo, hi] = ranges[i]!;
    let best = 0;
    for (let k = lo; k <= hi; k++) {
      const m = mag[k]!;
      if (m > best && m >= mag[k - 1]! && m >= mag[k + 1]!) best = m;
    }
    out[i] = best;
  }
}

// ---------- the analysis ----------

const yieldToEvents = () =>
  new Promise<void>((resolve) => setTimeout(resolve, 0));

/** The beats and per-beat chroma of mono samples; see the file comment. */
export async function analyseChords(
  samples: Float32Array,
  rate: number,
  options: AnalyseOptions = {},
): Promise<ChordAnalysis> {
  const { onProgress, signal } = options;
  const offset = options.offset ?? 0;
  const seconds = samples.length / rate;
  if (seconds < MIN_SECONDS)
    throw new AnalysisError(
      "short",
      `This passage is under ${MIN_SECONDS} seconds: choose a longer one.`,
    );
  const check = () => {
    if (signal?.aborted) throw new DOMException("Cancelled", "AbortError");
  };

  // Loudness first: a recording that's nearly silent has no chords to find.
  let loud = 0;
  const block = Math.round(rate * 0.05);
  const levels: number[] = [];
  for (let i = 0; i + block <= samples.length; i += block) {
    let s = 0;
    for (let j = i; j < i + block; j++) s += samples[j]! * samples[j]!;
    levels.push(Math.sqrt(s / block));
  }
  levels.sort((a, b) => a - b);
  loud = levels[Math.floor(levels.length * 0.9)] ?? 0;
  if (loud < 0.003)
    throw new AnalysisError(
      "quiet",
      "The recording is too quiet to hear chords. Record closer to the instrument, or turn the input up.",
    );

  const tuning = estimateTuning(samples, rate);
  onProgress?.(0.1);
  check();
  await yieldToEvents();

  // Frames: chroma every HOP samples (about 46 ms), onsets every HOP / 4.
  const hop = Math.round((1024 * rate) / 22_050);
  const onsetHop = hop / 4;
  const long = new Spectrum(8192 * (rate > 30_000 ? 2 : 1));
  const short = new Spectrum(4096 * (rate > 30_000 ? 2 : 1));
  const onsetSpectrum = new Spectrum(1024 * (rate > 30_000 ? 2 : 1));
  const longRanges = binRanges(long.size, rate, tuning);
  const shortRanges = binRanges(short.size, rate, tuning);
  const { w, wtw } = dictionary();

  const frameCount = Math.ceil(samples.length / hop);
  const treble = new Float32Array(frameCount * 12);
  const bass = new Float32Array(frameCount * 12);
  const mid = new Float32Array(frameCount * 12);
  const level = new Float32Array(frameCount);
  const onsetCount = Math.ceil(samples.length / onsetHop);
  const onset = new Float32Array(onsetCount);

  const spec = new Float64Array(BINS);
  const wty = new Float64Array(NOTES);
  const h = new Float64Array(NOTES);
  const wh = new Float64Array(NOTES);
  const onsetBins = Math.min(
    onsetSpectrum.size / 2,
    Math.round((6000 * onsetSpectrum.size) / rate),
  );
  const previous = new Float64Array(onsetBins);

  const blockFrames = 200;
  for (let start = 0; start < frameCount; start += blockFrames) {
    const end = Math.min(frameCount, start + blockFrames);
    for (let f = start; f < end; f++) {
      const centre = f * hop;
      // The semitone spectrum: bass from the long window, the rest from the short one.
      semitones(long.at(samples, centre), longRanges, spec, 0, SPLIT - LOW);
      semitones(
        short.at(samples, centre),
        shortRanges,
        spec,
        SPLIT - LOW,
        BINS,
      );
      let total = 0;
      for (let i = 0; i < BINS; i++) total += spec[i]!;
      level[f] = total;
      if (total < 1e-5) continue;
      // Note activations: h ← h · Wᵀy / WᵀWh.
      for (let n = 0; n < NOTES; n++) {
        let s = 0;
        for (let k = 0; k < BINS; k++) s += w[k * NOTES + n]! * spec[k]!;
        wty[n] = s;
        h[n] = spec[n + NOTE_LOW - LOW] ?? 0;
        h[n] = h[n]! + 1e-6;
      }
      for (let it = 0; it < ITERATIONS; it++) {
        for (let a = 0; a < NOTES; a++) {
          let s = 0;
          const row = a * NOTES;
          for (let b = 0; b < NOTES; b++) s += wtw[row + b]! * h[b]!;
          wh[a] = s;
        }
        for (let n = 0; n < NOTES; n++)
          h[n] = (h[n]! * wty[n]!) / (wh[n]! + 1e-9);
      }
      for (let n = 0; n < NOTES; n++) {
        const midi = n + NOTE_LOW;
        const a = h[n]!;
        if (!a) continue;
        // Treble: everything from E2 up, fading below; bass: the low notes, fading out by C4; the
        // middle: where a chord's own notes are played, E2 to E4, fading out by C5.
        const t = midi < 40 ? 0.3 : midi > 84 ? 0.5 : 1;
        const b = midi <= 47 ? 1 : midi >= 60 ? 0 : (60 - midi) / 13;
        const m =
          midi < 40
            ? 0.3
            : midi <= MIDDLE_FULL
              ? 1
              : midi >= MIDDLE_END
                ? 0
                : (MIDDLE_END - midi) / (MIDDLE_END - MIDDLE_FULL);
        treble[f * 12 + (midi % 12)]! += a * t;
        if (b) bass[f * 12 + (midi % 12)]! += a * b;
        if (m) mid[f * 12 + (midi % 12)]! += a * m;
      }
    }
    // Onsets for the same stretch: log-magnitude spectral flux.
    const onsetEnd = Math.min(onsetCount, Math.ceil((end * hop) / onsetHop));
    for (let o = Math.floor((start * hop) / onsetHop); o < onsetEnd; o++) {
      const mag = onsetSpectrum.at(samples, Math.round(o * onsetHop));
      let flux = 0;
      for (let k = 1; k < onsetBins; k++) {
        const v = Math.log1p(1000 * mag[k]!);
        const d = v - previous[k]!;
        if (d > 0) flux += d;
        previous[k] = v;
      }
      onset[o] = flux;
    }
    onProgress?.(0.1 + (0.8 * end) / frameCount);
    check();
    await yieldToEvents();
  }

  const frameSeconds = hop / rate;
  const onsetRate = rate / onsetHop;
  const tracked = track(onset, onsetRate);
  const beatTimes = tracked.beats.map((b) => b / onsetRate);
  // The tempo: a straight line through the beats (each beat is placed only to the nearest onset frame,
  // about 12 ms, so a single gap's median rounds 150 BPM to 152), unless the gaps vary a lot (a tempo
  // change), where the median gap is the fairer figure.
  const gaps = beatTimes.slice(1).map((t, i) => t - beatTimes[i]!);
  const middle = gaps.length ? median(gaps) : 0;
  let tempo = middle ? 60 / middle : 0;
  if (beatTimes.length > 8) {
    const n = beatTimes.length;
    const meanI = (n - 1) / 2;
    const meanT = beatTimes.reduce((a, b) => a + b, 0) / n;
    let num = 0;
    let den = 0;
    beatTimes.forEach((t, i) => {
      num += (i - meanI) * (t - meanT);
      den += (i - meanI) ** 2;
    });
    const slope = num / den;
    if (slope > 0 && Math.abs(slope - middle) / middle < 0.04) tempo = 60 / slope;
  }
  // Where the beats found and the whole recording's pulse differ a little (under 2 %), a beat slipped:
  // one placed on an off-beat strum half way through reads 120 as 121. The pulse is the surer of the two.
  const steady = tracked.period ? (60 * onsetRate) / tracked.period : 0;
  const apart = tempo && steady ? Math.abs(steady - tempo) / tempo : 0;
  if (apart > 0.004 && apart < 0.02) tempo = steady;
  onProgress?.(0.95);

  // Beat by beat: the mean of the frames whose centres fall in the beat (skipping the strum's first
  // moments, where the window still holds the chord before).
  const sortedLevel = [...level].sort((a, b) => a - b);
  const levelTop = sortedLevel[Math.floor(sortedLevel.length * 0.95)] || 1;
  const out: ChordAnalysis = {
    seconds: round(seconds, 3),
    offset: round(offset, 3),
    tuning,
    tempo: round(tempo, 1),
    beats: [],
    chroma: [],
    bass: [],
    middle: [],
    energy: [],
  };
  const period = tempo ? 60 / tempo : 0.5;
  for (let i = 0; i < beatTimes.length; i++) {
    const from = beatTimes[i]!;
    const to = beatTimes[i + 1] ?? Math.min(seconds, from + period);
    if (to <= from) continue;
    const t = new Float64Array(12);
    const b = new Float64Array(12);
    const m = new Float64Array(12);
    let e = 0;
    let count = 0;
    const skip = Math.min(0.06, (to - from) / 3);
    for (
      let f = Math.ceil((from + skip) / frameSeconds);
      f * frameSeconds < to && f < frameCount;
      f++
    ) {
      for (let c = 0; c < 12; c++) {
        t[c]! += treble[f * 12 + c]!;
        b[c]! += bass[f * 12 + c]!;
        m[c]! += mid[f * 12 + c]!;
      }
      e += level[f]!;
      count++;
    }
    out.beats.push(round(from + offset, 3));
    out.chroma.push(normalise(t));
    out.bass.push(normalise(b));
    out.middle!.push(normalise(m));
    out.energy.push(round(count ? Math.min(1, e / count / levelTop) : 0, 3));
  }
  if (beatTimes.length)
    out.end = round(Math.min(seconds, beatTimes.at(-1)! + period) + offset, 3);
  onProgress?.(1);
  return out;
}

function normalise(v: Float64Array): number[] {
  let max = 0;
  for (const x of v) max = Math.max(max, x);
  return Array.from(v, (x) => (max ? round(x / max, 3) : 0));
}

const round = (v: number, digits: number) => {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
};

function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

// ---------- tempo and beats ----------

/**
 * Beat positions (in onset frames): the tempo from the onset envelope's autocorrelation, weighted
 * towards 120 BPM and then settled to a fraction of a frame by how well it holds over two bars, then
 * Ellis's dynamic programming for beats that sit on onsets at about that spacing.
 */
export function trackBeats(onset: Float32Array, onsetRate: number): number[] {
  return track(onset, onsetRate).beats;
}

/** The beats, and the beat's length in onset frames (0 when none was found). */
export function track(
  onset: Float32Array,
  onsetRate: number,
): { beats: number[]; period: number } {
  const none = { beats: [], period: 0 };
  const n = onset.length;
  if (n < onsetRate * 2) return none;
  // Remove the slow trend (a moving mean of about 0.4 s) and normalise.
  const span = Math.round(onsetRate * 0.2);
  const env = new Float64Array(n);
  let sum = 0;
  const prefix = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) prefix[i + 1] = prefix[i]! + onset[i]!;
  for (let i = 0; i < n; i++) {
    const lo = Math.max(0, i - span);
    const hi = Math.min(n, i + span + 1);
    env[i] = Math.max(0, onset[i]! - (prefix[hi]! - prefix[lo]!) / (hi - lo));
    sum += env[i]! * env[i]!;
  }
  const std = Math.sqrt(sum / n) || 1;
  for (let i = 0; i < n; i++) env[i]! /= std;

  // Tempo: autocorrelation weighted by a log-normal prior around 100 BPM, with its double and half helping.
  const minLag = Math.floor((60 / 220) * onsetRate);
  const maxLag = Math.ceil((60 / 40) * onsetRate);
  const ac = new Float64Array(maxLag * 2 + 2);
  for (let lag = minLag >> 1; lag <= Math.min(maxLag * 2, n - 1); lag++) {
    let s = 0;
    for (let i = lag; i < n; i++) s += env[i]! * env[i - lag]!;
    ac[lag] = s / (n - lag);
  }
  let bestLag = 0;
  let best = -Infinity;
  for (let lag = minLag; lag <= maxLag; lag++) {
    const bpm = (60 * onsetRate) / lag;
    const prior = Math.exp(-0.5 * (Math.log2(bpm / 120) / 0.7) ** 2);
    const score =
      prior *
      (ac[lag]! +
        0.5 * (ac[lag * 2] ?? 0) +
        0.25 * (ac[Math.round(lag / 2)] ?? 0));
    if (score > best) {
      best = score;
      bestLag = lag;
    }
  }
  if (!bestLag) return none;
  // That lag is a whole number of onset frames (12 ms), and one beat's evidence is a broad hump: a
  // syncopated guitar at 120 BPM scores as well at 126. Two, three, four, six and eight beats on, a wrong
  // period has drifted off the onsets and the right one hasn't: the best period within 6 % by all of them.
  const multiple = new Map<number, number>();
  const at = (lag: number) => {
    const whole = Math.floor(lag);
    if (whole + 1 >= n / 2) return 0;
    const of = (k: number) => {
      let value = multiple.get(k);
      if (value === undefined) {
        let s = 0;
        for (let i = k; i < n; i++) s += env[i]! * env[i - k]!;
        value = s / (n - k);
        multiple.set(k, value);
      }
      return value;
    };
    const part = lag - whole;
    return of(whole) * (1 - part) + of(whole + 1) * part;
  };
  const held = (p: number) =>
    at(p) + at(2 * p) + at(3 * p) + at(4 * p) + at(6 * p) + at(8 * p);
  const step = 0.05;
  let period = bestLag;
  let fit = -Infinity;
  for (let p = bestLag * 0.94; p <= bestLag * 1.06; p += step) {
    const score = held(p);
    if (score > fit) {
      fit = score;
      period = p;
    }
  }
  // Between two steps: the top of the curve through the best one and its neighbours.
  const before = held(period - step);
  const after = held(period + step);
  const bend = before - 2 * fit + after;
  if (bend < 0)
    period += Math.max(-1, Math.min(1, (0.5 * (before - after)) / bend)) * step;

  // Ellis 2007: each frame's best score is its onset strength plus the best earlier beat about a period before.
  const tightness = 400;
  const cumulative = new Float64Array(n);
  const back = new Int32Array(n).fill(-1);
  const lo = Math.round(period / 2);
  const hi = Math.round(period * 2);
  for (let i = 0; i < n; i++) {
    let top = -Infinity;
    let from = -1;
    for (let p = lo; p <= hi; p++) {
      const j = i - p;
      if (j < 0) break;
      const penalty = tightness * Math.log(p / period) ** 2;
      const score = cumulative[j]! - penalty;
      if (score > top) {
        top = score;
        from = j;
      }
    }
    cumulative[i] = env[i]! + (from >= 0 ? Math.max(0, top) : 0);
    back[i] = from >= 0 && top > 0 ? from : -1;
  }
  // The best end within the last period, then back.
  let end = n - 1;
  for (let i = Math.max(0, Math.round(n - period)); i < n; i++)
    if (cumulative[i]! > cumulative[end]!) end = i;
  const beats: number[] = [];
  for (let i = end; i >= 0; i = back[i]!) {
    beats.push(i);
    if (back[i]! < 0) break;
  }
  beats.reverse();
  // Fill the stretches before the first and after the last beat found (quiet starts and endings).
  while (beats.length && beats[0]! - period >= 0)
    beats.unshift(beats[0]! - period);
  while (beats.length && beats.at(-1)! + period < n)
    beats.push(beats.at(-1)! + period);
  return { beats: beats.map((beat) => Math.round(beat)), period };
}
