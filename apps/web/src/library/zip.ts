/** One file in a zip archive. Names are stored as UTF-8 and must not contain slashes. */
export interface ZipEntry {
  name: string;
  bytes: Uint8Array;
}

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let crc = n;
  for (let bit = 0; bit < 8; bit++)
    crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
  CRC_TABLE[n] = crc >>> 0;
}

/** IEEE CRC-32, the checksum a zip entry stores. */
export function crc32(bytes: Uint8Array): number {
  return (crcUpdate(0xffffffff, bytes) ^ 0xffffffff) >>> 0;
}

/** CRC-32 carried across pieces: start at 0xffffffff, end with `^ 0xffffffff`. */
function crcUpdate(crc: number, bytes: Uint8Array) {
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff]! ^ (crc >>> 8);
  return crc;
}

/** A Blob's CRC-32, read a piece at a time so a large recording is never in memory whole. */
async function blobCrc32(blob: Blob) {
  let crc = 0xffffffff;
  const reader = blob.stream().getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    crc = crcUpdate(crc, value);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function u16(value: number) {
  return Uint8Array.of(value & 0xff, (value >>> 8) & 0xff);
}

function u32(value: number) {
  return Uint8Array.of(
    value & 0xff,
    (value >>> 8) & 0xff,
    (value >>> 16) & 0xff,
    (value >>> 24) & 0xff,
  );
}

function concat(parts: Uint8Array[]) {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

/** The DOS timestamp zip headers use. Years outside 1980–2107 clamp to that range. */
function dosStamp(date: Date) {
  const year = Math.min(2107, Math.max(1980, date.getFullYear()));
  return {
    time:
      (date.getHours() << 11) |
      (date.getMinutes() << 5) |
      (date.getSeconds() >>> 1),
    date: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  };
}

/**
 * A zip of uncompressed files. The browser can save it, and any unzipper can open it.
 * Bit 11 marks the names as UTF-8, so titles with accents keep their spelling.
 */
export function zipStored(
  entries: ZipEntry[],
  modified = new Date(),
): Uint8Array {
  const stamp = dosStamp(modified);
  const encoder = new TextEncoder();
  const locals: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const name = encoder.encode(entry.name);
    const crc = crc32(entry.bytes);
    const local = concat([
      u32(0x04034b50),
      u16(20),
      u16(0x0800),
      u16(0),
      u16(stamp.time),
      u16(stamp.date),
      u32(crc),
      u32(entry.bytes.length),
      u32(entry.bytes.length),
      u16(name.length),
      u16(0),
      name,
      entry.bytes,
    ]);
    locals.push(local);
    central.push(
      concat([
        u32(0x02014b50),
        u16(20),
        u16(20),
        u16(0x0800),
        u16(0),
        u16(stamp.time),
        u16(stamp.date),
        u32(crc),
        u32(entry.bytes.length),
        u32(entry.bytes.length),
        u16(name.length),
        u16(0),
        u16(0),
        u16(0),
        u16(0),
        u32(0),
        u32(offset),
        name,
      ]),
    );
    offset += local.length;
  }

  const directory = concat(central);
  const end = concat([
    u32(0x06054b50),
    u16(0),
    u16(0),
    u16(entries.length),
    u16(entries.length),
    u32(directory.length),
    u32(offset),
    u16(0),
  ]);
  return concat([...locals, directory, end]);
}

/**
 * One file for zipBlobs: a path inside the zip (folders separated by "/") and its contents, or a
 * function that reads them (called once, in turn, so files are read one at a time).
 */
export interface ZipBlobEntry {
  path: string;
  blob: Blob | (() => Promise<Blob>);
}

/** The most a zip without Zip64 can hold: every size and offset is 32 bits. */
export const ZIP_BLOB_LIMIT = 0xffffffff;

/**
 * A zip of uncompressed files built from Blobs: the result refers to the files' own Blobs rather
 * than copying them, so recordings of hundreds of megabytes aren't held in memory twice. Each file
 * is read once, a piece at a time, for its checksum. Throws a plain-language Error past 4 GB.
 */
export async function zipBlobs(
  entries: ZipBlobEntry[],
  modified = new Date(),
): Promise<Blob> {
  if (entries.length > 0xffff)
    throw new Error("That's more files than one zip can hold.");
  const stamp = dosStamp(modified);
  const encoder = new TextEncoder();
  const parts: BlobPart[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const entry of entries) {
    const name = encoder.encode(entry.path);
    const blob =
      typeof entry.blob === "function" ? await entry.blob() : entry.blob;
    const size = blob.size;
    const crc = await blobCrc32(blob);
    const header = concat([
      u32(0x04034b50),
      u16(20),
      u16(0x0800),
      u16(0),
      u16(stamp.time),
      u16(stamp.date),
      u32(crc),
      u32(size),
      u32(size),
      u16(name.length),
      u16(0),
      name,
    ]);
    if (offset + header.length + size > ZIP_BLOB_LIMIT)
      throw new Error(
        "These files come to more than 4 GB, more than one zip can hold.",
      );
    central.push(
      concat([
        u32(0x02014b50),
        u16(20),
        u16(20),
        u16(0x0800),
        u16(0),
        u16(stamp.time),
        u16(stamp.date),
        u32(crc),
        u32(size),
        u32(size),
        u16(name.length),
        u16(0),
        u16(0),
        u16(0),
        u16(0),
        u32(0),
        u32(offset),
        name,
      ]),
    );
    parts.push(header as BlobPart, blob);
    offset += header.length + size;
  }
  const directory = concat(central);
  parts.push(
    directory as BlobPart,
    concat([
      u32(0x06054b50),
      u16(0),
      u16(0),
      u16(entries.length),
      u16(entries.length),
      u32(directory.length),
      u32(offset),
      u16(0),
    ]) as BlobPart,
  );
  return new Blob(parts, { type: "application/zip" });
}
