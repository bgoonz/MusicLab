/**
 * A seeded "realism" layer for the benches that render audio straight from a known score. A clean render
 * is far easier to transcribe than a recording, so every number flatters; this makes the same render
 * messier in two steps. Every function is deterministic for its seed (no Math.random, no clock).
 *
 * Performance level (on note events, before they are rendered): `performLayer`
 *   micro-timing jitter (gaussian, sd 12 ms, a little correlated from note to note), a push or pull per
 *   phrase (the melody lays back 10 to 30 ms against the rhythm section), a slow tempo wander (+-3 % over
 *   about 8 bars, a time warp that every truth time in the take goes through too), velocity variation, now
 *   and then a short or long note, a chord's notes spread 5 to 25 ms.
 * Audio level (on the rendered samples): `degradeMix` / `degradeStem`
 *   detune of the whole take (-15..+15 cents by resampling: pitch and time both change, so truth times are
 *   scaled by `1 / ratio`), a room (convolution with a synthetic noise impulse response, RT60 0.3 to
 *   0.6 s), background noise (pink, 35 dB under the music, plus a 50 or 60 Hz hum 50 dB under) and the
 *   "phone" chain (band-limit 150 Hz to 7 kHz with a mild resonance, soft-knee compression, light
 *   clipping, an AAC round trip with macOS's afconvert at 64 kbps: afconvert decodes MP3 but cannot write it).
 *
 * Grades: "clean" (nothing), "room" (performance + detune + room + noise + hum), "phone" (room + phone
 * chain). A spec may also be `only:jitter,room,...` to switch single effects on (for ablations).
 */
import { lossyRoundTrip } from "./codec";

export type Grade = "clean" | "room" | "phone";
export const GRADES: Grade[] = ["clean", "room", "phone"];

export const EFFECTS = [
  "jitter",
  "layback",
  "drift",
  "velocity",
  "lengths",
  "spread",
  "detune",
  "room",
  "noise",
  "hum",
  "band",
  "compress",
  "clip",
  "codec",
] as const;
export type Effect = (typeof EFFECTS)[number];
/** What a plan switches on. */
export type Plan = Record<Effect, boolean>;

const ROOM: Effect[] = ["jitter", "layback", "drift", "velocity", "lengths", "spread", "detune", "room", "noise", "hum"];
const PHONE: Effect[] = [...ROOM, "band", "compress", "clip", "codec"];

/** "clean", "room", "phone" or "only:a,b". Anything else throws. */
export function planOf(spec: string): Plan {
  const list: Effect[] | null =
    spec === "clean" ? [] : spec === "room" ? ROOM : spec === "phone" ? PHONE : spec.startsWith("only:") ? (spec.slice(5).split(",") as Effect[]) : null;
  if (!list) throw new Error(`Unknown realism "${spec}" (clean, room, phone or only:<effects>)`);
  for (const e of list) if (!EFFECTS.includes(e)) throw new Error(`Unknown realism effect "${e}"`);
  return Object.fromEntries(EFFECTS.map((e) => [e, list.includes(e)])) as Plan;
}
export const isClean = (spec: string) => spec === "clean";
/** A spec as a folder-name suffix: "" for clean, "-room", "-only-jitter+drift". */
export const suffixOf = (spec: string) => (isClean(spec) ? "" : "-" + spec.replace(":", "-").replace(/,/g, "+"));

/** The `--realism=` flag of a command line (clean when absent). */
export function realismArg(argv: readonly string[] = process.argv): string {
  const spec = argv.find((a) => a.startsWith("--realism="))?.slice(10) ?? "clean";
  planOf(spec);
  return spec;
}

// ---------- random numbers ----------

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** A generator for a text: each stage of each effect of a take has its own stream, so effects do not shift each other. */
export function seeded(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return mulberry32(h);
}
/** Standard normal (Box-Muller). */
export function gauss(rand: () => number) {
  return Math.sqrt(-2 * Math.log(Math.max(1e-12, rand()))) * Math.cos(2 * Math.PI * rand());
}

// ---------- performance level ----------

export interface PerfNote {
  time: number;
  duration: number;
  velocity: number;
  /** Only used to order a chord's strum. */
  midi?: number;
}
export interface PerfPart<T extends PerfNote = PerfNote> {
  /** Names the part in the seed. */
  key: string;
  role: "melody" | "bass" | "comp" | "drums";
  notes: readonly T[];
}

export type Warp = (seconds: number) => number;

