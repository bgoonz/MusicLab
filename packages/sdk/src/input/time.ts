import * as Tone from "tone";

/**
 * Convert a wall-clock time (ms since the epoch, as performance.timeOrigin + performance.now())
 * into this page's audio timeline of *what was being heard* at that moment, so input lines up
 * with the `time` values clock callbacks give for scheduled sound.
 */
export function wallClockToAudioTime(at: number): number {
  const context = Tone.getContext().rawContext as unknown as AudioContext;
  const performanceTime = at - performance.timeOrigin;
  const stamp = context.getOutputTimestamp?.();
  if (
    stamp?.contextTime !== undefined &&
    stamp.performanceTime !== undefined &&
    stamp.performanceTime > 0
  ) {
    // contextTime is the audio being output at performanceTime.
    return stamp.contextTime + (performanceTime - stamp.performanceTime) / 1000;
  }
  return (
    context.currentTime -
    (context.outputLatency || 0) -
    (performance.now() - performanceTime) / 1000
  );
}

/**
 * The other way: a time on this page's audio timeline (lab.clock and lab.sound times) as wall-clock
 * ms, for asking the app to start something (a take) at the moment that sound is heard.
 */
export function audioTimeToWallClock(time: number): number {
  const context = Tone.getContext().rawContext as unknown as AudioContext;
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
