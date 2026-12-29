/** Reads the bench's downloads (README.md says what they are and their licences). */
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { inflateSync } from "node:zlib";

export const HOME = join(homedir(), ".cache/practice-lab-bleed-bench");
export const GUITARSET = join(homedir(), ".cache/practice-lab-band-sound/guitarset/audio_mono-mic");
/** The band songs' separate parts, rendered once by tests/bench/song (they live in the main checkout). */
export const SONGS = process.env.BLEED_SONGS ?? join(homedir(), "Developer/Music Tool/.cache/listening-bench/song");

/** A WAV as mono, at 48 kHz (windowed-sinc resampling when it isn't). */
export function wav(path) {
  const b = readFileSync(path);
  let at = 12, fmt, data;
  while (at + 8 <= b.length) {
    const id = b.toString("latin1", at, at + 4);
    const size = b.readUInt32LE(at + 4);
    if (id === "fmt ") fmt = { tag: b.readUInt16LE(at + 8), ch: b.readUInt16LE(at + 10), rate: b.readUInt32LE(at + 12), bits: b.readUInt16LE(at + 22) };
    if (id === "data") data = b.subarray(at + 8, Math.min(b.length, at + 8 + size));
    at += 8 + size + (size & 1);
  }
  const step = (fmt.bits / 8) * fmt.ch;
  const n = Math.floor(data.length / step);
  const x = new Float64Array(n);
  for (let i = 0; i < n; i++)
    x[i] = fmt.bits === 16 ? data.readInt16LE(i * step) / 32768 : fmt.bits === 24 ? data.readIntLE(i * step, 3) / 8388608 : data.readFloatLE(i * step);
  return fmt.rate === 48000 ? x : resample(x, 48000 / fmt.rate);
}

/** x played so that out[i] = x(i / ratio), by a windowed sinc (32 taps a side). */
export function resample(x, ratio, count = Math.floor(x.length * ratio)) {
  const out = new Float64Array(count);
  const cut = Math.min(1, ratio) * (ratio === 1 ? 1 : 0.97);
  const half = 32;
  for (let i = 0; i < count; i++) {
    const p = i / ratio;
    const c = Math.floor(p);
    let s = 0;
    for (let j = c - half + 1; j <= c + half; j++) {
      if (j < 0 || j >= x.length) continue;
      const d = p - j;
      const w = 0.5 + 0.5 * Math.cos((Math.PI * d) / (half + 1));
      const a = Math.PI * d * cut;
      s += x[j] * w * cut * (Math.abs(a) < 1e-9 ? 1 : Math.sin(a) / a);
    }
    out[i] = s;
  }
  return out;
}

/** The first plain numeric matrix called `name` in a MATLAB v5 file. */
export function mat(path, name) {
  const b = readFileSync(path);
  const element = (buf, at) => {
    const small = buf.readUInt32LE(at) >>> 16;
    if (small) return { type: buf.readUInt16LE(at), data: buf.subarray(at + 4, at + 4 + small), next: at + 8 };
    const type = buf.readUInt32LE(at);
    const size = buf.readUInt32LE(at + 4);
    return { type, data: buf.subarray(at + 8, at + 8 + size), next: at + 8 + (type === 15 ? size : Math.ceil(size / 8) * 8) };
  };
  const matrix = (buf) => {
    let e = element(buf, 0); // flags
    e = element(buf, e.next); // dimensions
    e = element(buf, e.next);
    if (e.data.toString("latin1") !== name) return null;
    e = element(buf, e.next);
    const size = { 9: 8, 7: 4, 3: 2, 1: 1, 2: 1, 4: 2, 5: 4 }[e.type];
    const read = { 9: "readDoubleLE", 7: "readFloatLE", 3: "readInt16LE", 1: "readInt8", 2: "readUInt8", 4: "readUInt16LE", 5: "readInt32LE" }[e.type];
    return Float64Array.from({ length: e.data.length / size }, (_, i) => e.data[read](i * size));
  };
  for (let at = 128; at < b.length; ) {
    let e = element(b, at);
    at = e.next;
    if (e.type === 15) e = element(inflateSync(e.data), 0);
    if (e.type === 14) {
      const m = matrix(e.data);
      if (m) return m;
    }
  }
  throw new Error(`No ${name} in ${path}`);
}
