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
