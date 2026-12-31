/**
 * Beats from a musician's taps. A person tapping along is right about which pulse it is and wrong by
 * 20 to 50 ms on every tap, and now and then misses one. So the taps are not used as beats: each beat is
 * read off a short straight line through the taps around it, which takes most of the jitter out, follows
 * a band that speeds up or slows down, and fills a missed tap.
 *
 * Pure: times in seconds of the recording (the song's own clock, not the wall clock: a song slowed for
 * practice is tapped slowly).
 */

/** Taps closer than this (seconds) are one tap (a bounce). */
const BOUNCE = 0.12;
/** How many beats either side weigh on a beat's place (one standard deviation). */
const AROUND = 2;

export interface TappedBeats {
  /** The beats, one for every beat from the first tap to the last, missed ones filled. */
  beats: number[];
  /** Seconds a beat lasts, in the middle of the taps. */
  period: number;
}

/** Fewer than four taps, or taps too ragged to count, give null. */
export function beatsFromTaps(taps: readonly number[]): TappedBeats | null {
  const times = [...taps]
    .filter((t) => Number.isFinite(t))
    .sort((a, b) => a - b)
    .filter((t, i, all) => !i || t - all[i - 1]! >= BOUNCE);
  if (times.length < 4) return null;
  const gaps = times.slice(1).map((t, i) => t - times[i]!);
  const sorted = [...gaps].sort((a, b) => a - b);
  // The usual gap is one beat; a longer one is a tap or two missed.
  const period = sorted[Math.floor((sorted.length - 1) / 2)]!;
  if (!(period > 0.15 && period < 3)) return null;
  // Which beat each tap is: counted on from the one before, at the pace of the taps just before it.
  const index = [0];
  let pace = period;
  for (let i = 0; i < gaps.length; i++) {
    const steps = Math.max(1, Math.round(gaps[i]! / pace));
    if (steps > 4) return null;
    index.push(index[i]! + steps);
    const one = gaps[i]! / steps;
    // Only a gap near the pace moves it: a stumble does not.
    if (Math.abs(Math.log(one / pace)) < 0.25) pace += 0.3 * (one - pace);
  }
  const beats: number[] = [];
  for (let b = 0; b <= index.at(-1)!; b++) {
    let sw = 0;
    let sx = 0;
    let sy = 0;
    let sxx = 0;
    let sxy = 0;
    for (let i = 0; i < times.length; i++) {
      const x = index[i]! - b;
      const w = Math.exp(-0.5 * (x / AROUND) ** 2);
      sw += w;
      sx += w * x;
      sy += w * times[i]!;
      sxx += w * x * x;
      sxy += w * x * times[i]!;
    }
    const mx = sx / sw;
    const my = sy / sw;
    const spread = sxx - sw * mx * mx;
    // A slope near the taps' own pace, so the two taps at an end can't tilt the line.
    const prior = 0.5;
    const slope = (sxy - sw * mx * my + prior * period) / (spread + prior);
    beats.push(my - slope * mx);
  }
  for (let b = 1; b < beats.length; b++)
    if (beats[b]! - beats[b - 1]! < 0.1) return null;
  return { beats, period };
}
