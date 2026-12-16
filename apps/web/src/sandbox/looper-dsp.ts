/**
 * The Looper's clean-up of a take, after it is recorded (Bryan, 10 December, rounds 2 and 3):
 *
 * - `gateSilence`: "every take should clip silence on either side". The quiet before the first note and
 *   after the last is set to true silence (with a short fade), judged against the take's own noise
 *   floor. The take keeps its length and its place in the loop, so a loop in bars keeps its beat.
 * - The loop's bleed: on a phone's speaker the loop comes back into the microphone, so every overdub
 *   adds a faint copy of it. Unlike a phone call's echo canceller (WebRTC's AEC3, speexdsp's MDF), the
 *   Looper knows exactly what it played, and has the whole take before it decides anything. Three
 *   stages, each left out when it isn't sure:
 *   1. `findDelay`: where the loop's sound really lands in the take. Phones don't report their speaker's
 *      delay (WebKit has no outputLatency), so the calibrated alignment can be tens of milliseconds out;
 *      a whitened cross-correlation finds the direct sound within −30 … +250 ms.
 *   2. `cancelBleed`: the speaker → room → microphone path, fitted to the whole take at once (least
 *      squares: the loop's autocorrelation, its correlation with the take, a Toeplitz solve), then its
 *      echo subtracted. The musician's playing doesn't follow the loop sample by sample, so over a whole
 *      pass it averages out of the fit, which a filter adapting as it goes can't manage (the earlier
 *      NLMS experiment made an overdub 7 dB worse while the musician played). The path's length (30,
 *      80 or 160 ms of the room) is chosen on the half of the take each fit didn't see, as is whether to
 *      subtract at all.
 *   3. `suppressResidual`: what a linear path can't model — the room's longer tail, and a small speaker's
 *      distortion when it is driven loud — taken down per frequency band (a short-time spectrum), by
 *      how much of the loop's sound each band still carries, learned from the take itself. Where the
 *      playing is much louder than that, the band is left alone, so the instrument isn't hollowed out.
 */

// ---------- a radix-2 FFT (in place, on separate real and imaginary arrays) ----------

function fft(re: Float64Array, im: Float64Array, inverse = false) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      let t = re[i]!;
      re[i] = re[j]!;
      re[j] = t;
      t = im[i]!;
      im[i] = im[j]!;
      im[j] = t;
    }
  }
  for (let size = 2; size <= n; size <<= 1) {
    const angle = ((inverse ? 2 : -2) * Math.PI) / size;
    const wr = Math.cos(angle);
    const wi = Math.sin(angle);
    const half = size >> 1;
    for (let start = 0; start < n; start += size) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < half; k++) {
        const a = start + k;
        const b = a + half;
        const tr = re[b]! * cr - im[b]! * ci;
        const ti = re[b]! * ci + im[b]! * cr;
        re[b] = re[a]! - tr;
        im[b] = im[a]! - ti;
        re[a] = re[a]! + tr;
        im[a] = im[a]! + ti;
        const next = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = next;
      }
    }
  }
  if (inverse)
    for (let i = 0; i < n; i++) {
      re[i] = re[i]! / n;
      im[i] = im[i]! / n;
    }
}

const pow2 = (n: number) => 2 ** Math.ceil(Math.log2(Math.max(2, n)));

interface Spectrum {
  re: Float64Array;
  im: Float64Array;
}

/** The spectrum of `values`, zero-padded to `size`. */
function spectrum(values: ArrayLike<number>, size: number): Spectrum {
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  for (let i = 0; i < values.length && i < size; i++) re[i] = values[i]!;
  fft(re, im);
  return { re, im };
}

/**
 * c[k] = Σ_i a[i]·b[i + k] for k = 0 … count − 1, from a's spectrum (a.length + count and b.length at
 * most the spectrum's size).
 */
function correlateWith(a: Spectrum, b: ArrayLike<number>, count: number) {
  const { re, im } = spectrum(b, a.re.length);
  for (let i = 0; i < re.length; i++) {
    // conj(A)·B
    const r = a.re[i]! * re[i]! + a.im[i]! * im[i]!;
    const m = a.re[i]! * im[i]! - a.im[i]! * re[i]!;
    re[i] = r;
    im[i] = m;
  }
  fft(re, im, true);
  return re.subarray(0, count);
}

/** Linear convolution of a (by its spectrum) and b: the first `count` samples (a + b − 1 at most the size). */
function convolveWith(a: Spectrum, b: ArrayLike<number>, count: number) {
  const { re, im } = spectrum(b, a.re.length);
  for (let i = 0; i < re.length; i++) {
    const r = a.re[i]! * re[i]! - a.im[i]! * im[i]!;
    const m = a.re[i]! * im[i]! + a.im[i]! * re[i]!;
    re[i] = r;
    im[i] = m;
  }
  fft(re, im, true);
  return re.subarray(0, count);
}

