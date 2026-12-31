/**
 * The tuner's listening path, run on a recording with the real code:
 *
 * - The app (apps/web/src/sandbox/input.ts): the microphone worklet hands over the last 8192
 *   samples every 1024, `detectPitch` reads each, and readings with clarity 0.85 or more go to the
 *   tool as `lab.mic.onPitch` (named by the nearest equal-tempered note at A = 440 Hz).
 * - The Chromatic Tuner's `<lab-tuner>` (packages/sdk/src/ui/elements/instruments/tuner.ts): the pitch
 *   follower (a 3-reading median and a 250 ms ease), the note hold (stays on a note until the pitch
 *   is 58 cents away) and the idle after 400 ms without a reading. What it shows is "displayed".
 *
 * Only the timer is simulated: time is the audio's own, so a run takes as long as the arithmetic.
 */
import { detectPitch } from "../../../packages/sdk/src/input/pitch";
import {
  createPitchFollower,
  holdNote,
} from "../../../packages/sdk/src/input/tuner-follow";
import { centsFromNote, tune } from "../../../packages/sdk/src/theory/tuning";

export const WINDOW = 8192;
export const HOP = 1024;
const CLARITY = 0.85;

export interface Reading {
  /** Seconds into the file (the middle of the frame, as the app dates it). */
  time: number;
  hz: number;
  clarity: number;
  midi: number;
}

export interface Shown {
  time: number;
  /** The note on the tuner's display. */
  midi: number;
  /** The smoothed frequency behind the needle and the cents number. */
  hz: number;
}

export interface Heard {
  /** Frames the tuner looked at while the note sounded (within 20 dB of its steady level). */
  sounding: number;
  /** Of those, frames that gave a reading. */
  heard: number;
  readings: Reading[];
  shown: Shown[];
}

/**
 * Listen to `samples` (the note starts after 8192 samples of silence, as a microphone that was
 * already open) for at most `seconds`. `level` is the note's steady RMS, for counting sounding frames.
 */
export function listen(
  samples: Float32Array,
  rate: number,
  options: { seconds: number; level: number },
): Heard {
  const span = Math.min(samples.length, Math.round(options.seconds * rate));
  const padded = new Float32Array(WINDOW + span);
  padded.set(samples.subarray(0, span), WINDOW);
  const follower = createPitchFollower();
  let held: number | null = null;
  const readings: Reading[] = [];
  const shown: Shown[] = [];
  let sounding = 0;
  let heard = 0;
  for (let end = WINDOW + HOP; end <= padded.length; end += HOP) {
    const frame = padded.subarray(end - WINDOW, end);
    const time = (end - WINDOW - WINDOW / 2) / rate;
    const nowMs = ((end - WINDOW) / rate) * 1000;
    let sum = 0;
    for (const v of frame) sum += v * v;
    const isSounding = Math.sqrt(sum / WINDOW) >= options.level * 0.1;
    if (isSounding) sounding++;
    // The element's 200 ms timer: after 400 ms without a reading it goes back to idle.
    if (held !== null && nowMs - follower.heardAt > 400) {
      follower.reset();
      held = null;
    }
    const pitch = detectPitch(frame, rate);
    if (!pitch || pitch.clarity < CLARITY) continue;
    if (isSounding) heard++;
    const reading = tune(pitch.hz, pitch.clarity);
    readings.push({
      time,
      hz: pitch.hz,
      clarity: pitch.clarity,
      midi: reading.midi,
    });
    const followed = follower.push(pitch.hz, nowMs);
    if (!followed) continue;
    const nearest = tune(followed.fresh, pitch.clarity).midi;
    const fromHeld =
      held === null
        ? Number.POSITIVE_INFINITY
        : centsFromNote(followed.fresh, held);
    const midi = holdNote(fromHeld, held, nearest);
    if (midi !== held) {
      held = midi;
      follower.snap();
    }
    shown.push({ time, midi, hz: follower.hz });
  }
  return { sounding, heard, readings, shown };
}
