import { describe, expect, it } from "vitest";
import { decodeAudio } from "./decode-audio";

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
