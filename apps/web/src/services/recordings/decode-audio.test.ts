import { describe, expect, it } from "vitest";
import { decodeAudio, roomToDecode } from "./decode-audio";

const fakeContext = (decode: () => Promise<string>) => {
  const context = {
    closed: 0,
    decodeAudioData: decode,
    close: async () => {
      context.closed++;
    },
  };
  return context;
};

describe("decodeAudio", () => {
  it("closes the context after decoding", async () => {
    const context = fakeContext(async () => "buffer");
    await expect(decodeAudio(new ArrayBuffer(4), () => context)).resolves.toBe(
      "buffer",
    );
    expect(context.closed).toBe(1);
  });

  it("closes the context when the sound can't be decoded", async () => {
    const context = fakeContext(() =>
      Promise.reject(new Error("EncodingError")),
    );
    await expect(
      decodeAudio(new ArrayBuffer(4), () => context),
    ).rejects.toThrow("EncodingError");
    expect(context.closed).toBe(1);
  });

  it("closes the context when the file can't be read", async () => {
    const context = fakeContext(async () => "buffer");
    await expect(
      decodeAudio(Promise.reject(new Error("NotReadableError")), () => context),
    ).rejects.toThrow("NotReadableError");
    expect(context.closed).toBe(1);
  });
});

it("decodes a song or a lesson whole, but not an hour on a phone", () => {
  const minutes = 60;
  expect(roomToDecode(10 * minutes, 48_000, true)).toBe(true);
  expect(roomToDecode(20 * minutes, 48_000, true)).toBe(false);
  expect(roomToDecode(20 * minutes, 48_000, false)).toBe(true);
  expect(roomToDecode(60 * minutes, 48_000, false)).toBe(false);
  // Decoded at a lower rate it takes less.
  expect(roomToDecode(20 * minutes, 22_050, true)).toBe(true);
});
