import type { IconName } from "../app/frame/icons";
import { msg, t } from "../i18n";
import { NameError } from "./store";

/**
 * Where a saved file goes in My files (docs/plans/product/my-files.md#the-layout). The same folders in the app's
 * Documents folder and in the folder a musician picks on the website. Folder names on disk are English and
 * fixed, so a folder never splits in two when the musician changes language; the page translates the
 * known ones (`folderLabel`).
 */

/** The top folders, in the order My files shows them. */
export const TOP_FOLDERS = [
  "recordings",
  "sheet-music",
  "notes",
  "tools",
  "backups",
  "calendar",
  "other",
] as const;
export type TopFolder = (typeof TOP_FOLDERS)[number];

/** Each top folder's name on disk (also its English label) and its icon on the page. */
export const FOLDERS: Record<TopFolder, { name: string; icon: IconName }> = {
  recordings: { name: msg("Recordings"), icon: "audio" },
  "sheet-music": { name: msg("Sheet music & MIDI"), icon: "music" },
  notes: { name: msg("Notes & data"), icon: "guides" },
  tools: { name: msg("Tools"), icon: "templates" },
  backups: { name: msg("Backups"), icon: "archive" },
  calendar: { name: msg("Calendar"), icon: "calendar" },
  other: { name: msg("Other"), icon: "file" },
};

/** Fixed folders inside Recordings that aren't a tool's. */
export const YOUR_AUDIO = msg("Your audio");
export const LESSONS = msg("Lessons");

/** The names the page translates; anything else (a tool's title, a folder the musician made) shows as is. */
const KNOWN_NAMES: ReadonlySet<string> = new Set([
  ...TOP_FOLDERS.map((id) => FOLDERS[id].name),
  YOUR_AUDIO,
  LESSONS,
]);

/** True for a folder name the page shows translated (`t(name)`). */
export function isKnownFolder(name: string): boolean {
  return KNOWN_NAMES.has(name);
}

/**
 * What the caller knows about a file it saves: which top folder, and the folder inside it (a tool's title,
 * "Your audio", "Lessons"). Either can be left out; `placeFile` works out the rest from the file.
 */
export interface SaveHint {
  folder?: TopFolder;
  /** The folder inside the top folder: usually the tool's title. */
  sub?: string;
}

const SCORE = new Set([
  "mid",
  "midi",
  "musicxml",
  "mxl",
  "xml",
  "gp",
  "gp3",
  "gp4",
  "gp5",
  "gpx",
  "gtp",
  "abc",
  "pdf",
  "svg",
  "png",
  "jpg",
  "jpeg",
]);
const NOTES = new Set(["csv", "txt", "md", "tsv"]);
const MEDIA = new Set([
  "m4a",
  "mp3",
  "wav",
  "ogg",
  "oga",
  "opus",
  "weba",
  "webm",
  "mp4",
  "m4v",
  "mov",
  "aac",
  "flac",
  "aif",
  "aiff",
  "caf",
]);

/** The file's extension, lower case, without the dot ("" when it has none, as in "Take 3. My favourite solo"). */
export function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
  return ext.length > 12 || /\s/.test(ext) ? "" : ext;
}

