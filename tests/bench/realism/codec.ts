/**
 * The lossy step of the phone chain: an AAC round trip through macOS's afconvert at 64 kbps (mono). No
 * MP3: afconvert can decode MP3 but not write it, and no other encoder (ffmpeg, lame) is installed here.
 * Elsewhere (no afconvert) it returns null and the chain goes without a codec; the caller says so.
 * Temp files go in the system temp folder and are removed.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const CODEC = "aac 64 kbps";
const AFCONVERT = "/usr/bin/afconvert";
export const codecAvailable = () => existsSync(AFCONVERT);

function wav16(data: Float32Array, rate: number) {
  const bytes = Buffer.alloc(44 + data.length * 2);
  bytes.write("RIFF", 0, "ascii");
  bytes.writeUInt32LE(36 + data.length * 2, 4);
  bytes.write("WAVEfmt ", 8, "ascii");
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(rate, 24);
  bytes.writeUInt32LE(rate * 2, 28);
  bytes.writeUInt16LE(2, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write("data", 36, "ascii");
  bytes.writeUInt32LE(data.length * 2, 40);
  for (let i = 0; i < data.length; i++) bytes.writeInt16LE(Math.round(Math.max(-1, Math.min(1, data[i]!)) * 32767), 44 + i * 2);
  return bytes;
}

function readPcm16(bytes: Buffer) {
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const id = bytes.toString("ascii", offset, offset + 4);
    const size = bytes.readUInt32LE(offset + 4);
    if (id === "data") {
      const n = Math.floor(Math.min(size, bytes.length - offset - 8) / 2);
      const out = new Float32Array(n);
      for (let i = 0; i < n; i++) out[i] = bytes.readInt16LE(offset + 8 + i * 2) / 32768;
      return out;
    }
    offset += 8 + size + (size % 2);
  }
  throw new Error("no data chunk");
}

/** The audio after an AAC encode and decode, the same length (padded or cut), or null when afconvert is not there. */
export function lossyRoundTrip(x: Float32Array, rate: number, bitrate = 64000): { audio: Float32Array; codec: string } | null {
  if (!codecAvailable()) return null;
  const dir = mkdtempSync(join(tmpdir(), "practice-lab-realism-"));
  try {
    const source = join(dir, "in.wav");
    const coded = join(dir, "coded.m4a");
    const back = join(dir, "back.wav");
    writeFileSync(source, wav16(x, rate));
    execFileSync(AFCONVERT, ["-f", "m4af", "-d", "aac", "-b", String(bitrate), source, coded], { stdio: "pipe" });
    execFileSync(AFCONVERT, ["-f", "WAVE", "-d", `LEI16@${rate}`, "-c", "1", coded, back], { stdio: "pipe" });
    const decoded = readPcm16(readFileSync(back));
    const audio = new Float32Array(x.length);
    audio.set(decoded.subarray(0, x.length));
    return { audio, codec: CODEC };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
