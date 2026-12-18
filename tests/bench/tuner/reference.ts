/**
 * The true pitch of a recorded note, measured slowly and precisely, independently of the code under
 * test (packages/sdk/src/input/pitch.ts). A sample can itself be out of tune, so the file name only
 * says where to look.
 *
 * 1. The steady part: from 150 ms after the attack while the level stays within 20 dB of its peak,
 *    at most 2 s.
 * 2. One long Blackman-Harris window over all of it, zero-padded four times, so a partial's peak is
 *    found to a few thousandths of a hertz (parabola on the log magnitude).
 * 3. Each partial k is looked for where the ones found so far predict it, and the series is fitted to
 *    f_k = k·f0·√(1 + B·k²): B is a string's inharmonicity (piano, guitar), 0 for winds, bowed strings
 *    and the organ. The note a tuner should show is the first partial, f0·√(1 + B), as for a real
 *    string. A missing fundamental is still placed by its partials.
 * 4. Wobble: the same measurement over short windows through the steady part, the spread in cents.
 *    Vibrato and a wandering pitch show here; the reference is then their average.
 */

export interface Reference {
  /** Frequency of the first partial: the pitch a tuner should read. */
  hz: number;
  /** Nearest equal-tempered note at A = 440 Hz. */
  midi: number;
  /** Cents from the note in the file name (+ = sharp). */
  centsFromNamed: number;
  /**
   * Spread of the pitch through the steady part, in cents (standard deviation of 60 ms windows); NaN
   * when too short to tell. Above STEADY_CENTS, `hz` is the centre of the vibrato.
   */
  wobble: number;
  /** Partials that went into the fit. */
  partials: number;
  /** String inharmonicity B (0 for a harmonic tone). */
  inharmonicity: number;
  /** The steady part, in seconds from the start of the file. */
  start: number;
  end: number;
  /** RMS of the steady part (the level conditions are set against). */
  level: number;
  /**
   * The sound also repeats an octave lower: lines halfway between its partials (½, 1½… times the
   * note) carry at least 3% of the power of the first eight partials (an organ's 16-foot or quint
   * rank). The key played and the waveform's period then disagree by an
   * octave, and either reading can be defended.
   */
  subOctave: boolean;
  /** Energy of those lines against the partials' (0 when there are none). */
  lowerLine: number;
}

/** A note whose pitch holds within this (standard deviation, cents) is steady: the detector's own error. */
export const STEADY_CENTS = 3;
/** Bump when the measurement changes, so cached references are measured again. */
export const REFERENCE_VERSION = 4;

const midiOf = (hz: number) => 69 + 12 * Math.log2(hz / 440);
const hzOf = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
export const cents = (hz: number, ref: number) => 1200 * Math.log2(hz / ref);

/** RMS in 20 ms hops over 40 ms windows. */
function envelope(samples: Float32Array, rate: number) {
  const hop = Math.round(rate * 0.02);
  const width = hop * 2;
  const out: number[] = [];
  for (let start = 0; start + width <= samples.length; start += hop) {
    let sum = 0;
    for (let i = start; i < start + width; i++)
      sum += samples[i]! * samples[i]!;
    out.push(Math.sqrt(sum / width));
  }
  return { values: out, hop };
}

/** Where the note is steady: [start, end) in samples, or null for a sound too short to measure. */
export function steadyPart(samples: Float32Array, rate: number) {
  const { values, hop } = envelope(samples, rate);
  if (!values.length) return null;
  const peak = Math.max(...values);
  if (!(peak > 0)) return null;
  for (const floorDb of [-20, -30]) {
    const floor = peak * 10 ** (floorDb / 20);
    const onset = values.findIndex((v) => v >= peak * 0.1);
    let first = onset + Math.round(0.15 / 0.02);
    // A slow attack (bowed, blown, a pad): start once it has stopped rising or is within 6 dB of its
    // peak. A plucked or struck note is already falling here.
    while (
      first + 1 < values.length &&
      values[first]! < peak * 0.5 &&
      values[first + 1]! > values[first]!
    )
      first++;
    let last = first;
    while (last + 1 < values.length && values[last + 1]! >= floor) last++;
    const start = first * hop;
    const end = Math.min(last * hop + hop * 2, start + Math.round(2 * rate));
    if (end - start >= 0.25 * rate) return { start, end };
  }
  return null;
}

