import "../zod-config";
import { z } from "zod";

/**
 * lab.export: a tool hands the musician a file (a MIDI file of a groove, a CSV of a practice log, a
 * WAV of a backing track). The sandbox can't download anything itself; it asks the app, which checks
 * the file here, shows its own "Save Groove 3.mid?" and downloads it only if the musician says Save.
 * The tool needs "export" in its manifest permissions. Name, type and data are all untrusted: the type
 * is one of an allowlist, the data is checked against it, and the app chooses the final file name.
 */

/** The file types a tool may save, with the extension and media type the app gives the download. */
export const EXPORT_TYPES = {
  midi: {
    extension: "mid",
    mime: "audio/midi",
    label: "MIDI file",
    text: false,
  },
  musicxml: {
    extension: "musicxml",
    mime: "application/vnd.recordare.musicxml+xml",
    label: "MusicXML score",
    text: true,
  },
  abc: {
    extension: "abc",
    mime: "text/vnd.abc",
    label: "ABC notation",
    text: true,
  },
  svg: {
    extension: "svg",
    mime: "image/svg+xml",
    label: "SVG picture",
    text: true,
  },
  png: {
    extension: "png",
    mime: "image/png",
    label: "PNG picture",
    text: false,
  },
  csv: {
    extension: "csv",
    mime: "text/csv",
    label: "spreadsheet (CSV)",
    text: true,
  },
  txt: { extension: "txt", mime: "text/plain", label: "text file", text: true },
  wav: { extension: "wav", mime: "audio/wav", label: "WAV audio", text: false },
  pdf: {
    extension: "pdf",
    mime: "application/pdf",
    label: "PDF document",
    text: false,
  },
} as const;
export type ExportType = keyof typeof EXPORT_TYPES;
export const EXPORT_TYPE_NAMES = Object.keys(EXPORT_TYPES) as ExportType[];

/** The largest file a tool may save: two minutes of CD-quality stereo WAV fits. */
export const EXPORT_MAX_BYTES = 24_000_000;
/** File names are cut to this many characters before the extension. */
export const EXPORT_NAME_CHARS = 80;

/** Bytes as the structured clone of postMessage delivers them (checked by tag, not by realm). */
const bytes = z.custom<Uint8Array>(
  (value) => Object.prototype.toString.call(value) === "[object Uint8Array]",
  { message: "data must be text or a Uint8Array" },
);

export const ExportRequestSchema = z.object({
  name: z.string().max(400),
  type: z.enum(EXPORT_TYPE_NAMES as [ExportType, ...ExportType[]]),
  data: z.union([z.string(), bytes]),
});
export type ExportRequest = z.infer<typeof ExportRequestSchema>;

/** What lab.export resolves to: whether the musician saved the file, and the name it was saved as. */
export const ExportResultSchema = z.object({
  saved: z.boolean(),
  name: z.string(),
});
export type ExportResult = z.infer<typeof ExportResultSchema>;

/** A file checked and ready for the app to offer: a safe name, its media type and its bytes. */
export interface ExportFile {
  name: string;
  type: ExportType;
  mime: string;
  bytes: Uint8Array;
}

/** Names Windows refuses for a file, with or without an extension. */
const RESERVED = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/i;

/**
 * A file name that is safe on every system: no folders, control or reserved characters, no leading
 * dots, at most EXPORT_NAME_CHARS characters, and always ending in the type's own extension (a tool
 * can't save "song.exe" as a MIDI file: it becomes "song.exe.mid").
 */
