/** The longest pause between taps that still counts: just over a beat at 20 BPM. */
const TAP_PAUSE_MS = 3300;

/**
 * Tap tempo, one tap at a time: give it the earlier taps and the time of this one (ms). A tempo shows
 * from the second tap, down to 20 BPM. One stumbled tap is left out of the average (gaps more than a
 * quarter off the middle gap don't count), and two taps in a row at a new speed start again from there.
 */
export function tapTempo(
  earlier: readonly number[],
  now: number,
): { taps: number[]; bpm: number | null } {
  const last = earlier.at(-1);
  let taps =
    last !== undefined && now - last <= TAP_PAUSE_MS && now > last
      ? [...earlier, now].slice(-8)
      : [now];
  if (taps.length < 2) return { taps, bpm: null };
  const gapsOf = (times: number[]) =>
    times.slice(1).map((t, i) => t - times[i]!);
  const middle = (values: number[]) => {
    const sorted = [...values].sort((a, b) => a - b);
    const half = sorted.length >> 1;
    return sorted.length % 2
      ? sorted[half]!
      : (sorted[half - 1]! + sorted[half]!) / 2;
  };
  const near = (gap: number, target: number) =>
    Math.abs(gap - target) <= target * 0.25;
  let gaps = gapsOf(taps);
  if (gaps.length >= 4) {
    const [a, b] = gaps.slice(-2) as [number, number];
    const before = middle(gaps.slice(0, -2));
    // A new tempo: the last two gaps agree with each other and not with what came before.
    if (near(a, b) && !near(a, before) && !near(b, before)) {
      taps = taps.slice(-3);
      gaps = gapsOf(taps);
    }
  }
  const mid = middle(gaps);
  let kept = gaps.filter((gap) => near(gap, mid));
  // Two gaps too far apart to agree on a middle: the last one is the tempo being tapped now.
  if (!kept.length) kept = gaps.slice(-1);
  return {
    taps,
    bpm: 60_000 / (kept.reduce((a, b) => a + b, 0) / kept.length),
  };
}
