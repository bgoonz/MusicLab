import "../zod-config";
import { z } from "zod";

/**
 * lab.files.pick: a tool asks for one file the musician chooses, from My files or from this device. The
 * app draws the chooser and lists only the files the tool can open (its `accept`, as an `<input
 * type="file">` says it); the tool never sees the folder or the list, only the one file picked. The SDK
 * also answers a tool's own `<input type="file">` this way, with that input's `accept`.
 */

/** The largest file a tool may be handed: a long song as WAV fits. */
export const FILE_PICK_MAX_BYTES = 128_000_000;
/** The longest `accept` a tool may send. */
export const FILE_PICK_ACCEPT_CHARS = 1_000;

export const FilePickRequestSchema = z.object({
  /** What the tool opens, as an `<input type="file">` `accept`: ".musicxml,.mxl,audio/*". Empty: anything. */
  accept: z.string().max(FILE_PICK_ACCEPT_CHARS).default(""),
});
export type FilePickRequest = z.infer<typeof FilePickRequestSchema>;

/** Bytes as the structured clone of postMessage delivers them (checked by tag, not by realm). */
const bytes = z.custom<Uint8Array>(
  (value) => Object.prototype.toString.call(value) === "[object Uint8Array]",
  { message: "bytes must be a Uint8Array" },
);

/** What lab.files.pick resolves to before the SDK makes it a File: null when the musician picked nothing. */
export const FilePickResultSchema = z
  .object({
    name: z.string().min(1).max(400),
    type: z.string().max(200),
    bytes,
    /** When it was last written, in milliseconds. */
    modified: z.number(),
    /** Where it came from: My files, or a file chooser on this device. */
    from: z.enum(["my-files", "device"]),
  })
  .nullable();
export type FilePickResult = z.infer<typeof FilePickResultSchema>;

/**
 * "Open in Score Player" in My files: the musician pressed it on a file, and the app gives that one file to the
 * named `<input type="file">` of one of its own templates, as if they had picked it there. Sent once, to a
 * template on its own page only (apps/web/src/files/opening/open-in.ts). The SDK answers with "file.opened"; a sandbox
 * from before it drops the message, and the app then says how to open the file in the tool.
 */
export const OpenFileEventSchema = z.strictObject({
  kind: z.literal("open-file"),
  /** The answer names it. */
  id: z.number().int().positive(),
  /** The id of the tool's file input. */
  input: z.string().min(1).max(100),
  name: z.string().min(1).max(400),
  type: z.string().max(200),
  bytes: bytes.refine((value) => value.byteLength <= FILE_PICK_MAX_BYTES, {
    message: "the file is too big to open in a tool",
  }),
  modified: z.number(),
});
export type OpenFileEvent = z.infer<typeof OpenFileEventSchema>;

/** The tool's answer: whether its input took the file. */
export const FileOpenedSchema = z.strictObject({
  id: z.number().int().positive(),
  ok: z.boolean(),
});

/**
 * The media types a file is known by, from its extension: a folder on disk keeps no type, so the app
 * matches `accept` against these. Some extensions have more than one (a .webm take is usually sound only).
 */
const TYPES: Record<string, readonly string[]> = {
  mp3: ["audio/mpeg"],
  m4a: ["audio/mp4", "audio/x-m4a"],
  aac: ["audio/aac"],
  wav: ["audio/wav", "audio/x-wav"],
  ogg: ["audio/ogg"],
  oga: ["audio/ogg"],
  opus: ["audio/ogg", "audio/opus"],
  flac: ["audio/flac"],
  weba: ["audio/webm"],
  aif: ["audio/aiff"],
  aiff: ["audio/aiff"],
  caf: ["audio/x-caf"],
  webm: ["audio/webm", "video/webm"],
  mp4: ["video/mp4"],
  m4v: ["video/mp4"],
  mov: ["video/quicktime"],
  ogv: ["video/ogg"],
  mid: ["audio/midi"],
  midi: ["audio/midi"],
  musicxml: ["application/vnd.recordare.musicxml+xml"],
  mxl: ["application/vnd.recordare.musicxml"],
  xml: ["application/xml", "text/xml"],
  abc: ["text/vnd.abc"],
  gp: ["application/x-guitar-pro"],
  gp3: ["application/x-guitar-pro"],
  gp4: ["application/x-guitar-pro"],
  gp5: ["application/x-guitar-pro"],
  gpx: ["application/x-guitar-pro"],
  pdf: ["application/pdf"],
  png: ["image/png"],
  jpg: ["image/jpeg"],
  jpeg: ["image/jpeg"],
  gif: ["image/gif"],
  webp: ["image/webp"],
  svg: ["image/svg+xml"],
  txt: ["text/plain"],
  md: ["text/markdown"],
  csv: ["text/csv"],
  tsv: ["text/tab-separated-values"],
  vtt: ["text/vtt"],
  srt: ["application/x-subrip"],
  json: ["application/json"],
  html: ["text/html"],
  htm: ["text/html"],
  ics: ["text/calendar"],
  zip: ["application/zip"],
};

/** The file's extension, lower case, without the dot ("" when it has none). */
function extension(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
}

/** The media types a file goes by: the one it carries, if any, and those of its extension. */
export function fileTypes(name: string, type = ""): string[] {
  const own = type.split(";")[0]!.trim().toLowerCase();
  const known = TYPES[extension(name)] ?? [];
  return [...new Set([...(own ? [own] : []), ...known])];
}

/** An `accept` as its parts, lower case: ".mxl", "audio/*", "text/plain". */
export function acceptParts(accept: string): string[] {
  return accept
    .split(",")
    .map((part) => part.trim().toLowerCase())
    .filter(
      (part) =>
        part.startsWith(".") || /^[a-z0-9.+-]+\/[a-z0-9.+*-]+$/.test(part),
    );
}

/**
 * Whether a tool that asks for `accept` can open this file, as the browser's own chooser would decide,
 * with one difference: "audio/*" means sound a player plays, so a MIDI file (audio/midi, notes, not
 * sound) isn't one. An empty `accept` takes anything.
 */
export function acceptsFile(
  accept: string,
  file: { name: string; type?: string },
): boolean {
  const parts = acceptParts(accept);
  if (!parts.length) return true;
  const name = file.name.toLowerCase();
  const types = fileTypes(file.name, file.type);
  return parts.some((part) => {
    if (part.startsWith(".")) return part.length > 1 && name.endsWith(part);
    if (part.endsWith("/*")) {
      const group = part.slice(0, -1);
      return types.some(
        (type) => type.startsWith(group) && type !== "audio/midi",
      );
    }
    return types.includes(part);
  });
}

/** The extensions known to go by a media type: "image/jpeg" → [".jpg", ".jpeg"]. */
function extensionsOf(type: string): string[] {
  return Object.entries(TYPES)
    .filter(([, types]) => types.includes(type))
    .map(([ext]) => `.${ext}`);
}

/**
 * The kinds of file an `accept` names, for the chooser to say what the tool opens: ".musicxml, .mxl,
 * audio files". A media type is named by its extensions ("image/png" → ".png"), one the app doesn't know
 * not at all. Empty when it takes anything, or names nothing the app knows.
 */
export function acceptWords(accept: string): string[] {
  const words: string[] = [];
  for (const part of acceptParts(accept)) {
    const found = part.endsWith("/*")
      ? [`${part.slice(0, -2)} files`]
      : part.startsWith(".")
        ? [part]
        : extensionsOf(part);
    for (const word of found) if (!words.includes(word)) words.push(word);
  }
  return words;
}
