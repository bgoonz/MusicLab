/**
 * Puts the band's recorded notes (apps/sandbox/public/sounds/ms-basic) at the pitch their file name
 * says, as the listening bench measures it (docs/features/listening-bench.md):
 *
 * - A note more than 10 cents off its name is resampled by the measured cents, as a sampler would
 *   play it (its length changes by the same ratio, at most 3.5%).
 * - A note that also sounds an octave lower (every organ note carries a 16-foot or quint line halfway
 *   between its partials, the piano's top C8 a line at 1½ times its pitch) has those lines taken out
 *   with a comb: the note plus itself one period later, halved. Its own partials pass unchanged; the
 *   lines halfway between them cancel. The note then repeats at the key played, and that is what a
 *   tuner names. Fainter lines of the same kind (−27 dB or more, on a few tuba, trombone, bass and
 *   piano notes) go the same way.
 *
 * Each changed note keeps its loudness (the RMS of its steady part) and the time of its attack, and is
 * encoded as the rest are (mono, 44.1 kHz, 80 kbps). A note already within 10 cents and without the
 * lower line is left alone, so a second run changes nothing.
 *
 *   npx tsx scripts/retune-samples.ts [--dry] [--only piano/108.mp3]
 *
 * Needs macOS's afconvert to decode. --dry only lists what it would change; --only does one file.
 * The piano's top C8 took two runs (11 December): its lower line had pulled the first measurement
 * to +60 cents, and with the line gone it measured +40 more (its loudest partial was C#8).
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Mp3Encoder } from "@breezystack/lamejs";
import {
  measureReference,
  type Reference,
} from "../tests/bench/tuner/reference";
import {
  loadNote,
  RATE as BENCH_RATE,
  recordedNotes,
} from "../tests/bench/tuner/samples";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const SOUNDS = join(ROOT, "apps/sandbox/public/sounds/ms-basic");
const RATE = 44_100;
const KBPS = 80;
/** Notes further off their name than this are retuned. */
const LIMIT = 10;
/**
 * A fainter lower line is taken out too when it holds this share of the partials' energy (−27 dB):
 * some tuba, trombone and bass notes carry one, and the tuner follows it an octave down.
 */
const LOWER_LINE = 10 ** -2.7;
const DRY = process.argv.includes("--dry");
const ONLY = process.argv.includes("--only")
  ? process.argv[process.argv.indexOf("--only") + 1]
  : undefined;
const WORK = join(tmpdir(), "practice-lab-retune");

function decode(path: string): Float32Array {
  mkdirSync(WORK, { recursive: true });
  const wav = join(WORK, "decoded.wav");
  execFileSync("afconvert", [
    "-f",
    "WAVE",
    "-d",
    `LEF32@${RATE}`,
    "-c",
    "1",
    path,
    wav,
  ]);
  return readFloatWav(readFileSync(wav));
}

/** afconvert's 32-bit float WAV, mono. */
function readFloatWav(bytes: Buffer): Float32Array {
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const id = bytes.toString("ascii", offset, offset + 4);
    const size = bytes.readUInt32LE(offset + 4);
    if (id === "data") {
      const out = new Float32Array(Math.floor(size / 4));
      for (let i = 0; i < out.length; i++)
        out[i] = bytes.readFloatLE(offset + 8 + i * 4);
      return out;
    }
    offset += 8 + size + (size % 2);
  }
  throw new Error("no data chunk");
}

function encode(samples: Float32Array) {
  const encoder = new Mp3Encoder(1, RATE, KBPS);
  const pcm = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++)
    pcm[i] = Math.max(-32768, Math.min(32767, Math.round(samples[i]! * 32767)));
  const bytes = (chunk: ArrayBufferView) =>
    new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength);
  const parts: Uint8Array[] = [];
  for (let i = 0; i < pcm.length; i += 1152)
    parts.push(bytes(encoder.encodeBuffer(pcm.subarray(i, i + 1152))));
  parts.push(bytes(encoder.flush()));
  return Buffer.concat(parts);
}

/**
 * Samples the encoder and decoder add before the sound (no gapless header is written), measured with
 * a click, so each re-encoded note can be shortened by as much and its attack stays where it was.
 */
