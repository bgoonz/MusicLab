import { createHash, randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { PIECE_BYTES, sha256 } from "./sha256";

const byNode = (bytes: Uint8Array) =>
  createHash("sha256").update(bytes).digest("hex");

describe("SHA-256 of a file read in pieces", () => {
  it("gives the standard's own answers", async () => {
    expect(await sha256(new Blob([]))).toBe(
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    );
    expect(await sha256(new Blob(["abc"]))).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });

  it("agrees with the computer's own at every length around a block and a piece", async () => {
    const lengths = [...Array(130).keys()];
    for (const pieces of [1, 2, 3])
      for (const more of [-65, -64, -9, -1, 0, 1, 55, 56, 63, 64])
        lengths.push(pieces * PIECE_BYTES + more);
    for (const length of lengths) {
      const bytes = new Uint8Array(randomBytes(length));
      expect(await sha256(new Blob([bytes])), `${length} bytes`).toBe(
        byNode(bytes),
      );
    }
  });

  it("tells files apart that differ in one bit, in any piece", async () => {
    const bytes = new Uint8Array(randomBytes(PIECE_BYTES * 2 + 100));
    const same = await sha256(new Blob([bytes]));
    for (const at of [0, PIECE_BYTES - 1, PIECE_BYTES, bytes.length - 1]) {
      const other = bytes.slice();
      other[at]! ^= 1;
      expect(await sha256(new Blob([other]))).not.toBe(same);
    }
  });

  it("never reads a large file whole: one small piece at a time", async () => {
    // Half a gigabyte and a bit that is never in memory: only the pieces asked for are made.
    const size = 2 ** 29 + 7;
    let held = 0;
    let most = 0;
    let read = 0;
    const file = {
      size,
      arrayBuffer: () => Promise.reject(new Error("Read whole")),
      slice: (from: number, to: number) => ({
        arrayBuffer: async () => {
          held += 1;
          most = Math.max(most, to - from);
          expect(held).toBe(1);
          await Promise.resolve();
          held -= 1;
          read += to - from;
          return new ArrayBuffer(to - from);
        },
      }),
    } as unknown as Blob;
    const node = createHash("sha256");
    const zeros = new Uint8Array(2 ** 20);
    for (let left = size; left > 0; left -= zeros.length)
      node.update(zeros.subarray(0, Math.min(left, zeros.length)));
    expect(await sha256(file)).toBe(node.digest("hex"));
    expect(most).toBe(PIECE_BYTES);
    expect(read).toBe(size);
  }, 60_000);

  it("has no answer for a file that can't be read, or is cut short", async () => {
    const file = (read: () => Promise<ArrayBuffer>) =>
      ({ size: 100, slice: () => ({ arrayBuffer: read }) }) as unknown as Blob;
    await expect(
      sha256(file(() => Promise.reject(new Error("gone")))),
    ).rejects.toThrow("gone");
    await expect(
      sha256(file(() => Promise.resolve(new ArrayBuffer(99)))),
    ).rejects.toThrow("cut short");
  });
});
