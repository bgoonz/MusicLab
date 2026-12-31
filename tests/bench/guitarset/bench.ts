/**
 * Real guitar recordings (GuitarSet) through the app's score writer: note models and beat sources compared.
 *
 *   npx tsx tests/bench/guitarset/select.ts            # manifest.json + the run clips' audio (once)
 *   python -I tests/bench/guitarset/run_models.py ...  # guitar-gaps, Dettato, Beat This! (see report.md)
 *   scripts/heavy.sh npx tsx tests/bench/guitarset/bench.ts   # Basic Pitch (cached), metrics, report.md
 *
 * Systems: A Basic Pitch as the app runs it (the shipped model, tests/bench/chords/recording-path.ts, the
 * app's decodePoly / decodeLine and toNotes), B guitar-gaps, C Dettato (both from run_models.py's cache).
 * D YourMT3+ (trained on GuitarSet among others: its numbers here are not a fair test).
 * O: the truth notes themselves (the writer's ceiling: every loss there is the writer's or the beats').
 * Beat sources: the app's own analysis (chord-features.ts `analyseChords`, then `songMap`), Beat This!, and
 * the truth click beats. Everything is written by `songScore` as Song Studio's write() calls it.
 * Makes no sound. Caches under ~/.cache/practice-lab-guitarset-bench.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import type { ChordAnalysis, TranscribedNote } from "@practice-lab/protocol";
import { analyseChords } from "../../../apps/web/src/sandbox/chord-chart/chord-features";
import {
  decodeLine,
  decodePoly,
  loudness,
  NOTES,
  rises,
  SOLO,
  type Posterior,
} from "../../../apps/web/src/sandbox/transcription/note-lines";
import { SAMPLE_RATE, toNotes } from "../../../apps/web/src/sandbox/transcription/transcribe";
import { songMap, type SongMap } from "../../../packages/sdk/src/song/form";
import {
  songScore,
  toMusicXML,
  type SongScore,
} from "../../../packages/sdk/src/song/score";
import { barTicks } from "../../../packages/sdk/src/song/types";
import { hearClip, resample } from "../chords/recording-path";
import { CACHE, STYLE_NAME, audioPath, readTruth, type Truth } from "./clips";

const HERE = import.meta.dirname;
export const manifest = JSON.parse(
  readFileSync(join(HERE, "manifest.json"), "utf8"),
) as {
  run: {
    id: string;
    mode: "comp" | "solo";
    style: string;
    pace: string;
    tempo: number;
  }[];
};
const TAKE = join(
  process.env.HOME!,
  ".cache/practice-lab-note-models/audio/bryan-guitar-take.wav",
);

// ---------- audio ----------
/** A PCM WAV (16/24-bit integer or 32-bit float), mixed to mono. */
function readWav(path: string): { audio: Float32Array; rate: number } {
  const b = readFileSync(path);
  let o = 12;
  let fmt = 1,
    ch = 1,
    rate = 0,
    bits = 16;
  while (o + 8 <= b.length) {
    const id = b.toString("ascii", o, o + 4);
    const size = b.readUInt32LE(o + 4);
    const body = o + 8;
    if (id === "fmt ") {
      fmt = b.readUInt16LE(body);
      if (fmt === 0xfffe) fmt = b.readUInt16LE(body + 24);
      ch = b.readUInt16LE(body + 2);
      rate = b.readUInt32LE(body + 4);
      bits = b.readUInt16LE(body + 14);
    } else if (id === "data") {
      const bytes = bits / 8;
      const frames = Math.floor(Math.min(size, b.length - body) / (bytes * ch));
      const audio = new Float32Array(frames);
      for (let i = 0; i < frames; i++) {
        let s = 0;
        for (let c = 0; c < ch; c++) {
          const at = body + (i * ch + c) * bytes;
          s +=
            fmt === 3
              ? b.readFloatLE(at)
              : bits === 16
                ? b.readInt16LE(at) / 32768
                : bits === 24
                  ? b.readIntLE(at, 3) / 8388608
                  : b.readInt32LE(at) / 2147483648;
        }
        audio[i] = s / ch;
      }
      return { audio, rate };
    }
    o = body + size + (size % 2);
  }
  throw new Error(`${path}: no data chunk`);
}

// ---------- the app's listening (cached) ----------
export interface Heard {
  analysis: ChordAnalysis | null;
  map: SongMap | null;
  notes: Record<string, TranscribedNote[]>;
  solo: TranscribedNote[] | undefined; // Basic Pitch's decodeLine(SOLO), as lab.media.transcribe({lines}) gives
  secs: Record<string, number>;
  /** Basic Pitch decoded again for the sure attacks (lines.struck), as the app will send them. */
  decodeStruck: (spec: StruckSpec) => TranscribedNote[];
}

/** Decode settings of system A's struck notes (`lines.struck`): the recall-first app decode is `notes`, not this. */
export interface StruckSpec {
  onset: number;
  frame: number;
}
/** The default for the benches: the strict decode the app will send as `lines.struck`. */
export const DEFAULT_STRUCK: StruckSpec = { onset: 0.6, frame: 0.4 };
/** `none` (an old host sends no struck notes) or `onset:frame`; null stands for none. */
export function parseStruck(arg: string | undefined): (StruckSpec | null)[] {
  if (!arg) return [DEFAULT_STRUCK];
  return arg.split(",").map((v) => {
    if (v === "none") return null;
    const [onset, frame] = v.split(":").map(Number);
    if (!Number.isFinite(onset) || !Number.isFinite(frame))
      throw new Error(`--struck: "${v}" is not none or onset:frame`);
    return { onset: onset!, frame: frame! };
  });
}
export const struckName = (v: StruckSpec | null) =>
  v ? `struck ${v.onset}/${v.frame}` : "no struck";

/**
 * Options for the comp layout the way the app will send them. System A: `lines.struck` is Basic Pitch decoded
 * at `spec` (none: no struck, as an old host); the others' notes are precise sources, so they are their own
 * struck notes.
 */
export function compOptions(
  h: Heard,
  system: string,
  spec: StruckSpec | null,
  strums = true,
): Parameters<typeof songScore>[3] {
  const struck =
    system === "basic-pitch"
      ? spec
        ? h.decodeStruck(spec)
        : null
      : h.notes[system];
  return {
    layout: "chords",
    strums,
    ...(struck && strums
      ? { lines: { solo: [], melody: [], bass: [], struck } }
      : {}),
  };
}

function savePosterior(path: string, p: Posterior) {
  const head = Buffer.alloc(16);
  head.write("BPPG", 0, "ascii");
  head.writeUInt32LE(p.length, 4);
  head.writeUInt32LE(NOTES, 8);
  writeFileSync(
    path,
    Buffer.concat([
      head,
      Buffer.from(p.frames.buffer),
      Buffer.from(p.onsets.buffer),
    ]),
  );
}
function loadPosterior(path: string): Posterior {
  const bytes = readFileSync(path);
  const length = bytes.readUInt32LE(4);
  const n = length * NOTES;
  const body = new Float32Array(
    bytes.buffer.slice(bytes.byteOffset + 16, bytes.byteOffset + 16 + n * 8),
  );
  return { length, frames: body.slice(0, n), onsets: body.slice(n, 2 * n) };
}