function codecDelay() {
  const probe = new Float32Array(RATE);
  probe[10_000] = 0.9;
  mkdirSync(WORK, { recursive: true });
  const path = join(WORK, "probe.mp3");
  writeFileSync(path, encode(probe));
  const back = decode(path);
  let at = 0;
  for (let i = 1; i < back.length; i++)
    if (Math.abs(back[i]!) > Math.abs(back[at]!)) at = i;
  return at - 10_000;
}

/** Blackman-windowed sinc interpolation of `x` at fractional position `at`, low-passed to `cutoff` (≤ 1). */
function sampleAt(x: Float32Array, at: number, cutoff: number) {
  const taps = 24;
  const centre = Math.floor(at);
  let sum = 0;
  for (let i = centre - taps + 1; i <= centre + taps; i++) {
    if (i < 0 || i >= x.length) continue;
    const t = at - i;
    const w =
      0.42 +
      0.5 * Math.cos((Math.PI * t) / taps) +
      0.08 * Math.cos((2 * Math.PI * t) / taps);
    const arg = Math.PI * t * cutoff;
    const sinc = t === 0 ? 1 : Math.sin(arg) / arg;
    sum += x[i]! * cutoff * sinc * w;
  }
  return sum;
}

/** Plays `x` `ratio` times as fast (pitch up by that ratio, length down). */
function resample(x: Float32Array, ratio: number) {
  const out = new Float32Array(Math.floor(x.length / ratio));
  const cutoff = Math.min(1, 1 / ratio);
  for (let n = 0; n < out.length; n++) out[n] = sampleAt(x, n * ratio, cutoff);
  return out;
}

/** The note plus itself one period (`period` samples) later, halved: lines halfway between partials cancel. */
function withoutLowerLine(x: Float32Array, period: number) {
  const out = new Float32Array(x.length);
  for (let n = 0; n < x.length; n++)
    out[n] = 0.5 * (x[n]! + (n - period >= 0 ? sampleAt(x, n - period, 1) : 0));
  return out;
}

function rms(x: Float32Array, from: number, to: number) {
  let sum = 0;
  const a = Math.max(0, Math.floor(from));
  const b = Math.min(x.length, Math.floor(to));
  for (let i = a; i < b; i++) sum += x[i]! * x[i]!;
  return Math.sqrt(sum / Math.max(1, b - a));
}

function plan(ref: Reference) {
  return {
    cents: Math.abs(ref.centsFromNamed) > LIMIT ? ref.centsFromNamed : 0,
    comb: ref.subOctave || ref.lowerLine > LOWER_LINE,
  };
}

async function main() {
  const delay = DRY ? 0 : codecDelay();
  if (!DRY) console.log(`codec delay ${delay} samples`);
  let changed = 0;
  for (const note of recordedNotes()) {
    if (ONLY && note.file !== ONLY) continue;
    const ref = measureReference(loadNote(note.file), BENCH_RATE, note.named);
    if (!ref) continue;
    const { cents, comb } = plan(ref);
    if (!cents && !comb) continue;
    changed++;
    const what = [
      cents ? `${cents > 0 ? "+" : ""}${cents.toFixed(1)}¢ → 0` : "",
      comb ? "lower line out" : "",
    ]
      .filter(Boolean)
      .join(", ");
    console.log(`${note.file.padEnd(32)} ${what}`);
    if (DRY) continue;
    const path = join(SOUNDS, note.file);
    const original = decode(path);
    let x = original;
    if (comb) x = withoutLowerLine(x, RATE / ref.hz);
    if (cents) x = resample(x, 2 ** (-cents / 1200));
    // The same loudness over the steady part (the comb takes the lower line's share away).
    const ratio = cents ? 2 ** (-cents / 1200) : 1;
    const before = rms(original, ref.start * RATE, ref.end * RATE);
    const after = rms(x, (ref.start * RATE) / ratio, (ref.end * RATE) / ratio);
    const gain = after > 0 ? before / after : 1;
    let peak = 0;
    for (let i = 0; i < x.length; i++) {
      x[i] = x[i]! * gain;
      peak = Math.max(peak, Math.abs(x[i]!));
    }
    if (peak > 0.99)
      for (let i = 0; i < x.length; i++) x[i] = (x[i]! * 0.99) / peak;
    // The decoded original already starts after one codec delay; encoding adds another.
    writeFileSync(path, encode(x.subarray(Math.max(0, delay))));
  }
  console.log(`${changed} notes ${DRY ? "to change" : "changed"}`);
}

await main();
