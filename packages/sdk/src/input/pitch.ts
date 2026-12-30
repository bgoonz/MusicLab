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
 * A wide vibrato leaves a long window without one period; its centre is then read from short pieces
 * (`wavering`).
 *
 * Defaults cover the piano, from A0 to the top of the treble staff and past it.
 * Callers that pass a short buffer still get the lowest note that buffer can hold.
 */
export function detectPitch(
  samples: Float32Array,
  sampleRate: number,
  options: PitchOptions = {},
): { hz: number; clarity: number } | null {
  const whole = refined(samples, sampleRate, options);
  // Energy is measured over whole periods of what was heard, so a low note's own ripple isn't a burst.
  const block = Math.max(
    BLOCK,
    whole ? Math.ceil(sampleRate / whole.hz) : BLOCK,
  );
  const steady = withoutBurst(samples, sampleRate, block);
  if (steady === null) return null;
  const found =
    steady === samples ? whole : refined(steady, sampleRate, options);
  return found ?? wavering(steady, sampleRate, options);
}

/** The period, then its spectral peak. */
function refined(
  samples: Float32Array,
  sampleRate: number,
  options: PitchOptions,
) {
  const found = periodOf(samples, sampleRate, options);
  return (
    found && {
      hz: refineFundamental(samples, sampleRate, found.hz),
      clarity: found.clarity,
    }
  );
}

interface PitchOptions {
  minHz?: number;
  maxHz?: number;
  threshold?: number;
  minLevel?: number;
}

/** A piece short enough that a wide vibrato hardly moves inside it, and how far apart pieces start. */
const PIECE = 2048;
const PIECE_HOP = 1024;
/** Pieces that may give nothing (the steepest part of the widest swings). */
const PIECES_MISSED = 2;
/** Cents a voice can move from one piece to the next (200 cents either way at 8 Hz moves about 230). */
const PIECE_STEP = 250;
/**
 * Cents from the lowest piece to the highest: 200 either way, and some room. Under the least, it isn't a
 * vibrato that blanked the window but noise over a still note, whose pieces can agree on a wrong pitch.
 */
const WIDEST_SWING = 500;
const LEAST_SWING = 80;
/** The pieces' average clarity: in loud noise, chance periods sit just over the usual 0.85. */
const PIECES_CLEAR = 0.88;

/**
 * The centre of a wide vibrato. In a window of 170 ms a singer's pitch can swing by a whole tone or
 * more, so no one period fits it and YIN finds nothing. Short pieces of the window each have a
 * period; their average is the note being sung, as the long window itself reads a narrower vibrato.
 * (The swing itself isn't the answer: a tuner would name the notes either side by turns, and a tool
 * that judges notes would mark them wrong.) Only a swing counts: a slide goes one way and a step or a
 * trill jumps, and between two notes there is no note to name, so those give nothing, as before.
 */
function wavering(
  samples: Float32Array,
  sampleRate: number,
  options: PitchOptions,
): { hz: number; clarity: number } | null {
  const pieces = Math.floor((samples.length - PIECE) / PIECE_HOP) + 1;
  if (pieces < 4) return null;
  const cents: number[] = [];
  let clarity = 0;
  let last = 0;
  let biggestStep = 0;
  for (let k = 0; k < pieces; k++) {
    const piece = samples.subarray(k * PIECE_HOP, k * PIECE_HOP + PIECE);
    // The steepest part of the widest swings needs half the piece again (notes above about 94 Hz).
    const found =
      periodOf(piece, sampleRate, options) ??
      periodOf(piece.subarray(PIECE / 4, (PIECE * 3) / 4), sampleRate, options);
    if (!found) {
      if (k + 1 - cents.length > PIECES_MISSED) return null;
      continue;
    }
    const at = 1200 * Math.log2(found.hz);
    if (cents.length) {
      const step = Math.abs(at - cents.at(-1)!) / (k - last);
      if (step > PIECE_STEP) return null;
      biggestStep = Math.max(biggestStep, step);
    }
    cents.push(at);
    clarity += found.clarity;
    last = k;
  }
  const swing = Math.max(...cents) - Math.min(...cents);
  const oneWay = Math.abs(cents.at(-1)! - cents[0]!) > swing * 0.95;
  if (swing < LEAST_SWING || swing > WIDEST_SWING) return null;
  if (oneWay || biggestStep > swing * 0.75) return null;
  if (clarity / cents.length < PIECES_CLEAR) return null;
  const centre = cents.reduce((sum, c) => sum + c, 0) / cents.length;
  return { hz: 2 ** (centre / 1200), clarity: clarity / cents.length };
}