const SYSTEMS = [
  "basic-pitch",
  "guitar-gaps",
  "dettato",
  "yourmt3",
  "muscriptor-small",
  "muscriptor-medium",
  "oracle",
] as const;
type System = (typeof SYSTEMS)[number];
const LABEL: Record<System, string> = {
  "basic-pitch": "A Basic Pitch (app)",
  "guitar-gaps": "B guitar-gaps",
  dettato: "C Dettato",
  yourmt3: "D YourMT3+",
  "muscriptor-small": "E1 MuScriptor small",
  "muscriptor-medium": "E1 MuScriptor medium",
  oracle: "O truth notes",
};

export async function hear(id: string, wav: string): Promise<Heard> {
  const dir = join(CACHE, "app");
  mkdirSync(dir, { recursive: true });
  const { audio, rate } = readWav(wav);
  const samples = resample(audio, rate, SAMPLE_RATE);
  const aFile = join(dir, `${id}.analysis.json`);
  const pFile = join(dir, `${id}.posterior.bin`);
  const tFile = join(dir, `${id}.secs.json`);
  if (!existsSync(aFile)) {
    let stored: { analysis: ChordAnalysis | null; error?: string };
    try {
      stored = { analysis: await analyseChords(samples, SAMPLE_RATE) };
    } catch (e) {
      stored = { analysis: null, error: String(e) };
    }
    writeFileSync(aFile, JSON.stringify(stored));
  }
  if (!existsSync(pFile)) {
    const t0 = performance.now();
    savePosterior(pFile, await hearClip(audio, rate));
    writeFileSync(
      tFile,
      JSON.stringify({ secs: (performance.now() - t0) / 1000 }),
    );
  }
  let analysis = (
    JSON.parse(readFileSync(aFile, "utf8")) as {
      analysis: ChordAnalysis | null;
    }
  ).analysis;
  if (analysis && analysis.beats.length < 2) analysis = null;
  let map: SongMap | null = null;
  if (analysis)
    try {
      map = songMap(analysis);
      if (!map.bars.length) map = null;
    } catch {
      map = null;
    }
  const raw = loadPosterior(pFile);
  const posterior = { ...raw, rise: rises(samples, raw.length) };
  const alone = { ...posterior, level: loudness(samples, raw.length) };
  const notes: Record<string, TranscribedNote[]> = {
    "basic-pitch": toNotes(decodePoly(posterior), 0),
  };
  const secs: Record<string, number> = {
    "basic-pitch": (JSON.parse(readFileSync(tFile, "utf8")) as { secs: number })
      .secs,
  };
  for (const s of SYSTEMS.slice(1)) {
    const f = join(CACHE, s, `${id}.json`);
    if (!existsSync(f)) continue;
    const r = JSON.parse(readFileSync(f, "utf8")) as {
      notes: TranscribedNote[];
      secs: number;
    };
    notes[s] = toNotes(r.notes, 0);
    secs[s] = r.secs;
  }
  return {
    analysis,
    map,
    notes,
    solo: toNotes(decodeLine(alone, SOLO), 0),
    secs,
    decodeStruck: (spec) =>
      toNotes(decodePoly(posterior, { ...spec, shortest: 5 }), 0),
  };
}

// ---------- beat grids ----------
interface Grid {
  beats: number[];
  downbeats: number[];
}
export function beatThis(
  id: string,
  which = "final0",
): (Grid & { secs: number }) | null {
  const f = join(CACHE, `beat-this-${which}`, `${id}.json`);
  if (!existsSync(f)) return null;
  const r = JSON.parse(readFileSync(f, "utf8")) as {
    beats: number[];
    downbeats: number[];
    secs: number;
  };
  return { beats: r.beats, downbeats: r.downbeats, secs: r.secs };
}

// ---------- MuScriptor (private reference, never in the product; see muscriptor.md) ----------
/** What run_models.py writes per clip for `muscriptor-<size>` (and `muscriptor-requantize`). */
export interface MuscriptorRun {
  notes: (TranscribedNote & { instrument?: string })[];
  /** Its own grid: Beat This! final0's beats with missed beats put back, bar lines from its fitted meter and first downbeat. */
  beats: number[];
  downbeats: number[];
  /** Beat This! final0 as the beat model returned it (what MuScriptor starts from). */
  raw_beats: number[];
  raw_downbeats: number[];
  meter: number | null;
  tempo: {
    bpm: number;
    steady: boolean;
    first_downbeat: number;
    onset_delay: number;
    beat_subdivision: number | null;
  };
  secs: number;
  audio_secs: number;
  /** Its quantised MIDI read back: 480 ticks a quarter, notes [midi, start, end], tempo map, bar offset marker. */
  quantized?: {
    ticks_per_beat: number;
    time_signature: [number, number] | null;
    tempos: [number, number][];
    offset_s: number;
    notes: [number, number, number][];
  };
}
export function muscriptorRun(
  id: string,
  size = "small",
): MuscriptorRun | null {
  const f = join(CACHE, `muscriptor-${size}`, `${id}.json`);
  return existsSync(f)
    ? (JSON.parse(readFileSync(f, "utf8")) as MuscriptorRun)
    : null;
}
/**
 * MuScriptor's own written page as a score, with no writer of ours: its quantised MIDI, ticks mapped from its
 * 480 a quarter to our 12, bar 1 = MIDI tick 0 (the leading bars it adds are empty), the meter from its time
 * signature (none is written when it did not find the meter: 4/4 here). `tickAt` maps a recording time onto
 * its ticks through the MIDI tempo map and the bar offset marker (recording time = playback time - offset_s),
 * so `pageMetrics` finds its first bar line against the truth's first downbeat as it does for our scores.
 */
