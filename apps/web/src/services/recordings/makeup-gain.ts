/**
 * Make-up gain for a quiet recording: raise it so its loudest sample sits at -6 dBFS, by at most
 * +30 dB, and never lower it. -6 rather than -3 leaves room for a second looper layer: two layers
 * at -6 can't add up past full scale. One gain for the whole recording, so nothing is compressed or clipped:
 * it sounds as it was played, only louder.
 *
 * Why recordings are quiet: the app's microphone has automatic gain off (services/sound/raw-mic.ts, so
 * the pitch and timing tools hear the real level), and the iPhone records in measurement mode,
 * which has a lower input level than calls or voice memos. A dynamic microphone (an SM57) on an
 * interface with no preamp gain is quieter still (-30 to -40 dBFS).
 *
 * The gain doesn't change how loud the playing is against the room's noise; it raises both. The cap
 * is for a take with nothing played in it: +30 dB brings a -60 dBFS room only to -30 dBFS.
 */

/** The loudest sample after make-up: -6 dBFS. */
export const MAKEUP_TARGET = 10 ** (-6 / 20);
/** At most +30 dB. */
export const MAKEUP_MAX = 10 ** (30 / 20);

/** The loudest magnitude in `data`. */
export function peakOf(data: ArrayLike<number>): number {
  let peak = 0;
  for (let i = 0; i < data.length; i++) {
    const v = Math.abs(data[i]!);
    if (v > peak) peak = v;
  }
  return peak;
}

/**
 * The gain (≥ 1) that brings `peak` up to the target, capped at +30 dB. 1 for silence or for
 * anything already loud enough. `uncertainty`: how far the true peak may be above `peak` (stored
 * peaks are rounded), so the result never pushes the true peak past the target.
 */
export function makeupGain(peak: number, uncertainty = 0): number {
  const loudest = peak + uncertainty;
  if (!(peak > 0) || !Number.isFinite(loudest)) return 1;
  return Math.max(1, Math.min(MAKEUP_MAX, MAKEUP_TARGET / loudest));
}

/** Multiply `data` by `gain` in place; returns the new peak. */
export function applyGain(data: Float32Array, gain: number): number {
  if (gain !== 1) for (let i = 0; i < data.length; i++) data[i]! *= gain;
  return peakOf(data);
}

/** A gain as whole decibels, for a label ("+18 dB"). */
export function gainDb(gain: number): number {
  return Math.round(20 * Math.log10(Math.max(gain, 1e-6)));
}
