/**
 * Renders a song's tracks to 48 kHz mono audio from the band's recorded samples: a pitched note is the
 * nearest sampled note played faster or slower (as the SDK's sampler does), detuned by the song's
 * `tuningCents`; a drum hit is the recorded hit at the nearest of its three velocities.
 *
 * Rendered WAVs (16-bit) and the truth are cached in `.cache/listening-bench/song/<id>/`, keyed by a
 * hash of the spec and of these three source files, so a changed song or arranger renders again.
 */
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  rmSync,
} from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  loadNote,
  CACHE,
  RATE,
  readWav,
  recordedNotes,
} from "../tuner/samples";
import { arrange, type Hit, type Note, type Truth } from "./arrange";
import type { SongSpec } from "./songs";

export interface Stems {
  melody: Float32Array;
  bass: Float32Array;
  keys: Float32Array;
  drums: Float32Array;
}
export interface RenderedSong {
  mix: Float32Array;
  stems: Stems;
  truth: Truth;
  /** The cache folder (written only when caching). */
  dir: string;
}

const STEMS = ["melody", "bass", "keys", "drums"] as const;
/** The active-part RMS each stem is brought to before mixing. */
const LEVELS: Record<(typeof STEMS)[number], number> = {
  melody: 0.1,
  bass: 0.1,
  keys: 0.06,
  drums: 0.06,
};
const PEAK = 0.9;
const FADE = 0.06;
const TAIL = 1.5;
const VERSION = 1;

interface Takes {
  soft: string[];
  loud: string[];
}
let library: Map<string, Map<number, Takes>> | undefined;
function takesOf(instrument: string) {
  library ??= recordedNotes().reduce((all, note) => {
    const byNote = all.get(note.instrument) ?? new Map<number, Takes>();
    const takes = byNote.get(note.named) ?? { soft: [], loud: [] };
    if (note.layer !== "loud") takes.soft.push(note.file);
    if (note.layer !== "soft") takes.loud.push(note.file);
    byNote.set(note.named, takes);
    return all.set(note.instrument, byNote);
  }, new Map<string, Map<number, Takes>>());
  const found = library.get(instrument);
  if (!found) throw new Error(`No recorded notes for ${instrument}`);
  return found;
}

const decoded = new Map<string, Float32Array>();
function sample(file: string) {
  let buffer = decoded.get(file);
  if (!buffer) decoded.set(file, (buffer = loadNote(file)));
  return buffer;
}

function renderPitched(
  out: Float32Array,
  notes: Note[],
  instrument: string,
  cents: number,
) {
  const byNote = takesOf(instrument);
  const named = [...byNote.keys()];
  notes.forEach((note, index) => {
    const nearest = named.reduce((best, n) =>
      Math.abs(n - note.midi) < Math.abs(best - note.midi) ? n : best,
    );
    const takes = byNote.get(nearest)!;
    const list =
      (note.velocity > 0.7 ? takes.loud : takes.soft).length > 0
        ? note.velocity > 0.7
          ? takes.loud
          : takes.soft
        : takes.loud;
    const src = sample(list[index % list.length]!);
    const ratio = 2 ** ((note.midi + cents / 100 - nearest) / 12);
    const start = Math.round(note.time * RATE);
    const fade = Math.round(FADE * RATE);
    const n = Math.min(
      Math.round((note.duration + FADE) * RATE),
      Math.floor((src.length - 1) / ratio),
      out.length - start,
    );
    const gain = 0.4 + 0.6 * note.velocity;
    for (let i = 0; i < n; i++) {
      const at = i * ratio;
      const k = Math.floor(at);
      const v = src[k]! + (src[k + 1]! - src[k]!) * (at - k);
      out[start + i]! += v * gain * (n - i < fade ? (n - i) / fade : 1);
    }
  });
}

function renderDrums(out: Float32Array, hits: Hit[]) {
  for (const hit of hits) {
    const layer = hit.velocity < 0.55 ? 40 : hit.velocity < 0.8 ? 80 : 120;
    const src = sample(`drums/${hit.drum}-v${layer}.mp3`);
    const start = Math.round(hit.time * RATE);
    const gain = 0.6 + 0.4 * hit.velocity;
    const n = Math.min(src.length, out.length - start);
    for (let i = 0; i < n; i++) out[start + i]! += src[i]! * gain;
  }
}

/** RMS over the samples that are not (near) silent. */
function activeRms(data: Float32Array) {
  let sum = 0;
  let count = 0;
  for (const v of data)
    if (Math.abs(v) > 1e-4) {
      sum += v * v;
      count++;
    }
  return count ? Math.sqrt(sum / count) : 0;
}