export function muscriptorScore(id: string, size = "small"): SongScore | null {
  const q = muscriptorRun(id, size)?.quantized;
  if (!q) return null;
  const k = 12 / q.ticks_per_beat;
  const [num, den] = q.time_signature ?? [4, 4];
  const tempos = [...q.tempos].sort((a, b) => a[0] - b[0]);
  if (!tempos.length || tempos[0]![0] !== 0)
    tempos.unshift([0, tempos[0]?.[1] ?? 500000]);
  const secPerTick = (i: number) => tempos[i]![1] / 1e6 / q.ticks_per_beat;
  /** Playback seconds at a MIDI tick (480 a quarter). */
  const secAt = (tick: number) => {
    let sec = 0;
    for (let i = 0; i < tempos.length; i++) {
      const from = tempos[i]![0];
      const to = i + 1 < tempos.length ? tempos[i + 1]![0] : Infinity;
      if (tick <= from) break;
      sec += (Math.min(tick, to) - from) * secPerTick(i);
      if (tick <= to) break;
    }
    return sec;
  };
  /** The MIDI tick (a fraction) playing at a playback second; before tick 0 it runs on backwards. */
  const tickAtSec = (playback: number) => {
    let sec = 0;
    for (let i = 0; i < tempos.length; i++) {
      const from = tempos[i]![0];
      const to = i + 1 < tempos.length ? tempos[i + 1]![0] : Infinity;
      const span = (to - from) * secPerTick(i);
      if (playback < sec + span || to === Infinity)
        return from + (playback - sec) / secPerTick(i);
      sec += span;
    }
    return 0;
  };
  return {
    title: id,
    key: null,
    tempo: 60e6 / tempos[0]![1],
    meter: { beats: num, beatType: den as 4 | 8 },
    pickup: 0,
    bars: Math.ceil(
      Math.max(0, ...q.notes.map((n) => n[1])) / q.ticks_per_beat / num,
    ),
    parts: [
      {
        notes: q.notes.map(([midi, start, end]) => ({
          start: Math.round(start * k),
          length: Math.max(1, Math.round((end - start) * k)),
          midi,
          time: secAt(start) - q.offset_s,
        })),
      },
    ],
    chords: [],
    sections: [],
    tickAt: (t: number) => tickAtSec(t + q.offset_s) * k,
    timeOf: (tick: number) => secAt(tick / k) - q.offset_s,
  } as unknown as SongScore;
}

/**
 * The app's analysis and map with another grid's beats and bar lines in place of its own. What changes:
 * `analysis.beats` (the given beats, plus 4 at the last spacing so notes ringing past the end have room, as
 * tests/bench/roundtrip/pipeline.ts withTrueBeats does), `analysis.chroma/bass/energy` re-indexed to the new
 * beats (each takes the app's value at its nearest own beat; they feed chords and the last-bar test only),
 * `analysis.tempo` (from the median beat spacing), and `map.bars`: one per given downbeat that falls within
 * 70 ms of a given beat, `beat` = that beat's index, `time` = the beat's time, `chords` copied from the app's
 * own bar sounding at that time. Key, sections (by time) and everything else stay the app's.
 */
export function withGrid(
  analysis: ChordAnalysis,
  map: SongMap,
  grid: Grid,
): { analysis: ChordAnalysis; map: SongMap } {
  const beats = [...grid.beats];
  const step = beats.at(-1)! - beats.at(-2)!;
  for (let i = 0; i < 4; i++) beats.push(beats.at(-1)! + step);
  const nearest = (list: readonly number[], t: number) => {
    let best = 0;
    for (let i = 1; i < list.length; i++)
      if (Math.abs(list[i]! - t) < Math.abs(list[best]! - t)) best = i;
    return best;
  };
  const own = analysis.beats;
  const at = beats.map((t) => nearest(own, t));
  const gaps = grid.beats
    .slice(1)
    .map((t, i) => t - grid.beats[i]!)
    .sort((a, b) => a - b);
  const next: ChordAnalysis = {
    ...analysis,
    beats,
    tempo: 60 / gaps[Math.floor(gaps.length / 2)]!,
    chroma: at.map((i) => analysis.chroma[i]!),
    bass: at.map((i) => analysis.bass[i]!),
    energy: at.map((i) => analysis.energy[i]!),
  };
  const bars: SongMap["bars"] = [];
  for (const d of grid.downbeats) {
    const i = nearest(grid.beats, d);
    if (Math.abs(grid.beats[i]! - d) > 0.07 || bars.at(-1)?.beat === i)
      continue;
    let k = 0;
    while (k + 1 < map.bars.length && map.bars[k + 1]!.time <= d + 0.07) k++;
    bars.push({ ...map.bars[k]!, beat: i, time: grid.beats[i]! });
  }
  return { analysis: next, map: { ...map, bars } };
}

// ---------- metrics ----------
/** Beat F-measure at ±70 ms (mir_eval.beat.f_measure, but without its 5 s trim: the clips are 12-40 s). */
export function beatF(
  ref: readonly number[],
  est: readonly number[],
  tol = 0.07,
) {
  if (!ref.length || !est.length) return 0;
  let i = 0,
    j = 0,
    hit = 0;
  const r = [...ref].sort((a, b) => a - b),
    e = [...est].sort((a, b) => a - b);
  while (i < r.length && j < e.length) {
    if (Math.abs(r[i]! - e[j]!) <= tol) {
      hit++;
      i++;
      j++;
    } else if (e[j]! < r[i]!) j++;
    else i++;
  }
  const p = hit / e.length,
    rc = hit / r.length;
  return p + rc ? (2 * p * rc) / (p + rc) : 0;
}

/** Onset-only note matching at ±50 ms, same pitch (or pitch class), one to one: per pitch, a sorted sweep. */
function matchNotes(
  ref: readonly { midi: number; time: number; duration: number }[],
  est: readonly TranscribedNote[],
  key: (m: number) => number,
  tol = 0.05,
) {
  const pairs: [number, number][] = [];
  const by = new Map<number, { r: number[]; e: number[] }>();
  ref.forEach((n, i) => {
    const k = key(n.midi);
    if (!by.has(k)) by.set(k, { r: [], e: [] });
    by.get(k)!.r.push(i);
  });
  est.forEach((n, i) => {
    const k = key(n.midi);
    if (!by.has(k)) by.set(k, { r: [], e: [] });
    by.get(k)!.e.push(i);
  });
  for (const { r, e } of by.values()) {
    r.sort((a, b) => ref[a]!.time - ref[b]!.time);
    e.sort((a, b) => est[a]!.time - est[b]!.time);
    let i = 0,
      j = 0;
    while (i < r.length && j < e.length) {
      const d = est[e[j]!]!.time - ref[r[i]!]!.time;
      if (Math.abs(d) <= tol) {
        pairs.push([r[i]!, e[j]!]);
        i++;
        j++;
      } else if (d < 0) j++;
      else i++;
    }
  }
  return pairs;
}
const f1 = (hits: number, nr: number, ne: number) =>
  nr + ne ? (2 * hits) / (nr + ne) : 0;