// Only coefficients depend solely on stage length. Keep at most 8 MiB
// across the powers of two through the 48 kHz bench's largest transform.
// Each note still gets fresh data and an independent full measurement.
const stages = new Map<number, { cos: Float64Array; sin: Float64Array }>();

function twiddles(len: number) {
  const cached = stages.get(len);
  if (cached) return cached;
  const angle = (-2 * Math.PI) / len;
  const half = len >> 1;
  const cos = new Float64Array(half);
  const sin = new Float64Array(half);
  for (let j = 0; j < half; j++) {
    cos[j] = Math.cos(angle * j);
    sin[j] = Math.sin(angle * j);
  }
  const table = { cos, sin };
  if (len <= 2 ** 19) stages.set(len, table);
  return table;
}

/** In-place radix-2 FFT (forward). Separate from the code under test on purpose. */
function fft(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j]!, re[i]!];
      [im[i], im[j]] = [im[j]!, im[i]!];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    const { cos, sin } = twiddles(len);
    for (let i = 0; i < n; i += len)
      for (let j = 0; j < half; j++) {
        const a = i + j;
        const b = a + half;
        const vr = re[b]! * cos[j]! - im[b]! * sin[j]!;
        const vi = re[b]! * sin[j]! + im[b]! * cos[j]!;
        re[b] = re[a]! - vr;
        im[b] = im[a]! - vi;
        re[a] = re[a]! + vr;
        im[a] = im[a]! + vi;
      }
  }
}

// The wobble's short windows all have one length per note: their window is computed once.
const windows = new Map<number, Float64Array>();

function blackmanHarris(n: number) {
  const cached = windows.get(n);
  if (cached) return cached;
  const a = [0.35875, 0.48829, 0.14128, 0.01168];
  const w = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const x = (2 * Math.PI * i) / (n - 1);
    w[i] =
      a[0]! -
      a[1]! * Math.cos(x) +
      a[2]! * Math.cos(2 * x) -
      a[3]! * Math.cos(3 * x);
  }
  if (n <= 16_384) windows.set(n, w);
  return w;
}

/**
 * Log-magnitude spectrum of a Blackman-Harris-windowed segment, zero-padded `pad` times. The segment
 * is real, so it is packed into a complex transform half the size (even samples real, odd imaginary)
 * and the two halves are separated after: the same spectrum for half the FFT (18 December; the
 * bench's ruler test took over 5 seconds on a busy Mac).
 */
function spectrum(segment: Float32Array, pad: number) {
  const n = segment.length;
  let size = 1;
  while (size < n * pad) size <<= 1;
  const half = size >> 1;
  const re = new Float64Array(half);
  const im = new Float64Array(half);
  const w = blackmanHarris(n);
  for (let i = 0; i < n; i++) {
    if (i & 1) im[i >> 1] = segment[i]! * w[i]!;
    else re[i >> 1] = segment[i]! * w[i]!;
  }
  fft(re, im);
  // X[k] = E[k] + e^(−2πik/size)·O[k], where E and O are the even and odd samples' spectra:
  // E[k] = (Z[k] + conj Z[half−k]) / 2 and O[k] = (Z[k] − conj Z[half−k]) / 2i.
  const { cos, sin } = twiddles(size);
  const db = new Float64Array(half);
  for (let k = 0; k < half; k++) {
    const m = k === 0 ? 0 : half - k;
    const ar = re[k]!;
    const ai = im[k]!;
    const br = re[m]!;
    const bi = im[m]!;
    const er = (ar + br) / 2;
    const ei = (ai - bi) / 2;
    const or = (ai + bi) / 2;
    const oi = (br - ar) / 2;
    const xr = er + cos[k]! * or - sin[k]! * oi;
    const xi = ei + cos[k]! * oi + sin[k]! * or;
    db[k] = 10 * Math.log10(xr * xr + xi * xi + 1e-30);
  }
  return { db, binHz: 0 as number, size };
}

interface Peak {
  k: number;
  hz: number;
  db: number;
}

/**
 * The partial series of a segment, guided by `guess` (Hz of the first partial). Returns the fitted
 * f0 and B and the partials used, or null when fewer than two partials stand out.
 */
