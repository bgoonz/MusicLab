/**
 * The loop's bleed on a phone's speaker, simulated, and measured through the whole clean-up (round 3,
 * Bryan, 10 December: "is there really no algorithm we can use to subtract it from subsequent
 * overdubs?"). The phone: the loop played louder while overdubbing (twice, through the output's soft
 * clipper), a small speaker with no bass that distorts when driven, the direct sound 45 ms later than
 * the calibrated alignment (WebKit doesn't report the speaker's delay), early reflections and a room
 * that rings for 0.4 s. Each stage is measured on the echo and the playing apart (the same subtraction
 * and the same band gains applied to each), so the numbers are what reaches the ear:
 *
 * - echo removed: how much quieter the loop's sound in the take became (dB);
 * - playing kept: the playing's level after, against before (dB), and its signal-to-distortion ratio
 *   (how far the kept playing is from the playing, dB; over 20 dB is inaudible as such on a guitar).
 */
import { describe, expect, it } from "vitest";
import {
  applyGains,
  cancelBleed,
  cleanTake,
  findDelay,
  softClip,
  speakerFeed,
  suppressResidual,
} from "./looper-dsp";

/** A repeatable random number generator. */
function random(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32 - 0.5;
  };
}

/** A plucked note with harmonics. */
function note(
  out: Float64Array,
  rate: number,
  at: number,
  seconds: number,
  hz: number,
  level: number,
  decay = 3,
) {
  const start = Math.round(at * rate);
  const length = Math.round(seconds * rate);
  for (let i = 0; i < length && start + i < out.length; i++) {
    const t = i / rate;
    const env = Math.min(1, i / (0.002 * rate)) * Math.exp(-t * decay);
    let v = 0;
    for (let k = 1; k <= 6; k++)
      v += (Math.sin(2 * Math.PI * hz * k * t) / k) * Math.exp(-t * k * 0.5);
    out[start + i] = out[start + i]! + level * env * v;
  }
}

/** The loop: a bass line, a chord on each beat and a hit on each beat, peaking near full scale. */
function loop(rate: number, seconds: number) {
  const x = new Float64Array(Math.round(seconds * rate));
  const r = random(7);
  const beats = Math.round(seconds * 2);
  const roots = [98, 130.8, 146.8, 110];
  for (let b = 0; b < beats; b++) {
    note(x, rate, b * 0.5, 0.48, roots[b % 4]!, 0.3, 2);
    for (const ratio of [2, 2.52, 3])
      note(x, rate, b * 0.5 + 0.01, 0.45, roots[b % 4]! * ratio, 0.09);
    const hit = Math.round(b * 0.5 * rate);
    for (let i = 0; i < 0.01 * rate; i++)
      x[hit + i] = x[hit + i]! + r() * 0.6 * Math.exp(-i / (0.002 * rate));
  }
  let peak = 0;
  for (const v of x) peak = Math.max(peak, Math.abs(v));
  for (let i = 0; i < x.length; i++) x[i] = (x[i]! * 0.8) / peak;
  return x;
}

/** The musician: a melody of eighth notes with rests, in the loop's key. */
function melody(rate: number, seconds: number, level: number, seed = 5) {
  const p = new Float64Array(Math.round(seconds * rate));
  const r = random(seed);
  const notes = [196, 220, 246.9, 293.7, 329.6, 392, 440];
  for (let k = 0; k < seconds * 4; k++) {
    if (r() < -0.3) continue; // one in five is a rest
    note(p, rate, k * 0.25 + 0.012, 0.3, notes[(k * 3) % 7]!, level, 4);
  }
  return p;
}

/** A second-order high-pass (a phone speaker has no bass), run round the loop twice. */
function highPass(x: Float64Array, rate: number, hz: number) {
  const w = (2 * Math.PI * hz) / rate;
  const q = 0.707;
  const alpha = Math.sin(w) / (2 * q);
  const cos = Math.cos(w);
  const a0 = 1 + alpha;
  const b0 = (1 + cos) / 2 / a0;
  const b1 = -(1 + cos) / a0;
  const b2 = b0;
  const a1 = (-2 * cos) / a0;
  const a2 = (1 - alpha) / a0;
  const out = new Float64Array(x.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let pass = 0; pass < 2; pass++)
    for (let i = 0; i < x.length; i++) {
      const y = b0 * x[i]! + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1;
      x1 = x[i]!;
      y2 = y1;
      y1 = y;
      out[i] = y;
    }
  return out;
}

