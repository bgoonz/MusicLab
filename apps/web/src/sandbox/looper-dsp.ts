/**
 * The Looper's clean-up of a take, after it is recorded (Bryan, 10 December, round 2):
 *
 * - `gateSilence`: "every take should clip silence on either side". The quiet before the first note and
 *   after the last is set to true silence (with a short fade), judged against the take's own noise
 *   floor. The take keeps its length and its place in the loop, so a loop in bars keeps its beat.
 * - `cancelBleed`: on a phone's speaker the loop comes back into the microphone, so every overdub
 *   adds a faint copy of it. Unlike a phone call's echo canceller (WebRTC's AEC3, speexdsp's MDF), the
 *   Looper knows exactly what it played and when: the layers' mix, lined up with the microphone by the
 *   calibrated round trip. So the speaker → room → microphone path is fitted to the whole take at once
 *   (least squares: the loop's autocorrelation, its correlation with the take, a Toeplitz solve), then
 *   its echo is subtracted. The musician's playing doesn't follow the loop sample by sample, so over a
 *   whole pass it averages out of the fit, which a filter adapting as it goes can't manage (the earlier
 *   NLMS experiment made an overdub 7 dB worse while the musician played). It fails soft: the fit is
 *   checked on the half of the take it didn't see, and a fit that doesn't hold up leaves the take as
 *   recorded.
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

/** c[k] = Σ_i a[i]·b[i + k] for k = 0 … count − 1 (b at least as long as a + count). */
function correlate(a: Float64Array, b: Float64Array, count: number) {
  const size = pow2(b.length + 1);
  const ar = new Float64Array(size);
  const ai = new Float64Array(size);
  const br = new Float64Array(size);
  const bi = new Float64Array(size);
  ar.set(a);
  br.set(b);
  fft(ar, ai);
  fft(br, bi);
  // conj(A)·B
  for (let i = 0; i < size; i++) {
    const r = ar[i]! * br[i]! + ai[i]! * bi[i]!;
    const m = ar[i]! * bi[i]! - ai[i]! * br[i]!;
    br[i] = r;
    bi[i] = m;
  }
  fft(br, bi, true);
  return br.subarray(0, count);
}

/** Linear convolution of a and b (length a + b − 1). */
function convolve(a: Float64Array, b: Float64Array) {
  const length = a.length + b.length - 1;
  const size = pow2(length);
  const ar = new Float64Array(size);
  const ai = new Float64Array(size);
  const br = new Float64Array(size);
  const bi = new Float64Array(size);
  ar.set(a);
  br.set(b);
  fft(ar, ai);
  fft(br, bi);
  for (let i = 0; i < size; i++) {
    const r = ar[i]! * br[i]! - ai[i]! * bi[i]!;
    const m = ar[i]! * bi[i]! + ai[i]! * br[i]!;
    ar[i] = r;
    ai[i] = m;
  }
  fft(ar, ai, true);
  return ar.subarray(0, length);
}

/**
 * Solve the symmetric Toeplitz system T·x = y, T[i][j] = t[|i − j|] (Levinson recursion, O(n²)).
 * Null if it breaks down (a singular system).
 */
export function solveToeplitz(
  t: ArrayLike<number>,
  y: ArrayLike<number>,
): Float64Array | null {
  const n = y.length;
  const x = new Float64Array(n);
  // The forward and backward vectors (the backward is the forward reversed, as T is symmetric).
  let f = new Float64Array(n);
  let next = new Float64Array(n);
  if (!(t[0]! > 0)) return null;
  f[0] = 1 / t[0]!;
  x[0] = y[0]! / t[0]!;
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
  }
  for (const value of x) if (!Number.isFinite(value)) return null;
  return x;
}

// ---------- the loop's bleed, taken back out of an overdub ----------

export interface BleedOptions {
  /** Echo path delays fitted, in seconds: from `before` early to `after` late of the calibrated alignment. */
  before?: number;
  after?: number;
  /** Takes longer than this (seconds) are left as they are (the fit's cost grows with the length). */
  maxSeconds?: number;
  /**
   * On the half of the take the fit didn't see, the share of the echo it predicts that subtracting
   * it must really take out (1: all of it; at or under 0 it is following the playing, not the room).
   */
  minFit?: number;
  /**
   * Bleed quieter than this, relative to the take (dB), is left: it is masked by the playing, and
   * there the fit is least sure (measured: with the playing 14 dB over the bleed, an 8 s take came
   * out 1.6 dB worse).
   */
  minEchoDb?: number;
}

export const BLEED_DEFAULTS = {
  before: 0.0015,
  after: 0.03,
  maxSeconds: 24,
  minFit: 0.5,
  minEchoDb: -10,
} as const;

export interface BleedResult {
  /** The take with the loop's echo taken out. */
  data: Float32Array;
  /** How loud the bleed taken out was, relative to the take (dB). */
  echoDb: number;
  /** The check, on the half of the take each fit didn't see: the least share of the predicted echo really taken out. */
  fit: number;
}

