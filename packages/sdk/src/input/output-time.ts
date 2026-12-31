/**
 * Up to this many ms from the real time, a page's clock is left alone. More than hours of a computer's clock being
 * corrected adds up to: the app's page and a tool's frame pass a limit at different moments, and until both have,
 * they would disagree by all of it. A sleep is longer.
 */
const CLOCK_APART_MS = 1_000;
let shift = 0;

/**
 * Ms to add to this page's own time (performance.timeOrigin + performance.now()) in a message between the
 * app's page and a tool's frame, and to take off one that arrives. `performance.now()` stops while some
 * devices sleep, so a page opened before a sleep runs behind a frame opened after it, by as long as the
 * sleep. Date.now() is the same in both. It is 0 unless this page is further than CLOCK_APART_MS from it,
 * and then stays as it is, so times never jitter with Date.now(). Within a page, use the page's own time.
 */
export function clockShift(): number {
  const apart = Date.now() - performance.timeOrigin - performance.now();
  if (Math.abs(apart - shift) > CLOCK_APART_MS)
    shift = Math.abs(apart) > CLOCK_APART_MS ? apart : 0;
  return shift;
}

/**
 * The browser's own context behind Tone's. Tone's is standardized-audio-context's wrapper, which has neither
 * `getOutputTimestamp` nor `outputLatency`, so what the browser reports is only on the one behind it.
 */
export function browserContext(raw: unknown): AudioContext {
  return (
    (raw as { _nativeContext?: AudioContext })._nativeContext ??
    (raw as AudioContext)
  );
}

/**
 * Wall-clock milliseconds when audio scheduled for `time` (seconds on this context)
 * comes out of the speakers. No Tone import: the host page is not inside Tone, and
 * the tool's clock is. One formula, so a latency measurement and the click that
 * uses it cannot drift apart.
 */
export function outputTimeToWallClock(
  context: AudioContext,
  time: number,
): number {
  const stamp = context.getOutputTimestamp?.();
  if (
    stamp?.contextTime !== undefined &&
    stamp.performanceTime !== undefined &&
    stamp.performanceTime > 0
  ) {
    return (
      performance.timeOrigin +
      stamp.performanceTime +
      (time - stamp.contextTime) * 1000
    );
  }
  return (
    performance.timeOrigin +
    performance.now() +
    (time - context.currentTime + (context.outputLatency || 0)) * 1000
  );
}