interface NoteMetrics {
  f1: number;
  p: number;
  r: number;
  chroma: number;
  spurious: number;
  durRatio: number;
  est: number;
  ref: number;
}
export function noteMetrics(truth: Truth, est: TranscribedNote[]): NoteMetrics {
  const exact = matchNotes(truth.notes, est, (m) => m);
  const pc = matchNotes(truth.notes, est, (m) => ((m % 12) + 12) % 12);
  // Spurious: no truth note of the same pitch class sounding at its onset (from 50 ms before its start to its end).
  const spurious = est.filter(
    (n) =>
      !truth.notes.some(
        (t) =>
          (t.midi - n.midi) % 12 === 0 &&
          n.time >= t.time - 0.05 &&
          n.time <= t.time + t.duration,
      ),
  ).length;
  const ratios = exact
    .map(
      ([r, e]) => est[e]!.duration / Math.max(0.01, truth.notes[r]!.duration),
    )
    .sort((a, b) => a - b);
  return {
    f1: f1(exact.length, truth.notes.length, est.length),
    p: est.length ? exact.length / est.length : 0,
    r: exact.length / truth.notes.length,
    chroma: f1(pc.length, truth.notes.length, est.length),
    spurious: est.length ? spurious / est.length : 0,
    durRatio: ratios.length
      ? ratios.reduce((s, v) => s + v, 0) / ratios.length
      : 0,
    est: est.length,
    ref: truth.notes.length,
  };
}

export const swung = (style: string) => style === "Jazz";

export interface Feel {
  triplet: boolean;
  counted: [number, number]; // onsets counted at the best straight lean, at the best triplet lean
  straight: { err: number; lean: number };
  tri: { err: number; lean: number };
  ratio: number;
  unclear: boolean;
}
const feels = new WeakMap<Truth, Feel>();
/**
 * The clip's feel measured from its truth notes and beats. The player's lean against the click is the
 * median offset of the onsets on the beat; with it taken off, the onsets between beats sit nearer
 * 1/4, 1/2, 3/4 (straight) or 1/3, 2/3 (swung eighths, triplets). The lean is NOT applied to the truth ticks.
 */
export function feel(truth: Truth): Feel {
  const hit = feels.get(truth);
  if (hit) return hit;
  const b = truth.beats;
  const on = truth.notes.map((n) => {
    let i = 0;
    while (i + 2 < b.length && b[i + 1]! <= n.time) i++;
    return {
      x: (n.time - b[i]!) / (b[i + 1]! - b[i]!),
      ms: (b[i + 1]! - b[i]!) * 1000,
    };
  });
  // The lean is read from the onsets on the beat alone (within 12% of it), so neither feel can buy a
  // better fit with it; the feel from the onsets between beats: near 1/4, 1/2, 3/4 or near 1/3, 2/3.
  const onBeat = on
    .map((o) => (o.x - Math.round(o.x)) * o.ms)
    .filter((d, i) => Math.abs(d) < 0.12 * on[i]!.ms)
    .sort((x, y) => x - y);
  const lean = onBeat.length ? onBeat[Math.floor(onBeat.length / 2)]! : 0;
  const dist = (set: number[], x: number) =>
    Math.min(...set.map((p) => Math.abs(x - p)));
  let ds = 0,
    dt = 0,
    n = 0;
  for (const o of on) {
    const x = (((o.x - lean / o.ms) % 1) + 1) % 1;
    if (x < 0.15 || x > 0.85) continue;
    ds += dist([0.25, 0.5, 0.75], x) * o.ms;
    dt += dist([1 / 3, 2 / 3], x) * o.ms;
    n++;
  }
  const best = {
    s: { err: n ? ds / n : Infinity, lean, n },
    t: { err: n ? dt / n : Infinity, lean, n },
  };
  const ratio = best.t.err / best.s.err;
  const f: Feel = {
    // Straight clips measure 1.9 and up, swung and triplet ones 0.93 and down (20 Dec, the 24 run clips).
    triplet: ratio < 1.2 && best.s.n >= 5,
    counted: [best.s.n, best.t.n],
    straight: { err: best.s.err, lean: best.s.lean },
    tri: { err: best.t.err, lean: best.t.lean },
    ratio,
    unclear: ratio >= 1.0 && ratio <= 1.8,
  };
  feels.set(truth, f);
  return f;
}
/** Truth position in 12-tick quarters from the first true bar line: nearest sixteenth, or triplet eighth for Jazz. */
export function truthTick(
  truth: Truth,
  time: number,
  triplet: boolean,
): number {
  const b = truth.beats;
  let i = 0;
  while (i + 2 < b.length && b[i + 1]! <= time) i++;
  const frac = (time - b[i]!) / (b[i + 1]! - b[i]!);
  const unit = triplet ? 4 : 3;
  return (i - truth.barBeats[0]!) * 12 + Math.round((frac * 12) / unit) * unit;
}

const modN = (a: number, n: number) => ((a % n) + n) % n;
/**
 * The truth's ticks and the spellings a written note may have. In a triplet-feel clip a truth note at tick 8
 * of a beat in which no truth note sits at tick 4 is a swung eighth: written tick 6 (swing, straight eighths)
 * and written tick 8 (a triplet's last note) both count. A tick 8 in a beat that also has a tick 4 is a real
 * triplet: only 8. Straight clips: only the tick itself. Independent of what the written score is.
 */
export function spellings(truth: Truth) {
  const triplet = feel(truth).triplet;
  const raw = truth.notes.map((n) => truthTick(truth, n.time, triplet));
  const has4 = new Set(
    raw.filter((t) => modN(t, 12) === 4).map((t) => Math.floor(t / 12)),
  );
  /** Accepted written ticks for a truth tick, the tick itself first. */
  const accepts = (tick: number): number[] =>
    triplet && modN(tick, 12) === 8 && !has4.has(Math.floor(tick / 12))
      ? [tick, tick - 2]
      : [tick];
  return { triplet, raw, accepts };
}

/** Truth attacks: onsets within 45 ms of a group's first onset are one attack; its tick is the one most notes took. */
export function truthAttacks(truth: Truth, raw: number[]) {
  const order = truth.notes
    .map((_, i) => i)
    .sort((a, b) => truth.notes[a]!.time - truth.notes[b]!.time);
  const out: { tick: number; n: number }[] = [];
  for (let s = 0; s < order.length; ) {
    let e = s;
    while (
      e + 1 < order.length &&
      truth.notes[order[e + 1]!]!.time - truth.notes[order[s]!]!.time <= 0.045
    )
      e++;
    const votes = new Map<number, number>();
    for (let k = s; k <= e; k++)
      votes.set(raw[order[k]!]!, (votes.get(raw[order[k]!]!) ?? 0) + 1);
    const [tick] = [...votes.entries()].sort(
      (a, b) => b[1] - a[1] || a[0] - b[0],
    )[0]!;
    out.push({ tick, n: e - s + 1 });
    s = e + 1;
  }
  return out;
}

/** One page score at one whole-beat offset (written tick + offset x 12 = truth tick). */
export interface PageAt {
  offset: number;
  hit: number; // truth notes written at an accepted (bar, tick) with their pitch
  written: number; // written notes in the bars the truth covers
  six: number; // of the hits, swung eighths written at tick 6
  eight: number; // of the hits, swung eighths written at tick 8
  attackHit: number; // truth attacks with a written attack at an accepted tick (pitch ignored)
  attackWritten: number; // distinct written ticks in the bars the truth covers
}

