/**
 * Whether what these speakers played is in this microphone, so the other person hears themselves back.
 * The Looper's search for its own loop in a take (sandbox/looper/looper-bleed.ts, `followDelay`), on a few seconds of
 * a lesson. Pure functions on samples: they run in a Worker (echo-worker.ts) and nothing leaves the device.
 *
 * The limits were measured on simulated lessons (tests/bench/lesson-echo, docs/investigations/lesson-echo.md),
 * and lean towards missing a leak rather than reporting one that isn't there:
 *
 * - Playing together, speech, silence and the shared click matched up to 15 times the median by chance, so a
 *   match has to stand LIMIT times over it.
 * - When the *other* person's speakers leak, their sound holds this person's own playing, late. That is a
 *   match backwards in time, and a repeating tune then also matches forwards, more weakly. So a match counts
 *   only if nothing at least as strong is found backwards.
 * - Two digital instruments, or two people on the same sampled one, really do send matching sound, and pass
 *   the limit in up to a third of the checks, each time at another delay. A leak keeps its delay, to about
 *   3 ms in Chromium, so five checks of seven have to agree on it (`EchoVerdict`).
 */
import { followDelay } from "../../sandbox/looper/looper-bleed";

/** How many times over the median a match has to stand. */
export const LIMIT = 20;
/** For the sound check, which has one try: a synthesizer playing over it with no leak reached 18. */
const TEST_LIMIT = 25;
/** Once found, a leak at the same delay still counts at this much. */
const STILL = 8;
/** Checks agree when their delays are this close (seconds), and a little more for each second between them. */
const AGREE_S = 0.003;
const DRIFT = 100e-6;
/** A browser that buffers a stream afresh (each new recording does) moves the delay by a block of 10 ms or two. */
const JUMP_S = 0.022;
/** This many checks have to agree before anything is said, in a round of ROUND. */
const AGREEING = 5;
const ROUND = 7;
/** Quieter than this (RMS) the other person isn't playing or talking, and nothing can be told. */
const QUIET = 0.003;

/** Where a leak can be (seconds after it was handed to the speakers); Bluetooth can take over 0.3 s. */
const AFTER = [
  [0, 0.28],
  [0.24, 0.52],
  [0.48, 0.76],
] as const;
const BEFORE = [
  [-0.28, -0.002],
  [-0.52, -0.24],
  [-0.76, -0.48],
] as const;

export interface EchoCheck {
  /** The played sound was too quiet to tell anything. */
  quiet: boolean;
  /** How many times over the median the best match stands. */
  clear: number;
  /** How late the match is, in seconds. */
  delay: number;
  /** The same sound was found at least as strongly backwards: it's the other side that leaks. */
  theirs: boolean;
  /** The microphone was well under the played sound, so a leak could hardly have been missed. */
  still: boolean;
}

export function rms(x: Float32Array) {
  let sum = 0;
  for (const value of x) sum += value * value;
  return Math.sqrt(sum / Math.max(1, x.length));
}

/**
 * With a trace of noise, this far under it. A digital instrument leaves the bands between its notes empty, the
 * match weighs every band alike, and two such signals then match on next to nothing (up to 1000 times the
 * median with no leak, 60 with this). A leak is found as well as before.
 */
const NOISE = 10 ** (-50 / 20);
function withNoise(x: Float32Array, level: number, seed: number) {
  const size = level * NOISE * Math.sqrt(12);
  let r = seed;
  return x.map((value) => {
    r = (Math.imul(r, 1664525) + 1013904223) >>> 0;
    return value + (r / 2 ** 32 - 0.5) * size;
  });
}

/** Look for `played` in `mic`, recorded side by side. */
export function checkEcho(
  mic: Float32Array,
  played: Float32Array,
  rate: number,
): EchoCheck {
  const loud = rms(played);
  const heard = rms(mic);
  const none = {
    quiet: loud < QUIET,
    clear: 0,
    delay: 0,
    theirs: false,
    still: heard < loud / 2,
  };
  // A silent microphone (unplugged, or muted by the system) holds nothing to compare.
  if (none.quiet || heard < 1e-6) return none;
  const [ear, source] = [withNoise(mic, heard, 1), withNoise(played, loud, 2)];
  const search = (windows: typeof AFTER | typeof BEFORE) => {
    let best: ReturnType<typeof followDelay> = null;
    for (const [earliest, latest] of windows) {
      const found = followDelay(ear, source, rate, { earliest, latest });
      if (found && found.strength > (best?.strength ?? 0)) best = found;
    }
    return best;
  };
  const after = search(AFTER);
  if (!after) return none;
  return {
    ...none,
    clear: after.clear,
    delay: after.delay / rate,
    // Looked for only when there is something to rule out: it costs as much again.
    theirs:
      after.clear >= STILL && (search(BEFORE)?.strength ?? 0) >= after.strength,
  };
}

/**
 * The sound check's answer from one test sound in the microphone: it came through the speakers, it didn't, or
 * it can't be told (something else was sounding, or it was very faint).
 */
export function testHeard({
  clear,
  still,
}: EchoCheck): "speakers" | "nothing" | "unsure" {
  if (clear >= TEST_LIMIT) return "speakers";
  return still && clear < STILL ? "nothing" : "unsure";
}

/**
 * Several checks into one answer: whether to say that these speakers leak. The first match opens a round of
 * quick checks; if too few of them agree, the round is dropped and the next match starts afresh.
 */
export class EchoVerdict {
  leaking = false;
  private round: { delay: number | null; at: number }[] = [];
  private known = { delay: 0, at: 0 };
  private missed = 0;

  /** A round is open: look again soon. */
  get suspicious() {
    return this.round.length > 0;
  }

  /** `at`: when it was heard, in seconds on any steady clock. */
  add(check: EchoCheck, at: number): boolean {
    if (check.quiet) return this.leaking;
    const near = (one: { delay: number | null; at: number }) =>
      one.delay !== null &&
      Math.abs(check.delay - one.delay) <= AGREE_S + DRIFT * (at - one.at);
    if (this.leaking) {
      const moved =
        check.clear >= LIMIT &&
        Math.abs(check.delay - this.known.delay) <= JUMP_S;
      if (
        !check.theirs &&
        ((check.clear >= STILL && near(this.known)) || moved)
      ) {
        this.known = { delay: check.delay, at };
        this.missed = 0;
      } else {
        // Under loud playing a leak is easily missed, so those checks count for less.
        this.missed += check.still ? 3 : 1;
        if (this.missed >= 6) this.leaking = false;
      }
      return this.leaking;
    }
    const hit = check.clear >= LIMIT && !check.theirs;
    if (!hit && !this.round.length) return false;
    this.round.push({ delay: hit ? check.delay : null, at });
    if (hit && this.round.filter(near).length >= AGREEING) {
      this.leaking = true;
      this.known = { delay: check.delay, at };
      this.missed = 0;
      this.round = [];
    } else if (this.round.length >= ROUND) this.round = [];
    return this.leaking;
  }
}
