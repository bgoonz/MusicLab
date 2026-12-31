import * as Tone from "tone";
import {
  browserContext,
  clockShift,
  outputTimeToWallClock,
} from "./output-time";

/**
 * Convert a wall-clock time from the app (ms since the epoch: performance.timeOrigin +
 * performance.now() + clockShift())
 * into this page's audio timeline of *what was being heard* at that moment, so input lines up
 * with the `time` values clock callbacks give for scheduled sound.
 */
export function wallClockToAudioTime(at: number): number {
  const context = browserContext(Tone.getContext().rawContext);
  const performanceTime = at - clockShift() - performance.timeOrigin;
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
  const context = browserContext(Tone.getContext().rawContext);
  return outputTimeToWallClock(context, time) + clockShift();
}

/**
 * When this page's audio clock reaches `time`, as wall-clock ms: earlier than it is heard by the output's
 * delay. For what the app plays through an output delay of its own (lab.takes, the reference recording):
 * started at the moment the tool's sound is heard, it would be heard one delay after it.
 */
export function clockTimeToWallClock(time: number): number {
  const now = performance.timeOrigin + performance.now() + clockShift();
  return now + (time - Tone.getContext().rawContext.currentTime) * 1000;
}

/** The other way: what this page's audio clock says at that wall-clock moment. */
export function wallClockToClockTime(at: number): number {
  const now = performance.timeOrigin + performance.now() + clockShift();
  return Tone.getContext().rawContext.currentTime + (at - now) / 1000;
}
