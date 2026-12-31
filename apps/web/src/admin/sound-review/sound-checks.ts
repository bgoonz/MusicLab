/**
 * The machine's ear for the sound review page (docs/features/tools/sound-review.md): loudness, clipping and
 * "thin" tone, measured on a rendered clip's samples. Pure, so scripts/sound-review/render.ts, the
 * page and the tests share it. It finds what is worth a listen; it does not judge how anything sounds.
 */

/** Above this the SDK's soft clipper reshapes the signal (SOFT_CLIP_KNEE in packages/sdk/src/sound/sound.ts). */
export const HOT_LEVEL = 0.8;
/** A run of three or more equal samples at or above this is a flattened top. */
const FLAT_LEVEL = 0.98;

export interface Measures {
  seconds: number;
  /** ITU-R BS.1770-4 integrated loudness in LUFS, or null when there is nothing to hear. */
  lufs: number | null;
  /** The largest sample, 1 = full scale. */
  peak: number;
  /** The share of samples above HOT_LEVEL (0–1). */
  hot: number;
  /** Flattened tops: runs of 3+ identical samples at full scale or close. */
  flat: number;
  /** The longest silence between the first sound and the last, in seconds. */
  gap: number;
}

export interface ToneShape {
  /** The fundamental's share of the power in all its harmonics (1 = a pure sine). */
  share: number;
  /** How much the harmonics move against each other over the held note, in dB (0 = frozen). */
  movement: number;
}

// ---------- loudness ----------

interface Biquad {
  b0: number;
  b1: number;
  b2: number;
  a1: number;
  a2: number;
}

/** The two K-weighting filters of BS.1770 (a high shelf, then a high pass) at any sample rate. */
function kWeighting(rate: number): [Biquad, Biquad] {
  const shelfK = Math.tan((Math.PI * 1681.974450955533) / rate);
  const shelfQ = 0.7071752369554196;
  const vh = 10 ** (3.999843853973347 / 20);
  const vb = vh ** 0.4996667741545416;
  const shelfA0 = 1 + shelfK / shelfQ + shelfK * shelfK;
  const passK = Math.tan((Math.PI * 38.13547087602444) / rate);
  const passQ = 0.5003270373238773;
  const passA0 = 1 + passK / passQ + passK * passK;
  return [
    {
      b0: (vh + (vb * shelfK) / shelfQ + shelfK * shelfK) / shelfA0,
      b1: (2 * (shelfK * shelfK - vh)) / shelfA0,
      b2: (vh - (vb * shelfK) / shelfQ + shelfK * shelfK) / shelfA0,
      a1: (2 * (shelfK * shelfK - 1)) / shelfA0,
      a2: (1 - shelfK / shelfQ + shelfK * shelfK) / shelfA0,
    },
    {
      b0: 1,
      b1: -2,
      b2: 1,
      a1: (2 * (passK * passK - 1)) / passA0,
      a2: (1 - passK / passQ + passK * passK) / passA0,
    },
  ];
}

function filter(input: ArrayLike<number>, f: Biquad) {
  const out = new Float64Array(input.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < input.length; i++) {
    const x = input[i]!;
    const y = f.b0 * x + f.b1 * x1 + f.b2 * x2 - f.a1 * y1 - f.a2 * y2;
    out[i] = y;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
  }
  return out;
}

const lufsOf = (power: number) => -0.691 + 10 * Math.log10(power);

/**
 * Integrated loudness (BS.1770-4): K-weighted, 400 ms blocks every 100 ms, blocks under −70 LUFS and
 * then 10 LU under the rest left out. Channels add (as in the standard for left and right).
 */
export function integratedLoudness(
  channels: ArrayLike<number>[],
  rate: number,
): number | null {
  const weighted = channels.map((channel) => {
    const [shelf, pass] = kWeighting(rate);
    return filter(filter(channel, shelf), pass);
  });
  const length = weighted[0]?.length ?? 0;
  const block = Math.round(rate * 0.4);
  const hop = Math.round(rate * 0.1);
  const powers: number[] = [];
  for (let start = 0; start + block <= length; start += hop) {
    let power = 0;
    for (const channel of weighted) {
      let sum = 0;
      for (let i = start; i < start + block; i++)
        sum += channel[i]! * channel[i]!;
      power += sum / block;
    }
    powers.push(power);
  }
  const mean = (list: number[]) =>
    list.reduce((sum, p) => sum + p, 0) / list.length;
  const audible = powers.filter((p) => p > 0 && lufsOf(p) > -70);
  if (!audible.length) return null;
  const relative = lufsOf(mean(audible)) - 10;
  const loud = audible.filter((p) => lufsOf(p) > relative);
  return lufsOf(mean(loud.length ? loud : audible));
}

// ---------- clipping ----------

export function clippingOf(channels: ArrayLike<number>[]) {
  let peak = 0;
  let hot = 0;
  let flat = 0;
  let total = 0;
  for (const channel of channels) {
    let run = 1;
    for (let i = 0; i < channel.length; i++) {
      const size = Math.abs(channel[i]!);
      if (size > peak) peak = size;
      if (size > HOT_LEVEL) hot++;
      total++;
      if (i > 0 && channel[i] === channel[i - 1] && size >= FLAT_LEVEL) {
        run++;
        if (run === 3) flat++;
      } else run = 1;
    }
  }
  return { peak, hot: total ? hot / total : 0, flat };
}

