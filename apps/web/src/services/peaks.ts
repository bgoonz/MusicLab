/**
 * Loudness bars for a waveform: the loudest sample in each bucket. One loop for takes, the /audio
 * page, the media panel and the looper. The callers differ only in the two rules below, and the
 * stored shapes depend on them, so they are arguments rather than one choice for everybody.
 */
export interface PeakRules {
  /**
   * "whole": every bucket is the same whole number of samples, and samples after the last full
   * bucket are left out (files the person opened; a few samples at the end don't show).
   * "fractional": bucket edges fall between samples, so every sample lands in a bucket (stored
   * take and looper peaks).
   */
  edges: "whole" | "fractional";
  /** Clip to 0–1 and round to three decimals: the shape stored with takes and looper layers. */
  round?: boolean;
}

/** One stored peak: 0–1, three decimals. */
export function roundPeak(peak: number): number {
  return Math.round(Math.min(1, Math.max(0, peak)) * 1000) / 1000;
}

/** The loudest magnitude per bucket across all `channels` (which share one length). */
export function bucketPeaks(
  channels: readonly ArrayLike<number>[],
  buckets: number,
  rules: PeakRules,
): number[] {
  const length = channels[0]?.length ?? 0;
  if (!length || buckets <= 0) return [];
  const whole = rules.edges === "whole";
  const step = whole
    ? Math.max(1, Math.floor(length / buckets))
    : length / Math.min(buckets, length);
  const count = whole
    ? Math.min(buckets, Math.ceil(length / step))
    : Math.min(buckets, length);
  const peaks: number[] = [];
  for (let b = 0; b < count; b++) {
    const from = whole ? b * step : Math.floor(b * step);
    const to = whole
      ? Math.min(length, from + step)
      : Math.floor((b + 1) * step);
    let peak = 0;
    for (const channel of channels) {
      for (let i = from; i < to; i++) {
        const v = Math.abs(channel[i]!);
        if (v > peak) peak = v;
      }
    }
    peaks.push(rules.round ? roundPeak(peak) : peak);
  }
  return peaks;
}