/** The room from the phone's speaker to its microphone: direct sound at `delay`, reflections, a 0.4 s ring. */
function room(
  rate: number,
  delay: number,
  level: number,
  ring = 0.4,
  reverb = 0.02,
) {
  const r = random(11);
  const h = new Float64Array(Math.round((delay + 0.5) * rate));
  const d = Math.round(delay * rate);
  h[d] = level;
  h[d + 1] = level * 0.35;
  for (const [ms, g] of [
    [3, 0.3],
    [7, -0.2],
    [12, 0.15],
    [19, 0.1],
  ] as const)
    h[d + Math.round((ms / 1000) * rate)] = level * g;
  const start = d + Math.round(0.005 * rate);
  const tau = (ring / 6.9) * rate; // amplitude falls 60 dB in `ring`
  for (let i = start; i < h.length; i++)
    h[i] = h[i]! + level * reverb * r() * Math.exp(-(i - start) / tau);
  return h;
}

/** An in-place radix-2 FFT (the length a power of two). */
function fft(re: Float64Array, im: Float64Array, inverse: boolean) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j]!, re[i]!];
      [im[i], im[j]] = [im[j]!, im[i]!];
    }
  }
  for (let size = 2; size <= n; size <<= 1) {
    const angle = ((inverse ? 2 : -2) * Math.PI) / size;
    const wr = Math.cos(angle);
    const wi = Math.sin(angle);
    for (let start = 0; start < n; start += size) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < size / 2; k++) {
        const a = start + k;
        const b = a + size / 2;
        const tr = re[b]! * cr - im[b]! * ci;
        const ti = re[b]! * ci + im[b]! * cr;
        re[b] = re[a]! - tr;
        im[b] = im[a]! - ti;
        re[a] = re[a]! + tr;
        im[a] = im[a]! + ti;
        const next = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = next;
      }
    }
  }
}

/**
 * Circular convolution (the loop repeats), through an FFT. Until 18 December this was a direct sum over
 * the room's 13,000 taps, about a billion multiplications per scene: 0.6 s of every test on a quiet Mac
 * and past vitest's 5 seconds under a busy one. The signal is the same to about 1e-12.
 */
function through(x: Float64Array, h: Float64Array) {
  const n = x.length;
  let size = 1;
  while (size < n + h.length) size <<= 1;
  const xr = new Float64Array(size);
  const xi = new Float64Array(size);
  const hr = new Float64Array(size);
  const hi = new Float64Array(size);
  xr.set(x);
  hr.set(h);
  fft(xr, xi, false);
  fft(hr, hi, false);
  for (let k = 0; k < size; k++) {
    const r = xr[k]! * hr[k]! - xi[k]! * hi[k]!;
    xi[k] = xr[k]! * hi[k]! + xi[k]! * hr[k]!;
    xr[k] = r;
  }
  fft(xr, xi, true);
  // The linear convolution, wrapped round the loop's length.
  const e = new Float64Array(n);
  for (let i = 0; i < n + h.length - 1; i++)
    e[i % n] = e[i % n]! + xr[i]! / size;
  return e;
}

const power = (v: ArrayLike<number>) => {
  let s = 0;
  for (let i = 0; i < v.length; i++) s += v[i]! * v[i]!;
  return s;
};
const db = (a: number, b: number) =>
  10 * Math.log10(Math.max(1e-30, a) / Math.max(1e-30, b));

interface Phone {
  rate: number;
  seconds: number;
  /** The musician's level (0: silent). */
  playing: number;
  /** The direct sound's delay after the calibrated alignment (s). */
  delay?: number;
  /** The speaker's distortion: 0 none, 1 a small speaker driven hard. */
  distortion?: number;
  /** The echo path's level. */
  level?: number;
  ring?: number;
  /** The room's reverberant tail's level (0.02: the direct sound 7 dB over the room; 0.06: a live room, under it). */
  reverb?: number;
}

