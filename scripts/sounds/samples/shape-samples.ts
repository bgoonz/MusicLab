/**
 * Fixes from sound review round 1 (docs/plans/sound-fixes-round-1.md) that are about the recordings
 * themselves, applied to the band's sample files (apps/sandbox/public/sounds/ms-basic):
 *
 * - **Alto sax: the scoop.** Every MS Basic alto note starts flat and slides up to pitch over about a
 *   quarter of a second (C#4 starts 45 cents flat). A short note is over before it arrives, so the first
 *   notes of a phrase sounded off. Each note now starts where its pitch has settled (within 8 cents of
 *   the held pitch), with a 20 ms fade in, so it still starts like a tongued note.
 * - **Baritone sax: no fundamental.** Its notes carry almost nothing at the pitch they are named (0–4%
 *   of the first four harmonics, against about 15–30% on the tenor and alto), so it sounded higher than
 *   a baritone. Each note gets its fundamental back: a sine at the note's measured pitch that follows
 *   the note's own loudness, at 30% of the harmonics' energy.
 * - **Clean electric guitar: sustain.** The notes die away fast after the pick. A gentle compressor on
 *   the decay (as a guitarist's sustain pedal does) holds them up by at most 7 dB; the tail's fade is
 *   left as it was.
 *
 * The alto and baritone changes are measured first and skipped when the note already passes. Every
 * file written is listed with its hash in scripts/sounds/samples/shape-samples.json and left alone while it is
 * unchanged, so a second run changes nothing; a re-rendered note is shaped again. Run it after render-sounds.ts, sounds:acoustic, sounds:band and retune-samples.ts:
 *
 *   npx tsx scripts/sounds/samples/shape-samples.ts [--dry] [--only alto-sax]
 *
 * Needs macOS's afconvert to decode.
 */
import { createHash } from "node:crypto";
import {
  existsSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { codecDelay, decode, encode, RATE } from "./sample-io";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const SOUNDS = join(ROOT, "apps/sandbox/public/sounds/ms-basic");
const DONE = join(ROOT, "scripts/sounds/samples/shape-samples.json");
const DRY = process.argv.includes("--dry");
const ONLY = process.argv.includes("--only")
  ? process.argv[process.argv.indexOf("--only") + 1]
  : undefined;

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** Power at `freq` over x[from, to) with a Hann window (Goertzel). */
function power(x: Float32Array, from: number, to: number, freq: number) {
  const w = (2 * Math.PI * freq) / RATE;
  const n = to - from;
  let re = 0;
  let im = 0;
  for (let i = 0; i < n; i++) {
    const h = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n);
    const v = (x[from + i] ?? 0) * h;
    re += v * Math.cos(w * i);
    im += v * Math.sin(w * i);
  }
  return re * re + im * im;
}

/** Cents off `midi` over a stretch, by the first three harmonics (±80 cents in 2-cent steps). */
function cents(x: Float32Array, from: number, to: number, midi: number) {
  let best = 0;
  let bestPower = -1;
  for (let c = -80; c <= 80; c += 2) {
    const f = hz(midi) * 2 ** (c / 1200);
    const p = [1, 2, 3].reduce((sum, k) => sum + power(x, from, to, f * k), 0);
    if (p > bestPower) [best, bestPower] = [c, p];
  }
  return best;
}

/** RMS in 10 ms steps over 20 ms windows. */
function envelope(x: Float32Array) {
  const step = Math.round(RATE * 0.01);
  const out: number[] = [];
  for (let at = 0; at < x.length; at += step) {
    let sum = 0;
    const end = Math.min(x.length, at + 2 * step);
    for (let i = at; i < end; i++) sum += x[i]! ** 2;
    out.push(Math.sqrt(sum / Math.max(1, end - at)));
  }
  return { step, values: out };
}

function onset(x: Float32Array) {
  const peak = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  return Math.max(
    0,
    x.findIndex((v) => Math.abs(v) > peak * 0.02),
  );
}

const sec = (s: number) => Math.round(s * RATE);

/** Alto sax: start where the pitch has settled. */
function settle(x: Float32Array, midi: number): Float32Array | string {
  const start = onset(x);
  const held = cents(x, start + sec(0.5), start + sec(1), midi);
  let cut = 0;
  for (let t = 0; t <= 0.4; t += 0.01) {
    const from = start + sec(t);
    if (Math.abs(cents(x, from, from + sec(0.04), midi) - held) <= 8) {
      cut = sec(t);
      break;
    }
  }
  if (cut < sec(0.03)) return "settled already";
  const out = x.slice(start + cut);
  const fade = sec(0.02);
  for (let i = 0; i < fade; i++) out[i]! *= i / fade;
  return out;
}

