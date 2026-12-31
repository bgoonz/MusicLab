/**
 * Whether a leak is told from no leak, on simulated sound (nothing is played). The wide measurement, with
 * recorded instruments, speech and a codec, is tests/bench/lesson-echo; this keeps its main cases true.
 */
import { describe, expect, it } from "vitest";
import {
  checkEcho,
  EchoVerdict,
  LIMIT,
  testHeard,
  type EchoCheck,
} from "./echo-match";
import { TEST_LISTEN_S, TEST_SOUND_S, testSound } from "../mic-and-camera/test-sound";

const RATE = 48_000;
const N = 4 * RATE;

function random(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}
/** A melody of plucked notes; `sloppy` moves each by up to this much, as another person playing it would. */
function tune(seed: number, sloppy = 0, bright = 1) {
  const out = new Float32Array(N);
  const [notes, hand] = [random(seed), random(seed + 100)];
  for (let at = 0.05; at < 4; at += 0.25) {
    const hz = 220 * 2 ** (Math.floor(notes() * 14) / 12);
    const start = Math.round((at + sloppy * (hand() - 0.5) * 2) * RATE);
    for (let i = Math.max(0, -start); i < 0.4 * RATE && start + i < N; i++) {
      let v = 0;
      for (let k = 1; k <= 8; k++)
        v +=
          (Math.sin((2 * Math.PI * hz * k * i) / RATE) / k ** bright) *
          Math.exp((-i * (3 + k)) / RATE);
      out[start + i]! += 0.08 * v * Math.min(1, i / 60);
    }
  }
  return out;
}
const hiss = (seed: number, level = 0.0005) => {
  const r = random(seed + 7);
  return Float32Array.from({ length: N }, () => (r() - 0.5) * 2 * level);
};
/** Through a speaker and a small room: later, with a few reflections. */
function room(x: Float32Array, delay: number, level: number) {
  const out = new Float32Array(x.length);
  for (const [ms, gain] of [
    [0, 1],
    [3.1, 0.4],
    [7.7, -0.3],
    [13.9, 0.2],
    [31.3, 0.1],
  ] as const) {
    const d = Math.round((delay + ms / 1000) * RATE);
    for (let i = d; i < x.length; i++) out[i]! += x[i - d]! * gain * level;
  }
  return out;
}
const sum = (...parts: Float32Array[]) =>
  parts[0]!.map((_, i) => parts.reduce((s, part) => s + part[i]!, 0));

describe("checkEcho", () => {
  const theirs = sum(tune(1), hiss(1));
  const leaks = (check: EchoCheck) => check.clear >= LIMIT && !check.theirs;

  it.each([0.02, 0.18, 0.31, 0.6])(
    "finds their sound in a quiet microphone %f s later, 20 dB down",
    (delay) => {
      const check = checkEcho(
        sum(room(theirs, delay, 0.1), hiss(2)),
        theirs,
        RATE,
      );
      expect(leaks(check)).toBe(true);
      expect(check.delay).toBeCloseTo(delay, 2);
    },
  );
  it("finds it under playing as loud", () => {
    const mic = sum(room(theirs, 0.05, 1), tune(9, 0, 1.4), hiss(2));
    const check = checkEcho(mic, theirs, RATE);
    expect(leaks(check)).toBe(true);
    expect(check.delay).toBeCloseTo(0.05, 2);
  });
  it("finds nothing in silence, in other playing, or in the same notes on another instrument", () => {
    for (const mine of [hiss(3), tune(9), tune(1, 0.02, 2)])
      expect(leaks(checkEcho(sum(mine, hiss(4)), theirs, RATE))).toBe(false);
  });
  it("knows its own playing coming back from the other side's speakers", () => {
    for (const trip of [0.1, 0.2, 0.4]) {
      const mine = tune(5);
      const check = checkEcho(
        sum(mine, hiss(4)),
        sum(room(mine, trip, 0.5), hiss(5)),
        RATE,
      );
      expect(leaks(check)).toBe(false);
    }
  });
  it("says nothing when the other person is quiet or the microphone is dead", () => {
    expect(checkEcho(tune(1), hiss(1), RATE).quiet).toBe(true);
    expect(checkEcho(new Float32Array(N), theirs, RATE).clear).toBe(0);
  });
});

