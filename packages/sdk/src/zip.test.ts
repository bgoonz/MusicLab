import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { ZIP_LIMITS, readZip } from "./zip";

/** A one-file ZIP archive, deflated. */
function zipOf(name: string, content: Uint8Array) {
  const data = deflateRawSync(content);
  const nameBytes = new TextEncoder().encode(name);
  const local = new Uint8Array(30 + nameBytes.length + data.length);
  const lv = new DataView(local.buffer);
  lv.setUint32(0, 0x04034b50, true); lv.setUint16(8, 8, true); lv.setUint32(18, data.length, true); lv.setUint32(22, content.length, true); lv.setUint16(26, nameBytes.length, true);
  local.set(nameBytes, 30); local.set(data, 30 + nameBytes.length);
  const central = new Uint8Array(46 + nameBytes.length);
  const cv = new DataView(central.buffer);
  cv.setUint32(0, 0x02014b50, true); cv.setUint16(10, 8, true); cv.setUint32(20, data.length, true); cv.setUint32(24, content.length, true); cv.setUint16(28, nameBytes.length, true); cv.setUint32(42, 0, true);
  central.set(nameBytes, 46);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, 1, true); ev.setUint16(10, 1, true); ev.setUint32(12, central.length, true); ev.setUint32(16, local.length, true);
  const out = new Uint8Array(local.length + central.length + end.length);
  out.set(local); out.set(central, local.length); out.set(end, local.length + central.length);
  return out;
}

describe("reading .mxl archives safely", () => {
  it("reads a normal entry", async () => {
    const [entry] = readZip(zipOf("score.xml", new TextEncoder().encode("<score/>")));
    expect(new TextDecoder().decode(await entry!.read())).toBe("<score/>");
  });

  it("stops unpacking an entry that expands past the limit", async () => {
    const bomb = new Uint8Array(ZIP_LIMITS.entryBytes + 1024); // zeros: a few KB compressed
    const [entry] = readZip(zipOf("score.xml", bomb));
    await expect(entry!.read()).rejects.toThrow(/too large once unpacked/);
  });
});
