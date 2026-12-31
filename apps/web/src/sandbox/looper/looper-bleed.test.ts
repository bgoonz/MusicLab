/**
 * The loop's own sound taken out of an overdub on a phone's speaker, on a simulated phone, through the whole
 * clean-up (`cleanTake`). The phone: a small speaker with no bass that distorts and turns loud moments down,
 * the direct sound 45 ms later than the calibrated alignment (a phone doesn't report its speaker's delay
 * reliably), early reflections and a room that rings for 0.4 s.
 *
 * The one number, "removed": how much smaller the difference from the playing alone became (dB). It counts
 * the loop left in the take and any harm to the playing alike, so it can't be won by dulling the take. The
 * same measure for the clean-up before 28 December 2026, on these takes: silent 24, as loud 15, 10 dB over 4,
 * 20 dB over 4.
 */
import { describe, expect, it, vi } from "vitest";
import { followDelay } from "./looper-bleed";
import { cleanTake, loudness, softClip, speakerFeed } from "./looper-dsp";
import { fft } from "./looper-fft";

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

/**
 * The loop: a bass line, a chord on each beat and a hit on each beat, peaking near full scale. `bright` adds
 * a hi-hat on each eighth, all of it high up.
 */
function loop(rate: number, seconds: number, bright = false) {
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
  if (bright)
    for (let b = 0; b < beats * 2; b++) {
      const hat = Math.round((b * 0.25 + 0.02) * rate);
      let [one, two] = [0, 0];
      for (let i = 0; i < 0.15 * rate && hat + i < x.length; i++) {
        const v = r();
        // Differences of differences: what is left of the noise is mostly over 10 kHz.
        x[hat + i] =
          x[hat + i]! +
          (v - 2 * one + two) * 0.2 * Math.exp(-i / (0.04 * rate));
        [one, two] = [v, one];
      }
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

/**
 * Circular convolution (the loop repeats), through an FFT. Until 18 December this was a direct sum over
 * the room's 13,000 taps, about a billion multiplications per scene: 0.6 s of every test on a quiet Mac
 * and past vitest's 5 seconds under a busy one. The signal is the same to about 1e-12.
 */
function through(x: Float64Array, h: Float64Array, silentBefore = false) {
  const n = x.length;
  let size = 1;
  while (size < n + h.length) size <<= 1;
  const xr = new Float64Array(size);
  const xi = new Float64Array(size);
  const hr = new Float64Array(size);
  const hi = new Float64Array(size);
  xr.set(x);
  hr.set(h);
  fft(xr, xi);
  fft(hr, hi);
  for (let k = 0; k < size; k++) {
    const r = xr[k]! * hr[k]! - xi[k]! * hi[k]!;
    xi[k] = xr[k]! * hi[k]! + xi[k]! * hr[k]!;
    xr[k] = r;
  }
  fft(xr, xi, true);
  if (silentBefore) return xr.slice(0, n);
  // The linear convolution, wrapped round the loop's length.
  const e = new Float64Array(n);
  for (let i = 0; i < n + h.length - 1; i++) e[i % n] = e[i % n]! + xr[i]!;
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
  rate?: number;
  seconds?: number;
  /** The playing's level over the loop's sound in the take (dB); null: nobody plays. */
  over: number | null;
  /** The playing: a melody (default), or the loop's own part played again by hand. */
  doubling?: boolean;
  /** The direct sound's delay after the calibrated alignment (s). */
  delay?: number;
  /** The delay changes by this much (s) 55% of the way through. */
  slip?: number;
  /** The speaker's distortion (1: a small speaker driven hard) and how far it turns loud moments down (dB). */
  distortion?: number;
  limiting?: number;
  /** The room's ring against the direct sound (0.02: 7 dB under it; 0.06: a live room, over it). */
  reverb?: number;
  /** The loop was silent before the take, as after a count-in: its end isn't heard at the start. */
  silentBefore?: boolean;
  /** A loop with hi-hats: a real phone plays and hears sound right up to 21 kHz. */
  bright?: boolean;
  /** A chord struck just before the loop's end, still loud as it comes round. */
  loudEnd?: boolean;
  /** Recorded as the Looper does: what is heard just past the take's end is faded into its start (SEAM_S). */
  seam?: boolean;
}

const SEAM_S = 0.012;
/** The Looper's seam (looper.ts, #capture): `x` faded in, and `after`, heard past its end, faded out on top. */
function seamed(x: Float64Array, after: ArrayLike<number>, rate: number) {
  const seam = Math.round(SEAM_S * rate);
  const turn = Math.PI / 2;
  return x.map((v, i) =>
    i < seam
      ? v * Math.sin((i / seam) * turn) +
        after[i]! * Math.cos(((i + 1) / seam) * turn)
      : v,
  );
}

/** One overdub on a simulated phone: the take, and the echo and the playing in it. */
function phone(p: Phone) {
  const { rate = 24_000, seconds = 4, distortion = 1, limiting = 4 } = p;
  const played = p.doubling ? doubled(rate, seconds) : melody(rate, seconds, 1);
  const looped = loop(rate, seconds, p.bright);
  if (p.loudEnd)
    for (const hz of [293.7, 392, 587.3])
      note(looped, rate, seconds - 0.12, 0.12, hz, 0.15, 1);
  const mix = Float32Array.from(looped);
  const reference = speakerFeed(mix, 1, loudness(mix, rate, 2));
  let level = 0;
  const cone = highPass(Float64Array.from(reference), rate, 450).map((v, i) => {
    const size = Math.abs(reference[i]!);
    level += (size - level) / (rate * (size > level ? 0.006 : 0.1));
    const down = 10 ** ((-limiting * Math.min(1, level / 0.6)) / 20);
    const bent = Math.tanh(v * down * (1 + 0.3 * distortion));
    return bent / (1 + 0.3 * distortion) + 0.03 * distortion * v * v;
  });
  const air = room(rate, p.delay ?? 0.045, 0.25, 0.4, p.reverb);
  const wet = through(cone, air, p.silentBefore);
  const n = wet.length;
  const slip = Math.round((p.slip ?? 0) * rate);
  let echo = wet.map((v, i) => (i < n * 0.55 ? v : wet[(i - slip + n) % n]!));
  const gain =
    p.over === null
      ? 0
      : Math.sqrt((power(echo) / power(played)) * 10 ** (p.over / 10));
  const hiss = random(3);
  let play = played.map((v) => v * gain + hiss() * 0.0006);
  if (p.seam) {
    // The loop plays on past the take's end, its ending still arriving.
    echo = seamed(echo, through(cone, air), rate);
    play = seamed(play, play, rate);
  }
  const take = Float32Array.from(echo, (v, i) => v + play[i]!);
  const heard = {
    start: 0,
    length: n,
    silentBefore: p.silentBefore,
    seam: p.seam ? Math.round(SEAM_S * rate) : undefined,
  };
  return { rate, reference, echo, play, take, heard };
}

/** The loop's bass and chords played again by hand: up to 20 ms early or late, a few cents off, another tone. */
function doubled(rate: number, seconds: number) {
  const p = new Float64Array(Math.round(seconds * rate));
  const r = random(21);
  for (let b = 0; b < seconds * 2; b++)
    for (const ratio of [1, 2, 2.52, 3]) {
      const hz = [98, 130.8, 146.8, 110][b % 4]! * ratio * (1 + 0.006 * r());
      const start = Math.round((b * 0.5 + 0.02 + 0.04 * r()) * rate);
      // Each string starts where it was plucked, so no two notes have the same waveform.
      const phases = [1, 2, 3, 4, 5, 6].map(() => 2 * Math.PI * r());
      for (let i = 0; i < 0.42 * rate && start + i < p.length; i++) {
        const t = i / rate;
        let v = 0;
        for (const [k, phase] of phases.entries())
          v += Math.sin(2 * Math.PI * hz * (k + 1) * t + phase) / (k + 1);
        p[start + i] =
          p[start + i]! +
          0.1 * v * Math.min(1, i / (0.004 * rate)) * Math.exp(-4 * t);
      }
    }
  return p;
}

/** The whole clean-up, and how much of the difference from the playing alone it took out (dB). */
function clean(s: ReturnType<typeof phone>) {
  const { data, bleed } = cleanTake({
    take: s.take.slice(),
    rate: s.rate,
    reference: s.reference,
    heard: s.heard,
    trim: false,
  });
  const n = data.length;
  // The take is moved into time with the loop: compare it with the playing moved as far.
  const by = Math.round(((bleed?.movedMs ?? 0) / 1000) * s.rate);
  const left = data.map((v, i) => v - s.play[(i + by + n) % n]!);
  // The seam, where the take's start is now.
  const seam = Math.round(SEAM_S * s.rate);
  const tick = Array.from({ length: seam }, (_, i) => left[(i - by + n) % n]!);
  return {
    bleed: bleed!,
    /** The same in the 12 ms at the take's start alone, where a tick would be. */
    atStart: db(power(s.echo.slice(0, seam)), power(tick)),
    removed: db(power(s.echo), power(left)),
    /** What is wrong with the playing, under it (dB). */
    under: db(power(s.play), power(left)),
  };
}

// Each works through seconds of sound: on a busy Mac the 48 kHz ones pass the usual 5 s.
vi.setConfig({ testTimeout: 60_000 });

describe("the loop's own sound out of an overdub on a phone's speaker", () => {
  it.each<[string, Phone, number]>([
    ["nobody playing", { over: null }, 25],
    ["playing as loud as the loop", { over: 0 }, 22],
    ["playing 10 dB over it", { over: 10 }, 20],
    ["playing 20 dB over it", { over: 20 }, 13],
    ["a live room", { over: 10, reverb: 0.06 }, 16],
    ["a speaker driven hard", { over: 10, distortion: 3, limiting: 9 }, 16],
    ["the sound slips 6 ms part of the way", { over: 10, slip: 0.006 }, 16],
    // After a count-in nothing of the loop's end is heard at the start: fitted as if it were, 15 and 11 dB.
    [
      "330 ms late, from silence",
      { over: 10, delay: 0.33, silentBefore: true },
      19,
    ],
    [
      "600 ms late, from silence",
      { over: 10, delay: 0.6, silentBefore: true },
      19,
    ],
    ["already in time", { over: 10, delay: 0.001 }, 16],
    ["a 2 s loop (few notes to learn from)", { over: 10, seconds: 2 }, 5],
    // On Bryan's phone much of the loop came back over 16 kHz, where the fit stopped (29 December).
    [
      "hi-hats up to 24 kHz, nobody playing",
      { over: null, rate: 48_000, bright: true },
      25,
    ],
    [
      "hi-hats up to 24 kHz, playing 10 dB over",
      { over: 10, rate: 48_000, bright: true },
      20,
    ],
  ])("%s", (label, scene, least) => {
    const result = clean(phone(scene));
    console.log(
      `${label}: ${result.removed.toFixed(1)} dB removed`,
      JSON.stringify(result.bleed),
    );
    expect(result.bleed.outcome).toBe("cancelled");
    expect(result.removed).toBeGreaterThan(least);
  });

  // Bryan's own loop ended loudly, and its last 12 ms ticked once a round (29 December). Without the seam taken
  // into account 0 to 1 dB of it came out from silence, and 15 while the loop played.
  it.each<[string, Phone]>([
    ["from silence", { over: null, silentBefore: true }],
    ["from silence, under playing", { over: 10, silentBefore: true }],
    [
      "from silence, 330 ms late",
      { over: null, silentBefore: true, delay: 0.33 },
    ],
    ["while the loop played", { over: null }],
  ])(
    "a loop that ends loudly leaves no tick at the take's start, %s",
    (label, scene) => {
      const result = clean(phone({ ...scene, loudEnd: true, seam: true }));
      console.log(
        `tick, ${label}: ${result.atStart.toFixed(1)} dB removed there, ${result.removed.toFixed(1)} in all`,
      );
      expect(result.bleed.outcome).toBe("cancelled");
      expect(result.atStart).toBeGreaterThan(17);
    },
  );

  // The known limit. Pure tones at the loop's own pitches and beats, two of each: too few to tell a hand from
  // a room, and the playing loses some of itself (the clean-up before did the same, -3.9). With recorded
  // guitars on both parts it was 5.5 dB better, where the clean-up before made it 7.9 dB worse.
  it("costs a part that doubles the loop in pure tones no more than before", () => {
    const { removed, under } = clean(phone({ over: 10, doubling: true }));
    console.log(
      `part doubled: ${removed.toFixed(1)} dB removed, ${under.toFixed(1)} dB under the playing`,
    );
    expect(removed).toBeGreaterThan(-4.5);
  });

  it.each<[string, number]>([
    ["ended by the pedal after 60% of the loop", 0.6],
    ["sound on sound, one pass and 60% of another", 1.6],
  ])("%s", (label, passes) => {
    const s = phone({ over: 10 });
    const n = s.take.length;
    // Each sample of the loop was recorded this often; outside, nothing is in the layer.
    const times = (i: number) =>
      Math.floor(passes) + (i < n * (passes % 1) ? 1 : 0);
    const { data, bleed } = cleanTake({
      take: s.take.map((v, i) => v * times(i)),
      rate: s.rate,
      reference: s.reference,
      heard: { start: 0, length: Math.round(n * passes) },
      trim: false,
    });
    expect(bleed?.outcome).toBe("cancelled");
    const by = followDelay(s.take, s.reference, s.rate)!.delay;
    const left = data.map((v, i) => {
      const at = (i + by) % n;
      return v - s.play[at]! * times(at);
    });
    const removed = db(power(s.echo.map((v, i) => v * times(i))), power(left));
    console.log(`${label}: ${removed.toFixed(1)} dB removed`);
    expect(removed).toBeGreaterThan(12);
  });

  it("still takes the loop out after 256 passes of sound on sound (a 2 s loop for 9 minutes)", () => {
    const rate = 8_000;
    const reference = Float32Array.from(loop(rate, 2), (v) => v * 0.5);
    const n = reference.length;
    const late = Math.round(0.02 * rate);
    const take = reference.map(
      (_, i) => reference[(i - late + n) % n]! * 0.002 * 256,
    );
    const { bleed } = cleanTake({
      take,
      rate,
      reference,
      heard: { start: 0, length: 256 * n },
      trim: false,
    });
    expect(bleed!.linearDb).toBeGreaterThan(10);
  });

  it("leaves a take without the loop in it (headphones) as it was, and where it was", () => {
    for (const doubling of [false, true]) {
      const result = clean(phone({ over: 80, doubling }));
      expect(result.under).toBeGreaterThan(40);
      expect(result.bleed.movedMs).toBeUndefined();
    }
  });

  it("moves the take into time with the loop, whole: the end comes round to the start", () => {
    const s = phone({ over: 10 });
    const { data, bleed } = cleanTake({
      take: s.take.slice(),
      rate: s.rate,
      reference: s.reference,
      trim: false,
    });
    expect(bleed).toMatchObject({ outcome: "cancelled", sure: true });
    expect(bleed!.delayMs).toBeCloseTo(45, 0);
    expect(bleed!.movedMs).toBe(bleed!.delayMs);
    expect(data).toHaveLength(s.take.length);
    // The playing, 45 ms late to the loop as recorded, is now where it was heard to be.
    const by = Math.round(0.045 * s.rate);
    const early = Float32Array.from(
      s.play,
      (_, i) => s.play[(i + by) % s.play.length]!,
    );
    expect(
      db(power(early), power(data.map((v, i) => v - early[i]!))),
    ).toBeGreaterThan(10);
  });

  it("cleans an 8 s overdub at 48 kHz in a few seconds (off the page's thread)", () => {
    const s = phone({ rate: 48_000, seconds: 8, over: 10 });
    const started = performance.now();
    const { bleed } = clean(s);
    const seconds = (performance.now() - started) / 1000;
    console.log(`8 s at 48 kHz: ${seconds.toFixed(2)} s`);
    expect(bleed.outcome).toBe("cancelled");
    expect(seconds).toBeLessThan(20);
  });
});

describe("the loop, louder while an overdub records", () => {
  const rate = 24_000;
  const rms = (x: ArrayLike<number>) => Math.sqrt(power(x) / x.length);

  it("brings a plucked loop up well past twice as loud, with nothing clipped", () => {
    const mix = Float32Array.from(loop(rate, 4), (v) => v * 0.62); // -6 dBFS, as a take is kept
    const gains = loudness(mix, rate, 2);
    const sent = mix.map((v, i) => v * gains[i]!);
    console.log(`louder: ${db(rms(sent) ** 2, rms(mix) ** 2).toFixed(1)} dB`);
    expect(rms(sent) / rms(mix)).toBeGreaterThan(2.2);
    // The clipper after it has next to nothing left to round off.
    const rounded = sent.map((v) => v - softClip(v));
    expect(db(power(sent), power(rounded))).toBeGreaterThan(35);
  });

  it("bends rather than steps, also where the loop comes round", () => {
    const gains = loudness(Float32Array.from(loop(rate, 4)), rate, 2);
    let step = Math.abs(gains[0]! - gains.at(-1)!);
    for (let i = 1; i < gains.length; i++)
      step = Math.max(step, Math.abs(gains[i]! - gains[i - 1]!));
    expect(step).toBeLessThan(0.05);
  });

  it("leaves silence at a finite gain", () => {
    const gains = loudness(new Float32Array(rate), rate, 2);
    expect(gains.every((g) => g >= 1 && g <= 6)).toBe(true);
  });
});