describe("EchoVerdict", () => {
  const check = (over: Partial<EchoCheck> = {}): EchoCheck => ({
    quiet: false,
    clear: 60,
    delay: 0.05,
    theirs: false,
    still: true,
    ...over,
  });
  const nothing = check({ clear: 2.4 });
  const after = (...checks: EchoCheck[]) => {
    const verdict = new EchoVerdict();
    for (const [i, each] of checks.entries()) verdict.add(each, i * 6);
    return verdict;
  };

  it("speaks only when five checks of a round agree on the delay", () => {
    expect(after(check(), check(), check(), check()).leaking).toBe(false);
    expect(after(check()).suspicious).toBe(true);
    const missed = [check(), nothing, check(), check(), nothing, check()];
    expect(after(...missed, check()).leaking).toBe(true);
    // Two devices' clocks drift apart a little.
    const drifting = [0.05, 0.0506, 0.0512, 0.0518, 0.0524].map((delay) =>
      check({ delay }),
    );
    expect(after(...drifting).leaking).toBe(true);
    // The same sampled instrument in both rooms: a match each time, never at the same delay.
    const matches = [0.01, 0.03, 0.017, 0.041, 0.024, 0.013, 0.036].map(
      (delay) => check({ delay }),
    );
    expect(after(...matches).leaking).toBe(false);
    // That round is over, so it goes back to looking now and then.
    expect(after(...matches).suspicious).toBe(false);
    expect(after(nothing, nothing).suspicious).toBe(false);
  });
  it("never counts the other side's leak, or a quiet stretch", () => {
    const theirs = check({ theirs: true });
    expect(after(...Array<EchoCheck>(6).fill(theirs)).leaking).toBe(false);
    const quiet = check({ quiet: true });
    const pauses = [check(), quiet, check(), quiet, check(), check()];
    expect(after(...pauses).leaking).toBe(false);
    expect(after(...pauses, check()).leaking).toBe(true);
  });
  it("clears after two quiet checks without it, later under loud playing, and not in a pause", () => {
    const leak = Array<EchoCheck>(5).fill(check());
    expect(after(...leak, nothing).leaking).toBe(true);
    expect(after(...leak, nothing, nothing).leaking).toBe(false);
    const loud = check({ clear: 2.4, still: false });
    expect(after(...leak, loud, loud, loud).leaking).toBe(true);
    expect(after(...leak, ...Array(6).fill(loud)).leaking).toBe(false);
    const pause = check({ quiet: true });
    expect(after(...leak, pause, pause, pause).leaking).toBe(true);
    // The browser buffered it afresh: 10 ms later, and plainly the same leak.
    expect(
      after(...leak, nothing, check({ delay: 0.06 }), nothing).leaking,
    ).toBe(true);
    // Fainter, but still there.
    expect(after(...leak, check({ clear: 9 }), nothing).leaking).toBe(true);
  });
});

describe("the test sound", () => {
  const played = new Float32Array(TEST_LISTEN_S * RATE);
  played.set(testSound(RATE));
  const quiet = hiss(6).slice(0, played.length);

  it("is short, starts and ends in silence and never clips", () => {
    const x = testSound(RATE);
    expect(x.length / RATE).toBeCloseTo(TEST_SOUND_S);
    expect(Math.max(...x.map(Math.abs))).toBeCloseTo(0.25, 2);
    expect(x[0]).toBe(0);
    expect(Math.abs(x.at(-1)!)).toBe(0);
  });
  it("is told from the speakers, from headphones, and from something else sounding", () => {
    const heard = (mic: Float32Array) =>
      testHeard(checkEcho(mic, played, RATE));
    for (const delay of [0.03, 0.3, 0.55])
      expect(heard(sum(room(played, delay, 0.3), quiet))).toBe("speakers");
    expect(heard(quiet)).toBe("nothing");
    // A synthesizer on the same notes comes closest to passing for it.
    for (let seed = 0; seed < 6; seed++)
      expect(heard(tune(seed).slice(0, played.length))).not.toBe("speakers");
  });
});