/**
 * Fit the echo of `reference` (what the loop played, one pass, lined up with the take by the round
 * trip) in `take` (the microphone, one pass long: loop position i was playing when take[i] was heard),
 * and return the take without it. Null when it isn't confident: nothing to cancel, too long, or a fit
 * that doesn't hold up on the half of the take it didn't see (the musician's own playing would be
 * cut). Never throws.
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
    const taps = lead + Math.max(1, Math.round(o.after * rate));
    if (taps * 4 > n) return null;
    const x = Float64Array.from(reference);
    const y = Float64Array.from(take);
    let xPower = 0;
    let yPower = 0;
    for (let i = 0; i < n; i++) {
      xPower += x[i]! * x[i]!;
      yPower += y[i]! * y[i]!;
    }
    if (xPower < 1e-9 * n || yPower < 1e-12 * n) return null;

    // The loop, wrapped round: it repeats, so the echo of its end lands on the take's start.
    const wrapped = new Float64Array(n + taps);
    for (let m = 0; m < n + taps; m++) wrapped[m] = x[m % n]!;
    // Its autocorrelation at 0 … taps − 1 (circular).
    const auto = Float64Array.from(correlate(x, wrapped, taps));

    /** The fit from the samples `mask` keeps (all when null): taps weights, delay −lead first. */
    const fit = (mask: ((i: number) => boolean) | null) => {
      const kept = mask ? y.map((v, i) => (mask(i) ? v : 0)) : y;
      // yext[m] = kept[(m − lead) mod n]: cross[k] = Σ x[i]·kept[(i + k − lead) mod n].
      const yext = new Float64Array(n + taps);
      for (let m = 0; m < n + taps; m++)
        yext[m] = kept[(((m - lead) % n) + n) % n]!;
      const cross = correlate(x, yext, taps);
      // A half sees its own part of the loop: its autocorrelation (the edges' few taps aside).
      const t = mask
        ? Float64Array.from(
            correlate(
              x.map((v, i) => (mask(i + lead) ? v : 0)),
              wrapped,
              taps,
            ),
          )
        : auto.slice();
      t[0] = t[0]! * 1.01 + 1e-9; // a touch of ridge: never singular, and calmer on a tonal loop
      return solveToeplitz(t, cross);
    };

    /** The echo the weights predict: e[i] = Σ_j h[j]·x[(i − j + lead) mod n]. */
    const echoOf = (h: Float64Array) => {
      // xw[m] = x[(m − taps + 1 + lead) mod n], so (xw ∗ h)[i + taps − 1] = e[i].
      const xw = new Float64Array(n + taps - 1);
      for (let m = 0; m < xw.length; m++)
        xw[m] = x[(((m - taps + 1 + lead) % n) + n) % n]!;
      return convolve(xw, h).subarray(taps - 1, taps - 1 + n);
    };

    const powerOf = (values: ArrayLike<number>, from: number, to: number) => {
      let sum = 0;
      for (let i = from; i < to; i++) sum += values[i]! * values[i]!;
      return sum;
    };
    const db = (before: number, after: number) =>
      10 * Math.log10(Math.max(1e-30, before) / Math.max(1e-30, after));

    // The check: fit on one half, measure on the other (both ways round), as a musician's notes that
    // happen to match the loop for a while don't line up again in the other half; the room does.
    const half = Math.floor(n / 2);
    let checked = Infinity;
    // Subtracting a right prediction e takes Σe² out of the take; a wrong one takes out less, or adds.
    for (const firstHalf of [true, false]) {
      const h = fit((i) => i < half === firstHalf);
      if (!h) return null;
      const echo = echoOf(h);
      const from = firstHalf ? half : 0;
      const to = firstHalf ? n : half;
      let left = 0;
      for (let i = from; i < to; i++) {
        const r = y[i]! - echo[i]!;
        left += r * r;
      }
      const predicted = powerOf(echo, from, to);
      if (!(predicted > 0)) return null;
      checked = Math.min(checked, (powerOf(y, from, to) - left) / predicted);
    }
    if (!(checked >= o.minFit)) return null;

    const h = fit(null);
    if (!h) return null;
    const echo = echoOf(h);
    const data = new Float32Array(n);
    let left = 0;
    for (let i = 0; i < n; i++) {
      const r = y[i]! - echo[i]!;
      data[i] = r;
      left += r * r;
    }
    const echoDb = -db(yPower, powerOf(echo, 0, n));
    if (!(echoDb >= o.minEchoDb) || !(left < yPower)) return null;
    return { data, echoDb, fit: checked };
  } catch {
    return null;
  }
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
}

export const GATE_DEFAULTS = {
  preroll: 0.02,
  tail: 0.12,
  fadeIn: 0.005,
  fadeOut: 0.03,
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
 * Where the playing is in a take: from just before its first note to its last note's ring, judged
 * against the take's own noise floor (12 dB over it, and no quieter than 34 dB under the loudest
 * moment). Null when there is no clear playing (all noise, or all playing).
 */
export function playingSpan(
  data: Float32Array,
  rate: number,
  options: GateOptions = {},
): { start: number; end: number } | null {
  const o = { ...GATE_DEFAULTS, ...options };
  const { size, rms, floor, peak } = levels(data, rate);
  // Nothing stands out from the noise: leave it.
  if (!(peak > 1e-4) || peak < floor * 6) return null;
  const threshold = Math.max(floor * 4, peak * 0.02, 1e-4);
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
  /** What the loop played, one pass (cancel its bleed), or null. */
  reference: Float32Array | null;
  trim: boolean;
}
export interface CleanAnswer {
  data: Float32Array;
  trimmed: boolean;
  /** Set when the bleed was taken out: how loud it was, dB relative to the take. */
  bleedDb?: number;
}

/** The loop's bleed out (when sure), then the quiet at either end silenced (in place when no bleed was taken). */
export function cleanTake(job: CleanJob): CleanAnswer {
  let data = job.take;
  let bleedDb: number | undefined;
  if (job.reference) {
    const result = cancelBleed(data, job.reference, job.rate);
    if (result) {
      data = result.data;
      bleedDb = Math.round(result.echoDb * 10) / 10;
    }
  }
  const trimmed = job.trim ? gateSilence(data, job.rate) !== null : false;
  return { data, trimmed, ...(bleedDb === undefined ? {} : { bleedDb }) };
}