/** One overdub on a simulated phone: the take, the echo and the playing in it, and what the app sent the speaker. */
function phone(p: Phone) {
  const { rate, seconds } = p;
  const mix = loop(rate, seconds);
  const drive = 2;
  // What the app sends the speaker: the loop twice as loud, through the output's soft clipper.
  const sent = mix.map((v) => softClip(v * drive));
  // A small speaker: no bass, and distortion when driven.
  const d = p.distortion ?? 1;
  const cone = highPass(sent, rate, 450).map(
    (v) => Math.tanh(v * (1 + 0.3 * d)) / (1 + 0.3 * d) + 0.03 * d * v * v,
  );
  const echo = through(
    cone,
    room(rate, p.delay ?? 0.045, p.level ?? 0.25, p.ring, p.reverb),
  );
  const r = random(3);
  const play = melody(rate, seconds, p.playing).map((v) => v + r() * 0.0006);
  const take = Float32Array.from(echo, (v, i) => v + play[i]!);
  return { mix: Float32Array.from(mix), drive, take, echo, play };
}

/** The echo removed and the playing's cost, given what each stage did. */
function score(
  echo: Float64Array,
  play: Float64Array,
  subtracted: Float32Array | null,
  gains: Parameters<typeof applyGains>[1] | null,
) {
  let echoLeft: ArrayLike<number> = subtracted
    ? echo.map((v, i) => v - subtracted[i]!)
    : echo;
  let playKept: ArrayLike<number> = play;
  if (gains) {
    echoLeft = applyGains(echoLeft, gains);
    playKept = applyGains(play, gains);
  }
  let error = 0;
  for (let i = 0; i < play.length; i++) {
    const e = playKept[i]! - play[i]!;
    error += e * e;
  }
  return {
    echoRemovedDb: db(power(echo), power(echoLeft)),
    playingLevelDb: power(play) > 0 ? db(power(playKept), power(play)) : 0,
    playingSdrDb: power(play) > 0 ? db(power(play), error) : Infinity,
  };
}

/** Round 2's clean-up: the calibrated alignment, a 30 ms path, and the loop before the clipper as its reference. */
function before(s: ReturnType<typeof phone>, rate: number) {
  const result = cancelBleed(s.take, s.mix, rate, {
    delay: 0,
    before: 0.0015,
    tails: [0.03],
  });
  return score(s.echo, s.play, result?.echo ?? null, null);
}

/** Round 3's: the delay found, the longer path fitted to what the speaker was sent, the residual stage. */
function after(s: ReturnType<typeof phone>, rate: number) {
  const reference = speakerFeed(s.mix, s.drive);
  const found = findDelay(s.take, reference, rate);
  const delay = found.sure ? found.delay : 0;
  const linear = cancelBleed(s.take, reference, rate, { delay });
  const residual =
    found.sure || linear
      ? suppressResidual(linear?.data ?? s.take, reference, rate, delay)
      : null;
  return {
    found,
    linear,
    residual,
    ...score(s.echo, s.play, linear?.echo ?? null, residual?.gains ?? null),
  };
}

const RATE = 24_000;
const line = (label: string, m: ReturnType<typeof score>) =>
  `${label}: echo removed ${m.echoRemovedDb.toFixed(1)} dB, playing ${m.playingLevelDb.toFixed(1)} dB, SDR ${m.playingSdrDb.toFixed(1)} dB`;