/**
 * Solve the symmetric Toeplitz system T·x = y, T[i][j] = t[|i − j|] (Levinson recursion, O(n²)).
 * Null if it breaks down (a singular system). With `orders`, also returns the solution of each of
 * those leading sizes (the recursion passes through them on its way).
 */
export function solveToeplitz(
  t: ArrayLike<number>,
  y: ArrayLike<number>,
  orders: readonly number[] = [],
): (Float64Array & { orders?: Map<number, Float64Array> }) | null {
  const n = y.length;
  const x: Float64Array & { orders?: Map<number, Float64Array> } =
    new Float64Array(n);
  const kept = new Map<number, Float64Array>();
  // The forward and backward vectors (the backward is the forward reversed, as T is symmetric).
  let f = new Float64Array(n);
  let next = new Float64Array(n);
  if (!(t[0]! > 0)) return null;
  f[0] = 1 / t[0]!;
  x[0] = y[0]! / t[0]!;
  if (orders.includes(1)) kept.set(1, x.slice(0, 1));
  for (let k = 1; k < n; k++) {
    // The error of the forward vector extended by a zero.
    let ef = 0;
    for (let i = 0; i < k; i++) ef += t[k - i]! * f[i]!;
    const denom = 1 - ef * ef;
    if (!Number.isFinite(denom) || Math.abs(denom) < 1e-12) return null;
    // f' = (f, 0)·a − (0, b)·c, with b[i] = f[k − 1 − i]; then b' is f' reversed.
    for (let i = 0; i <= k; i++) {
      const fi = i < k ? f[i]! : 0;
      const bi = i > 0 ? f[k - i]! : 0;
      next[i] = (fi - ef * bi) / denom;
    }
    [f, next] = [next, f];
    let ex = 0;
    for (let i = 0; i < k; i++) ex += t[k - i]! * x[i]!;
    const step = y[k]! - ex;
    // b'[i] = f'[k − i].
    for (let i = 0; i <= k; i++) x[i] = x[i]! + step * f[k - i]!;
    if (orders.includes(k + 1)) kept.set(k + 1, x.slice(0, k + 1));
  }
  for (const value of x) if (!Number.isFinite(value)) return null;
  for (const solution of kept.values())
    for (const value of solution) if (!Number.isFinite(value)) return null;
  if (orders.length) x.orders = kept;
  return x;
}

// ---------- the speaker's soft clipper (the output stage's curve, so the reference matches it) ----------

const CLIP_KNEE = 0.8;
const CLIP_CEILING = 0.995;
/** The soft clipper's curve (the same as lab.sound's, packages/sdk/src/sound.ts): unchanged up to the knee. */
export function softClip(x: number): number {
  const size = Math.abs(x);
  if (size <= CLIP_KNEE) return x;
  const room = CLIP_CEILING - CLIP_KNEE;
  return (
    Math.sign(x) * (CLIP_KNEE + room * Math.tanh((size - CLIP_KNEE) / room))
  );
}

/**
 * What the speaker was sent for a loop mix played at `drive` (the loop's volume, times the louder
 * loop while overdubbing): through the output's soft clipper, scaled back by `drive` so it stays the
 * mix's size. A loop played twice as loud clips; the bleed in the take is the clipped sound.
 */
export function speakerFeed(mix: Float32Array, drive: number): Float32Array {
  if (!(drive > 0)) return mix;
  const out = new Float32Array(mix.length);
  for (let i = 0; i < mix.length; i++)
    out[i] = softClip(mix[i]! * drive) / drive;
  return out;
}

// ---------- 1. where the loop's sound lands in the take ----------

export interface DelayOptions {
  /** Delays searched (seconds), from `earliest` (negative: before the calibrated alignment) to `latest`. */
  earliest?: number;
  latest?: number;
}

export const DELAY_DEFAULTS = { earliest: -0.03, latest: 0.25 } as const;

/** A linear predictor's error filter for `x` (circular), order `order`: [1, −a1, …]; null if none. */
function whitener(x: Float64Array, order: number): Float64Array | null {
  const n = x.length;
  const r = new Float64Array(order + 1);
  for (let k = 0; k <= order; k++) {
    let sum = 0;
    for (let i = 0; i < n; i++) sum += x[i]! * x[(i + k) % n]!;
    r[k] = sum;
  }
  if (!(r[0]! > 0)) return null;
  const t = r.slice(0, order);
  t[0] = t[0]! * 1.001;
  const a = solveToeplitz(t, r.subarray(1));
  if (!a) return null;
  const filter = new Float64Array(order + 1);
  filter[0] = 1;
  for (let j = 0; j < order; j++) filter[j + 1] = -a[j]!;
  return filter;
}

/** `filter` applied to `x` circularly. */
function applyCircular(x: Float64Array, filter: Float64Array) {
  const n = x.length;
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let j = 0; j < filter.length; j++)
      sum += filter[j]! * x[(i - j + n) % n]!;
    out[i] = sum;
  }
  return out;
}