/** Audio for a spec, without touching the cache. */
export function renderAudio(spec: SongSpec, truth = arrange(spec)) {
  const end = truth.sections.at(-1)!.end + TAIL;
  const length = Math.ceil(end * RATE);
  const stems: Stems = {
    melody: new Float32Array(length),
    bass: new Float32Array(length),
    keys: new Float32Array(length),
    drums: new Float32Array(length),
  };
  const cents = spec.tuningCents;
  renderPitched(
    stems.melody,
    truth.tracks.melody,
    spec.melody.instrument,
    cents,
  );
  renderPitched(stems.bass, truth.tracks.bass, spec.bass.instrument, cents);
  renderPitched(stems.keys, truth.tracks.keys, spec.keys.instrument, cents);
  renderDrums(stems.drums, truth.tracks.drums);

  const mix = new Float32Array(length);
  for (const name of STEMS) {
    const rms = activeRms(stems[name]);
    const scale = rms ? LEVELS[name] / rms : 0;
    const data = stems[name];
    for (let i = 0; i < length; i++) {
      data[i]! *= scale;
      mix[i]! += data[i]!;
    }
  }
  let peak = 0;
  for (const v of mix) peak = Math.max(peak, Math.abs(v));
  const norm = peak ? PEAK / peak : 1;
  for (const data of [mix, ...STEMS.map((n) => stems[n])])
    for (let i = 0; i < length; i++) data[i]! *= norm;
  return { mix, stems, truth };
}

/** A mono 16-bit PCM WAV at 48 kHz. */
export function writeWav(path: string, data: Float32Array) {
  const bytes = Buffer.alloc(44 + data.length * 2);
  bytes.write("RIFF", 0, "ascii");
  bytes.writeUInt32LE(36 + data.length * 2, 4);
  bytes.write("WAVEfmt ", 8, "ascii");
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(RATE, 24);
  bytes.writeUInt32LE(RATE * 2, 28);
  bytes.writeUInt16LE(2, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write("data", 36, "ascii");
  bytes.writeUInt32LE(data.length * 2, 40);
  for (let i = 0; i < data.length; i++)
    bytes.writeInt16LE(
      Math.round(Math.max(-1, Math.min(1, data[i]!)) * 32767),
      44 + i * 2,
    );
  writeFileSync(path, bytes);
}

const HERE = fileURLToPath(new URL(".", import.meta.url));
function specHash(spec: SongSpec) {
  const hash = createHash("sha1").update(JSON.stringify([VERSION, spec]));
  for (const file of ["arrange.ts", "render.ts", "songs.ts"])
    hash.update(readFileSync(join(HERE, file)));
  return hash.digest("hex");
}

export function songDir(id: string) {
  return join(CACHE, "song", id);
}

/** The song's audio and truth, from the cache when the spec (and this code) has not changed. */
export function renderSong(
  spec: SongSpec,
  options: { cache?: boolean } = {},
): RenderedSong & { cached: boolean } {
  const dir = songDir(spec.id);
  if (options.cache === false)
    return { ...renderAudio(spec), dir, cached: false };
  const hash = specHash(spec);
  const files = ["mix", ...STEMS].map((n) => join(dir, `${n}.wav`));
  const hashFile = join(dir, "spec.hash");
  if (
    existsSync(hashFile) &&
    readFileSync(hashFile, "utf8") === hash &&
    existsSync(join(dir, "truth.json")) &&
    files.every(existsSync)
  ) {
    const [mix, melody, bass, keys, drums] = files.map((f) => readWav(f)) as [
      Float32Array,
      Float32Array,
      Float32Array,
      Float32Array,
      Float32Array,
    ];
    return {
      mix,
      stems: { melody, bass, keys, drums },
      truth: JSON.parse(readFileSync(join(dir, "truth.json"), "utf8")) as Truth,
      dir,
      cached: true,
    };
  }
  const { mix, stems, truth } = renderAudio(spec);
  mkdirSync(dir, { recursive: true });
  // Notes transcribed from the old audio (score.ts keeps them here) no longer match.
  for (const name of ["mix", "melody", "bass"])
    rmSync(join(dir, `${name}.notes.json`), { force: true });
  writeWav(join(dir, "mix.wav"), mix);
  for (const name of STEMS) writeWav(join(dir, `${name}.wav`), stems[name]);
  writeFileSync(join(dir, "truth.json"), JSON.stringify(truth));
  writeFileSync(hashFile, hash);
  return { mix, stems, truth, dir, cached: false };
}
