/** The tuner bench's WAV reader (tests/bench/tuner/samples.ts) on the layouts afconvert and ffmpeg write. */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readWav } from "./tuner/samples";

const VALUES = [0.5, -0.25, 0.125, 1];

function wav(format: "float" | "extensible float" | "int16") {
  const extensible = format === "extensible float";
  const bits = format === "int16" ? 16 : 32;
  const fmt = Buffer.alloc(extensible ? 40 : 16);
  fmt.writeUInt16LE(extensible ? 0xfffe : format === "int16" ? 1 : 3, 0);
  fmt.writeUInt16LE(1, 2);
  fmt.writeUInt32LE(48_000, 4);
  fmt.writeUInt32LE((48_000 * bits) / 8, 8);
  fmt.writeUInt16LE(bits / 8, 12);
  fmt.writeUInt16LE(bits, 14);
  if (extensible) {
    fmt.writeUInt16LE(22, 16);
    fmt.writeUInt16LE(32, 18);
    fmt.writeUInt32LE(4, 20); // mono: front centre
    fmt.writeUInt16LE(3, 24); // sub-format: IEEE float
  }
  const data = Buffer.alloc((VALUES.length * bits) / 8);
  VALUES.forEach((v, i) =>
    bits === 32
      ? data.writeFloatLE(v, i * 4)
      : data.writeInt16LE(
          Math.round(Math.min(v, 32767 / 32768) * 32768),
          i * 2,
        ),
  );
  const chunk = (id: string, body: Buffer) => {
    const head = Buffer.alloc(8);
    head.write(id, 0);
    head.writeUInt32LE(body.length, 4);
    return Buffer.concat([head, body]);
  };
  // afconvert puts a padding chunk before the data.
  const chunks = Buffer.concat([
    chunk("fmt ", fmt),
    chunk("FLLR", Buffer.alloc(6)),
    chunk("data", data),
  ]);
  const riff = Buffer.alloc(12);
  riff.write("RIFF", 0);
  riff.writeUInt32LE(4 + chunks.length, 4);
  riff.write("WAVE", 8);
  const path = join(mkdtempSync(join(tmpdir(), "bench-wav-")), "note.wav");
  writeFileSync(path, Buffer.concat([riff, chunks]));
  return path;
}

describe("tuner bench WAV reader", () => {
  it("reads 32-bit float, plain (afconvert) and extensible (ffmpeg)", () => {
    expect(Array.from(readWav(wav("float")))).toEqual(VALUES);
    expect(Array.from(readWav(wav("extensible float")))).toEqual(VALUES);
  });

  it("reads 16-bit PCM", () => {
    const read = Array.from(readWav(wav("int16")));
    read.forEach((v, i) => expect(v).toBeCloseTo(VALUES[i]!, 4));
  });
});
