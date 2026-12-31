/**
 * The arithmetic behind an instrument drone (lab.sound.drone with `instrument`). A sampled note
 * lasts about four seconds, so the drone plays its steady middle again and again, each copy fading
 * in while the one before fades out, so it never runs out and never clicks. The SDK's sound.ts does
 * the playing; these parts are pure so they can be tested.
 */

/** Where in a sample a drone loops: skip the attack, stop before the release tail. */
export interface LoopPlan {
  /** Seconds into the sample each copy starts from. */
  from: number;
  /** Seconds each copy plays, crossfades included. */
  length: number;
  /** Seconds each copy fades in and out over; copies overlap by this much. */
  overlap: number;
  /** Seconds from one copy's start to the next one's. */
  every: number;
}

/**
 * The loop for a sample `duration` seconds long. Rendered sustaining samples are about 4.8 s: a
 * held note of 4 s and a release tail. Very short samples still get a loop, from their middle.
 */
export function loopPlan(duration: number): LoopPlan {
  const from = Math.min(0.6, duration * 0.15);
  const end = Math.max(from + 0.2, duration - Math.min(1, duration * 0.25));
  const length = end - from;
  const overlap = Math.min(0.5, length / 3);
  return { from, length, overlap, every: length - overlap };
}

/** The part of a gain a copy's fades use. */
interface FadeGain {
  setValueAtTime(value: number, time: number): unknown;
  linearRampToValueAtTime(value: number, time: number): unknown;
}

/** Straight pieces each fade is drawn with. */
const FADE_STEPS = 16;

/**
 * One copy's level, from when it starts (`at`) to its end, for a sample played at `rate`. The gain starts
 * at 0. The loop is cut at set times, not at whole vibrations, so at a join the two copies are out of step
 * with each other (measured on the real samples: hardly correlated) and their powers add. So the fades are
 * equal-power, a quarter sine: straight ones would dip 3 dB halfway, a slow pulse just like the one a player
 * listens for when tuning to the drone.
 */
export function fadeCopy(gain: FadeGain, plan: LoopPlan, at: number, rate = 1) {
  const heard = (seconds: number) => at + seconds / rate;
  const level = (step: number) => Math.sin((step / FADE_STEPS) * (Math.PI / 2));
  gain.setValueAtTime(0, at);
  for (let i = 1; i <= FADE_STEPS; i++)
    gain.linearRampToValueAtTime(
      level(i),
      heard((plan.overlap * i) / FADE_STEPS),
    );
  gain.setValueAtTime(1, heard(plan.every));
  for (let i = 1; i <= FADE_STEPS; i++)
    gain.linearRampToValueAtTime(
      level(FADE_STEPS - i),
      heard(plan.every + (plan.overlap * i) / FADE_STEPS),
    );
}

/**
 * The rendered note to play `frequency` from, and the playback rate that makes it sound at exactly
 * that frequency (not the nearest equal-tempered note, so pure intervals stay pure).
 */
export function sampleFor(notes: readonly number[], frequency: number) {
  const midi = 69 + 12 * Math.log2(frequency / 440);
  let best = notes[0]!;
  for (const note of notes)
    if (Math.abs(note - midi) < Math.abs(best - midi)) best = note;
  const base = 440 * 2 ** ((best - 69) / 12);
  return { note: best, rate: frequency / base };
}