describe("the loop's bleed on a phone speaker, round 2 against round 3", () => {
  it("finds the speaker's real delay", () => {
    const s = phone({ rate: RATE, seconds: 4, playing: 0.2 });
    const found = findDelay(s.take, speakerFeed(s.mix, s.drive), RATE);
    expect(found.sure).toBe(true);
    expect(Math.abs(found.delay - 0.045 * RATE)).toBeLessThanOrEqual(2);
  });

  // The musician's level, and the least echo removal expected (measured: 26, 13, 9 and 7 dB).
  const cases: [string, number, number][] = [
    ["musician silent", 0, 20],
    ["playing about as loud as the bleed", 0.12, 10],
    ["playing 6 dB over the bleed", 0.25, 8],
    ["playing 14 dB over the bleed", 0.6, 6],
  ];
  for (const [label, level, least] of cases)
    it(`takes the echo out: ${label}`, () => {
      const s = phone({ rate: RATE, seconds: 4, playing: level });
      const ratio = level ? db(power(s.play), power(s.echo)) : -Infinity;
      const old = before(s, RATE);
      const now = after(s, RATE);
      console.log(
        `[${label}, playing ${Number.isFinite(ratio) ? ratio.toFixed(1) : "—"} dB re bleed]\n  ${line("round 2", old)}\n  ${line("round 3", now)}  (delay ${((now.found.delay / RATE) * 1000).toFixed(1)} ms${now.found.sure ? "" : "?"}, linear ${now.linear ? `${Math.round(now.linear.tail * 1000)} ms fit ${now.linear.fit.toFixed(2)}` : "skipped"}, residual ${now.residual ? `${now.residual.removedDb.toFixed(1)} dB` : "skipped"})`,
      );
      expect(now.echoRemovedDb).toBeGreaterThan(old.echoRemovedDb + 3);
      expect(now.echoRemovedDb).toBeGreaterThan(least);
      // (Silent, the "playing" is only the microphone's hiss: its cost means nothing.)
      if (level) {
        // The playing's cost: its level within 1.5 dB, and what changed in it well under it.
        expect(Math.abs(now.playingLevelDb)).toBeLessThan(1.5);
        expect(now.playingSdrDb).toBeGreaterThan(12);
      }
    });

  for (const [label, scene] of [
    ["a live room (its ring louder than the direct sound)", { reverb: 0.06 }],
    ["a speaker driven harder", { distortion: 2.5 }],
    ["no delay error (calibrated)", { delay: 0.002 }],
  ] as [string, Partial<Phone>][])
    it(`takes the echo out: ${label}, playing about as loud as the bleed`, () => {
      const s = phone({ rate: RATE, seconds: 4, playing: 0.12, ...scene });
      const old = before(s, RATE);
      const now = after(s, RATE);
      console.log(
        `[${label}]\n  ${line("round 2", old)}\n  ${line("round 3", now)}`,
      );
      expect(now.echoRemovedDb).toBeGreaterThan(Math.max(8, old.echoRemovedDb));
      expect(now.playingSdrDb).toBeGreaterThan(12);
    });

  it("cleans an 8 s overdub at 48 kHz in a few seconds (off the page's thread)", () => {
    const rate = 48_000;
    const s = phone({ rate, seconds: 8, playing: 0.12 });
    const started = performance.now();
    const answer = cleanTake({
      take: s.take.slice(),
      rate,
      reference: speakerFeed(s.mix, s.drive),
      trim: false,
    });
    const seconds = (performance.now() - started) / 1000;
    console.log(
      `8 s at 48 kHz: ${seconds.toFixed(2)} s`,
      JSON.stringify(answer.bleed),
    );
    expect(answer.bleed?.outcome).toBe("cancelled");
    expect(seconds).toBeLessThan(15);
  }, 60_000);

  it("leaves a take with no bleed (headphones) as it was", () => {
    const s = phone({ rate: RATE, seconds: 4, playing: 0.3, level: 0 });
    const answer = cleanTake({
      take: s.take.slice(),
      rate: RATE,
      reference: speakerFeed(s.mix, s.drive),
      trim: false,
    });
    expect(answer.bleed?.outcome).not.toBe("cancelled");
    expect(db(power(s.take), power(answer.data))).toBeLessThan(0.1);
  });

  it("reports what it did, for the debug view", () => {
    const s = phone({ rate: RATE, seconds: 4, playing: 0.12 });
    const answer = cleanTake({
      take: s.take.slice(),
      rate: RATE,
      reference: speakerFeed(s.mix, s.drive),
      trim: false,
    });
    console.log("report:", JSON.stringify(answer.bleed));
    expect(answer.bleed).toMatchObject({ outcome: "cancelled", sure: true });
    expect(answer.bleed!.delayMs).toBeCloseTo(45, 0);
    expect(answer.bleedDb).toBeLessThan(0);
  });
});