export function exportFileName(name: string, type: ExportType): string {
  const { extension } = EXPORT_TYPES[type];
  let base = name
    .normalize("NFC")
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩﻿]/g, "")
    .replace(/[<>:"/\\|?*]+/g, "-")
    .replace(/\s+/g, " ")
    .trim();
  const own = new RegExp(`\\.${extension}$`, "i");
  base = base.replace(own, "");
  if (type === "midi") base = base.replace(/\.midi?$/i, "");
  base = base.replace(/^[.\s-]+/, "").replace(/[.\s]+$/, "");
  base = [...base]
    .slice(0, EXPORT_NAME_CHARS)
    .join("")
    .replace(/[.\s]+$/, "");
  if (!base) base = "Practice Lab export";
  if (RESERVED.test(base.split(".")[0] ?? "")) base = `${base} file`;
  return `${base}.${extension}`;
}

const startsWith = (data: Uint8Array, signature: readonly number[], at = 0) =>
  signature.every((byte, index) => data[at + index] === byte);
const ascii = (text: string) => [...text].map((char) => char.charCodeAt(0));

/**
 * Scripts and event handlers an SVG could run if someone opened the saved file in a browser: also
 * with a namespace prefix (<s:script>), and entities, which could spell out a link's scheme.
 */
const SVG_ACTIVE =
  /<(?:[\w.-]+:)?(?:script|foreignObject)\b|\son[a-z]+\s*=|javascript:|<!ENTITY/i;

/** Whether an SVG could run code, read with its character references decoded ("&#106;avascript:"). */
function svgActive(text: string): boolean {
  const decoded = text.replace(
    /&#(?:x([0-9a-f]+)|([0-9]+));?/gi,
    (_, hex: string | undefined, decimal: string | undefined) => {
      const point = hex ? parseInt(hex, 16) : Number(decimal);
      return point <= 0x10ffff ? String.fromCodePoint(point) : "";
    },
  );
  // Browsers drop tabs and line breaks inside a link, so "java\tscript:" is still one.
  return (
    SVG_ACTIVE.test(decoded) ||
    /javascript:/i.test(decoded.replace(/[\t\n\r]/g, ""))
  );
}

/**
 * PDF names that make a file do something when it's opened or clicked: run scripts, launch programs,
 * open links, submit or import forms, carry attachments or multimedia, or hide its objects (encrypted,
 * or packed in compressed object streams where this check can't see them).
 */
const PDF_ACTIVE = new Set([
  "JavaScript",
  "JS",
  "Launch",
  "OpenAction",
  "AA",
  "URI",
  "SubmitForm",
  "ImportData",
  "GoToR",
  "GoToE",
  "RichMedia",
  "EmbeddedFile",
  "EmbeddedFiles",
  "XFA",
  "AcroForm",
  "Encrypt",
  "ObjStm",
  "XRefStm",
]);
/** A PDF name: a slash and the characters up to the next whitespace or delimiter (NUL is whitespace in PDF). */
const PDF_NAME = /\/([^\s\0()<>[\]{}/%]*)/g;

/** Why a PDF can't be saved, or null if it's fine. Strict: a printable page needs none of the above. */
function checkPdf(data: Uint8Array): string | null {
  if (!startsWith(data, ascii("%PDF-")))
    return "That isn't a PDF document (it should start with %PDF-; lab.pdf makes one).";
  let text = "";
  for (let at = 0; at < data.length; at += 0x8000)
    text += String.fromCharCode(...data.subarray(at, at + 0x8000));
  if (!text.trimEnd().endsWith("%%EOF"))
    return "That PDF document is incomplete (it should end with %%EOF).";
  for (const match of text.matchAll(PDF_NAME)) {
    const name = match[1] ?? "";
    if (name.includes("#"))
      return "PDF documents can't contain names written with # escapes.";
    if (PDF_ACTIVE.has(name))
      return `PDF documents can't contain scripts, links, forms, attachments or encryption (found /${name}).`;
  }
  return null;
}

/**
 * Check what a tool sent and turn it into a file, or say in plain words why it can't be saved:
 * the type is one of EXPORT_TYPES, binary files have their format's signature, text is text, and
 * the whole file is at most EXPORT_MAX_BYTES.
 */
export function prepareExport(
  params: unknown,
): { ok: true; file: ExportFile } | { ok: false; error: string } {
  const parsed = ExportRequestSchema.safeParse(params);
  if (!parsed.success) {
    const type = (params as { type?: unknown } | null)?.type;
    if (typeof type === "string" && !(type in EXPORT_TYPES)) {
      return {
        ok: false,
        error: `lab.export can't save "${type.slice(0, 40)}" files. Use one of: ${EXPORT_TYPE_NAMES.join(", ")}.`,
      };
    }
    return {
      ok: false,
      error:
        "lab.export needs { name, type, data } with data as text or a Uint8Array.",
    };
  }
  const { name, type, data } = parsed.data;
  const spec = EXPORT_TYPES[type];
  if (typeof data === "string" && !spec.text)
    return {
      ok: false,
      error: `A ${spec.label} must be bytes (a Uint8Array), not text.`,
    };
  const tooLarge = {
    ok: false as const,
    error: `The file is too large to save (at most ${EXPORT_MAX_BYTES / 1_000_000} MB).`,
  };
  // Every character is at least one UTF-8 byte, so a huge string is refused before it's encoded.
  if (
    (typeof data === "string" ? data.length : data.byteLength) >
    EXPORT_MAX_BYTES
  )
    return tooLarge;
  const encoded =
    typeof data === "string" ? new TextEncoder().encode(data) : data;
  if (encoded.byteLength > EXPORT_MAX_BYTES) return tooLarge;
  if (encoded.byteLength === 0)
    return { ok: false, error: "The file is empty." };
  if (type === "midi" && !startsWith(encoded, ascii("MThd")))
    return {
      ok: false,
      error:
        "That isn't a MIDI file (it should start with MThd; lab.notation.toMidi makes one).",
    };
  if (
    type === "wav" &&
    !(
      startsWith(encoded, ascii("RIFF")) &&
      startsWith(encoded, ascii("WAVE"), 8)
    )
  )
    return {
      ok: false,
      error: "That isn't a WAV file (lab.render.wav makes one).",
    };
  if (
    type === "png" &&
    !startsWith(encoded, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  )
    return { ok: false, error: "That isn't a PNG picture." };
  if (type === "pdf") {
    const problem = checkPdf(encoded);
    if (problem) return { ok: false, error: problem };
  }
  if (spec.text) {
    let text: string;
    try {
      text =
        typeof data === "string"
          ? data
          : new TextDecoder("utf-8", { fatal: true }).decode(data);
    } catch {
      return { ok: false, error: `A ${spec.label} must be UTF-8 text.` };
    }
    if (type === "svg" && svgActive(text))
      return {
        ok: false,
        error:
          "SVG pictures can't contain scripts, event handlers or embedded HTML.",
      };
  }
  return {
    ok: true,
    file: {
      name: exportFileName(name, type),
      type,
      mime: spec.mime,
      bytes: encoded,
    },
  };
}

/** "1.2 MB", "34 KB", "120 bytes": a size for the save dialog. */
export function formatFileSize(bytes: number): string {
  if (bytes < 1_000) return `${bytes} bytes`;
  if (bytes < 1_000_000) return `${Math.round(bytes / 1_000)} KB`;
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}