export interface Page {
  exact: number; // share of truth notes written at the right (bar, tick, midi), best whole-beat offset
  hit: number; // the same, as a count
  written: number; // written notes in the bars the truth covers
  precision: number; // hit / written
  offset: number; // the whole-beat offset that aligned best
  truthN: number;
  attackN: number;
  /** Note score at the best offset (the one `exact` is). */
  best: PageAt;
  /** Attack score at the offset that is best for attacks. */
  attackBest: PageAt;
  /** Offset 0 only: written bar 1 beat 1 lies on the truth's first downbeat (see `fixedOffset`). */
  fixed: PageAt;
  /** The whole-beat offset that puts the written score's bars on the truth's: minus the written tick at the truth's first downbeat time, rounded to a beat. */
  fixedOffset: number;
  fixedTick: number; // that written tick, unrounded
  swingMarked: boolean;
  strum?: {
    recall: number;
    precision: number;
    sixteenth: number;
    written: number;
    truth: number;
  };
}
/**
 * Written notes against truth positions. Best shift: the system's bars aligned to the truth's by the best
 * whole-beat offset (-8 to 8). Fixed: the offset that makes the written first full bar line the truth's
 * first downbeat, from the score's own time map (`tickAt`), rounded to a whole beat.
 */
export function pageMetrics(
  truth: Truth,
  score: SongScore,
  style: string,
  comp: boolean,
): Page {
  const notes = score.parts.flatMap((p) => p.notes);
  const perBar = barTicks(score.meter);
  void style;
  const { triplet, raw, accepts } = spellings(truth);
  const ref = raw.map((t, i) => ({
    ticks: accepts(t),
    midi: truth.notes[i]!.midi,
  }));
  const att = truthAttacks(truth, raw).map((a) => accepts(a.tick));
  const pos = (g: number, per: number) =>
    `${Math.floor(g / per)}:${((g % per) + per) % per}`;
  const per = (t: number) => Math.floor(t / 48);
  const lo = Math.min(...raw.map(per));
  const hi = Math.max(...raw.map(per));
  const starts = new Set(notes.map((n) => n.start));
  const at = (o: number): PageAt => {
    const pool = new Map<string, number>();
    for (const n of notes) {
      const k = `${pos(n.start + o * 12, perBar)}:${n.midi}`;
      pool.set(k, (pool.get(k) ?? 0) + 1);
    }
    let hit = 0,
      six = 0,
      eight = 0;
    for (const r of ref) {
      for (const t of r.ticks) {
        const k = `${pos(t, 48)}:${r.midi}`;
        const c = pool.get(k) ?? 0;
        if (!c) continue;
        hit++;
        pool.set(k, c - 1);
        if (r.ticks.length > 1) t === r.ticks[0] ? eight++ : six++;
        break;
      }
    }
    const written = notes.filter((n) => {
      const bar = Math.floor((n.start + o * 12) / perBar);
      return bar >= lo && bar <= hi;
    }).length;
    const wt = new Set<string>();
    for (const s of starts) wt.add(pos(s + o * 12, perBar));
    let attackHit = 0;
    for (const ticks of att)
      for (const t of ticks) {
        const k = pos(t, 48);
        if (!wt.has(k)) continue;
        wt.delete(k);
        attackHit++;
        break;
      }
    let attackWritten = 0;
    for (const s of starts) {
      const bar = Math.floor((s + o * 12) / perBar);
      if (bar >= lo && bar <= hi) attackWritten++;
    }
    return { offset: o, hit, written, six, eight, attackHit, attackWritten };
  };
  const all: PageAt[] = [];
  for (let o = -8; o <= 8; o++) all.push(at(o));
  let best = all[0]!;
  let attackBest = all[0]!;
  for (const a of all) {
    if (a.hit > best.hit) best = a;
    if (a.attackHit > attackBest.attackHit) attackBest = a;
  }
  // The fixed origin: where the written ticks put the truth's first downbeat.
  const t0 = truth.beats[truth.barBeats[0]!]!;
  const fixedTick = score.tickAt ? score.tickAt(t0) : NaN;
  const fixedOffset = Number.isFinite(fixedTick)
    ? Math.max(-8, Math.min(8, -Math.round(fixedTick / 12)))
    : 0;
  const fixed = at(fixedOffset);
  const page: Page = {
    exact: best.hit / ref.length,
    hit: best.hit,
    written: best.written,
    precision: best.written ? best.hit / best.written : 0,
    offset: best.offset,
    truthN: ref.length,
    attackN: att.length,
    best,
    attackBest,
    fixed,
    fixedOffset,
    fixedTick,
    swingMarked: score.swing === true,
  };
  if (comp) {
    // Written attacks: each start tick once, at the earliest played time among its notes; a strum = ≥2 notes.
    const atk = new Map<number, { time: number; n: number }>();
    for (const n of notes) {
      const a = atk.get(n.start) ?? { time: Infinity, n: 0 };
      atk.set(n.start, {
        time: Math.min(a.time, n.time ?? Infinity),
        n: a.n + 1,
      });
    }
    const chords = [...atk.entries()].filter(([, a]) => a.n >= 2);
    const wt = chords
      .map(([, a]) => a.time)
      .filter(Number.isFinite)
      .sort((a, b) => a - b);
    const hits = matchNotes(
      truth.strums.map((t) => ({ midi: 0, time: t, duration: 0 })),
      wt.map((t) => ({ midi: 0, time: t, duration: 0, velocity: 1 })),
      () => 0,
      0.06,
    ).length;
    const ticks = new Set(chords.map(([s]) => s + best.offset * 12));
    const onSixteenth = truth.strums.filter((t) =>
      accepts(truthTick(truth, t, triplet)).some((k) => ticks.has(k)),
    ).length;
    page.strum = {
      recall: truth.strums.length ? hits / truth.strums.length : 0,
      precision: wt.length ? hits / wt.length : 0,
      sixteenth: truth.strums.length ? onSixteenth / truth.strums.length : 0,
      written: wt.length,
      truth: truth.strums.length,
    };
  }
  return page;
}

