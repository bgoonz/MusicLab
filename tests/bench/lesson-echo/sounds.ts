/**
 * The sound for the lesson-echo bench: instruments from the app's own recorded samples, speech from ffmpeg's
 * built-in voice, and a simulated speaker and room. Nothing is played. Decoded samples are kept in `.cache/`.
 */
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
} from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { fft, pow2 } from "../../../apps/web/src/sandbox/looper/looper-fft";

export const RATE = 48_000;
const ROOT = fileURLToPath(new URL("../../..", import.meta.url));
const SAMPLES = join(ROOT, "apps/sandbox/public/sounds/ms-basic");
export const CACHE = join(ROOT, ".cache/lesson-echo-bench");

/** A repeatable random number generator, 0 to 1. */
export function random(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 2 ** 32;
  };
}
/** Roughly normal, spread 1. */
export const bell = (r: () => number) =>
  (r() + r() + r() + r() + r() + r() - 3) * Math.SQRT2;

function ffmpeg(name: string, args: string[]): Float32Array {
  mkdirSync(CACHE, { recursive: true });
  const file = join(CACHE, name);
  if (!existsSync(file)) {
    const part = `${file}.${process.pid}`;
    const run = spawnSync("ffmpeg", [
      ...["-hide_banner", "-loglevel", "error", "-y", ...args],
      ...["-ar", String(RATE), "-ac", "1", "-f", "f32le", part],
    ]);
    if (run.status !== 0) throw new Error(String(run.stderr));
    renameSync(part, file);
  }
  const bytes = readFileSync(file);
  return new Float32Array(new Uint8Array(bytes).buffer);
}

export interface Note {
  at: number;
  midi: number;
  seconds: number;
  gain?: number;
}

/** Notes played on one of the app's recorded instruments. */
export function play(instrument: string, notes: Note[], seconds: number) {
  const out = new Float32Array(Math.round(seconds * RATE));
  const pitches = readdirSync(join(SAMPLES, instrument))
    .filter((f) => /^\d+\.mp3$/.test(f))
    .map((f) => parseInt(f));
  for (const { at, midi, seconds: long, gain = 1 } of notes) {
    const from = pitches.reduce((a, b) =>
      Math.abs(b - midi) < Math.abs(a - midi) ? b : a,
    );
    const x = ffmpeg(`${instrument.replaceAll("/", "-")}-${from}.f32`, [
      "-i",
      join(SAMPLES, instrument, `${from}.mp3`),
    ]);
    const step = 2 ** ((midi - from) / 12);
    const start = Math.round(at * RATE);
    const hold = Math.round(long * RATE);
    const release = 0.08 * RATE;
    for (let i = 0; i < hold + release; i++) {
      const place = i * step;
      const j = Math.floor(place);
      if (j + 1 >= x.length || start + i >= out.length) break;
      if (start + i < 0) continue;
      const value = x[j]! + (x[j + 1]! - x[j]!) * (place - j);
      out[start + i]! += value * gain * Math.min(1, 1 - (i - hold) / release);
    }
  }
  return out;
}

/** A digital instrument straight into the call: exact harmonics and no noise of its own. */
export function synth(notes: Note[], seconds: number, ring = 3) {
  const out = new Float32Array(Math.round(seconds * RATE));
  for (const { at, midi, seconds: long, gain = 1 } of notes) {
    const turn = (2 * Math.PI * 440 * 2 ** ((midi - 69) / 12)) / RATE;
    const start = Math.max(0, Math.round(at * RATE));
    for (let i = 0; i < long * RATE && start + i < out.length; i++) {
      let v = 0;
      for (let k = 1; k <= 8; k++)
        v +=
          (Math.sin(turn * k * i) / k) *
          Math.exp((-i * (ring + (ring ? k : 0))) / RATE);
      out[start + i]! +=
        gain * v * Math.min(1, i / 60, (long * RATE - i) / 960);
    }
  }
  return out;
}

const SAYINGS = [
  "Good. Play it again from bar nine, and this time lift the wrist before the big jump. I think the second finger wants to come a little earlier.",
  "Can you hear how the left hand is louder than the melody? Try it with the right hand alone, then add the left hand back in very softly.",
  "So last week I practised the scale in thirds, but it still falls apart around ninety. Should I go back to seventy, or just keep going?",
  "Yes, exactly like that. Count it out loud with me, one and two and three and four and. Now once more without stopping, and listen to the ending.",
];
export function speech(which: number, seconds: number) {
  const voice = ["slt", "rms", "awb", "kal"][which % 4]!;
  const x = ffmpeg(`speech-${which % 16}.f32`, [
    ...["-f", "lavfi", "-i"],
    `flite=voice=${voice}:text='${SAYINGS[(which >> 2) % 4]}'`,
  ]);
  const out = new Float32Array(Math.round(seconds * RATE));
  // Said over and over, with a pause.
  const round = x.length + RATE;
  for (let i = 0; i < out.length; i++) out[i] = x[i % round] ?? 0;
  return out;
}

