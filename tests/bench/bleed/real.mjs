/**
 * Real phone recordings: the files the Looper's "Save the last overdub for checking" writes (left: the
 * microphone; right: the loop as the speaker was sent it). Reads files, writes files, plays nothing.
 *
 *   node tests/bench/bleed/real.mjs repeat quiet1.wav quiet2.wav   how alike are two takes nobody played in?
 *   node tests/bench/bleed/real.mjs clean take.wav [quiet.wav]     cleaned copies beside it, to listen to
 */
import { readFileSync, writeFileSync } from "node:fs";
import { db, fft, pow2, power } from "./dsp.mjs";
import { METHODS } from "./methods.mjs";

/** Both channels of a 16-bit or float stereo WAV, at the rate it was saved. */
export function stereo(path) {
  const b = readFileSync(path);
  let at = 12, fmt, data;
  while (at + 8 <= b.length) {
    const id = b.toString("latin1", at, at + 4), size = b.readUInt32LE(at + 4);
    if (id === "fmt ") fmt = { ch: b.readUInt16LE(at + 10), rate: b.readUInt32LE(at + 12), bits: b.readUInt16LE(at + 22) };
    if (id === "data") data = b.subarray(at + 8, Math.min(b.length, at + 8 + size));
    at += 8 + size + (size & 1);
  }
  if (fmt.ch !== 2 || ![16, 32].includes(fmt.bits)) throw new Error(`${path}: not a stereo file from the Looper`);
  const step = fmt.bits / 4;
  const read = (i) => (fmt.bits === 16 ? data.readInt16LE(i) / 32768 : data.readFloatLE(i));
  const n = Math.floor(data.length / step);
  return {
    rate: fmt.rate,
    take: Float32Array.from({ length: n }, (_, i) => read(i * step)),
    reference: Float32Array.from({ length: n }, (_, i) => read(i * step + step / 2)),
  };
}

export function writeWav(path, channels, rate) {
  const n = channels[0].length, ch = channels.length, b = Buffer.alloc(44 + n * ch * 4);
  b.write("RIFF", 0); b.writeUInt32LE(36 + n * ch * 4, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(3, 20); b.writeUInt16LE(ch, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * ch * 4, 28);
  b.writeUInt16LE(ch * 4, 32); b.writeUInt16LE(32, 34); b.write("data", 36); b.writeUInt32LE(n * ch * 4, 40);
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) b.writeFloatLE(channels[c][i], 44 + (i * ch + c) * 4);
  writeFileSync(path, b);
}

/**
 * How deep `a` cancels `b` once moved by the best part of a sample and set to the best level: per range of
 * pitch, dB. The first quarter second is left out (the loop hasn't reached the microphone yet).
 */
export function repeatDepth(a, b, rate) {
  const n = Math.min(a.length, b.length), skip = Math.round(rate / 4), size = pow2(2 * n);
  const spectrum = (x) => {
    const re = new Float64Array(size), im = new Float64Array(size), edge = rate / 20;
    for (let i = skip; i < n; i++) re[i] = x[i] * Math.min(1, (i - skip) / edge, (n - 1 - i) / edge);
    fft(re, im);
    return { re, im };
  };
  const A = spectrum(a), B = spectrum(b);
  const bin = (hz) => Math.round((hz * size) / rate);
  /** Power of a·e^(-jwd)·gain against b over a band: { cross, aa, bb }. */
  const match = (d, from, to) => {
    let cross = 0, aa = 0, bb = 0;
    for (let k = bin(from); k < bin(to); k++) {
      const w = (2 * Math.PI * k * d) / size, c = Math.cos(w), s = Math.sin(w);
      const re = A.re[k] * c + A.im[k] * s, im = A.im[k] * c - A.re[k] * s;
      cross += re * B.re[k] + im * B.im[k]; aa += re * re + im * im; bb += B.re[k] ** 2 + B.im[k] ** 2;
    }
    return { cross, aa, bb };
  };
  // The nearest whole sample from the whole cross-correlation, then ever finer steps round it.
  const re = new Float64Array(size), im = new Float64Array(size);
  for (let k = 0; k < size; k++) {
    re[k] = A.re[k] * B.re[k] + A.im[k] * B.im[k];
    im[k] = A.re[k] * B.im[k] - A.im[k] * B.re[k];
  }
  fft(re, im, true);
  let best = 0;
  for (let i = 0; i < size; i++) if (re[i] > re[best]) best = i;
  let d = best > size / 2 ? best - size : best;
  for (let step = 0.5; step > 0.002; step /= 2)
    for (const at of [d - step, d + step]) if (match(at, 150, 6000).cross > match(d, 150, 6000).cross) d = at;
  const depth = (from, to) => {
    const { cross, aa, bb } = match(d, from, to);
    return db(bb, bb - (cross * cross) / aa);
  };
  return { moved: d, all: depth(150, 8000), low: depth(150, 600), middle: depth(600, 2500), high: depth(2500, 8000) };
}

const [what, one, two] = process.argv.slice(2);
if (process.argv[1]?.endsWith("real.mjs")) {
  const f = (v) => v.toFixed(1);
  if (what === "repeat") {
    const a = stereo(one), b = stereo(two);
    const r = repeatDepth(a.take, b.take, a.rate);
    console.log(`The second is the first moved ${r.moved.toFixed(2)} samples, and cancels it by ${f(r.all)} dB`);
    console.log(`  150-600 Hz ${f(r.low)}   600-2500 Hz ${f(r.middle)}   2.5-8 kHz ${f(r.high)}`);
    console.log("  Over about 30: the speaker does the same thing every time. Lower can just be a hand that moved:");
    console.log("  then clean the second with the first, and see whether the listening pass gets more out.");
  } else if (what === "clean") {
    const s = stereo(one);
    if (s.rate !== 48_000) console.log(`Saved at ${s.rate} Hz: the clean-ups run, but their settings were chosen at 48000.`);
    if (two) s.before = Float32Array.from(stereo(two).take);
    for (const name of ["today", "Looper chat, now", "tail chosen, leftover capped", ...(two ? ["listening pass"] : [])]) {
      // On the phone the loop starts from silence, in the quiet take too.
      const did = METHODS[name]({ ...s, fromSilence: true, seam: Math.round(0.012 * s.rate) });
      let out = Float64Array.from(s.take, (v, i) => v - (did.subtracted?.[i] ?? 0));
      if (did.gains) out = did.gains.apply(out);
      const path = one.replace(/\.wav$/i, ` - ${name}.wav`);
      writeWav(path, [out], s.rate);
      console.log(`${name.padEnd(30)} ${f(db(power(s.take), power(out))).padStart(6)} dB quieter  ${did.note}\n  ${path}`);
    }
    console.log("With nobody playing, 'quieter' is how much of the loop went. With playing in it, listen instead.");
  } else console.log("node tests/bench/bleed/real.mjs repeat|clean <file> [<file>]");
}