/**
 * Where the loop's direct sound lands in the take, in samples after the calibrated alignment (loop
 * position i heard at take[i]), from a cross-correlation of the two after whitening both with the
 * loop's own predictor (so its notes' pitches don't smear the peak). The earliest peak at least half
 * as tall as the tallest: the direct sound comes before the room's reflections, and a loop that
 * repeats itself within the window gives later peaks as tall. `sure` when it stands clear of the rest.
 */
export function findDelay(
  take: Float32Array,
  reference: Float32Array,
  rate: number,
  options: DelayOptions = {},
): { delay: number; sure: boolean } {
  const none = { delay: 0, sure: false };
  try {
    const o = { ...DELAY_DEFAULTS, ...options };
    const n = take.length;
    if (n !== reference.length || n < rate * 0.25) return none;
    const earliest = Math.round(o.earliest * rate);
    const count = Math.min(
      Math.round((o.latest - o.earliest) * rate) + 1,
      Math.floor(n / 2),
    );
    const x = Float64Array.from(reference);
    const filter = whitener(x, 24);
    if (!filter) return none;
    const xw = applyCircular(x, filter);
    const yw = applyCircular(Float64Array.from(take), filter);
    // c[j] = Σ xw[i]·yw[(i + earliest + j) mod n].
    const ext = new Float64Array(n + count);
    for (let m = 0; m < ext.length; m++)
      ext[m] = yw[(((m + earliest) % n) + n) % n]!;
    const c = correlateWith(spectrum(xw, pow2(n + count + 1)), ext, count);
    let tallest = 0;
    for (let j = 0; j < count; j++) tallest = Math.max(tallest, Math.abs(c[j]!));
    if (!(tallest > 0)) return none;
    let at = 0;
    for (let j = 0; j < count; j++)
      if (Math.abs(c[j]!) >= tallest * 0.5) {
        at = j;
        break;
      }
    // Sure: the peak stands well over the correlation's typical size (its median, away from the peak).
    const rest: number[] = [];
    const guard = Math.round(0.002 * rate);
    for (let j = 0; j < count; j++)
      if (Math.abs(j - at) > guard) rest.push(Math.abs(c[j]!));
    rest.sort((p, q) => p - q);
    const typical = rest[Math.floor(rest.length / 2)] ?? tallest;
    return {
      delay: earliest + at,
      sure: Math.abs(c[at]!) > typical * 8,
    };
  } catch {
    return none;
  }
}

// ---------- 2. the room's path, fitted and subtracted ----------

export interface BleedOptions {
  /** Where the direct sound lands, samples after the calibrated alignment (findDelay). */
  delay?: number;
  /** Taps kept before the direct sound (seconds). */
  before?: number;
  /** The room's lengths tried after the direct sound (seconds): the one that does best on the unseen half is used. */
  tails?: readonly number[];
  /** Takes longer than this (seconds) are left as they are (the fit's cost grows with the length). */
  maxSeconds?: number;
  /**
   * On the half of the take the fit didn't see, the share of the echo it predicts that subtracting
   * it must really take out (1: all of it; at or under 0 it is following the playing, not the room).
   */
  minFit?: number;
  /**
   * Bleed quieter than this, relative to the take (dB), isn't subtracted: it is masked by the playing,
   * and there the fit is least sure (measured: with the playing 14 dB over the bleed, an 8 s take came
   * out 1.6 dB worse). The residual stage still takes what it can.
   */
  minEchoDb?: number;
}

export const BLEED_DEFAULTS = {
  delay: 0,
  before: 0.002,
  tails: [0.03, 0.08, 0.16],
  maxSeconds: 24,
  minFit: 0.5,
  minEchoDb: -10,
} as const;

export interface BleedResult {
  /** The take with the loop's echo taken out. */
  data: Float32Array;
  /** The echo that was subtracted. */
  echo: Float32Array;
  /** How loud the bleed taken out was, relative to the take (dB). */
  echoDb: number;
  /** The check, on the half of the take each fit didn't see: the least share of the predicted echo really taken out. */
  fit: number;
  /** The room's length used (seconds after the direct sound). */
  tail: number;
}

/**
 * Fit the echo of `reference` (what the loop played, one pass, lined up with the take by the round
 * trip) in `take` (the microphone, one pass long: loop position i was playing when take[i] was heard,
 * give or take `delay`), and return the take without it. Null when it isn't confident: nothing to
 * cancel, too long, or no fit that holds up on the half of the take it didn't see (the musician's own
 * playing would be cut). Never throws.
 */