/** A slow tempo wander, +-3 % at most, over about 8 bars: the time warp every time in the take goes through. */
export function makeWarp(plan: Plan, seed: string, barSeconds: number, until: number): Warp {
  if (!plan.drift) return (t) => t;
  const rand = seeded(`${seed}:drift`);
  const p1 = 8 * barSeconds * (0.9 + 0.2 * rand());
  const p2 = p1 * (0.55 + 0.15 * rand());
  const f1 = rand() * 2 * Math.PI;
  const f2 = rand() * 2 * Math.PI;
  const step = 0.01;
  const n = Math.ceil(Math.max(until, 1) / step) + 1;
  const at = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) * step;
    const d = 0.03 * (0.65 * Math.sin((2 * Math.PI * t) / p1 + f1) + 0.35 * Math.sin((2 * Math.PI * t) / p2 + f2));
    at[i + 1] = at[i]! + step / (1 + d);
  }
  return (t) => {
    if (t <= 0) return t;
    const x = t / step;
    const i = Math.floor(x);
    if (i >= n) return at[n]! + (t - n * step);
    return at[i]! + (x - i) * (at[i + 1]! - at[i]!);
  };
}

export interface LayerOptions {
  /** Seconds in a bar: sets the length of the tempo wander. */
  barSeconds?: number;
  /** The latest time in the take, to size the warp. */
  until?: number;
  /** A warp from `makeWarp`, when the caller needs it before the notes (to size the file). */
  warp?: Warp;
}

/**
 * The parts as a player would give them. Notes keep their order and every other field; times go through the
 * tempo wander, then each chord's jitter, its phrase's push or pull and the chord's spread. The truth times
 * of anything else in the take (beats, bar lines, chords) go through `warp` alone.
 */
export function performLayer<T extends PerfNote>(
  parts: readonly PerfPart<T>[],
  plan: Plan,
  seed: string,
  options: LayerOptions = {},
): { parts: T[][]; warp: Warp } {
  const until = options.until ?? Math.max(1, ...parts.flatMap((p) => p.notes.map((n) => n.time + n.duration))) + 5;
  const warp = options.warp ?? makeWarp(plan, seed, options.barSeconds ?? 2, until);
  const several = parts.filter((p) => p.role !== "drums").length > 1;
  const out = parts.map((part) => {
    const rand = seeded(`${seed}:${part.key}`);
    const notes = part.notes;
    const order = notes.map((_, i) => i).sort((a, b) => notes[a]!.time - notes[b]!.time || a - b);
    const result: T[] = notes.map((n) => ({ ...n }));
    let jitter = 0;
    let push = 0;
    let phraseEnd = -Infinity;
    let k = 0;
    while (k < order.length) {
      // Notes starting together (within 4 ms) are a chord: they move together, then spread.
      const first = notes[order[k]!]!;
      let end = k + 1;
      while (end < order.length && notes[order[end]!]!.time - first.time < 0.004) end++;
      const group = order.slice(k, end);
      k = end;
      // The jitter is correlated 0.3 with the one before.
      if (plan.jitter) jitter = 0.3 * jitter + Math.sqrt(1 - 0.09) * 0.012 * gauss(rand);
      // A gap of half a second or more starts a phrase, with its own push or pull.
      if (first.time - phraseEnd > 0.5 && plan.layback) {
        const r = rand();
        push =
          part.role === "melody"
            ? (r < 0.85 ? 0.01 + 0.02 * rand() : -0.01 * rand()) * (several ? 1 : 0.3)
            : 0.004 * gauss(rand);
      }
      phraseEnd = Math.max(phraseEnd, ...group.map((i) => notes[i]!.time + notes[i]!.duration));
      const total = plan.spread && part.role !== "drums" && group.length > 1 ? 0.005 + 0.02 * rand() : 0;
      const down = rand() < 0.6;
      const strum = [...group].sort((a, b) => (down ? 1 : -1) * ((notes[a]!.midi ?? 0) - (notes[b]!.midi ?? 0)));
      const loud = plan.velocity ? Math.exp(0.14 * gauss(rand)) : 1;
      strum.forEach((i, j) => {
        const src = notes[i]!;
        const spread = group.length > 1 ? (total * j) / (group.length - 1) : 0;
        let duration = plan.drift ? Math.max(0.01, warp(src.time + src.duration) - warp(src.time)) : src.duration;
        if (plan.lengths && part.role !== "drums") {
          const r = rand();
          if (r < 0.12) duration *= 0.55 + 0.25 * rand();
          else if (r < 0.2) duration += 0.03 + 0.07 * rand();
        }
        const velocity = plan.velocity ? Math.max(0.15, Math.min(1, src.velocity * loud * Math.exp(0.05 * gauss(rand)))) : src.velocity;
        result[i] = { ...src, time: Math.max(0, warp(src.time) + jitter + push + spread), duration, velocity };
      });
    }
    return result;
  });
  return { parts: out, warp };
}