function partialFit(
  segment: Float32Array,
  rate: number,
  guess: number,
  options: { window: number; fixedB?: number },
  { db, size } = spectrum(segment, 4),
) {
  const binHz = rate / size;
  const limit = Math.min(db.length, Math.floor(8000 / binHz));
  let top = -Infinity;
  for (let i = 1; i < limit; i++) top = Math.max(top, db[i]!);
  const found: Peak[] = [];
  let f0 = guess;
  let B = options.fixedB ?? 0;
  let misses = 0;
  const maxHz = Math.min(16000, rate * 0.45);
  // The window's main lobe is about four unpadded bins either side; a search narrower than that
  // would sit inside the lobe of a low note's partial and never see a peak.
  const lobeHz = rate / segment.length;
  for (let k = 1; k <= 40 && misses < 4; k++) {
    const predicted = k * f0 * Math.sqrt(1 + B * k * k);
    if (predicted > maxHz) break;
    // Wide while only the file name guides the search, narrow once partials have been fitted.
    const width = found.length >= 2 ? 12 : options.window;
    const searchHz = Math.max(
      predicted * (2 ** (width / 1200) - 1),
      2.5 * lobeHz,
    );
    const aroundHz = Math.min(Math.max(searchHz, 12 * lobeHz), 0.45 * f0);
    const bin = (hz: number) => Math.round(hz / binHz);
    const lo = Math.max(1, bin(predicted - searchHz));
    const hi = Math.min(db.length - 2, bin(predicted + searchHz));
    if (hi - lo < 2) {
      misses++;
      continue;
    }
    let best = lo;
    for (let i = lo; i <= hi; i++) if (db[i]! > db[best]!) best = i;
    // A real partial: a local peak, not the search's edge, well above the level around it, and
    // within 60 dB of the loudest partial.
    const around = db
      .slice(
        Math.max(1, bin(predicted - aroundHz)),
        Math.min(db.length, bin(predicted + aroundHz) + 1),
      )
      .sort();
    const median = around[around.length >> 1]!;
    const isPeak =
      best > lo &&
      best < hi &&
      db[best]! >= db[best - 1]! &&
      db[best]! >= db[best + 1]! &&
      db[best]! - median > 10 &&
      db[best]! > top - 60;
    if (!isPeak) {
      misses++;
      continue;
    }
    misses = 0;
    const [a, b, c] = [db[best - 1]!, db[best]!, db[best + 1]!];
    const denom = a - 2 * b + c;
    const shift = denom === 0 ? 0 : (0.5 * (a - c)) / denom;
    found.push({ k, hz: (best + shift) * binHz, db: b });
    if (found.length >= 2) ({ f0, B } = fitSeries(found, options.fixedB));
    else f0 = found[0]!.hz / k / Math.sqrt(1 + B * k * k);
  }
  // A pure tone (a high note whose overtones are past hearing) has one partial: its fundamental.
  if (found.length === 1 && found[0]!.k === 1)
    return { f0: found[0]!.hz, B: 0, partials: 1, first: found[0]!.hz };
  if (found.length < 2) return null;
  const first = found.find((p) => p.k === 1)?.hz;
  return { ...fitSeries(found, options.fixedB), partials: found.length, first };
}

/** Least squares on (f_k/k)² = f0² + f0²·B·k², weighted toward the loud partials. */
function fitSeries(peaks: Peak[], fixedB?: number) {
  const loudest = Math.max(...peaks.map((p) => p.db));
  const weights = peaks.map((p) => 10 ** ((p.db - loudest) / 20));
  if (fixedB !== undefined) {
    let sum = 0;
    let total = 0;
    peaks.forEach((p, i) => {
      sum += weights[i]! * (p.hz / p.k / Math.sqrt(1 + fixedB * p.k * p.k));
      total += weights[i]!;
    });
    return { f0: sum / total, B: fixedB };
  }
  let sw = 0;
  let sx = 0;
  let sy = 0;
  let sxx = 0;
  let sxy = 0;
  peaks.forEach((p, i) => {
    const w = weights[i]!;
    const x = p.k * p.k;
    const y = (p.hz / p.k) ** 2;
    sw += w;
    sx += w * x;
    sy += w * y;
    sxx += w * x * x;
    sxy += w * x * y;
  });
  const det = sw * sxx - sx * sx;
  let intercept = sy / sw;
  let slope = 0;
  // Inharmonicity only from enough partials to tell a stretched string from noise in a few peaks.
  if (peaks.length >= 5 && det > 0) {
    slope = (sw * sxy - sx * sy) / det;
    intercept = (sy - slope * sx) / sw;
  }
  if (!(slope > 0) || !(intercept > 0)) {
    // Not a stretched string (or too few partials to say): a plain harmonic series.
    let sum = 0;
    peaks.forEach((p, i) => (sum += weights[i]! * (p.hz / p.k)));
    return { f0: sum / sw, B: 0 };
  }
  const f0 = Math.sqrt(intercept);
  return { f0, B: slope / intercept };
}

