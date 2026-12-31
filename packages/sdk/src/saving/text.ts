/** A decoder for an encoding a file names, or null when there is no such thing. */
function decoderFor(encoding: string | undefined) {
  try {
    return encoding ? new TextDecoder(encoding) : null;
  } catch {
    return null;
  }
}

/**
 * The text of a score file. UTF-16 when it starts with a UTF-16 byte order mark (some notation programs save
 * MusicXML that way), otherwise UTF-8. What isn't UTF-8 is an older file: read in the encoding its XML
 * declaration names, else in Western European, so its accents come out right.
 */
export function fileText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe)
    return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff)
    return new TextDecoder("utf-16be").decode(bytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    const marked = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
    const western = new TextDecoder("windows-1252");
    const named = marked
      ? "utf-8"
      : /^\s*<\?xml[^>]*?\bencoding\s*=\s*["']([^"']+)["']/.exec(
          western.decode(bytes.subarray(0, 200)),
        )?.[1];
    return (decoderFor(named) ?? western).decode(bytes);
  }
}
