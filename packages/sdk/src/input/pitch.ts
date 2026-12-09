/**
 * Pitch of one buffer.
 *
 * The period comes from YIN (de Cheveigné & Kawahara, 2002): the cumulative mean
 * normalized difference, first dip under the threshold, so a weak fundamental is not
 * mistaken for a harmonic. The difference is the FFT autocorrelation (aubio's fast
 * YIN), and the dip is interpolated on the raw difference, as the paper does.
 *
 * That lag is then refined by a golden-section search for the peak of the
 * Hann-windowed spectrum around the fundamental. A steady tone in a window of a
 * few periods lands within a fraction of a cent. Lingot and aubio's yinfft use the
 * same idea: a robust period, then a spectral peak. If the spectrum has no peak
 * there (a missing fundamental), the YIN frequency is kept.
 *
 * Defaults cover the piano, from A0 to the top of the treble staff and past it.
 * Callers that pass a short buffer still get the lowest note that buffer can hold.
 */
export function detectPitch(
  samples: Float32Array,
  sampleRate: number,
  options: {
    minHz?: number;
    maxHz?: number;
    threshold?: number;
    minLevel?: number;
  } = {},
): { hz: number; clarity: number } | null {
  const {
    minHz = 27,
    maxHz = 4200,
    threshold = 0.15,
    minLevel = 0.01,
  } = options;
  const length = samples.length;
  if (length < 128 || level(samples) < minLevel) return null;
  const half = Math.floor(length / 2);
  const maxLag = Math.min(Math.floor(sampleRate / minHz), half - 2);
  const minLag = Math.max(2, Math.floor(sampleRate / maxHz));
  if (minLag >= maxLag) return null;

  const diff = yinDifference(samples);
  const cmnd = new Float64Array(diff.length);
  cmnd[0] = 1;
  let running = 0;
  for (let lag = 1; lag < diff.length; lag++) {
    running += diff[lag]!;
    cmnd[lag] = running === 0 ? 1 : (diff[lag]! * lag) / running;
  }

  let best = -1;
  for (let lag = minLag; lag <= maxLag; lag++) {
    if (cmnd[lag]! < threshold) {
      // The lowest point of the whole dip, not the first local minimum: noise puts small wiggles
      // on the slope of a low note's wide dip, and stopping on one reads the note sharp.
      best = lag;
      while (lag + 1 <= maxLag && cmnd[lag + 1]! < threshold) {
        lag++;
        if (cmnd[lag]! < cmnd[best]!) best = lag;
      }
      break;
    }
  }
  if (best < 1) return null;
  const clarity = Math.max(0, Math.min(1, 1 - cmnd[best]!));
  const lag = parabolicMinimum(diff, best);
  const rough = sampleRate / lag;
  return { hz: refineFundamental(samples, sampleRate, rough), clarity };
}

function level(samples: Float32Array) {
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i]! * samples[i]!;
  return Math.sqrt(sum / Math.max(1, samples.length));
}

/** Reused for the autocorrelation. Pitch runs on the main thread, one buffer at a time. */
let scratch: { n: number; re: Float64Array; im: Float64Array } | null = null;

function buffers(fftSize: number) {
  if (!scratch || scratch.n !== fftSize)
    scratch = {
      n: fftSize,
      re: new Float64Array(fftSize),
      im: new Float64Array(fftSize),
    };
  scratch.re.fill(0);
  scratch.im.fill(0);
  return scratch;
}

/** YIN difference d(τ) = Σ (x[j] − x[j+τ])² from the linear autocorrelation. */
function yinDifference(samples: Float32Array): Float64Array {
  const length = samples.length;
  const fftSize = nextPow2(length * 2);
  const { re, im } = buffers(fftSize);
  for (let i = 0; i < length; i++) re[i] = samples[i]!;
  transform(re, im, false);
  for (let i = 0; i < fftSize; i++) {
    re[i] = re[i]! * re[i]! + im[i]! * im[i]!;
    im[i] = 0;
  }
  transform(re, im, true);

  const prefix = new Float64Array(length + 1);
  for (let i = 0; i < length; i++)
    prefix[i + 1] = prefix[i]! + samples[i]! * samples[i]!;
  const half = Math.floor(length / 2);
  const diff = new Float64Array(half);
  for (let tau = 1; tau < half; tau++) {
    const energy = prefix[length - tau]! + (prefix[length]! - prefix[tau]!);
    diff[tau] = Math.max(0, energy - 2 * re[tau]!);
  }
  return diff;
}

function parabolicMinimum(values: ArrayLike<number>, index: number) {
  const a = values[index - 1] ?? values[index]!;
  const b = values[index]!;
  const c = values[index + 1] ?? values[index]!;
  const denom = a + c - 2 * b;
  if (denom === 0) return index;
  const shift = (a - c) / (2 * denom);
  return shift < -1 || shift > 1 ? index : index + shift;
}

/**
 * Frequency of the Hann-windowed spectral peak within ±30 cents of `rough`.
 * The search sits on the window edge when there is no peak (leakage from a
 * higher harmonic), and then the YIN estimate is the better answer.
 */