export function cancelBleed(
  take: Float32Array,
  reference: Float32Array,
  rate: number,
  options: BleedOptions = {},
): BleedResult | null {
  try {
    const o = { ...BLEED_DEFAULTS, ...options };
    const n = take.length;
    if (n !== reference.length || n < rate * 0.25 || n > o.maxSeconds * rate)
      return null;
    const lead = Math.max(0, Math.round(o.before * rate));
    // Tap j is the path at delay offset + j.
    const offset = Math.round(o.delay) - lead;
    const lengths = [
      ...new Set(
        o.tails
          .map((tail) => lead + Math.max(1, Math.round(tail * rate)))
          .filter((taps) => taps * 8 <= n),
      ),
    ].sort((a, b) => a - b);
    if (!lengths.length) return null;
    const taps = lengths[lengths.length - 1]!;
    const x = Float64Array.from(reference);
    const y = Float64Array.from(take);
    let xPower = 0;
    let yPower = 0;
    for (let i = 0; i < n; i++) {
      xPower += x[i]! * x[i]!;
      yPower += y[i]! * y[i]!;
    }
    if (xPower < 1e-9 * n || yPower < 1e-12 * n) return null;

    const size = pow2(n + 2 * taps + 2);
    const X = spectrum(x, size);
    // The loop, wrapped round: it repeats, so the echo of its end lands on the take's start.
    const wrapped = new Float64Array(n + taps);
    for (let m = 0; m < n + taps; m++) wrapped[m] = x[m % n]!;
    // Its autocorrelation at 0 … taps − 1 (circular).
    const auto = Float64Array.from(correlateWith(X, wrapped, taps));
    // xw[m] = x[(m − taps + 1 − offset) mod n], so (xw ∗ h)[i + taps − 1] = e[i].
    const xw = new Float64Array(n + taps - 1);
    for (let m = 0; m < xw.length; m++)
      xw[m] = x[(((m - taps + 1 - offset) % n) + n) % n]!;
    const XW = spectrum(xw, size);

    /** The fit from the samples `mask` keeps (all when null), for every length. */
    const fit = (mask: ((i: number) => boolean) | null) => {
      const kept = mask ? y.map((v, i) => (mask(i) ? v : 0)) : y;
      // yext[m] = kept[(m + offset) mod n]: cross[j] = Σ x[i]·kept[(i + offset + j) mod n].
      const yext = new Float64Array(n + taps);
      for (let m = 0; m < n + taps; m++)
        yext[m] = kept[(((m + offset) % n) + n) % n]!;
      const cross = correlateWith(X, yext, taps);
      // A half sees its own part of the loop: the loop samples whose echo lands in it.
      const t = mask
        ? Float64Array.from(
            correlateWith(
              spectrum(
                x.map((v, i) =>
                  mask((((i + offset + (taps >> 1)) % n) + n) % n) ? v : 0,
                ),
                size,
              ),
              wrapped,
              taps,
            ),
          )
        : auto.slice();
      t[0] = t[0]! * 1.01 + 1e-9; // a touch of ridge: never singular, and calmer on a tonal loop
      const h = solveToeplitz(t, cross, lengths);
      return h?.orders ?? null;
    };

    /** The echo the weights predict: e[i] = Σ_j h[j]·x[(i − offset − j) mod n]. */
    const echoOf = (h: Float64Array) =>
      convolveWith(XW, h, n + taps - 1).subarray(taps - 1, taps - 1 + n);

    const powerOf = (values: ArrayLike<number>, from: number, to: number) => {
      let sum = 0;
      for (let i = from; i < to; i++) sum += values[i]! * values[i]!;
      return sum;
    };

    // The check: fit on one half, measure on the other (both ways round), as a musician's notes that
    // happen to match the loop for a while don't line up again in the other half; the room does.
    // Each length is scored by what's left of the unseen halves: a longer room that only follows the
    // playing leaves more.
    const half = Math.floor(n / 2);
    const scores = new Map<number, { left: number; checked: number }>();
    for (const firstHalf of [true, false]) {
      const solutions = fit((i) => i < half === firstHalf);
      if (!solutions) return null;
      const from = firstHalf ? half : 0;
      const to = firstHalf ? n : half;
      const seen = powerOf(y, from, to);
      for (const length of lengths) {
        const h = solutions.get(length);
        if (!h) return null;
        const echo = echoOf(h);
        let left = 0;
        for (let i = from; i < to; i++) {
          const r = y[i]! - echo[i]!;
          left += r * r;
        }
        const predicted = powerOf(echo, from, to);
        const score = scores.get(length) ?? { left: 0, checked: Infinity };
        score.left += left;
        // Subtracting a right prediction e takes Σe² out of the take; a wrong one takes out less, or adds.
        score.checked = Math.min(
          score.checked,
          predicted > 0 ? (seen - left) / predicted : -Infinity,
        );
        scores.set(length, score);
      }
    }
    let best = -1;
    for (const length of lengths) {
      const score = scores.get(length)!;
      if (!(score.checked >= o.minFit)) continue;
      if (best < 0 || score.left < scores.get(best)!.left) best = length;
    }
    if (best < 0) return null;

    const solutions = fit(null);
    const h = solutions?.get(best);
    const shortest = solutions?.get(lengths[0]!);
    if (!h || !shortest) return null;
    // How loud the bleed is, judged by the shortest path: a longer one also fits some of the playing
    // (more so when the playing repeats with the loop), which would pass for louder bleed.
    const level =
      10 *
      Math.log10(Math.max(1e-30, powerOf(echoOf(shortest), 0, n)) / yPower);
    if (!(level >= o.minEchoDb)) return null;
    const echo = echoOf(h);
    const data = new Float32Array(n);
    let left = 0;
    for (let i = 0; i < n; i++) {
      const r = y[i]! - echo[i]!;
      data[i] = r;
      left += r * r;
    }
    const echoPower = powerOf(echo, 0, n);
    const echoDb = 10 * Math.log10(Math.max(1e-30, echoPower) / yPower);
    if (!(left < yPower)) return null;
    return {
      data,
      echo: Float32Array.from(echo),
      echoDb,
      fit: scores.get(best)!.checked,
      tail: (best - lead) / rate,
    };
  } catch {
    return null;
  }
}

