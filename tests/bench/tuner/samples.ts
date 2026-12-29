/**
 * The band's recorded notes (apps/sandbox/public/sounds/ms-basic), decoded once to 48 kHz mono
 * float WAV in the git-ignored `.cache/listening-bench/pcm/`, then read straight from there.
 *
 * Why a decode-once cache and not an mp3 decoder in the test: no new dependency (nothing to download,
 * nothing for the main checkout to `npm install`), and every Mac already has a decoder that Apple
 * keeps right: `afconvert`. It also resamples to 48 kHz, the rate the app's microphone usually runs
 * at, with its best converter. Elsewhere `ffmpeg` is used if it is installed. A file is decoded again
 * only when its mp3 is newer than the cached copy.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const RATE = 48_000;

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const SOUNDS = join(ROOT, "apps/sandbox/public/sounds/ms-basic");
export const CACHE = join(ROOT, ".cache/listening-bench");

export interface RecordedNote {
  instrument: string;
  /** The MIDI note the file is named for (the true pitch is measured, see reference.ts). */
  named: number;
  /** Path under ms-basic, e.g. "piano/60.mp3" or "electric-bass/soft/26-1.mp3". */
  file: string;
  /** "soft" or "loud" for instruments with velocity layers, else "". */
  layer: string;
}

interface Manifest {
  instruments: Record<
    string,
    {
      notes?: number[];
      dir?: string;
      files?: Record<string, string>;
      layers?: { velocity: number; files: Record<string, string[]> }[];
      /** The other sets a musician can choose (Settings › Instrument sounds), shaped the same. */
      sets?: Record<string, Omit<Manifest["instruments"][string], "sets">>;
    }
  >;
}

/** Instruments whose files are single held or struck notes (not drums, grooves or phrases). */
export function recordedNotes({
  sets = false,
}: { sets?: boolean } = {}): RecordedNote[] {
  const manifest = JSON.parse(
    readFileSync(join(SOUNDS, "manifest.json"), "utf8"),
  ) as Manifest;
  const notes: RecordedNote[] = [];
  const seen = new Set<string>();
  // The default sets; with `sets`, the others a musician can choose too (each file once).
  const entries = Object.entries(manifest.instruments).flatMap(
    ([instrument, entry]) => [
      [instrument, entry] as const,
      ...(sets
        ? Object.values(entry.sets ?? {}).map(
            (set) => [instrument, set] as const,
          )
        : []),
    ],
  );
  for (const [instrument, entry] of entries) {
    if (!entry.notes?.length) continue;
    if (entry.layers?.length) {
      const top = Math.max(...entry.layers.map((l) => l.velocity));
      for (const layer of entry.layers)
        for (const [midi, files] of Object.entries(layer.files))
          for (const file of files)
            notes.push({
              instrument,
              named: Number(midi),
              file,
              layer: layer.velocity === top ? "loud" : "soft",
            });
    } else
      for (const midi of entry.notes)
        notes.push({
          instrument,
          named: midi,
          file: entry.files?.[midi] ?? `${entry.dir ?? instrument}/${midi}.mp3`,
          layer: "",
        });
  }
  return notes
    .filter((note) => !seen.has(note.file) && Boolean(seen.add(note.file)))
    .sort(
      (a, b) =>
        a.instrument.localeCompare(b.instrument) ||
        a.named - b.named ||
        a.file.localeCompare(b.file),
    );
}

let decoder: "afconvert" | "ffmpeg" | null | undefined;

function findDecoder() {
  if (decoder !== undefined) return decoder;
  for (const name of ["afconvert", "ffmpeg"] as const) {
    try {
      execFileSync("which", [name], { stdio: "ignore" });
      return (decoder = name);
    } catch {
      // try the next one
    }
  }
  return (decoder = null);
}

/** True when this machine can decode the mp3s (macOS always can). */
export function canDecode() {
  return findDecoder() !== null;
}

/** The note's samples at 48 kHz, mono, as recorded (no level change). */
export function loadNote(file: string): Float32Array {
  const source = join(SOUNDS, file);
  const cached = join(CACHE, "pcm", file.replace(/\.mp3$/, ".wav"));
  if (
    !existsSync(cached) ||
    statSync(cached).mtimeMs < statSync(source).mtimeMs
  ) {
    mkdirSync(dirname(cached), { recursive: true });
    const tool = findDecoder();
    if (tool === "afconvert")
      execFileSync("afconvert", [
        "-f",
        "WAVE",
        "-d",
        `LEF32@${RATE}`,
        "-c",
        "1",
        "--src-complexity",
        "bats",
        "-r",
        "127",
        source,
        cached,
      ]);
    else if (tool === "ffmpeg")
      execFileSync("ffmpeg", [
        "-v",
        "error",
        "-y",
        "-i",
        source,
        "-ac",
        "1",
        "-ar",
        String(RATE),
        "-c:a",
        "pcm_f32le",
        cached,
      ]);
    else
      throw new Error(
        "No mp3 decoder: the tuner bench needs afconvert (macOS) or ffmpeg.",
      );
  }
  return readWav(cached);
}

/** A 32-bit float or 16-bit PCM WAV (plain or extensible), any chunk order (afconvert writes a padding chunk). Mono only. */
export function readWav(path: string): Float32Array {
  const bytes = readFileSync(path);
  if (bytes.toString("ascii", 0, 4) !== "RIFF")
    throw new Error(`${path} is not a WAV file`);
  let offset = 12;
  let format = 0;
  let bits = 0;
  let channels = 1;
  let rate = 0;
  while (offset + 8 <= bytes.length) {
    const id = bytes.toString("ascii", offset, offset + 4);
    const size = bytes.readUInt32LE(offset + 4);
    const body = offset + 8;
    if (id === "fmt ") {
      format = bytes.readUInt16LE(body);
      // WAVE_FORMAT_EXTENSIBLE (ffmpeg writes it for float and anything over 16 bits): the real format
      // is the first two bytes of the sub-format GUID.
      if (format === 0xfffe && size >= 26)
        format = bytes.readUInt16LE(body + 24);
      channels = bytes.readUInt16LE(body + 2);
      rate = bytes.readUInt32LE(body + 4);
      bits = bytes.readUInt16LE(body + 14);
    } else if (id === "data") {
      if (channels !== 1 || rate !== RATE)
        throw new Error(`${path}: expected mono ${RATE} Hz`);
      if (!(format === 3 && bits === 32) && !(format === 1 && bits === 16))
        throw new Error(`${path}: expected 32-bit float or 16-bit PCM`);
      const count = Math.floor(size / (bits / 8));
      const out = new Float32Array(count);
      for (let i = 0; i < count; i++)
        out[i] =
          format === 3
            ? bytes.readFloatLE(body + i * 4)
            : bytes.readInt16LE(body + i * 2) / 32768;
      return out;
    }
    offset = body + size + (size % 2);
  }
  throw new Error(`${path} has no data chunk`);
}