/** The longest stretch under −60 dBFS with sound both before and after it, in seconds. */
export function longestGap(channels: ArrayLike<number>[], rate: number) {
  const step = Math.round(rate * 0.05);
  const length = channels[0]?.length ?? 0;
  let longest = 0;
  let quiet = 0;
  let heard = false;
  for (let at = 0; at < length; at += step) {
    const end = Math.min(length, at + step);
    let loud = false;
    for (const channel of channels)
      for (let i = at; i < end && !loud; i++)
        loud = Math.abs(channel[i]!) > 0.001;
    if (!loud) quiet += end - at;
    else {
      if (heard) longest = Math.max(longest, quiet);
      heard = true;
      quiet = 0;
    }
  }
  return longest / rate;
}

export function measureClip(
  channels: ArrayLike<number>[],
  rate: number,
): Measures {
  return {
    seconds: (channels[0]?.length ?? 0) / rate,
    lufs: integratedLoudness(channels, rate),
    ...clippingOf(channels),
    gap: longestGap(channels, rate),
  };
}

// ---------- thin tone ----------

/** In-place radix-2 FFT (forward). */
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
    const angle = (-2 * Math.PI) / len;
    const half = len >> 1;
    const cos = new Float64Array(half);
    const sin = new Float64Array(half);
    for (let j = 0; j < half; j++) {
      cos[j] = Math.cos(angle * j);
      sin[j] = Math.sin(angle * j);
    }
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

/** Power spectrum of a Hann-windowed stretch, zero-padded to `size`. */
function spectrum(
  samples: ArrayLike<number>,
  from: number,
  length: number,
  size: number,
) {
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  for (let i = 0; i < length; i++)
    re[i] =
      samples[from + i]! *
      (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (length - 1)));
  fft(re, im);
  const power = new Float64Array(size >> 1);
  for (let i = 0; i < power.length; i++)
    power[i] = re[i]! * re[i]! + im[i]! * im[i]!;
  return power;
}

/** The power near harmonic k of f0 (±width, as a fraction), for k = 1… up to 10 kHz. */
function harmonics(
  power: Float64Array,
  binHz: number,
  f0: number,
  width: number,
  most: number,
) {
  const out: number[] = [];
  for (let k = 1; k <= most && k * f0 < 10_000; k++) {
    let sum = 0;
    const lo = Math.floor((k * f0 * (1 - width)) / binHz);
    const hi = Math.ceil((k * f0 * (1 + width)) / binHz);
    for (let i = lo; i <= hi && i < power.length; i++) sum += power[i]!;
    out.push(sum);
  }
  return out;
}

/**
 * How pure and how still a held note is, between `from` and `to` seconds. Calibrated on the drone
 * instruments Bryan called sine-like (11 December): the old cello, double bass and clarinet renders
 * had a fundamental of 56–64% of the harmonics at octave 3 and barely moved (0.1–1.1 dB); the
 * recordings that replaced them keep a strong fundamental in the basses but move 1.5–2.6 dB.
 * Null when the note is too short or silent.
 */
export function toneShape(
  samples: ArrayLike<number>,
  rate: number,
  midi: number,
  from = 0.4,
  to = 2.6,
): ToneShape | null {
  const f0 = 440 * 2 ** ((midi - 69) / 12);
  const start = Math.floor(from * rate);
  const end = Math.min(samples.length, Math.floor(to * rate));
  const window = 8192;
  if (end - start < window * 2) return null;

  // Share: one long window, so each harmonic is narrow.
  const length = Math.min(end - start, Math.floor(2 * rate));
  let size = 1;
  while (size < length) size <<= 1;
  size <<= 1;
  const long = harmonics(
    spectrum(samples, start, length, size),
    rate / size,
    f0,
    0.03,
    Infinity,
  );
  const total = long.reduce((sum, p) => sum + p, 0);
  if (!(total > 0)) return null;

  // Movement: each strong harmonic's share of the frame, and how much that share wanders.
  const frames: number[][] = [];
  for (let at = start; at + window <= end; at += 2048)
    frames.push(
      harmonics(
        spectrum(samples, at, window, window * 2),
        rate / (window * 2),
        f0,
        0.04,
        16,
      ),
    );
  const means = frames[0]!.map(
    (_, k) => frames.reduce((sum, f) => sum + f[k]!, 0) / frames.length,
  );
  const strongest = Math.max(...means);
  const counted = means
    .map((mean, k) => ({ mean, k }))
    .filter(({ mean }) => mean > strongest * 0.001)
    .sort((a, b) => b.mean - a.mean)
    .slice(0, 8);
  const totals = frames.map((f) => f.reduce((sum, p) => sum + p, 0));
  let movement = 0;
  let weights = 0;
  for (const { mean, k } of counted) {
    const series = frames.map(
      (f, i) =>
        10 * Math.log10(f[k]! + 1e-20) - 10 * Math.log10(totals[i]! + 1e-20),
    );
    const average = series.reduce((sum, v) => sum + v, 0) / series.length;
    const spread = Math.sqrt(
      series.reduce((sum, v) => sum + (v - average) ** 2, 0) / series.length,
    );
    const weight = Math.sqrt(mean);
    movement += spread * weight;
    weights += weight;
  }
  return {
    share: long[0]! / total,
    movement: weights ? movement / weights : 0,
  };
}