// ---------- 3. what's left of it, taken down band by band ----------

export interface ResidualOptions {
  /** How long the room rings (seconds to fall 60 dB): the loop's sound is expected this long after it. */
  ring?: number;
  /** How loud the room's ring is expected, against the direct sound, once a note has sounded a while. */
  tail?: number;
  /** Over-subtraction: the expected leftover echo is taken as this many times what was learned. */
  over?: number;
  /** The most a band is turned down (a gain, 0–1). */
  floor?: number;
  /** The gain rule's power (1: a Wiener gain; under 1 gentler where the playing stands over the loop). */
  soft?: number;
  /** How much each frame's estimate leans on the last (0–1): calmer, with no "musical noise". */
  smooth?: number;
  /** Bands each side a band's leak is smoothed over (a median), so a note held in a few bands can't pass for the room. */
  spread?: number;
  /** The share of the loop's loud frames in a band assumed free of playing (the leak is learned from those). */
  quantile?: number;
}

export const RESIDUAL_DEFAULTS = {
  ring: 0.3,
  tail: 0.5,
  over: 1.5,
  floor: 0.05,
  soft: 1,
  smooth: 0.8,
  spread: 6,
  quantile: 0.1,
} as const;

export interface Gains {
  /** One gain per frame and bin, frame-major. */
  values: Float32Array;
  frame: number;
  hop: number;
  frames: number;
  bins: number;
}

export interface ResidualResult {
  data: Float32Array;
  gains: Gains;
  /** How much was taken out of the take (dB of its power). */
  removedDb: number;
}

