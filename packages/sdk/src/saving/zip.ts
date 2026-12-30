/**
 * Read files out of a ZIP archive (compressed MusicXML, .mxl). Handles stored and deflated
 * entries using the browser's own DecompressionStream.
 */

export interface ZipEntry {
  name: string;
  read(): Promise<Uint8Array>;
}

/** Limits for a file someone opens, so a malformed or hostile archive can't exhaust the browser. */
export const ZIP_LIMITS = { entries: 200, entryBytes: 50 * 1024 * 1024 };

/** Decompress, stopping as soon as the output passes the limit (a small file can expand hugely). */
async function inflate(
  data: Uint8Array,
  limit = ZIP_LIMITS.entryBytes,
): Promise<Uint8Array> {
  const reader = new Blob([data as BlobPart])
    .stream()
    .pipeThrough(new DecompressionStream("deflate-raw"))
    .getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      await reader.cancel();
      throw new Error("This .mxl file is too large once unpacked.");
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.byteLength;
  }
  return out;
}

export function readZip(bytes: Uint8Array): ZipEntry[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // The end-of-central-directory record is in the last 64 KB + 22 bytes.
  let end = -1;
  for (
    let i = bytes.length - 22;
    i >= Math.max(0, bytes.length - 65_557);
    i--
  ) {
    if (view.getUint32(i, true) === 0x06054b50) {
      end = i;
      break;
    }
  }
  if (end < 0)
    throw new Error("This isn't a valid .mxl file (it isn't a ZIP archive).");
  const count = view.getUint16(end + 10, true);
  if (count > ZIP_LIMITS.entries)
    throw new Error(
      `This .mxl file has ${count} files inside; at most ${ZIP_LIMITS.entries} are allowed.`,
    );
  let offset = view.getUint32(end + 16, true);
  const entries: ZipEntry[] = [];
  const decoder = new TextDecoder();
  for (let n = 0; n < count; n++) {
    // A cut-short file can point past its end, where DataView throws a raw range error.
    if (
      offset + 46 > bytes.length ||
      view.getUint32(offset, true) !== 0x02014b50
    )
      throw new Error("This .mxl file is damaged.");
    const method = view.getUint16(offset + 10, true);
    const compressedSize = view.getUint32(offset + 20, true);
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    const localOffset = view.getUint32(offset + 42, true);
    const name = decoder.decode(
      bytes.subarray(offset + 46, offset + 46 + nameLength),
    );
    offset += 46 + nameLength + extraLength + commentLength;
    entries.push({
      name,
      async read() {
        if (
          localOffset + 30 > bytes.length ||
          view.getUint32(localOffset, true) !== 0x04034b50
        )
          throw new Error("This .mxl file is damaged.");
        const start =
          localOffset +
          30 +
          view.getUint16(localOffset + 26, true) +
          view.getUint16(localOffset + 28, true);
        if (start + compressedSize > bytes.length)
          throw new Error("This .mxl file is damaged.");
        const data = bytes.subarray(start, start + compressedSize);
        if (method === 0) return data;
        if (method === 8) return inflate(data);
        throw new Error(
          "This .mxl file uses a compression this app can't read.",
        );
      },
    });
  }
  return entries;
}

/** A MusicXML file's text: UTF-16 when it starts with a UTF-16 byte order mark (some notation programs save it that way), otherwise UTF-8. */
export function xmlText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe)
    return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff)
    return new TextDecoder("utf-16be").decode(bytes);
  return new TextDecoder().decode(bytes);
}

/** The MusicXML text inside an .mxl: the file META-INF/container.xml points to, or the first .xml/.musicxml. */
export async function musicXmlFromMxl(bytes: Uint8Array): Promise<string> {
  const entries = readZip(bytes);
  const decoder = new TextDecoder();
  const container = entries.find((e) => e.name === "META-INF/container.xml");
  let target: string | undefined;
  if (container)
    target = /full-path\s*=\s*"([^"]+)"/.exec(
      decoder.decode(await container.read()),
    )?.[1];
  const entry =
    (target && entries.find((e) => e.name === target)) ??
    entries.find(
      (e) =>
        !e.name.startsWith("META-INF/") && /\.(musicxml|xml)$/i.test(e.name),
    );
  if (!entry) throw new Error("This .mxl file has no MusicXML score in it.");
  return xmlText(await entry.read());
}