/** The period as a frequency, before the spectral refinement. */
function periodOf(
  samples: Float32Array,
  sampleRate: number,
  options: PitchOptions,
): { hz: number; clarity: number } | null {
  const {
    minHz = 27,
    maxHz = 4500,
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
  const cmnd = normalized(diff);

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
  best = octaveBelow(samples, cmnd, best, maxLag);
  const clarity = Math.max(0, Math.min(1, 1 - cmnd[best]!));
  const lag = parabolicMinimum(diff, best);
  return { hz: sampleRate / lag, clarity };
}

const BLOCK = 256;
/** A burst rises to at least this much the level before it (energy) within 16 ms... */
const BURST_RISE = 2;
/** ...and, if it is a click and not a note, is back near that level within 64 ms. */
const BURST_SECONDS = 0.064;
/** The shortest piece of a window worth reading on its own. */
const SHORTEST = 2048;

/**
 * The window without a short loud burst: a metronome click (the SDK's own beep is 40 ms), a tap or
 * a knock. In a window of 170 ms a click outweighs a fading note, and YIN reads the click's pitch,
 * or a period the two share (a click whose period fits twice the note's pulls the reading an octave
 * down). A burst that rose and died inside the window is cut out: the longer piece before or after
 * it is read instead, or nothing if both are short. A burst still sounding at the window's end can
 * be a click or a new note's attack: the piece before it is read, and the next windows tell the two
 * apart (a note goes on, a click dies). So a new note reaches the tuner 64 ms after its attack.
 * Returns the window itself when there is no burst, and reads it whole when it holds fewer than
 * eight blocks (notes below about 47 Hz in the app's 8192-sample window).
 */
function withoutBurst(
  samples: Float32Array,
  sampleRate: number,
  block: number,
): Float32Array | null {
  const blocks = Math.floor(samples.length / block);
  if (blocks < 8) return samples;
  const energy = new Float64Array(blocks);
  let peak = 0;
  for (let b = 0; b < blocks; b++) {
    let sum = 0;
    for (let i = b * block; i < (b + 1) * block; i++)
      sum += samples[i]! * samples[i]!;
    energy[b] = sum;
    if (sum > energy[peak]!) peak = b;
  }
  const top = energy[peak]!;
  const rise = Math.max(1, Math.round((0.016 * sampleRate) / block));
  const span = Math.max(2, Math.round((BURST_SECONDS * sampleRate) / block));
  // Where it starts: walk back over the blocks already within 6 dB of the peak.
  let start = peak;
  while (start > 0 && peak - start < rise && energy[start - 1]! > top / 4)
    start--;
  // One block more: the burst may begin near the end of the block before.
  if (start > 0) start--;
  if (start === 0) return samples;
  const before = energy[start - 1]!;
  if (top < before * BURST_RISE) return samples;
  let end = -1;
  for (let b = peak + 1; b < blocks && b <= peak + span; b++)
    if (energy[b]! <= Math.max(before * 1.2, top / 100)) {
      // One block more: the click's tail is still there, and it fools the subharmonic check.
      end = Math.min(blocks, b + 1);
      break;
    }
  if (end === -1) {
    if (peak + span < blocks) return samples; // it went on: a note, not a click
    end = blocks;
  }
  const head = start * block;
  const tail = samples.length - end * block;
  if (Math.max(head, tail) < SHORTEST) return null;
  return head >= tail
    ? samples.subarray(0, head)
    : samples.subarray(end * block);
}

/**
 * The subharmonic check. When the fundamental and the other odd partials are weak (a bassoon's low
 * notes, a guitar's low strings as the fundamental fades, a bass through a small microphone), the
 * signal half a period on already looks alike, and YIN's first dip is the second harmonic's period:
 * the reading is an octave high. The true period then has a much deeper dip at twice the lag. A
 * steady tone at the found lag doesn't: its dip at twice the lag is about as deep, or shallower as
 * the note decays or wavers. A short sound in part of the window can fake it (a click whose period
 * fits twice the note's), so each half of the window must show it too (a looser test, as half
 * a window measures less precisely), where the halves are long
 * enough to (notes above about 47 Hz in the app's window).
 */
function octaveBelow(
  samples: Float32Array,
  cmnd: Float64Array,
  lag: number,
  maxLag: number,
) {
  const half = Math.floor(samples.length / 2);
  const halfMax = Math.floor(half / 2) - 2;
  let parts: Float64Array[] | null = null;
  for (;;) {
    let next = -1;
    // Twice the lag, or three or four times when the lower partials are all gone (a bass's low
    // string through a phone, or a low guitar string read at its third harmonic).
    for (let k = 2; k <= 4 && next < 0; k++) {
      // A third of the pitch takes stronger evidence: some recorded notes carry faint lines there.
      const margin = k === 3 ? SUBHARMONIC_MARGIN * 3 : SUBHARMONIC_MARGIN;
      const deeper = deeperDipAt(
        cmnd,
        lag,
        k,
        maxLag,
        SUBHARMONIC_RATIO,
        margin,
      );
      if (deeper < 0) continue;
      if (Math.ceil(lag * k * 1.015) + 1 <= halfMax) {
        parts ??= [
          normalized(yinDifference(samples.subarray(0, half))),
          normalized(yinDifference(samples.subarray(half))),
        ];
        if (parts.some((c) => deeperDipAt(c, lag, k, halfMax, 0.6, 0) < 0))
          continue;
      }
      next = deeper;
    }
    if (next < 0) return lag;
    lag = next;
  }
}

/** The lag of a much deeper dip near `k` times `lag`, or -1. */
function deeperDipAt(
  cmnd: Float64Array,
  lag: number,
  k: number,
  maxLag: number,
  ratio = SUBHARMONIC_RATIO,
  margin = SUBHARMONIC_MARGIN,
) {
  const at = dipDepth(cmnd, lag);
  const lo = Math.floor(lag * k * 0.985);
  const hi = Math.ceil(lag * k * 1.015);
  if (hi + 1 > maxLag) return -1;
  let deepest = lo;
  for (let l = lo + 1; l <= hi; l++) if (cmnd[l]! < cmnd[deepest]!) deepest = l;
  if (deepest === lo || deepest === hi) return -1;
  const below = dipDepth(cmnd, deepest);
  if (below > at * ratio || at - below < margin) return -1;
  return deepest;
}

/** YIN's cumulative mean normalized difference. */
function normalized(diff: Float64Array) {
  const cmnd = new Float64Array(diff.length);
  cmnd[0] = 1;
  let running = 0;
  for (let lag = 1; lag < diff.length; lag++) {
    running += diff[lag]!;
    cmnd[lag] = running === 0 ? 1 : (diff[lag]! * lag) / running;
  }
  return cmnd;
}

/**
 * The bottom of a dip, between the lags: a high note's period is a few samples, and the nearest
 * whole lag can sit well up the dip's side.
 */
function dipDepth(values: Float64Array, index: number) {
  const a = values[index - 1]!;
  const b = values[index]!;
  const c = values[index + 1]!;
  const curve = a + c - 2 * b;
  if (curve <= 0) return b;
  return Math.max(0, b - ((a - c) * (a - c)) / (8 * curve));
}

/** How much deeper the dip at twice the lag must be: a ratio and an absolute margin, both. */
const SUBHARMONIC_RATIO = 0.6;
const SUBHARMONIC_MARGIN = 0.013;

function level(samples: Float32Array) {
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i]! * samples[i]!;
  return Math.sqrt(sum / Math.max(1, samples.length));
}

/**
 * Reused for the autocorrelation, one pair per size (the window, its halves and its pieces). Pitch runs
 * on the main thread, one buffer at a time.
 */
const scratches = new Map<number, { re: Float64Array; im: Float64Array }>();

function buffers(fftSize: number) {
  let scratch = scratches.get(fftSize);
  if (!scratch) {
    scratch = {
      re: new Float64Array(fftSize),
      im: new Float64Array(fftSize),
    };
    scratches.set(fftSize, scratch);
  }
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
