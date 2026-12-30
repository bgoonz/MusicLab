import { describe, expect, it } from "vitest";
import { prepareExport } from "@practice-lab/protocol";
import { encodeWav } from "./wav";

describe("encodeWav", () => {
  it("writes a 16-bit PCM WAV that lab.export accepts", () => {
    const left = new Float32Array([0, 0.5, -1, 2]);
    const right = new Float32Array([1, -0.5, 0, -2]);
    const bytes = encodeWav({
      numberOfChannels: 2,
      sampleRate: 44_100,
      length: 4,
      getChannelData: (c) => (c === 0 ? left : right),
    });
    const view = new DataView(bytes.buffer);
    expect(String.fromCharCode(...bytes.slice(0, 4))).toBe("RIFF");
    expect(String.fromCharCode(...bytes.slice(8, 12))).toBe("WAVE");
    expect(view.getUint32(4, true)).toBe(bytes.byteLength - 8);
    expect(view.getUint16(22, true)).toBe(2);
    expect(view.getUint32(24, true)).toBe(44_100);
    expect(view.getUint32(40, true)).toBe(16);
    const samples = Array.from({ length: 8 }, (_, i) =>
      view.getInt16(44 + i * 2, true),
    );
    // Interleaved left, right; clipped at full scale.
    expect(samples).toEqual([
      0, 32767, 16384, -16384, -32768, 0, 32767, -32768,
    ]);
    expect(
      prepareExport({ name: "Backing", type: "wav", data: bytes }).ok,
    ).toBe(true);
  });
});