interface Rhythmic {
  tempoOk: boolean;
  halfDouble: boolean;
  tempo: number;
  meterOk: boolean;
  meter: string;
  barLines: number;
  phase: number;
  beatF: number;
}
/** The rhythm the score chose, in seconds, against the truth. */
function rhythmMetrics(truth: Truth, score: SongScore): Rhythmic {
  const perBar = barTicks(score.meter);
  const perBeat = (12 * 4) / score.meter.beatType;
  const lines: number[] = [];
  for (let k = 0; k <= score.bars; k++) lines.push(score.timeOf!(k * perBar));
  const beats: number[] = [];
  for (
    let k = -Math.ceil(score.pickup / perBeat);
    k * perBeat <= score.bars * perBar;
    k++
  )
    beats.push(score.timeOf!(k * perBeat));
  const inRange = lines.filter(
    (t) => t >= truth.beats[0]! - 0.07 && t <= truth.beats.at(-1)! + 0.07,
  );
  const near = inRange.filter((t) =>
    truth.downbeats.some((d) => Math.abs(d - t) <= 0.07),
  ).length;
  // Phase: each bar line's nearest true beat, counted from the bar line before it (0 = on the downbeat).
  const phases = new Map<number, number>();
  for (const t of inRange) {
    let i = 0;
    for (let k = 1; k < truth.beats.length; k++)
      if (Math.abs(truth.beats[k]! - t) < Math.abs(truth.beats[i]! - t)) i = k;
    let ph = (((i - truth.barBeats[0]!) % 4) + 4) % 4;
    if (ph === 3) ph = -1;
    phases.set(ph, (phases.get(ph) ?? 0) + 1);
  }
  const phase =
    [...phases.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? NaN;
  const ratio = score.tempo / truth.tempo;
  return {
    tempo: score.tempo,
    tempoOk: Math.abs(ratio - 1) <= 0.04,
    halfDouble: Math.abs(ratio - 0.5) <= 0.02 || Math.abs(ratio - 2) <= 0.08,
    meterOk:
      score.meter.beats === truth.meter.beats &&
      score.meter.beatType === truth.meter.beatType,
    meter: `${score.meter.beats}/${score.meter.beatType}`,
    barLines: inRange.length ? near / inRange.length : 0,
    phase,
    beatF: beatF(truth.beats, beats),
  };
}

// ---------- run ----------
const GRIDS = ["own", "beat-this", "truth"] as const;
type GridName = (typeof GRIDS)[number];
interface Row {
  id: string;
  mode: "comp" | "solo";
  style: string;
  pace: string;
  system: System;
  grid: GridName;
  variant: string;
  page: Page;
  rhythm: Rhythmic | null;
}
const rows: Row[] = [];
const noteRows: {
  id: string;
  mode: string;
  style: string;
  system: System;
  m: NoteMetrics;
  secs: number;
}[] = [];
const beatRows: {
  id: string;
  mode: string;
  style: string;
  source: string;
  beatF: number;
  downF: number;
  secs?: number;
}[] = [];
const strumCounts: { id: string; strums: number; singles: number }[] = [];
const examples: string[] = [];

export function write(
  notes: TranscribedNote[],
  h: Heard,
  grid: GridName,
  truth: Truth | null,
  bt: Grid | null,
  options: Parameters<typeof songScore>[3],
) {
  let analysis = h.analysis,
    map = h.map;
  if (grid !== "own" && analysis && map) {
    const g =
      grid === "truth"
        ? { beats: truth!.beats, downbeats: truth!.downbeats }
        : bt;
    if (!g) return null;
    ({ analysis, map } = withGrid(analysis, map, g));
    // KNOWN_GRID=1: the beats are also given as known (ScoreOptions.grid), not as a hint.
    if (process.env.KNOWN_GRID)
      return songScore(notes, analysis, map, {
        ...options,
        grid: { beats: g.beats, downbeats: g.downbeats },
      });
  }
  return songScore(notes, analysis, map, options);
}

/** First bars of a score as text: per bar, each start tick and its pitches. */
function sketch(score: SongScore, bars = 8): string {
  const per = barTicks(score.meter);
  const notes = score.parts.flatMap((p) => p.notes);
  const out: string[] = [
    `${score.meter.beats}/${score.meter.beatType}, ♩=${score.tempo}${score.swing ? ", swing" : ""}, pickup ${score.pickup} ticks, ${score.bars} bars`,
  ];
  for (let b = score.pickup ? -1 : 0; b < Math.min(bars, score.bars); b++) {
    const at = new Map<number, number[]>();
    for (const n of notes)
      if (Math.floor(n.start / per) === b)
        at.set(n.start - b * per, [
          ...(at.get(n.start - b * per) ?? []),
          n.midi,
        ]);
    out.push(
      `  bar ${b + 1}: ` +
        ([...at.entries()]
          .sort((x, y) => x[0] - y[0])
          .map(([t, m]) => `${t}:${m.sort((x, y) => x - y).join(".")}`)
          .join("  ") || "rest"),
    );
  }
  return out.join("\n");
}

async function main() {
  for (const clip of manifest.run) {
    const truth = readTruth(clip.id);
    const h = await hear(clip.id, audioPath(clip.id));
    h.notes.oracle = truth.notes.map((n) => ({
      midi: n.midi,
      time: n.time,
      duration: n.duration,
      velocity: 0.7,
    }));
    h.secs.oracle = 0;
    const bt = beatThis(clip.id);
    const bts = beatThis(clip.id, "small0");
    const comp = clip.mode === "comp";
    if (comp)
      strumCounts.push({
        id: clip.id,
        strums: truth.strums.length,
        singles: truth.singles.length,
      });
    beatRows.push({
      id: clip.id,
      mode: clip.mode,
      style: clip.style,
      source: "app analysis",
      beatF: beatF(truth.beats, h.analysis?.beats ?? []),
      downF: beatF(truth.downbeats, h.map?.bars.map((b) => b.time) ?? []),
    });
    if (bt)
      beatRows.push({
        id: clip.id,
        mode: clip.mode,
        style: clip.style,
        source: "Beat This! final0",
        beatF: beatF(truth.beats, bt.beats),
        downF: beatF(truth.downbeats, bt.downbeats),
        secs: bt.secs,
      });
    if (bts)
      beatRows.push({
        id: clip.id,
        mode: clip.mode,
        style: clip.style,
        source: "Beat This! small0",
        beatF: beatF(truth.beats, bts.beats),
        downF: beatF(truth.downbeats, bts.downbeats),
        secs: bts.secs,
      });
    for (const system of SYSTEMS) {
      const notes = h.notes[system];
      if (!notes) continue;
      noteRows.push({
        id: clip.id,
        mode: clip.mode,
        style: clip.style,
        system,
        m: noteMetrics(truth, notes),
        secs: h.secs[system]!,
      });
      const variants: [string, Parameters<typeof songScore>[3]][] = comp
        ? [
            ["chords+strums", compOptions(h, system, DEFAULT_STRUCK)],
            ["chords held", compOptions(h, system, DEFAULT_STRUCK, false)],
          ]
        : [
            [
              "line",
              {
                layout: "line",
                ...(system === "basic-pitch" && h.solo
                  ? { lines: { solo: h.solo, melody: [], bass: [] } }
                  : {}),
              },
            ],
          ];
      for (const grid of GRIDS)
        for (const [variant, options] of variants) {
          const score = write(notes, h, grid, truth, bt, options);
          if (!score) continue;
          const page = pageMetrics(truth, score, clip.style, comp);
          rows.push({
            id: clip.id,
            mode: clip.mode,
            style: clip.style,
            pace: clip.pace,
            system,
            grid,
            variant,
            page,
            rhythm: score.timeOf ? rhythmMetrics(truth, score) : null,
          });
          if (grid === "own" && variant !== "chords held")
            examples.push(
              `### ${clip.id} · ${LABEL[system]} · ${variant} · own beats\n\nTruth: ${truth.meter.beats}/4, ♩=${truth.tempo}; page ${(page.exact * 100).toFixed(0)}% exact at offset ${page.offset} beats\n\n\`\`\`\n${sketch(score, 4)}\n\`\`\``,
            );
        }
    }
    console.log(clip.id, "done");
  }

  // ---------- the guitar take (no truth) ----------
  const takeOut: string[] = [];
  if (existsSync(TAKE)) {
    const h = await hear("bryan-guitar-take", TAKE);
    const dir = join(CACHE, "take");
    mkdirSync(dir, { recursive: true });
    for (const system of SYSTEMS.slice(0, 3)) {
      const notes = h.notes[system];
      if (!notes) continue;
      const score = songScore(notes, h.analysis, h.map, {
        ...compOptions(h, system, DEFAULT_STRUCK),
        title: `Guitar take (${LABEL[system]})`,
      });
      writeFileSync(join(dir, `${system}.musicxml`), toMusicXML(score));
      takeOut.push(
        `#### ${LABEL[system]}: ${notes.length} notes → ${join(dir, `${system}.musicxml`)}\n\n\`\`\`\n${sketch(score)}\n\`\`\``,
      );
    }
  }

  // ---------- report ----------
  const pct = (v: number) => (Number.isFinite(v) ? (v * 100).toFixed(0) : "–");
  const mean = (xs: number[]) =>
    xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : NaN;
  const table = (head: string[], body: (string | number)[][]) =>
    [
      `| ${head.join(" | ")} |`,
      `|${head.map(() => " --- ").join("|")}|`,
      ...body.map((r) => `| ${r.join(" | ")} |`),
    ].join("\n");
  const groups = (mode?: string) =>
    [
      ["all", (r: { mode: string }) => !mode || r.mode === mode],
      ...["comp", "solo"].map(
        (m) => [m, (r: { mode: string }) => r.mode === m] as const,
      ),
    ] as const;

  const out: string[] = [];
  out.push(
    `# GuitarSet through the score writer\n\nGenerated ${new Date().toISOString().slice(0, 16)} by tests/bench/guitarset/bench.ts on ${manifest.run.length} clips (manifest.json; 12 comp, 12 solo). Truth: the GuitarSet JAMS (hexaphonic pickup notes, click-track beats). Higher is better except spurious.\n`,
  );

  // Notes
  const noteBody: (string | number)[][] = [];
  for (const system of SYSTEMS)
    for (const [g, f] of groups()) {
      const rs = noteRows.filter((r) => r.system === system && f(r));
      if (!rs.length) continue;
      noteBody.push([
        LABEL[system],
        g,
        rs.length,
        pct(mean(rs.map((r) => r.m.f1))),
        pct(mean(rs.map((r) => r.m.p))),
        pct(mean(rs.map((r) => r.m.r))),
        pct(mean(rs.map((r) => r.m.chroma))),
        pct(mean(rs.map((r) => r.m.spurious))),
        mean(rs.map((r) => r.m.durRatio)).toFixed(2),
        `${Math.round(mean(rs.map((r) => r.m.est)))}/${Math.round(mean(rs.map((r) => r.m.ref)))}`,
      ]);
    }
  out.push(
    "## Notes (onset ±50 ms, exact pitch, ends ignored; mean over clips)\n\n" +
      table(
        [
          "System",
          "Clips",
          "n",
          "F1 %",
          "P %",
          "R %",
          "Chroma F1 % (pitch class)",
          "Spurious %",
          "Dur ratio (matched)",
          "Notes est/ref per clip",
        ],
        noteBody,
      ),
  );
  const styleBody: (string | number)[][] = [];
  for (const style of Object.keys(STYLE_NAME))
    styleBody.push([
      STYLE_NAME[style]!,
      ...SYSTEMS.map((s) =>
        pct(
          mean(
            noteRows
              .filter((r) => r.system === s && r.style === style)
              .map((r) => r.m.f1),
          ),
        ),
      ),
    ]);
  out.push(
    "Note F1 % by style:\n\n" +
      table(["Style", ...SYSTEMS.map((s) => LABEL[s])], styleBody),
  );

  // Beats
  const beatBody: (string | number)[][] = [];
  for (const source of [
    "app analysis",
    "Beat This! final0",
    "Beat This! small0",
  ])
    for (const [g, f] of groups()) {
      const rs = beatRows.filter((r) => r.source === source && f(r));
      if (rs.length)
        beatBody.push([
          source,
          g,
          rs.length,
          pct(mean(rs.map((r) => r.beatF))),
          pct(mean(rs.map((r) => r.downF))),
        ]);
    }
  out.push(
    "## Beat sources (F at ±70 ms, no 5 s trim)\n\n" +
      table(["Source", "Clips", "n", "Beat F %", "Downbeat F %"], beatBody) +
      "\n\nApp downbeats = the song map's bar times (`songMap(analysis).bars`).",
  );

  // Rhythm chosen
  const rhythmBody: (string | number)[][] = [];
  for (const system of SYSTEMS)
    for (const grid of GRIDS)
      for (const [g, f] of groups()) {
        const rs = rows.filter(
          (r) =>
            r.system === system &&
            r.grid === grid &&
            r.variant !== "chords held" &&
            r.rhythm &&
            f(r),
        );
        if (!rs.length) continue;
        const rr = rs.map((r) => r.rhythm!);
        rhythmBody.push([
          LABEL[system],
          grid,
          g,
          rs.length,
          `${rr.filter((r) => r.tempoOk).length}`,
          `${rr.filter((r) => r.halfDouble).length}`,
          `${rr.filter((r) => r.meterOk).length}`,
          pct(mean(rr.map((r) => r.barLines))),
          `${rr.filter((r) => r.phase === 0).length}`,
          pct(mean(rr.map((r) => r.beatF))),
        ]);
      }
  out.push(
    "## The rhythm the score writer chose (comp: chords+strums; solo: line)\n\n" +
      table(
        [
          "System",
          "Beat hints",
          "Clips",
          "n",
          "Tempo ±4%",
          "Half/double",
          "Meter right",
          "Bar lines on a true downbeat %",
          "Bar phase 0 (clips)",
          "Written beats F %",
        ],
        rhythmBody,
      ) +
      "\n\n`own` = the app's analysis and map as Song Studio passes them; `beat-this` and `truth` = `withGrid` (see bench.ts): the app's analysis with `beats` replaced and `map.bars` rebuilt from that source's downbeats. In `line` layout `songScore` passes only `hints.beats` (no bars), as in the app.",
  );

  // Page
  const pageBody: (string | number)[][] = [];
  for (const system of SYSTEMS)
    for (const [g, f] of groups())
      for (const variant of ["chords+strums", "chords held", "line"]) {
        const cell = (grid: GridName) =>
          rows.filter(
            (r) =>
              r.system === system &&
              r.grid === grid &&
              r.variant === variant &&
              f(r),
          );
        const own = cell("own");
        if (!own.length) continue;
        pageBody.push([
          LABEL[system],
          g,
          variant,
          own.length,
          ...GRIDS.map((grid) =>
            pct(mean(cell(grid).map((r) => r.page.exact))),
          ),
          own.map((r) => r.page.offset).join(" "),
        ]);
      }
  out.push(
    "## Page: truth notes written with the right pitch in the right bar and tick\n\n" +
      table(
        [
          "System",
          "Clips",
          "Layout",
          "n",
          "Own beats %",
          "Beat This! %",
          "Truth beats %",
          "Best offsets (beats), own",
        ],
        pageBody,
      ) +
      "\n\nTruth notes are placed on the truth beat grid at the nearest sixteenth (Jazz: nearest triplet eighth, its late eighth counted as the straight eighth when the score is marked swing). The written score's ticks are shifted by the whole-beat offset (−8…8) that matches most notes, then (bar, tick in bar, MIDI) must agree exactly, each written note used once.",
  );

  // Strums
  const strumBody: (string | number)[][] = [];
  for (const system of SYSTEMS)
    for (const grid of GRIDS)
      for (const variant of ["chords+strums", "chords held"]) {
        const rs = rows.filter(
          (r) =>
            r.system === system &&
            r.grid === grid &&
            r.variant === variant &&
            r.page.strum,
        );
        if (!rs.length) continue;
        const s = rs.map((r) => r.page.strum!);
        strumBody.push([
          LABEL[system],
          grid,
          variant,
          pct(mean(s.map((x) => x.recall))),
          pct(mean(s.map((x) => x.precision))),
          pct(mean(s.map((x) => x.sixteenth))),
          `${Math.round(mean(s.map((x) => x.written)))}/${Math.round(mean(s.map((x) => x.truth)))}`,
        ]);
      }
  out.push(
    `## Strums (comp clips)\n\nTruth strum = ≥2 note onsets within 50 ms; ${strumCounts.reduce((s, c) => s + c.strums, 0)} strums and ${strumCounts.reduce((s, c) => s + c.singles, 0)} single attacks over the 12 comp clips (${strumCounts.map((c) => `${c.id.split("_")[1]}: ${c.strums}/${c.singles}`).join(", ")}). Written strum = a start tick with ≥2 notes, at its earliest played time.\n\n` +
      table(
        [
          "System",
          "Beat hints",
          "Layout",
          "Recall ±60 ms %",
          "Precision %",
          "On the right sixteenth %",
          "Written/true per clip",
        ],
        strumBody,
      ),
  );

  // Runtime
  const rtBody = SYSTEMS.filter((s) => s !== "oracle").map((s) => {
    const rs = noteRows.filter((r) => r.system === s);
    const audio = manifest.run.reduce((t, c) => t + readTruth(c.id).seconds, 0);
    return [
      LABEL[s],
      rs.length,
      mean(rs.map((r) => r.secs)).toFixed(1),
      (rs.reduce((t, r) => t + r.secs, 0) / audio).toFixed(2),
    ];
  });
  out.push(
    "## Runtime on this Mac\n\n" +
      table(["System", "Clips", "Mean s per clip", "s per audio s"], rtBody) +
      "\n\nA: TensorFlow.js CPU backend in Node (a browser uses WebGL). B: CPU. C, D: Apple MPS. The Mac was shared with other sessions' test runs (load average 12-23), so these are upper bounds. Weights: A 1 MB (apps/web/public/models/basic-pitch); B 99 MB (guitar-gaps.pth); C 88 MB pitched (kobimusic/dettato 58 + evidence 19 + grouper 11; drums 19 more, unused); D 538 MB; Beat This! final0 77 MB, small0 8 MB.",
  );

  // Per clip
  const perClip: (string | number)[][] = [];
  for (const clip of manifest.run)
    for (const system of SYSTEMS) {
      const nr = noteRows.find((r) => r.id === clip.id && r.system === system);
      if (!nr) continue;
      const main = clip.mode === "comp" ? "chords+strums" : "line";
      const g = (grid: GridName) =>
        rows.find(
          (r) =>
            r.id === clip.id &&
            r.system === system &&
            r.grid === grid &&
            r.variant === main,
        );
      const own = g("own");
      perClip.push([
        clip.id,
        system,
        pct(nr.m.f1),
        pct(nr.m.chroma),
        pct(nr.m.spurious),
        own?.rhythm ? `${own.rhythm.tempo} ${own.rhythm.meter}` : "–",
        own?.rhythm ? pct(own.rhythm.barLines) : "–",
        pct(own?.page.exact ?? NaN),
        pct(g("beat-this")?.page.exact ?? NaN),
        pct(g("truth")?.page.exact ?? NaN),
        own?.page.strum
          ? `${pct(own.page.strum.recall)}/${pct(own.page.strum.sixteenth)}`
          : "",
      ]);
    }
  out.push(
    "## Per clip\n\n" +
      table(
        [
          "Clip",
          "System",
          "Note F1",
          "Chroma F1",
          "Spurious",
          "Tempo, meter (own)",
          "Bar lines on downbeat",
          "Page own",
          "Page Beat This!",
          "Page truth",
          "Strum recall/sixteenth (own)",
        ],
        perClip,
      ) +
      `\n\nTrue tempi: ${manifest.run.map((c) => `${c.id.split("_")[1]}`).join(", ")}.`,
  );

  if (takeOut.length)
    out.push(
      "## Bryan's guitar take (no truth): chords layout, strums on, app beats\n\nFirst 8 bars, each `tick:pitches` (12 ticks a quarter).\n\n" +
        takeOut.join("\n\n"),
    );
  writeFileSync(join(CACHE, "examples.md"), examples.join("\n\n"));
  writeFileSync(
    join(CACHE, "rows.json"),
    JSON.stringify({ rows, noteRows, beatRows, strumCounts }),
  );
  // The hand-written findings after the marker survive a rerun.
  const MARK = "<!-- findings: written by hand, kept on rerun -->";
  const prior = existsSync(join(HERE, "report.md"))
    ? readFileSync(join(HERE, "report.md"), "utf8")
    : "";
  const report =
    out.join("\n\n") +
    "\n" +
    (prior.includes(MARK) ? `\n${MARK}${prior.split(MARK)[1]}` : "");
  console.log(report);
  writeFileSync(join(HERE, "report.md"), report);
}

// Importing this file (errors.ts) gives the helpers; only running it runs the bench.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await main();