/** What the other side receives: through the codec a call uses. */
export function opus(x: Float32Array, kbps = 128) {
  const enc = spawnSync(
    "ffmpeg",
    [
      ..."-hide_banner -loglevel error -f f32le -ar 48000 -ac 1 -i - -c:a libopus".split(
        " ",
      ),
      ...["-b:a", `${kbps}k`, "-f", "ogg", "-"],
    ],
    {
      input: new Uint8Array(x.buffer, x.byteOffset, x.byteLength),
      maxBuffer: 1e9,
    },
  );
  const dec = spawnSync(
    "ffmpeg",
    "-hide_banner -loglevel error -i - -ar 48000 -ac 1 -f f32le -".split(" "),
    { input: enc.stdout, maxBuffer: 1e9 },
  );
  const out = new Float32Array(x.length);
  const got = new Float32Array(new Uint8Array(dec.stdout).buffer);
  out.set(got.subarray(0, x.length));
  return out;
}

const SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];
/** A phrase: notes of a scale in eighths and quarters, some held, with rests. */
export function phrase(seed: number, seconds: number, low = 60): Note[] {
  const r = random(seed + 77);
  const beat = 60 / (70 + 60 * r());
  const notes: Note[] = [];
  let step = Math.floor(r() * 7);
  for (let at = 0.1; at < seconds; ) {
    const long = beat * [0.5, 0.5, 1, 1, 2][Math.floor(r() * 5)]!;
    if (r() > 0.12)
      notes.push({
        at,
        midi: low + SCALE[step]!,
        seconds: long * 0.95,
        gain: 0.7 + 0.5 * r(),
      });
    step = Math.max(0, Math.min(9, step + Math.floor(r() * 5) - 2));
    at += long;
  }
  return notes;
}
/** Chords, one or two a bar, strummed. */
export function chords(seed: number, seconds: number, low = 48): Note[] {
  const r = random(seed + 177);
  const beat = 60 / (70 + 60 * r());
  const notes: Note[] = [];
  for (let at = 0.1; at < seconds; at += beat * 2) {
    const root = low + SCALE[Math.floor(r() * 6)]!;
    for (const [i, up] of [0, 7, 12, 16, 19].entries())
      notes.push({
        at: at + i * 0.012,
        midi: root + up,
        seconds: beat * 1.9,
        gain: 0.6 + 0.3 * r(),
      });
  }
  return notes;
}
/** The same notes as someone else plays them: each a little early or late, and louder or softer. */
export function byHand(notes: Note[], seed: number, spread: number, up = 0) {
  const r = random(seed + 999);
  return notes.map((n) => ({
    ...n,
    at: n.at + bell(r) * spread,
    midi: n.midi + up,
    gain: (n.gain ?? 1) * (0.8 + 0.4 * r()),
  }));
}

/** The lesson's shared metronome click (live/metronome/useSharedMetronome.ts), first at `at`. */
export function clicks(bpm: number, at: number, seconds: number, gain = 0.3) {
  const out = new Float32Array(Math.round(seconds * RATE));
  for (let k = 0; at + (k * 60) / bpm < seconds; k++) {
    const start = Math.round((at + (k * 60) / bpm) * RATE);
    const hz = k % 4 === 0 ? 1600 : 1000;
    for (let i = 0; i < 0.06 * RATE; i++) {
      if (start + i < 0 || start + i >= out.length) continue;
      const s = i / RATE;
      const env =
        s < 0.002
          ? 0.0001 * (0.8 / 0.0001) ** (s / 0.002)
          : 0.8 * (0.0001 / 0.8) ** ((s - 0.002) / 0.058);
      out[start + i]! += gain * env * Math.sin(2 * Math.PI * hz * s);
    }
  }
  return out;
}