/** The top folder for a file nobody gave a hint for, from its extension and media type. */
export function folderFor(name: string, type = ""): TopFolder {
  const ext = extensionOf(name);
  const lower = name.toLowerCase();
  if (ext === "html" || ext === "htm") return "tools";
  if (ext === "zip")
    return lower.startsWith("practice-lab-tools") ? "tools" : "backups";
  if (ext === "json")
    return lower.startsWith("practice-lab") ? "backups" : "other";
  if (ext === "ics") return "calendar";
  if (SCORE.has(ext)) return "sheet-music";
  if (NOTES.has(ext)) return "notes";
  if (MEDIA.has(ext) || /^(audio|video)\//.test(type)) return "recordings";
  return "other";
}

const UNSAFE = /[\\/:*?"<>|\u0000-\u001f\u007f]+/g;
const RESERVED = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/i;

/** The most bytes a disk takes in one name (iPhone, Android, macOS, Linux); a Japanese letter is 3, an emoji 4. */
const NAME_BYTES = 255;
/** For a name without its extension: leaves room for a dot and the longest one extensionOf knows. */
const BASE_BYTES = NAME_BYTES - 15;
const bytesOf = (text: string) => new TextEncoder().encode(text).length;

/** As much of the start of `text` as fits in `max` bytes, in whole characters. */
export function cutToBytes(text: string, max: number): string {
  if (bytesOf(text) <= max) return text;
  let kept = "";
  let used = 0;
  for (const letter of text) {
    used += bytesOf(letter);
    if (used > max) break;
    kept += letter;
  }
  return kept.trimEnd();
}

/** `base`, `mark` and `ext` as one name, the base cut when a disk wouldn't take it all. */
export function markedName(base: string, mark: string, ext: string): string {
  const end = `${mark}${ext ? `.${ext}` : ""}`;
  return `${cutToBytes(base, NAME_BYTES - bytesOf(end))}${end}`;
}

/**
 * A name that's safe as a file or folder name on Windows, macOS, iOS and Linux: no slashes or reserved
 * characters, no leading dots, no trailing dots or spaces, at most `max` characters and no more than a disk takes, never empty.
 */
export function safeName(text: string, fallback: string, max = 80): string {
  let name = text
    .normalize("NFC")
    .replace(UNSAFE, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[.\s]+/, "");
  name = cutToBytes([...name].slice(0, max).join(""), BASE_BYTES).replace(
    /[.\s]+$/,
    "",
  );
  if (!name) return fallback;
  return RESERVED.test(name.split(".")[0] ?? "") ? `${name} file` : name;
}

/** A file name made safe, keeping its extension. */
export function safeFileName(name: string): string {
  const ext = extensionOf(name);
  const base = ext ? name.slice(0, name.length - ext.length - 1) : name;
  const safeExt = ext ? safeName(ext, "", 12) : "";
  const safeBase = safeName(base, "Practice Lab file");
  return safeExt ? `${safeBase}.${safeExt}` : safeBase;
}

/**
 * The name for a file the musician types a new one for, without its extension: safe on every disk, so that it is
 * called the same on all their devices. Its own again when nothing is left of what they typed.
 */
export function typedName(was: string, typed: string): string {
  const ext = extensionOf(was);
  const base = ext ? was.slice(0, -(ext.length + 1)) : was;
  if (typed.trim() === base) return was;
  // As long as the box allows: a long name is only cut where a program needs it shorter.
  const name = safeName(typed, base, 120);
  return ext ? `${name}${was.slice(-(ext.length + 1))}` : name;
}

/**
 * The name for a new folder the musician types, safe on every disk: a browser makes none with a "?" in it, and one that
 * begins with a dot would never show. Throws a NameError when nothing is left of it.
 */
export function folderName(typed: string): string {
  const name = safeName(typed, "");
  if (!name)
    throw new NameError(
      t("“{name}” can't be used as a name.", { name: typed.trim() }),
    );
  return name;
}

/** Where a file goes: its folder path from the top of My files, and its safe name. */
export interface Placement {
  folder: string[];
  name: string;
}

export function placeFile(
  name: string,
  type = "",
  hint: SaveHint = {},
): Placement {
  const top = hint.folder ?? folderFor(name, type);
  const folder = [FOLDERS[top].name];
  if (hint.sub?.trim()) folder.push(safeName(hint.sub, "Tool", 60));
  return { folder, name: safeFileName(name) };
}

/**
 * Where a file the musician adds on My files goes: into the folder they dropped it on or are looking at
 * (`into`), or, from the top of My files, the folder for its kind (audio in Recordings, scores in Sheet
 * music & MIDI…), as a save would.
 */
export function placeAdded(
  name: string,
  type = "",
  into: readonly string[] = [],
): Placement {
  if (into.length) return { folder: [...into], name: safeFileName(name) };
  return placeFile(name, type);
}

/**
 * One key for the names a disk may take for the same file, so that writing one would replace the other: upper and
 * lower case, "ß" and "SS", and the two ways of writing é (Mac programs often write an e and an accent).
 */
export function nameKey(name: string): string {
  return name.normalize("NFC").toLowerCase().toUpperCase();
}

/** The first name not in `taken` (`nameKey`): "name.ext", then "name (2).ext", "name (3).ext"… */
export function uniqueName(name: string, taken: Iterable<string>): string {
  const used = new Set([...taken].map(nameKey));
  if (!used.has(nameKey(name))) return name;
  const ext = extensionOf(name);
  const base = ext ? name.slice(0, name.length - ext.length - 1) : name;
  for (let n = 2; ; n++) {
    const next = markedName(base, ` (${n})`, ext);
    if (!used.has(nameKey(next))) return next;
  }
}

/** A media type for a file from its extension, for playing or showing it (the disk doesn't keep one). */
export function typeFor(name: string): string {
  const ext = extensionOf(name);
  const types: Record<string, string> = {
    m4a: "audio/mp4",
    aac: "audio/aac",
    mp3: "audio/mpeg",
    wav: "audio/wav",
    ogg: "audio/ogg",
    oga: "audio/ogg",
    opus: "audio/ogg",
    weba: "audio/webm",
    flac: "audio/flac",
    aif: "audio/aiff",
    aiff: "audio/aiff",
    caf: "audio/x-caf",
    webm: "video/webm",
    mp4: "video/mp4",
    m4v: "video/mp4",
    mov: "video/quicktime",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    svg: "image/svg+xml",
    pdf: "application/pdf",
    mid: "audio/midi",
    midi: "audio/midi",
    musicxml: "application/vnd.recordare.musicxml+xml",
    abc: "text/vnd.abc",
    csv: "text/csv",
    txt: "text/plain",
    md: "text/markdown",
    json: "application/json",
    html: "text/html",
    htm: "text/html",
    ics: "text/calendar",
    zip: "application/zip",
  };
  return types[ext] ?? "application/octet-stream";
}

/** How the page shows a file: play it, show it, open it as a tool, or only share or download it. */
export type FileKind = "audio" | "video" | "image" | "tool" | "other";

export function kindOf(name: string): FileKind {
  const ext = extensionOf(name);
  if (ext === "html" || ext === "htm") return "tool";
  const type = typeFor(name);
  if (type === "audio/midi") return "other";
  if (type.startsWith("audio/")) return "audio";
  // A .webm take is usually sound only, but the browser plays either in a <video>.
  if (type.startsWith("video/")) return "video";
  if (type.startsWith("image/")) return "image";
  return "other";
}