/** Baritone sax: put back the fundamental. */
function fundamental(x: Float32Array, midi: number): Float32Array | string {
  const start = onset(x);
  const from = start + sec(0.3);
  const to = start + sec(0.8);
  const offset = cents(x, from, to, midi);
  const f0 = hz(midi) * 2 ** (offset / 1200);
  const parts = [1, 2, 3, 4].map((k) => power(x, from, to, f0 * k));
  const share = parts[0]! / parts.reduce((a, b) => a + b, 0);
  if (share >= 0.2) return `fundamental already ${Math.round(share * 100)}%`;
  const { step, values } = envelope(x);
  // A sine of amplitude k·e carries k²/2 of e²; 30% of the total is k = √(0.3/0.7 · 2).
  const k = Math.sqrt((0.3 / 0.7) * 2);
  const out = new Float32Array(x.length);
  const w = (2 * Math.PI * f0) / RATE;
  for (let i = 0; i < x.length; i++) {
    const at = i / step;
    const a = Math.floor(at);
    const e =
      (values[a] ?? 0) * (1 - (at - a)) +
      (values[a + 1] ?? values[a] ?? 0) * (at - a);
    out[i] = x[i]! + k * e * Math.sin(w * (i - start));
  }
  const before = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  const after = out.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  if (after > before)
    for (let i = 0; i < out.length; i++) out[i]! *= before / after;
  return out;
}

/** Clean electric guitar: hold the decay up, at most 7 dB. */
function sustain(x: Float32Array): Float32Array | string {
  const { step, values } = envelope(x);
  const start = Math.floor(onset(x) / step);
  let top = start;
  for (let i = start; i < start + 15 && i < values.length; i++)
    if (values[i]! > values[top]!) top = i;
  const peak = values[top]!;
  const at = (s: number) => values[top + Math.round(s / 0.01)] ?? 0;
  const dropAt1500 = 20 * Math.log10(at(1.5) / peak);
  if (dropAt1500 > -6)
    return `sustains already (${dropAt1500.toFixed(1)} dB at 1.5 s)`;
  const MAX = 10 ** (7 / 20);
  const FLOOR = peak * 10 ** (-36 / 20);
  // Gain per envelope step: (peak / level)^0.35 after the peak, held once the level is under the floor.
  const gains = values.map((_, i) => 1);
  let held = 1;
  for (let i = top; i < values.length; i++) {
    if (values[i]! > FLOOR)
      held = Math.min(MAX, (peak / Math.max(values[i]!, 1e-9)) ** 0.35);
    gains[i] = held;
  }
  // Smooth over 50 ms so the gain never pumps.
  const smooth = gains.map((_, i) => {
    let sum = 0;
    let n = 0;
    for (
      let j = Math.max(0, i - 2);
      j <= Math.min(gains.length - 1, i + 2);
      j++, n++
    )
      sum += gains[j]!;
    return sum / n;
  });
  const out = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) {
    const pos = i / step;
    const a = Math.floor(pos);
    const g =
      (smooth[a] ?? 1) * (1 - (pos - a)) +
      (smooth[a + 1] ?? smooth[a] ?? 1) * (pos - a);
    out[i] = x[i]! * g;
  }
  const limit = 0.98;
  const top2 = out.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  if (top2 > limit)
    for (let i = 0; i < out.length; i++) out[i]! *= limit / top2;
  return out;
}

type Recipe = (x: Float32Array, midi: number) => Float32Array | string;
const RECIPES: Record<string, Recipe> = {
  "alto-sax": settle,
  "baritone-sax": fundamental,
  "electric-guitar": (x) => sustain(x),
};

/** Every MP3 under a folder, with the MIDI note its name starts with. */
function notesIn(folder: string): { path: string; midi: number }[] {
  const out: { path: string; midi: number }[] = [];
  for (const name of readdirSync(folder)) {
    const path = join(folder, name);
    if (statSync(path).isDirectory()) out.push(...notesIn(path));
    else if (name.endsWith(".mp3"))
      out.push({ path, midi: parseInt(name, 10) });
  }
  return out;
}

function main() {
  const delay = DRY ? 0 : codecDelay();
  const hash = (bytes: Uint8Array) =>
    createHash("sha1").update(bytes).digest("hex").slice(0, 16);
  const done: Record<string, string> = existsSync(DONE)
    ? (JSON.parse(readFileSync(DONE, "utf8")) as Record<string, string>)
    : {};
  for (const [instrument, recipe] of Object.entries(RECIPES)) {
    if (ONLY && instrument !== ONLY) continue;
    for (const { path, midi } of notesIn(join(SOUNDS, instrument))) {
      const name = path.slice(SOUNDS.length + 1);
      if (done[name] === hash(readFileSync(path))) {
        console.log(`${name.padEnd(36)} shaped already`);
        continue;
      }
      const result = recipe(decode(path), midi);
      if (typeof result === "string") {
        console.log(`${name.padEnd(36)} ${result}`);
        continue;
      }
      console.log(`${name.padEnd(36)} ${DRY ? "would change" : "changed"}`);
      if (DRY) continue;
      // The decoded original already starts after one codec delay; encoding adds another.
      const bytes = encode(result.subarray(Math.max(0, delay)));
      writeFileSync(path, bytes);
      done[name] = hash(bytes);
    }
  }
  if (!DRY)
    writeFileSync(
      DONE,
      `${JSON.stringify(Object.fromEntries(Object.entries(done).sort()), null, 2)}\n`,
    );
}

main();