export const rms = (x: Float32Array) => {
  let s = 0;
  for (const v of x) s += v * v;
  return Math.sqrt(s / x.length);
};
export const db = (gain: number) => 10 ** (gain / 20);
/** `x` at this level (dBFS, RMS). */
export function at(x: Float32Array, level: number) {
  const size = rms(x);
  const g = size > 0 ? db(level) / size : 0;
  return x.map((v) => v * g);
}
export const mix = (...parts: Float32Array[]) => {
  const out = new Float32Array(parts[0]!.length);
  for (const p of parts) for (let i = 0; i < out.length; i++) out[i]! += p[i]!;
  return out;
};
/** Later by `seconds`. */
export function late(x: Float32Array, seconds: number) {
  const out = new Float32Array(x.length);
  const d = Math.round(seconds * RATE);
  for (let i = Math.max(0, d); i < x.length; i++) out[i] = x[i - d]!;
  return out;
}

/** A room's own noise: more of it low down. */
export function hush(seed: number, length: number, level: number) {
  const r = random(seed + 5);
  const out = new Float32Array(length);
  let low = 0;
  for (let i = 0; i < length; i++) {
    const white = r() - 0.5;
    low += 0.02 * (white - low);
    out[i] = low * 6 + white * 0.25;
  }
  return at(out, level);
}

export function convolve(x: Float32Array, h: Float32Array) {
  const size = pow2(x.length + h.length);
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  re.set(x);
  im.set(h);
  fft(re, im);
  // Two real signals in one transform; their product straight from it.
  const pr = new Float64Array(size);
  const pi = new Float64Array(size);
  for (let k = 0; k < size; k++) {
    const j = (size - k) % size;
    const xr = (re[k]! + re[j]!) / 2;
    const xi = (im[k]! - im[j]!) / 2;
    const hr = (im[k]! + im[j]!) / 2;
    const hi = (re[j]! - re[k]!) / 2;
    pr[k] = xr * hr - xi * hi;
    pi[k] = xr * hi + xi * hr;
  }
  fft(pr, pi, true);
  return Float32Array.from(pr.subarray(0, x.length));
}

export interface Leak {
  seed: number;
  /** When the sound reaches the microphone, after it was handed to the speaker (s). */
  delay: number;
  /** How long the room rings (s, 60 dB). */
  ring?: number;
  /** How much the speaker distorts (0: not at all, 1: a laptop's, driven hard). */
  bent?: number;
  /** The microphone's clock against the speaker's (parts per million). */
  drift?: number;
}
/** A small speaker with no bass that rounds off peaks, and the room to the microphone; at the level it came in. */
export function leak(x: Float32Array, o: Leak) {
  const { seed, delay, ring = 0.4, bent = 0.3, drift = 0 } = o;
  const r = random(seed + 31);
  let y = Float32Array.from(x);
  if (bent > 0) {
    let peak = 0;
    for (const v of y) peak = Math.max(peak, Math.abs(v));
    const drive = (1.5 * bent) / (peak || 1);
    y = y.map(
      (v) =>
        (Math.tanh(v * drive + 0.1 * bent) - Math.tanh(0.1 * bent)) / drive,
    );
  }
  // No bass: a second-order high-pass at 220 Hz.
  const w = (2 * Math.PI * 220) / RATE;
  const alpha = Math.sin(w) / 1.414;
  const [b, a1, a2] = [(1 + Math.cos(w)) / 2, -2 * Math.cos(w), 1 - alpha];
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  for (let i = 0; i < y.length; i++) {
    const v =
      (b * y[i]! - 2 * b * x1 + b * x2 - a1 * y1 - a2 * y2) / (1 + alpha);
    [x2, x1, y2, y1] = [x1, y[i]!, y1, v];
    y[i] = v;
  }
  const h = new Float32Array(Math.round((delay + ring) * RATE));
  const d = Math.round(delay * RATE);
  h[d] = 1;
  for (let k = 0; k < 6; k++)
    h[d + Math.round((0.002 + 0.02 * r()) * RATE)]! += (r() - 0.5) * 0.8;
  const tau = (ring / 6.9) * RATE;
  for (let i = d + 240; i < h.length; i++)
    h[i]! += (r() - 0.5) * 0.06 * Math.exp(-(i - d) / tau);
  y = convolve(y, h);
  if (drift) {
    const z = new Float32Array(y.length);
    for (let i = 0; i < z.length; i++) {
      const place = i * (1 + drift * 1e-6);
      const j = Math.floor(place);
      z[i] = (y[j] ?? 0) + ((y[j + 1] ?? 0) - (y[j] ?? 0)) * (place - j);
    }
    y = z;
  }
  return at(y, 20 * Math.log10(rms(x) || 1e-9));
}