// ---------- audio level ----------

const rms = (x: Float32Array) => {
  let sum = 0;
  let count = 0;
  for (const v of x)
    if (Math.abs(v) > 1e-4) {
      sum += v * v;
      count++;
    }
  return count ? Math.sqrt(sum / count) : 0;
};
const peakOf = (x: Float32Array) => {
  let p = 0;
  for (const v of x) p = Math.max(p, Math.abs(v));
  return p;
};

/** The detune of a take in cents, and the resampling ratio it means (> 1: higher and shorter). */
export function detuneOf(plan: Plan, seed: string): { cents: number; ratio: number } {
  if (!plan.detune) return { cents: 0, ratio: 1 };
  const cents = Math.round((seeded(`${seed}:detune`)() * 30 - 15) * 10) / 10;
  return { cents, ratio: 2 ** (cents / 1200) };
}

/** Resampled with cubic interpolation: out[i] = in(i * ratio), so a time t in the take moves to t / ratio. */
export function resampleBy(x: Float32Array, ratio: number): Float32Array {
  if (ratio === 1) return Float32Array.from(x);
  const n = Math.floor((x.length - 1) / ratio);
  const out = new Float32Array(n);
  const at = (i: number) => x[Math.max(0, Math.min(x.length - 1, i))]!;
  for (let i = 0; i < n; i++) {
    const p = i * ratio;
    const k = Math.floor(p);
    const f = p - k;
    const a = at(k - 1);
    const b = at(k);
    const c = at(k + 1);
    const d = at(k + 2);
    out[i] = b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
  }
  return out;
}

// A radix-2 FFT, in place.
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
  for (let len = 2; len <= n; len <<= 1) {
    const ang = ((inverse ? 2 : -2) * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let j = 0; j < len / 2; j++) {
        const a = i + j;
        const b = a + len / 2;
        const tr = re[b]! * cr - im[b]! * ci;
        const ti = re[b]! * ci + im[b]! * cr;
        re[b] = re[a]! - tr;
        im[b] = im[a]! - ti;
        re[a]! += tr;
        im[a]! += ti;
        const next = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = next;
      }
    }
  }
  if (inverse)
    for (let i = 0; i < n; i++) {
      re[i]! /= n;
      im[i]! /= n;
    }
}

/** A room's impulse response: noise under an exponential decay (RT60 0.3 to 0.6 s), a 4 ms pre-delay, the highs dying sooner. Unit energy. */
export function roomImpulse(rate: number, seed: string, rt60 = 0.3 + 0.3 * seeded(`${seed}:rt60`)()): Float32Array {
  const rand = seeded(`${seed}:room`);
  const length = Math.ceil(rt60 * 1.1 * rate);
  const pre = Math.round(0.004 * rate);
  const ir = new Float32Array(pre + length);
  let low = 0;
  for (let i = 0; i < length; i++) {
    const t = i / rate;
    // A one-pole low-pass whose corner falls as the tail goes on.
    const a = 0.2 + 0.7 * Math.min(1, t / rt60);
    low = a * low + (1 - a) * gauss(rand);
    ir[pre + i] = low * Math.exp((-6.9078 * t) / rt60);
  }
  let energy = 0;
  for (const v of ir) energy += v * v;
  const norm = energy ? 1 / Math.sqrt(energy) : 1;
  for (let i = 0; i < ir.length; i++) ir[i]! *= norm;
  return ir;
}

/** Wet level of the room against the dry (a unit-energy impulse response keeps a broadband signal's RMS): -9 dB, "modest". */
const WET = 10 ** (-9 / 20);

