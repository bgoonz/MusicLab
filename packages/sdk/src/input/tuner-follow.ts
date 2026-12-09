/**
 * How a tuner needle should move.
 *
 * Lingot, and the instrument tuners built the same way, do not draw every pitch
 * frame. A 3-point median throws out a single wild frame, then a one-pole filter
 * with a quarter-second time constant eases the needle toward the note. A new
 * note is a different matter: `snap()` puts the needle on it immediately, so the
 * filter only calms a pitch you are already holding. Silence longer than about
 * 0.4 s starts over, matching the gap `<lab-tuner>` already treats as "nothing heard".
 */

const MEDIAN = 3;
const TAU_MS = 250;
const SILENCE_MS = 400;

export interface PitchFollow {
  /** Smoothed frequency for the needle and the cents number. */
  hz: number;
  /** Median frequency, for choosing the note. One bad frame cannot move it. */
  fresh: number;
}

export function createPitchFollower(options?: {
  tauMs?: number;
  silenceMs?: number;
}) {
  const tau = options?.tauMs ?? TAU_MS;
  const silence = options?.silenceMs ?? SILENCE_MS;
  const recent: number[] = [];
  let smoothed = 0;
  let fresh = 0;
  let heardAt = Number.NEGATIVE_INFINITY;
  let ready = false;

  return {
    get heardAt() {
      return heardAt;
    },
    /** Smoothed frequency. Valid after a `push` that returned a reading. */
    get hz() {
      return Math.exp(smoothed);
    },
    reset() {
      recent.length = 0;
      ready = false;
      heardAt = Number.NEGATIVE_INFINITY;
    },
    /** The displayed note changed: show that pitch now, then smooth from there. */
    snap() {
      if (ready) smoothed = fresh;
    },
    push(hz: number, nowMs: number): PitchFollow | null {
      if (!(hz > 0) || !Number.isFinite(hz) || !Number.isFinite(nowMs))
        return null;
      const gap = nowMs - heardAt;
      heardAt = nowMs;
      const log = Math.log(hz);
      if (!ready || gap > silence) {
        recent.length = 0;
        recent.push(log);
        smoothed = fresh = log;
        ready = true;
        return { hz, fresh: hz };
      }
      recent.push(log);
      if (recent.length > MEDIAN) recent.shift();
      const sorted = [...recent].sort((a, b) => a - b);
      const mid = sorted.length >> 1;
      fresh =
        sorted.length % 2 === 1
          ? sorted[mid]!
          : (sorted[mid - 1]! + sorted[mid]!) / 2;
      const alpha = 1 - Math.exp(-Math.min(gap, silence) / tau);
      smoothed += (fresh - smoothed) * alpha;
      return { hz: Math.exp(smoothed), fresh: Math.exp(fresh) };
    },
  };
}

/**
 * Stay on `held` until `hz` is more than half a semitone, plus `margin` cents, away
 * from it. That stops the note name flickering when a tone sits on the boundary.
 */
export function holdNote(
  centsFromHeld: number,
  held: number | null,
  nearest: number,
  margin = 8,
) {
  if (held === null || !Number.isFinite(centsFromHeld)) return nearest;
  return Math.abs(centsFromHeld) <= 50 + margin ? held : nearest;
}

/**
 * Cents for a tuner readout: whole cents, as hardware and app tuners show them, with a real minus
 * sign. Finer digits only flicker; a cent is about the smallest step a player can hear or turn a peg by.
 */
export function formatCents(cents: number) {
  const whole = Math.round(cents);
  if (whole === 0) return "0¢";
  return `${whole > 0 ? "+" : "−"}${Math.abs(whole)}¢`;
}