function refineFundamental(
  samples: Float32Array,
  sampleRate: number,
  rough: number,
) {
  const windowed = hannWindow(samples);
  const hz = peakNear(windowed, sampleRate, rough, 30);
  if (hz === null) return rough;
  // Higher partials of a harmonic tone sit on a narrower lobe, so they locate the
  // fundamental more tightly. Partials that disagree (string inharmonicity) are left out.
  let weight = 1;
  let sum = hz;
  for (let k = 2; k <= 5; k++) {
    const target = hz * k;
    if (target > sampleRate * 0.46) break;
    const partial = peakNear(windowed, sampleRate, target, 8);
    if (partial === null) continue;
    const guess = partial / k;
    if (Math.abs(1200 * Math.log2(guess / hz)) > 0.8) continue;
    weight += k;
    sum += guess * k;
  }
  return sum / weight;
}

/** The spectral peak within `cents` of `rough`, or null when the search runs into the edge. */
function peakNear(
  windowed: Float64Array,
  sampleRate: number,
  rough: number,
  cents: number,
): number | null {
  const ratio = 2 ** (cents / 1200);
  const lo0 = rough / ratio;
  const hi0 = rough * ratio;
  const phi = (Math.sqrt(5) - 1) / 2;
  let lo = lo0;
  let hi = hi0;
  let c = hi - phi * (hi - lo);
  let d = lo + phi * (hi - lo);
  let fc = powerAt(windowed, sampleRate, c);
  let fd = powerAt(windowed, sampleRate, d);
  for (let i = 0; i < 20; i++) {
    if (fc > fd) {
      hi = d;
      d = c;
      fd = fc;
      c = hi - phi * (hi - lo);
      fc = powerAt(windowed, sampleRate, c);
    } else {
      lo = c;
      c = d;
      fc = fd;
      d = lo + phi * (hi - lo);
      fd = powerAt(windowed, sampleRate, d);
    }
  }
  const hz = (lo + hi) / 2;
  const edge = (hi0 - lo0) * 0.04;
  return hz < lo0 + edge || hz > hi0 - edge ? null : hz;
}

let hannCache: Float64Array | null = null;

function hannWindow(samples: Float32Array) {
  const n = samples.length;
  if (!hannCache || hannCache.length !== n) {
    hannCache = new Float64Array(n);
    for (let i = 0; i < n; i++)
      hannCache[i] =
        0.5 * (1 - Math.cos((2 * Math.PI * i) / Math.max(1, n - 1)));
  }
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) out[i] = samples[i]! * hannCache[i]!;
  return out;
}

/** Power of the DFT at one frequency. The rotator is renormalised so a long window stays accurate. */
function powerAt(windowed: Float64Array, sampleRate: number, freq: number) {
  const omega = (-2 * Math.PI * freq) / sampleRate;
  const dr = Math.cos(omega);
  const di = Math.sin(omega);
  let cr = 1;
  let ci = 0;
  let re = 0;
  let im = 0;
  for (let n = 0; n < windowed.length; n++) {
    const x = windowed[n]!;
    re += x * cr;
    im += x * ci;
    const next = cr * dr - ci * di;
    ci = cr * di + ci * dr;
    cr = next;
    if ((n & 511) === 511) {
      const scale = Math.hypot(cr, ci);
      cr /= scale;
      ci /= scale;
    }
  }
  return re * re + im * im;
}

function nextPow2(n: number) {
  let p = 1;
  while (p < n) p <<= 1;
  return p;
}

/** In-place radix-2 FFT. `inverse` divides by n, so a round trip restores the signal. */
function transform(re: Float64Array, im: Float64Array, inverse: boolean) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const tr = re[i]!;
      const ti = im[i]!;
      re[i] = re[j]!;
      im[i] = im[j]!;
      re[j] = tr;
      im[j] = ti;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const angle = ((2 * Math.PI) / len) * (inverse ? 1 : -1);
    const wlenRe = Math.cos(angle);
    const wlenIm = Math.sin(angle);
    for (let i = 0; i < n; i += len) {
      let wRe = 1;
      let wIm = 0;
      const half = len >> 1;
      for (let j = 0; j < half; j++) {
        const uRe = re[i + j]!;
        const uIm = im[i + j]!;
        const vRe = re[i + j + half]! * wRe - im[i + j + half]! * wIm;
        const vIm = re[i + j + half]! * wIm + im[i + j + half]! * wRe;
        re[i + j] = uRe + vRe;
        im[i + j] = uIm + vIm;
        re[i + j + half] = uRe - vRe;
        im[i + j + half] = uIm - vIm;
        const next = wRe * wlenRe - wIm * wlenIm;
        wIm = wRe * wlenIm + wIm * wlenRe;
        wRe = next;
      }
    }
  }
  if (inverse) {
    for (let i = 0; i < n; i++) {
      re[i] = re[i]! / n;
      im[i] = im[i]! / n;
    }
  }
}