/** The input with a room around it: dry plus the convolved wet. The same length (the tail is cut at the end). Linear. */
export function addRoom(x: Float32Array, ir: Float32Array, wet = WET): Float32Array {
  const size = 1 << Math.ceil(Math.log2(Math.max(4096, ir.length * 2)));
  const hop = size - ir.length + 1;
  const hr = new Float64Array(size);
  const hi = new Float64Array(size);
  hr.set(ir);
  fft(hr, hi, false);
  const y = Float32Array.from(x);
  const br = new Float64Array(size);
  const bi = new Float64Array(size);
  for (let at = 0; at < x.length; at += hop) {
    br.fill(0);
    bi.fill(0);
    const n = Math.min(hop, x.length - at);
    for (let i = 0; i < n; i++) br[i] = x[at + i]!;
    fft(br, bi, false);
    for (let i = 0; i < size; i++) {
      const r = br[i]! * hr[i]! - bi[i]! * hi[i]!;
      bi[i] = br[i]! * hi[i]! + bi[i]! * hr[i]!;
      br[i] = r;
    }
    fft(br, bi, true);
    for (let i = 0; i < n + ir.length - 1 && at + i < y.length; i++) y[at + i]! += wet * br[i]!;
  }
  return y;
}

/** Pink noise (Paul Kellet's filter). */
export function pinkNoise(length: number, rand: () => number): Float32Array {
  const out = new Float32Array(length);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  for (let i = 0; i < length; i++) {
    const w = rand() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179;
    b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.969 * b2 + w * 0.153852;
    b3 = 0.8665 * b3 + w * 0.3104856;
    b4 = 0.55 * b4 + w * 0.5329522;
    b5 = -0.7616 * b5 - w * 0.016898;
    out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
    b6 = w * 0.115926;
  }
  return out;
}

/** The music with pink noise `noiseDb` under its RMS and a hum of 50 or 60 Hz (with two harmonics) `humDb` under. */
export function addNoise(
  x: Float32Array,
  rate: number,
  seed: string,
  plan: Pick<Plan, "noise" | "hum">,
  noiseDb = -35,
  humDb = -50,
): Float32Array {
  const y = Float32Array.from(x);
  const level = rms(x);
  if (!level) return y;
  if (plan.noise) {
    const noise = pinkNoise(x.length, seeded(`${seed}:noise`));
    const g = (level * 10 ** (noiseDb / 20)) / (rms(noise) || 1);
    for (let i = 0; i < y.length; i++) y[i]! += noise[i]! * g;
  }
  if (plan.hum) {
    const f = seeded(`${seed}:hum`)() < 0.5 ? 50 : 60;
    // 1 + 0.4 + 0.2 in amplitude: an RMS of sqrt(0.6) for a unit fundamental.
    const g = (level * 10 ** (humDb / 20)) / Math.sqrt(0.6);
    for (let i = 0; i < y.length; i++) {
      const t = (2 * Math.PI * f * i) / rate;
      y[i]! += g * (Math.sin(t) + 0.4 * Math.sin(2 * t + 1) + 0.2 * Math.sin(3 * t + 2));
    }
  }
  return y;
}

type Biquad = [number, number, number, number, number];
function biquad(kind: "high" | "low" | "peak", f: number, q: number, rate: number, gainDb = 0): Biquad {
  const w = (2 * Math.PI * f) / rate;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);
  const A = 10 ** (gainDb / 40);
  let b: [number, number, number];
  let a: [number, number, number];
  if (kind === "high") {
    b = [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2];
    a = [1 + alpha, -2 * cos, 1 - alpha];
  } else if (kind === "low") {
    b = [(1 - cos) / 2, 1 - cos, (1 - cos) / 2];
    a = [1 + alpha, -2 * cos, 1 - alpha];
  } else {
    b = [1 + alpha * A, -2 * cos, 1 - alpha * A];
    a = [1 + alpha / A, -2 * cos, 1 - alpha / A];
  }
  return [b[0] / a[0], b[1] / a[0], b[2] / a[0], a[1] / a[0], a[2] / a[0]];
}
function runBiquad(x: Float32Array, [b0, b1, b2, a1, a2]: Biquad): Float32Array {
  const y = new Float32Array(x.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i]!;
    const o = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = v;
    y2 = y1;
    y1 = o;
    y[i] = o;
  }
  return y;
}

/** A phone's band: 150 Hz to 7 kHz (the top as two stages) with a mild resonance (+3.5 dB) somewhere between 1 and 2.5 kHz. Linear. */
export function phoneBand(x: Float32Array, rate: number, seed: string): Float32Array {
  const resonance = 1000 + 1500 * seeded(`${seed}:band`)();
  const top = Math.min(7000, rate * 0.45);
  let y = runBiquad(x, biquad("high", 150, 0.707, rate));
  y = runBiquad(y, biquad("low", top, 0.707, rate));
  y = runBiquad(y, biquad("low", top, 0.9, rate));
  return runBiquad(y, biquad("peak", resonance, 1.2, rate, 3.5));
}

