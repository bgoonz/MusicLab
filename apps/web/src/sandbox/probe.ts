/**
 * Hearing a known sound, however faintly: the maths of the automatic sound check (sound-check.ts).
 *
 * The app plays a few short rising chirps at known times while the microphone records. Comparing the
 * recording with the chirp itself (a matched filter) finds it far below what a listener would notice, so it
 * works with a quiet speaker, in a room with some noise, and with the little that leaks out of headphones.
 * The gaps between chirps are uneven, so a steady outside sound can't line up with them. Pure functions only.
 */

/** Seconds a chirp lasts, and the pitches it sweeps (within what phone speakers and headset mics carry). */
export const CHIRP_SECONDS = 0.05;
const CHIRP_FROM = 1_200;
const CHIRP_TO = 6_000;

/** Seconds between chirps. */
const GAPS = [0.47, 0.58, 0.43, 0.53, 0.5] as const;
/** The longest delay looked for, in seconds: slow Bluetooth both ways. */
export const LONGEST_DELAY = 0.8;

/** When to play `count` chirps, starting at `start` (seconds). */
export function probeTimes(start: number, count = 5): number[] {
  const times = [start];
  for (let i = 1; i < count; i++)
    times.push(times[i - 1]! + GAPS[(i - 1) % GAPS.length]!);
  return times;
}

/** The chirp as samples, with soft ends: its sine (what is played) and its cosine (to find it at any phase). */
export function chirp(sampleRate: number): { sin: Float32Array; cos: Float32Array } {
  const length = Math.round(CHIRP_SECONDS * sampleRate);
  const sin = new Float32Array(length);
  const cos = new Float32Array(length);
  const edge = length * 0.15;
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    const phase =
      2 *
      Math.PI *
      (CHIRP_FROM * t + ((CHIRP_TO - CHIRP_FROM) * t * t) / (2 * CHIRP_SECONDS));
    const ends = Math.min(1, (i + 0.5) / edge, (length - i - 0.5) / edge);
    const level = 0.5 - 0.5 * Math.cos(Math.PI * ends);
    sin[i] = level * Math.sin(phase);
    cos[i] = level * Math.cos(phase);
  }
  return { sin, cos };
}

/** An in-place complex FFT (radix 2). `inverse` leaves out the 1/n. */
function fft(re: Float64Array, im: Float64Array, inverse: boolean) {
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
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1;
    const angle = ((inverse ? 2 : -2) * Math.PI) / size;
    for (let k = 0; k < half; k++) {
      const wr = Math.cos(angle * k);
      const wi = Math.sin(angle * k);
      for (let a = k; a < n; a += size) {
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

/** How strongly the chirp is heard at each delay (in samples) after the start of `samples`. */
function matched(
  samples: Float32Array,
  probe: { sin: Float32Array; cos: Float32Array },
  delays: number,
): Float64Array {
  let size = 1;
  while (size < delays + probe.sin.length) size <<= 1;
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  re.set(samples.subarray(0, Math.min(samples.length, delays + probe.sin.length)));
  const pr = new Float64Array(size);
  const pi = new Float64Array(size);
  pr.set(probe.cos);
  pi.set(probe.sin);
  fft(re, im, false);
  fft(pr, pi, false);
  for (let i = 0; i < size; i++) {
    const r = re[i]! * pr[i]! + im[i]! * pi[i]!;
    im[i] = im[i]! * pr[i]! - re[i]! * pi[i]!;
    re[i] = r;
  }
  fft(re, im, true);
  const heard = new Float64Array(delays);
  for (let i = 0; i < delays; i++) heard[i] = Math.hypot(re[i]!, im[i]!);
  return heard;
}

export const median = (values: ArrayLike<number>): number => {
  const sorted = Float64Array.from(values).sort();
  const middle = sorted.length >> 1;
  if (!sorted.length) return 0;
  return sorted.length % 2
    ? sorted[middle]!
    : (sorted[middle - 1]! + sorted[middle]!) / 2;
};

const largest = (values: Float64Array, from = 0, to = values.length) => {
  let at = from;
  for (let i = from + 1; i < to; i++) if (values[i]! > values[at]!) at = i;
  return at;
};

/** How much the chirp must stand above everything else heard. Noise alone stays under 3. */
const CLEAR = 4;

export interface Heard {
  /** Seconds from each chirp's playing to its arriving in the recording, or null when not heard clearly. */
  delay: number | null;
  /** How much the delays differ (median absolute deviation, seconds). */
  spread: number;
  /** Chirps heard at that delay, and chirps played. */
  heard: number;
  played: number;
  /** How far the chirp stood above the rest (the details under a failed check). */
  clarity: number;
}

/**
 * Find the chirps in a recording. `recording[0]` was captured at `startedAt`, and `times` says when each
 * chirp was scheduled, all on the recording context's own clock.
 */
export function findProbes(
  recording: Float32Array,
  startedAt: number,
  times: readonly number[],
  sampleRate: number,
): Heard {
  const probe = chirp(sampleRate);
  const delays = Math.round(LONGEST_DELAY * sampleRate);
  const windows = times.map((time) =>
    matched(
      recording.subarray(Math.max(0, Math.round((time - startedAt) * sampleRate))),
      probe,
      delays,
    ),
  );
  const together = new Float64Array(delays);
  for (const heard of windows) {
    // Each chirp counts the same, so one bang can't decide it.
    const floor = median(heard) || 1;
    for (let i = 0; i < delays; i++) together[i]! += heard[i]! / floor;
  }
  for (let i = 0; i < delays; i++) together[i]! /= windows.length;
  const loudest = largest(together);
  const clarity = together[loudest]! / (median(together) || 1);
  const none = { delay: null, spread: 0, played: times.length, clarity };
  if (!(clarity >= CLEAR)) return { ...none, heard: 0 };
  // The sound itself, not a louder echo of it off a wall or a desk just after.
  const early = Math.max(0, loudest - Math.round(0.008 * sampleRate));
  let first = loudest;
  for (let i = early; i < loudest; i++)
    if (
      together[i]! >= 0.6 * together[loudest]! &&
      together[i]! >= (together[i - 1] ?? 0) &&
      together[i]! >= together[i + 1]!
    ) {
      first = i;
      break;
    }
  const near = Math.round(0.003 * sampleRate);
  const found: number[] = [];
  for (const heard of windows) {
    const at = largest(heard, Math.max(0, first - near), Math.min(delays, first + near + 1));
    if (heard[at]! >= 3 * median(heard)) found.push(at / sampleRate);
  }
  if (found.length < Math.max(3, Math.ceil(times.length * 0.6)))
    return { ...none, heard: found.length };
  const delay = median(found);
  return {
    delay,
    spread: median(found.map((value) => Math.abs(value - delay))),
    heard: found.length,
    played: times.length,
    clarity,
  };
}
