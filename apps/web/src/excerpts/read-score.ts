import {
  GUITAR_PRO_EXTENSION,
  hasGuitarProHeader,
  parseGuitarPro,
} from "./guitar-pro";
import {
  decodeText,
  parseMusicXml,
  readScoreText,
  SCORE_FILE_LIMITS,
  type ParsedScore,
} from "./musicxml";
import { parseTextTab, TEXT_TAB_EXTENSION } from "./text-tab";

/**
 * Read an imported score file, whatever kind it is: MusicXML (.musicxml, .xml, compressed .mxl),
 * Guitar Pro (.gp3, .gp4, .gp5, .gpx, .gp, .gtp) or plain text tab (.txt, .tab). The kind comes
 * from the file's first bytes where they say (Guitar Pro 3–6 headers; a ZIP holding
 * `Content/score.gpif` is Guitar Pro 7/8, any other ZIP is .mxl; text starting with `<` is
 * MusicXML), then from its extension; anything else is read as text tab.
 */

export type ScoreFormat = "musicxml" | "guitar-pro" | "text-tab";

type ScoreFile = {
  name: string;
  size?: number;
  arrayBuffer(): Promise<ArrayBuffer>;
};

const MUSICXML_EXTENSION = /\.(musicxml|xml|mxl)$/i;
const TOO_BIG = "This score file is too large (at most 20 MB).";

/** Which reader a file needs. */
export async function scoreFormatOf(
  name: string,
  bytes: Uint8Array,
): Promise<ScoreFormat> {
  if (hasGuitarProHeader(bytes)) return "guitar-pro";
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    // "PK": a ZIP archive
    const { readZip } = await import("@practice-lab/sdk/zip");
    try {
      return readZip(bytes).some((entry) => entry.name === "Content/score.gpif")
        ? "guitar-pro"
        : "musicxml";
    } catch {
      // Not a readable ZIP: let the reader its extension names explain.
      return GUITAR_PRO_EXTENSION.test(name) ? "guitar-pro" : "musicxml";
    }
  }
  const start = decodeText(bytes.subarray(0, 512))
    .replace(/^﻿/, "")
    .trimStart();
  if (start.startsWith("<")) return "musicxml";
  if (GUITAR_PRO_EXTENSION.test(name)) return "guitar-pro";
  if (MUSICXML_EXTENSION.test(name)) return "musicxml";
  return "text-tab";
}

/** The file name without its extension, to name a score that has no title. */
const baseName = (name: string) =>
  name.replace(/\.[^.]+$/, "").trim() || "Untitled";

export async function readScoreFile(file: ScoreFile): Promise<ParsedScore> {
  if ((file.size ?? 0) > SCORE_FILE_LIMITS.fileBytes) throw new Error(TOO_BIG);
  const buffer = await file.arrayBuffer();
  if (buffer.byteLength > SCORE_FILE_LIMITS.fileBytes) throw new Error(TOO_BIG);
  const bytes = new Uint8Array(buffer);
  const format = await scoreFormatOf(file.name, bytes);
  if (format === "guitar-pro")
    return parseGuitarPro(bytes, baseName(file.name));
  if (format === "musicxml")
    return parseMusicXml(
      await readScoreText({
        name: file.name,
        size: bytes.length,
        arrayBuffer: async () => buffer,
      }),
      baseName(file.name),
    );
  const text = decodeText(bytes);
  if (text.length > SCORE_FILE_LIMITS.textChars)
    throw new Error("This score is too large to read.");
  try {
    return parseTextTab(text, baseName(file.name));
  } catch (error) {
    if (TEXT_TAB_EXTENSION.test(file.name)) throw error;
    throw new Error(
      "This isn't a file Practice Lab can read. Choose MusicXML (.musicxml, .mxl), Guitar Pro (.gp, .gp5…) or text tab (.txt).",
    );
  }
}

/** Read pasted text tab. */
export function readPastedTab(text: string): ParsedScore {
  if (text.length > SCORE_FILE_LIMITS.textChars)
    throw new Error("That's too much text to read.");
  return parseTextTab(text);
}