/** A soft-knee compressor (-24 dB threshold, 3:1, 12 dB knee, 5 ms attack, 120 ms release), the loudness kept. */
export function compress(x: Float32Array, rate: number): Float32Array {
  const T = -24;
  const R = 3;
  const W = 12;
  const attack = Math.exp(-1 / (0.005 * rate));
  const release = Math.exp(-1 / (0.12 * rate));
  const y = new Float32Array(x.length);
  let env = 0;
  for (let i = 0; i < x.length; i++) {
    const a = Math.abs(x[i]!);
    env = a > env ? attack * env + (1 - attack) * a : release * env + (1 - release) * a;
    const db = 20 * Math.log10(Math.max(env, 1e-6));
    const over = db - T;
    const out = 2 * over < -W ? db : 2 * Math.abs(over) <= W ? db + ((1 / R - 1) * (over + W / 2) ** 2) / (2 * W) : T + over / R;
    y[i] = x[i]! * 10 ** ((out - db) / 20);
  }
  const g = rms(y) ? rms(x) / rms(y) : 1;
  for (let i = 0; i < y.length; i++) y[i]! *= g;
  return y;
}

/** Light clipping: the 99.9th percentile of the peaks is taken to 1.25 times `knee`, and what is above the knee is rounded off towards 1. */
export function softClip(x: Float32Array, knee = 0.7): Float32Array {
  const sample = new Float32Array(Math.min(x.length, 20000));
  const stride = Math.max(1, Math.floor(x.length / Math.max(1, sample.length)));
  for (let i = 0; i < sample.length; i++) sample[i] = Math.abs(x[i * stride]!);
  sample.sort();
  const top = sample[Math.floor(sample.length * 0.999)] || 1;
  const g = (knee * 1.25) / top;
  const y = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) {
    const v = x[i]! * g;
    const a = Math.abs(v);
    y[i] = a <= knee ? v : Math.sign(v) * (knee + (1 - knee) * Math.tanh((a - knee) / (1 - knee)));
  }
  return y;
}

const scaled = (x: Float32Array, g: number) => {
  const y = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) y[i] = x[i]! * g;
  return y;
};

export interface Degraded {
  audio: Float32Array;
  /** The resampling ratio: a time in the clean take is at `time / ratio` in this one. */
  ratio: number;
  cents: number;
  /** "aac 64 kbps", or "none" (not asked for, or no encoder here). */
  codec: string;
}

/**
 * A whole recording degraded: detune, room, noise and hum, then (phone) the band, compression, clipping and
 * the AAC round trip; peak 0.9. The length changes only with the detune (`ratio`); the codec's delay is taken out.
 */
export function degradeMix(x: Float32Array, rate: number, plan: Plan, seed: string): Degraded {
  const { cents, ratio } = detuneOf(plan, seed);
  let y = resampleBy(x, ratio);
  if (plan.room) y = addRoom(y, roomImpulse(rate, seed));
  if (plan.noise || plan.hum) y = addNoise(y, rate, seed, plan);
  if (plan.band) y = phoneBand(y, rate, seed);
  if (plan.compress) y = compress(y, rate);
  if (plan.clip) y = softClip(y);
  let codec = "none";
  if (plan.codec) {
    const lossy = lossyRoundTrip(y, rate);
    if (lossy) {
      y = lossy.audio;
      codec = lossy.codec;
    }
  }
  const p = peakOf(y);
  return { audio: p ? scaled(y, 0.9 / p) : y, ratio, cents, codec };
}

/**
 * A stem (what a perfect separation would give) through the effects that are linear: detune, room, band.
 * No noise, compression or codec: a separator would not hand those back.
 */
export function degradeStem(x: Float32Array, rate: number, plan: Plan, seed: string): Float32Array {
  let y = resampleBy(x, detuneOf(plan, seed).ratio);
  if (plan.room) y = addRoom(y, roomImpulse(rate, seed));
  if (plan.band) y = phoneBand(y, rate, seed);
  return y;
}

/** Stems brought to one gain so that their sum peaks at 0.9, as the clean render does. */
export function levelStems(stems: Float32Array[], peak = 0.9): Float32Array[] {
  const n = Math.max(0, ...stems.map((s) => s.length));
  const sum = new Float32Array(n);
  for (const s of stems) for (let i = 0; i < s.length; i++) sum[i]! += s[i]!;
  const p = peakOf(sum);
  return stems.map((s) => (p ? scaled(s, peak / p) : s));
}