function sqrtHann(size: number) {
  const w = new Float64Array(size);
  for (let i = 0; i < size; i++)
    w[i] = Math.sqrt(0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
  return w;
}

/**
 * A circular short-time spectrum of `data` (the take is one pass of a loop): `each` sees every frame's
 * spectrum (and may change it in place, for `resynthesise`). Frames start every `hop` samples.
 */
function shortTime(
  data: ArrayLike<number>,
  frame: number,
  hop: number,
  each: (m: number, re: Float64Array, im: Float64Array) => void,
  resynthesise = false,
): Float32Array | null {
  const n = data.length;
  const w = sqrtHann(frame);
  const frames = Math.ceil(n / hop);
  const out = resynthesise ? new Float64Array(n) : null;
  const norm = resynthesise ? new Float64Array(n) : null;
  const re = new Float64Array(frame);
  const im = new Float64Array(frame);
  for (let m = 0; m < frames; m++) {
    const start = m * hop;
    for (let t = 0; t < frame; t++) {
      re[t] = data[(start + t) % n]! * w[t]!;
      im[t] = 0;
    }
    fft(re, im);
    each(m, re, im);
    if (out && norm) {
      fft(re, im, true);
      for (let t = 0; t < frame; t++) {
        const i = (start + t) % n;
        out[i] = out[i]! + re[t]! * w[t]!;
        norm[i] = norm[i]! + w[t]! * w[t]!;
      }
    }
  }
  if (!out || !norm) return null;
  const result = new Float32Array(n);
  for (let i = 0; i < n; i++)
    result[i] = norm[i]! > 1e-9 ? out[i]! / norm[i]! : 0;
  return result;
}

/** The frame and hop for a rate: about 21 ms frames, a quarter of that apart. */
function framing(rate: number) {
  const frame = pow2(Math.round(rate * 0.02));
  return { frame, hop: frame / 4 };
}

/**
 * Turn the loop's leftover sound down in `take` (after `cancelBleed`, or the raw take when that wasn't
 * sure), band by band. The loop's expected sound in each frame and band comes from `reference` at
 * `delay`, held as the room rings; how much of it each band still carries is learned from the frames
 * where the loop is loud and the take is quietest (there the musician isn't playing in that band),
 * then smoothed across bands so a held note can't pass for the room. Each band's gain follows how far
 * the take stands over that expected leftover (a Wiener gain, its estimate smoothed frame to frame),
 * never below `floor`. Null when there's nothing to take down. Never throws.
 */
export function suppressResidual(
  take: Float32Array,
  reference: Float32Array,
  rate: number,
  delay: number,
  options: ResidualOptions = {},
): ResidualResult | null {
  try {
    const o = { ...RESIDUAL_DEFAULTS, ...options };
    const n = take.length;
    if (n !== reference.length || n < rate * 0.25) return null;
    const { frame, hop } = framing(rate);
    const bins = frame / 2 + 1;
    const frames = Math.ceil(n / hop);
    // The loop as heard: shifted by the delay.
    const shift = Math.round(delay);
    const heard = new Float32Array(n);
    for (let i = 0; i < n; i++) heard[i] = reference[(((i - shift) % n) + n) % n]!;
    const loopPower = new Float32Array(frames * bins);
    shortTime(heard, frame, hop, (m, re, im) => {
      for (let k = 0; k < bins; k++)
        loopPower[m * bins + k] = re[k]! * re[k]! + im[k]! * im[k]!;
    });
    const takePower = new Float32Array(frames * bins);
    shortTime(take, frame, hop, (m, re, im) => {
      for (let k = 0; k < bins; k++)
        takePower[m * bins + k] = re[k]! * re[k]! + im[k]! * im[k]!;
    });
    // The expected sound: each band and its neighbours (a distorted speaker spreads), plus the room's
    // ring after it (a decaying sum, its steady level `tail` of the direct sound's), round the loop
    // twice so its start hears its end.
    const decay = 10 ** ((-6 * hop) / (rate * o.ring));
    const expected = new Float32Array(frames * bins);
    const ringing = new Float64Array(bins);
    for (let pass = 0; pass < 2; pass++)
      for (let m = 0; m < frames; m++)
        for (let k = 0; k < bins; k++) {
          const at = m * bins + k;
          const near = Math.max(
            loopPower[at]!,
            k > 0 ? loopPower[at - 1]! : 0,
            k + 1 < bins ? loopPower[at + 1]! : 0,
          );
          ringing[k] = decay * ringing[k]! + (1 - decay) * near;
          expected[at] = near + o.tail * ringing[k]!;
        }
    let loudest = 0;
    for (const value of expected) loudest = Math.max(loudest, value);
    if (!(loudest > 0)) return null;
    // How much of the loop's sound each band carries: the take against the loop in that band (the
    // direct sound alone, not spread or rung out, so the two line up), in its quietest frames among
    // those where the loop is loud in that band (there the musician isn't playing in it).
    const raw = new Float64Array(bins);
    const ratios: number[] = [];
    for (let k = 0; k < bins; k++) {
      let top = 0;
      for (let m = 0; m < frames; m++)
        top = Math.max(top, loopPower[m * bins + k]!);
      ratios.length = 0;
      if (top < loudest * 1e-7) continue;
      for (let m = 0; m < frames; m++) {
        const e = loopPower[m * bins + k]!;
        if (e >= top * 0.01) ratios.push(takePower[m * bins + k]! / e);
      }
      if (ratios.length < 8) continue;
      ratios.sort((p, q) => p - q);
      raw[k] = ratios[Math.floor(ratios.length * o.quantile)]!;
    }
    // Smoothed across bands (a median, then an average), so one band a held note filled can't stand out.
    const leak = new Float64Array(bins);
    const span = o.spread;
    const window: number[] = [];
    for (let k = 0; k < bins; k++) {
      window.length = 0;
      for (let j = Math.max(0, k - span); j <= Math.min(bins - 1, k + span); j++)
        window.push(raw[j]!);
      window.sort((p, q) => p - q);
      leak[k] = window[window.length >> 1]!;
    }
    for (let k = 0; k < bins; k++) raw[k] = leak[k]!;
    for (let k = 0; k < bins; k++) {
      let sum = 0;
      let count = 0;
      for (let j = Math.max(0, k - 2); j <= Math.min(bins - 1, k + 2); j++) {
        sum += raw[j]!;
        count++;
      }
      leak[k] = sum / count;
    }
    // The gains: decision-directed, as a noise suppressor's, with the loop's leftover as the "noise".
    const values = new Float32Array(frames * bins).fill(1);
    const last = new Float64Array(bins); // the last frame's kept power, gain² × take
    let any = false;
    for (let pass = 0; pass < 2; pass++)
      for (let m = 0; m < frames; m++)
        for (let k = 0; k < bins; k++) {
          const at = m * bins + k;
          const echo = o.over * leak[k]! * expected[at]!;
          const p = takePower[at]!;
          if (!(echo > 1e-20)) {
            last[k] = p;
            continue;
          }
          const post = p / echo;
          const prior =
            o.smooth * (last[k]! / echo) +
            (1 - o.smooth) * Math.max(0, post - 1);
          const gain = Math.max(o.floor, (prior / (1 + prior)) ** o.soft);
          values[at] = gain;
          last[k] = gain * gain * p;
          if (gain < 0.99) any = true;
        }
    if (!any) return null;
    const gains: Gains = { values, frame, hop, frames, bins };
    const data = applyGains(take, gains);
    let before = 0;
    let after = 0;
    for (let i = 0; i < n; i++) {
      before += take[i]! * take[i]!;
      after += data[i]! * data[i]!;
    }
    return {
      data,
      gains,
      removedDb: 10 * Math.log10(Math.max(1e-30, before) / Math.max(1e-30, after)),
    };
  } catch {
    return null;
  }
}

/** The same per-band gains applied to any signal of the take's length (the tests measure the playing and the echo apart). */
export function applyGains(signal: ArrayLike<number>, gains: Gains): Float32Array {
  const { values, frame, hop, bins } = gains;
  return shortTime(
    signal,
    frame,
    hop,
    (m, re, im) => {
      for (let k = 0; k < bins; k++) {
        const g = values[m * bins + k]!;
        re[k] = re[k]! * g;
        im[k] = im[k]! * g;
        if (k > 0 && k < frame / 2) {
          re[frame - k] = re[frame - k]! * g;
          im[frame - k] = im[frame - k]! * g;
        }
      }
    },
    true,
  )!;
}

// ---------- silence at either end of a take ----------

export interface GateOptions {
  /** Kept before the first note (seconds), so its attack isn't cut. */
  preroll?: number;
  /** Kept after the last note goes quiet (seconds): its ring. */
  tail?: number;
  /** Fades at the cut (seconds). */
  fadeIn?: number;
  fadeOut?: number;
  /**
   * When the take has no clear floor (the quiet is under a tenth of it, and the playing is steady),
   * still find the playing: by the loudest window alone (30 dB under it is silence). Off for
   * muting in place; on for cutting a free loop's ends, where a short wait before the press is
   * the usual case.
   */
  byPeak?: boolean;
  /**
   * Never count as playing a window this far under the loudest (a fraction of its RMS; 0.01 is 40 dB).
   * Off for muting in place. On for cutting a free loop's end: in a very quiet room the floor-based
   * threshold sat so low that a faint knock in the wait before the press kept the whole wait
   * (TestFlight 1.0.1 (37)). 40 dB under the loudest moment is far below a note's audible ring.
   */
  minOfPeak?: number;
}

export const GATE_DEFAULTS = {
  preroll: 0.02,
  tail: 0.12,
  fadeIn: 0.005,
  fadeOut: 0.03,
  byPeak: false,
} as const;

const WINDOW_S = 0.01;

/** The take's playing and its noise floor: 10 ms windows' RMS, the quiet one in ten, and the loudest. */
export function levels(data: Float32Array, rate: number) {
  const size = Math.max(1, Math.round(WINDOW_S * rate));
  const count = Math.ceil(data.length / size);
  const rms = new Float32Array(count);
  for (let w = 0; w < count; w++) {
    let sum = 0;
    const end = Math.min(data.length, (w + 1) * size);
    for (let i = w * size; i < end; i++) sum += data[i]! * data[i]!;
    rms[w] = Math.sqrt(sum / Math.max(1, end - w * size));
  }
  const sorted = Float32Array.from(rms).sort();
  const floor = sorted[Math.floor(count * 0.1)] ?? 0;
  const peak = sorted[count - 1] ?? 0;
  return { size, rms, floor, peak };
}

/**
 * Where the playing is in a take: from just before its first note to its last note's ring. A 10 ms
 * window is silence only when it is both within 12 dB of the take's own noise floor and at least
 * 30 dB under the loudest window: when the musician never stops, the "floor" is music, and a dying
 * note must not count as silence (11 December: it muted 0.35 s before the loop came round). Null
 * when there is no clear playing (all noise, or all playing; with `byPeak`, all playing is judged
 * by the loudest window alone).
 */
export function playingSpan(
  data: Float32Array,
  rate: number,
  options: GateOptions = {},
): { start: number; end: number } | null {
  const o = { ...GATE_DEFAULTS, ...options };
  const { size, rms, floor, peak } = levels(data, rate);
  // Nothing stands out from the noise: leave it.
  const clearFloor = peak >= floor * 6;
  if (!(peak > 1e-4) || (!clearFloor && !o.byPeak)) return null;
  // Playing: over 4x the floor, or over 3% of the loudest window (whichever is lower).
  const threshold = Math.max(
    1e-4,
    peak * (o.minOfPeak ?? 0),
    clearFloor ? Math.min(floor * 4, peak * 0.03) : peak * 0.03,
  );
  let first = -1;
  let last = -1;
  for (let w = 0; w < rms.length; w++)
    if (rms[w]! >= threshold) {
      if (first < 0) first = w;
      last = w;
    }
  if (first < 0) return null;
  const start = Math.max(0, first * size - Math.round(o.preroll * rate));
  const end = Math.min(
    data.length,
    (last + 1) * size + Math.round(o.tail * rate),
  );
  return { start, end };
}

/**
 * Silence before the playing and after it (in place), with short fades, keeping the take's length.
 * Returns the span kept, or null when nothing was changed.
 */
export function gateSilence(
  data: Float32Array,
  rate: number,
  options: GateOptions = {},
): { start: number; end: number } | null {
  const o = { ...GATE_DEFAULTS, ...options };
  const span = playingSpan(data, rate, o);
  if (!span || (span.start === 0 && span.end === data.length)) return null;
  const fadeIn = Math.max(1, Math.round(o.fadeIn * rate));
  const fadeOut = Math.max(1, Math.round(o.fadeOut * rate));
  for (let i = 0; i < span.start; i++) data[i] = 0;
  for (let i = 0; i < fadeIn && span.start + i < data.length; i++)
    data[span.start + i] = data[span.start + i]! * (i / fadeIn);
  for (let i = span.end; i < data.length; i++) data[i] = 0;
  for (let i = 0; i < fadeOut && span.end - 1 - i >= 0; i++)
    data[span.end - 1 - i] = data[span.end - 1 - i]! * (i / fadeOut);
  return span;
}

// ---------- one take's whole clean-up ----------

export interface CleanJob {
  take: Float32Array;
  rate: number;
  /** What the speaker played, one pass (cancel its bleed), or null. */
  reference: Float32Array | null;
  trim: boolean;
}

/** What happened to the loop's bleed in one overdub: shown in the debug view, and kept for checking. */
export interface BleedReport {
  /** "cancelled": taken out (by either stage). Otherwise why it was left: no clear bleed found, or both stages unsure. */
  outcome: "cancelled" | "unclear" | "unsure";
  /** Where the loop's sound landed, ms after the calibrated alignment, and whether that was clear. */
  delayMs: number;
  sure: boolean;
  /** The subtracted echo, dB relative to the take; the fit's check; the room's length used (ms). */
  echoDb?: number;
  fit?: number;
  tailMs?: number;
  /** dB taken out of the take by each stage. */
  linearDb?: number;
  residualDb?: number;
}

export interface CleanAnswer {
  data: Float32Array;
  trimmed: boolean;
  /** Set when the bleed was taken out: how loud it was, dB relative to the take (the loop's sound in it). */
  bleedDb?: number;
  bleed?: BleedReport;
}

const round1 = (value: number) => Math.round(value * 10) / 10;
const powerDb = (before: Float32Array, after: Float32Array) => {
  let a = 0;
  let b = 0;
  for (let i = 0; i < before.length; i++) {
    a += before[i]! * before[i]!;
    b += after[i]! * after[i]!;
  }
  return 10 * Math.log10(Math.max(1e-30, a) / Math.max(1e-30, b));
};

/** The loop's bleed out (each stage when sure), then the quiet at either end silenced (in place when nothing else changed it). */
export function cleanTake(job: CleanJob): CleanAnswer {
  let data = job.take;
  let bleedDb: number | undefined;
  let bleed: BleedReport | undefined;
  if (job.reference) {
    const found = findDelay(data, job.reference, job.rate);
    // Unclear: try the calibrated alignment, which the fit's own check still guards.
    const delay = found.sure ? found.delay : 0;
    bleed = {
      outcome: found.sure ? "unsure" : "unclear",
      delayMs: round1((found.delay / job.rate) * 1000),
      sure: found.sure,
    };
    const linear = cancelBleed(data, job.reference, job.rate, { delay });
    if (linear) {
      bleed.linearDb = round1(powerDb(data, linear.data));
      bleed.echoDb = round1(linear.echoDb);
      bleed.fit = Math.round(linear.fit * 100) / 100;
      bleed.tailMs = Math.round(linear.tail * 1000);
      data = linear.data;
      bleed.outcome = "cancelled";
      bleedDb = bleed.echoDb;
    }
    // The residual stage needs to know where the loop's sound is: found, or confirmed by the fit.
    const residual =
      found.sure || linear
        ? suppressResidual(data, job.reference, job.rate, delay)
        : null;
    if (residual && residual.removedDb > 0.05) {
      bleed.residualDb = round1(residual.removedDb);
      data = residual.data;
      bleed.outcome = "cancelled";
      // What it took out, relative to the take.
      bleedDb ??= round1(
        10 * Math.log10(1 - 10 ** (-residual.removedDb / 10)),
      );
    }
  }
  const trimmed = job.trim ? gateSilence(data, job.rate) !== null : false;
  return {
    data,
    trimmed,
    ...(bleedDb === undefined ? {} : { bleedDb }),
    ...(bleed ? { bleed } : {}),
  };
}