/** The reference pitch of a note, or null when it has no steady pitched part. */
export function measureReference(
  samples: Float32Array,
  rate: number,
  named: number,
): Reference | null {
  const part = steadyPart(samples, rate);
  if (!part) return null;
  const segment = samples.subarray(part.start, part.end);
  // The file name is only a guide: search ±80 cents of it.
  // The partial fit and the sub-octave check read the same long spectrum.
  const long = spectrum(segment, 4);
  const fit = partialFit(segment, rate, hzOf(named), { window: 80 }, long);
  if (!fit) return null;
  // With five or more partials the fit knows the string's stretch. With fewer it can't tell a
  // stretched string from a harmonic one, so the first partial's own peak is the better answer.
  const hz =
    fit.partials >= 5 || fit.first === undefined
      ? fit.f0 * Math.sqrt(1 + fit.B)
      : fit.first;

  // Wobble: short windows through the steady part, the inharmonicity held at the long fit's value.
  // 60 ms (or ten periods) follows a 6 Hz vibrato; a quarter-second window smoothed it away.
  const width = Math.round(Math.max(0.06, 10 / hz) * rate);
  const readings: number[] = [];
  for (
    let start = part.start;
    start + width <= part.end;
    start += Math.round(width / 2)
  ) {
    const short = partialFit(samples.subarray(start, start + width), rate, hz, {
      window: 30,
      fixedB: fit.B,
    });
    if (short) readings.push(cents(short.f0 * Math.sqrt(1 + fit.B), hz));
  }
  const mean =
    readings.reduce((s, v) => s + v, 0) / Math.max(1, readings.length);
  const wobble =
    readings.length >= 2
      ? Math.sqrt(
          readings.reduce((s, v) => s + (v - mean) ** 2, 0) / readings.length,
        )
      : Number.NaN;

  // A note with vibrato smears each partial into sidebands, and the long fit then follows whichever
  // sideband is loudest. Its pitch is the centre of the vibrato: the mean of the short windows.
  const pitch = wobble > STEADY_CENTS ? hz * 2 ** (mean / 1200) : hz;

  let sum = 0;
  for (const v of segment) sum += v * v;
  const { db, size } = long;
  const peakNear = (target: number) => {
    const binHz = rate / size;
    const lo = Math.max(1, Math.floor((target * 2 ** (-20 / 1200)) / binHz));
    const hi = Math.min(
      db.length - 1,
      Math.ceil((target * 2 ** (20 / 1200)) / binHz),
    );
    let best = -Infinity;
    for (let i = lo; i <= hi; i++) best = Math.max(best, db[i]!);
    return best;
  };
  // Lines halfway between the partials (½, 1½, 2½… times the note: an organ's 16-foot or quint rank)
  // make the waveform repeat an octave lower. Counted only where they stand 10 dB above the spectrum
  // around them, so a hammer's or a bow's noise doesn't count.
  const binHz = rate / size;
  const isLine = (target: number) => {
    const around = db
      .slice(
        Math.max(1, Math.floor((target * 0.8) / binHz)),
        Math.min(db.length, Math.ceil((target * 1.2) / binHz)),
      )
      .sort();
    return peakNear(target) - around[around.length >> 1]! > 10;
  };
  let harmonic = 0;
  let between = 0;
  for (let k = 1; k <= 8; k++) {
    if (k * pitch < rate * 0.45) harmonic += 10 ** (peakNear(k * pitch) / 10);
    const half = (k - 0.5) * pitch;
    if (half < rate * 0.45 && isLine(half))
      between += 10 ** (peakNear(half) / 10);
  }
  // Every organ sample carries 5% or more (up to more than the partials themselves); the other
  // instruments none, except the piano's top C8.
  const subOctave = between > 0.03 * harmonic;
  return {
    hz: pitch,
    midi: Math.round(midiOf(pitch)),
    centsFromNamed: cents(pitch, hzOf(named)),
    wobble,
    partials: fit.partials,
    inharmonicity: fit.B,
    start: part.start / rate,
    end: part.end / rate,
    level: Math.sqrt(sum / segment.length),
    subOctave,
    lowerLine: harmonic > 0 ? between / harmonic : 0,
  };
}
