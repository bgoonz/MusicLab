/**
 * Reading and writing the band's sample files (apps/sandbox/public/sounds/ms-basic): decode an MP3 to
 * mono float samples with macOS's afconvert, encode as the files are (mono, 44.1 kHz, 80 kbps). Shared by
 * retune-samples.ts and shape-samples.ts.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Mp3Encoder } from "@breezystack/lamejs";

export const RATE = 44_100;
const KBPS = 80;
const WORK = join(tmpdir(), "practice-lab-samples");

export function decode(path: string): Float32Array {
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

export function encode(samples: Float32Array) {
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
export function codecDelay() {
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
