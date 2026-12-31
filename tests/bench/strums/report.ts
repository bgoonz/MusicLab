/**
 * Strum bench: how well the written score finds where a guitar or piano is strummed again.
 *
 *   scripts/heavy.sh pnpm exec tsx tests/bench/strums/report.ts [--only=<clip id>] [--fresh]   (model runs: heavy)
 *   npx tsx tests/bench/strums/report.ts [--struck=none,0.5:0.3,0.6:0.4,0.7:0.4]       (from the cached model output)
 *   npx tsx tests/bench/strums/report.ts --assemble                                    (cells -> report.md)
 *   npx tsx tests/bench/strums/report.ts --wav                                         (the 14 clips as WAVs, for MuScriptor)
 *   npx tsx tests/bench/strums/report.ts --struck=muscriptor                           (MuScriptor small's notes as struck)
 *
 * The cell `muscriptor` (private measurement, tests/bench/guitarset/muscriptor.md): `lines.struck` is the notes
 * MuScriptor small wrote for the clip, read from ~/.cache/practice-lab-strum-bench/muscriptor-small/<id>.json
 * (run_models.py muscriptor-small on the WAVs `--wav` writes, through scripts/heavy.sh); `notes` stay the app's decode.
 *
 * A run is one "cell": a setting of `lines.struck`, the sure attacks Song Studio will send beside `notes` (the
 * app's own recall-first decode, always the same here). `none` = no struck notes (an old host); `onset:frame` =
 * the cached Basic Pitch output decoded again with those thresholds (shortest 5). Each cell writes its numbers
 * to ~/.cache/practice-lab-strum-bench/cells/struck-<setting>.json; `--assemble` reads every cell and writes
 * report.md. Default setting 0.6:0.4 (the one the app will send).
 *
 * Question (19 Dec 2026, `songScore(..., { layout: "chords", strums: true })`): strings ring through a
 * re-strum, so Basic Pitch may hear held notes with no new onset, `joinNotes` may join the pieces, and the
 * strums are missed; or chopped pieces make false strums. This bench measures it end to end:
 *
 * 1. render.ts makes 14 clips (12 guitar, 2 piano, 6 to 8 bars each) from the app's own samples with KNOWN
 *    attack times, strings ringing through the next strum, strum spread 10-40 ms, +-10 ms humanising, seeded;
 * 2. Basic Pitch runs over each as the app's worker does (`hearClip`, `decodePoly` with no extras, `toNotes`),
 *    and the app's chord analysis + `songMap` as lab.media.analyze / lab.theory.songMap give them. Model output
 *    and analysis are cached in .cache/strums/ keyed by the audio, so a rerun takes seconds (`--fresh` redoes);
 * 3. `songScore(notes, analysis, map, { layout: "chords", strums: true })` is read back: a written attack is a
 *    start tick at which notes start across both staves (2 or more pitches: a chord attack, 1: a single note).
 *    Played time is the notes' `time` (held chords have none: the written tick's `timeOf`). A truth strum is
 *    found when a chord attack's played time is within +-60 ms of the middle of the strings' starts. Truth
 *    attacks come in three kinds: strum (3+ strings), single (a bass note, a picked string) and muted (a dead
 *    stroke, ignored: neither credit nor penalty);
 * 4. Written ticks are checked against the true beat position (nearest sixteenth, swung eighths straight) up
 *    to the one offset the whole clip shares, which is reported as the bar phase;
 * 5. Ablations, all by calling exported SDK functions: (a) `reduceChords` on the raw model notes, with no
 *    `joinNotes`; (b) the held-chord score (`strums: false`); (c) an oracle: how many truth strums have 2 or
 *    more of their pitches starting within +-50 ms in the raw / the joined notes; (d) a spectral-flux onset
 *    detector on the audio itself, alone and kept only where 3 or more pitches sound in the joined notes.
 *
 * "Given" rows run the same with the true meter and tempo handed in; the others, like the app, are given
 * nothing. Writes tests/bench/strums/report.md. Makes no sound.
 */
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { ChordAnalysis, TranscribedNote } from "@practice-lab/protocol";
import { analyseChords } from "../../../apps/web/src/sandbox/chord-chart/chord-features";
import {
  decodePoly,
  NOTES,
  type Posterior,
} from "../../../apps/web/src/sandbox/transcription/note-lines";
import { toNotes } from "../../../apps/web/src/sandbox/transcription/transcribe";
import { songMap, type SongMap } from "../../../packages/sdk/src/song/form";
import { joinNotes } from "../../../packages/sdk/src/song/rhythm/lines";
import { reduceChords } from "../../../packages/sdk/src/song/rhythm/reduce";
import { findRhythm, type Rhythm } from "../../../packages/sdk/src/song/rhythm/rhythm";
import { songScore } from "../../../packages/sdk/src/song/score";
import {
  barTicks,
  TICKS,
  type ScoreNote,
} from "../../../packages/sdk/src/song/types";
import { hearClip } from "../chords/recording-path";
import { CLIPS, RATE, renderClip, type Clip, type TruthAttack } from "./render";

const HERE = fileURLToPath(new URL("./", import.meta.url));
const CACHE = join(homedir(), ".cache", "practice-lab-strum-bench") + "/";
const CELLS = join(CACHE, "cells") + "/";
const STRUCK = (
  process.argv.find((a) => a.startsWith("--struck="))?.slice(9) ?? "0.6:0.4"
).split(",");
const decodeOf = (v: string) => {
  if (v === "none" || v === "muscriptor") return null;
  const [onset, frame] = v.split(":").map(Number);
  if (!Number.isFinite(onset) || !Number.isFinite(frame))
    throw new Error(`--struck: "${v}" is not none or onset:frame`);
  return { onset: onset!, frame: frame!, shortest: 5 };
};
const assembling = process.argv.includes("--assemble");
const only = process.argv.find((a) => a.startsWith("--only="))?.slice(7);
const fresh = process.argv.includes("--fresh");
const WINDOW = 0.06;

// ---------- the model, cached ----------

interface Heard {
  raw: TranscribedNote[];
  analysis: ChordAnalysis | null;
  map: SongMap | null;
  modelRan: boolean;
  posterior: Posterior;
}

async function listen(clip: Clip): Promise<Heard> {
  mkdirSync(CACHE, { recursive: true });
  const hash = createHash("sha1")
    .update(
      new Uint8Array(
        clip.audio.buffer,
        clip.audio.byteOffset,
        clip.audio.byteLength,
      ),
    )
    .digest("hex")
    .slice(0, 10);
  const base = join(CACHE, `${clip.spec.id}-${hash}`);
  let posterior: Posterior;
  let analysis: ChordAnalysis | null;
  const ran =
    fresh || !existsSync(`${base}.bin`) || !existsSync(`${base}.json`);
  if (ran) {
    posterior = await hearClip(clip.audio, RATE);
    try {
      analysis = await analyseChords(clip.audio, RATE);
    } catch {
      analysis = null;
    }
    const head = Buffer.alloc(8);
    head.writeUInt32LE(posterior.length, 0);
    writeFileSync(
      `${base}.bin`,
      Buffer.concat([
        head,
        Buffer.from(
          posterior.frames.buffer,
          posterior.frames.byteOffset,
          posterior.frames.byteLength,
        ),
        Buffer.from(
          posterior.onsets.buffer,
          posterior.onsets.byteOffset,
          posterior.onsets.byteLength,
        ),
      ]),
    );
    writeFileSync(`${base}.json`, JSON.stringify(analysis));
  } else {
    const bytes = readFileSync(`${base}.bin`);
    const length = bytes.readUInt32LE(0);
    const body = new Float32Array(
      bytes.buffer.slice(
        bytes.byteOffset + 8,
        bytes.byteOffset + 8 + length * NOTES * 8,
      ),
    );
    posterior = {
      length,
      frames: body.slice(0, length * NOTES),
      onsets: body.slice(length * NOTES),
    };
    analysis = JSON.parse(
      readFileSync(`${base}.json`, "utf8"),
    ) as ChordAnalysis | null;
  }
  if (analysis && analysis.beats.length < 2) analysis = null;
  let map: SongMap | null = null;
  if (analysis) {
    try {
      map = songMap(analysis);
      if (!map.bars.length) map = null;
    } catch {
      map = null;
    }
  }
  // As transcribe-worker.ts: decodePoly of the model's frames and onsets, then the app's toNotes.
  return {
    raw: toNotes(decodePoly(posterior), 0),
    analysis,
    map,
    modelRan: ran,
    posterior,
  };
}

// ---------- written attacks ----------

interface Attack {
  start: number;
  /** Distinct pitches starting. */
  n: number;
  /** Played time (seconds). */
  t: number;
  /** No note carries a played time: a held chord, written once. */
  held: boolean;
  pitches: number[];
}

function attacksOf(
  notes: readonly ScoreNote[],
  timeOf: (tick: number) => number,
): Attack[] {
  const by = new Map<number, ScoreNote[]>();
  for (const n of notes) by.set(n.start, [...(by.get(n.start) ?? []), n]);
  return [...by]
    .sort((a, b) => a[0] - b[0])
    .map(([start, group]) => {
      const times = group.flatMap((n) =>
        n.time === undefined ? [] : [n.time],
      );
      const pitches = [...new Set(group.map((n) => n.midi))].sort(
        (a, b) => a - b,
      );
      return {
        start,
        n: pitches.length,
        t: times.length ? Math.min(...times) : timeOf(start),
        held: !times.length,
        pitches,
      };
    });
}

/** One-to-one nearest matching within a window: pairs of [truth index, detection index]. */
function match(
  truth: readonly number[],
  found: readonly number[],
  window: number,
): [number, number][] {
  const pairs: [number, number, number][] = [];
  truth.forEach((t, i) =>
    found.forEach((f, j) => {
      if (Math.abs(f - t) <= window) pairs.push([i, j, Math.abs(f - t)]);
    }),
  );
  pairs.sort((a, b) => a[2] - b[2]);
  const usedT = new Set<number>();
  const usedF = new Set<number>();
  const out: [number, number][] = [];
  for (const [i, j] of pairs) {
    if (usedT.has(i) || usedF.has(j)) continue;
    usedT.add(i);
    usedF.add(j);
    out.push([i, j]);
  }
  return out;
}

interface Tally {
  truth: number;
  detected: number;
  tp: number;
  /** Detections on a muted stroke: ignored. */
  ignored: number;
  /** Detections on a lone bass note or picked string: they count as false strums. */
  onSingle: number;
  /** Matched strum offsets from truth, seconds. */
  errors: number[];
  /** Written tick minus true tick, for each matched strum. */
  tickDiffs: number[];
  missed: TruthAttack[];
  falseAlarms: Attack[];
}

/** Detections (2 or more pitches) against the truth strums, singles and muted strokes. */
function score(truth: readonly TruthAttack[], det: readonly Attack[]): Tally {
  const chords = det.filter((d) => d.n >= 2);
  const pairs = match(
    truth.map((t) => t.time),
    chords.map((d) => d.t),
    WINDOW,
  );
  const tally: Tally = {
    truth: truth.filter((t) => t.kind === "strum").length,
    detected: 0,
    tp: 0,
    ignored: 0,
    onSingle: 0,
    errors: [],
    tickDiffs: [],
    missed: [],
    falseAlarms: [],
  };
  const matchedDet = new Set<number>();
  const matchedTruth = new Set<number>();
  for (const [i, j] of pairs) {
    const t = truth[i]!;
    matchedDet.add(j);
    matchedTruth.add(i);
    if (t.kind === "strum") {
      tally.tp++;
      tally.errors.push(chords[j]!.t - t.time);
      tally.tickDiffs.push(chords[j]!.start - Math.round(t.beat * TICKS));
    } else if (t.kind === "muted") tally.ignored++;
    else {
      tally.onSingle++;
      tally.falseAlarms.push(chords[j]!);
    }
  }
  chords.forEach((d, j) => {
    if (!matchedDet.has(j)) tally.falseAlarms.push(d);
  });
  tally.detected = chords.length - tally.ignored;
  truth.forEach((t, i) => {
    if (t.kind === "strum" && !matchedTruth.has(i)) tally.missed.push(t);
  });
  return tally;
}

const ratio = (a: number, b: number) => (b ? a / b : 0);
const f1 = (p: number, r: number) => (p + r ? (2 * p * r) / (p + r) : 0);

// ---------- audio onsets ----------

function fft(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j]!, re[i]!];
      [im[i], im[j]] = [im[j]!, im[i]!];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k;
        const b = a + len / 2;
        const xr = re[b]! * cr - im[b]! * ci;
        const xi = re[b]! * ci + im[b]! * cr;
        re[b] = re[a]! - xr;
        im[b] = im[a]! - xi;
        re[a]! += xr;
        im[a]! += xi;
        const nr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = nr;
      }
    }
  }
}

const median = (xs: readonly number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)]!;
};

/**
 * Spectral flux over 4 log bands (70-300, 300-1000, 1000-3000, 3000-9000 Hz), 10 ms hop, 46 ms frames;
 * each band's flux (rise of the log magnitude) is divided by its mean over the clip and summed; a peak is
 * a local maximum (+-30 ms) above the median of +-0.5 s plus `k` times the median absolute deviation, and
 * at least 60 ms from a bigger one. Times are frame centres.
 */
function audioOnsets(audio: Float32Array, k = 3): number[] {
  const N = 1024;
  const hop = 220;
  const frames = Math.floor((audio.length - N) / hop) + 1;
  const edges = [70, 300, 1000, 3000, 9000].map((f) =>
    Math.round((f * N) / RATE),
  );
  const hann = Float64Array.from(
    { length: N },
    (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N),
  );
  const flux = [0, 1, 2, 3].map(() => new Float64Array(frames));
  let previous = new Float64Array(N / 2);
  const re = new Float64Array(N);
  const im = new Float64Array(N);
  for (let t = 0; t < frames; t++) {
    for (let i = 0; i < N; i++) {
      re[i] = audio[t * hop + i]! * hann[i]!;
      im[i] = 0;
    }
    fft(re, im);
    const current = new Float64Array(N / 2);
    for (let b = 0; b < N / 2; b++)
      current[b] = Math.log1p(10 * Math.hypot(re[b]!, im[b]!));
    if (t)
      for (let band = 0; band < 4; band++)
        for (let b = edges[band]!; b < edges[band + 1]!; b++)
          flux[band]![t]! += Math.max(0, current[b]! - previous[b]!);
    previous = current;
  }
  const novelty = new Float64Array(frames);
  for (const f of flux) {
    const mean = f.reduce((a, c) => a + c, 0) / frames + 1e-9;
    for (let t = 0; t < frames; t++) novelty[t]! += f[t]! / mean;
  }
  const floor =
    0.1 * [...novelty].sort((a, b) => a - b)[Math.floor(0.95 * frames)]!;
  const half = 50;
  const peaks: { t: number; v: number }[] = [];
  for (let t = 3; t < frames - 3; t++) {
    const v = novelty[t]!;
    let top = true;
    for (let d = -3; d <= 3; d++) if (novelty[t + d]! > v) top = false;
    if (!top) continue;
    const around = Array.from(
      novelty.slice(Math.max(0, t - half), Math.min(frames, t + half + 1)),
    );
    const m = median(around);
    const mad = median(around.map((x) => Math.abs(x - m)));
    if (v > Math.max(floor, m + k * 1.4826 * mad)) peaks.push({ t, v });
  }
  const kept: { t: number; v: number }[] = [];
  for (const p of peaks.sort((a, b) => b.v - a.v))
    if (kept.every((q) => Math.abs(q.t - p.t) * 0.01 >= 0.06)) kept.push(p);
  return kept.map((p) => (p.t * hop + N / 2) / RATE).sort((a, b) => a - b);
}

// ---------- by stroke kind ----------

type StrokeKind = "down" | "up" | "single" | "muted";
const KINDS: StrokeKind[] = ["down", "up", "single", "muted"];
/** down: a whole downstroke; up: an upstroke or a strum of some of the strings; single: one or two strings. */
function strokeKind(t: TruthAttack): StrokeKind {
  if (t.kind === "muted") return "muted";
  if (t.kind === "single") return "single";
  return t.dir === "D" && t.whole ? "down" : "up";
}
const familyOf = (id: string) =>
  id.startsWith("p")
    ? "piano"
    : ["g05", "g08", "g09"].some((p) => id.startsWith(p))
      ? "guitar picked/bass-chuck"
      : "guitar strummed";

interface TruthCell {
  kind: StrokeKind;
  /** Written tick the stroke belongs on, and its position in its bar. */
  bar: number;
  tick: number;
  midis: number[];
  found: boolean;
  /** Written pitches at the match. */
  written?: number[];
}
interface WrittenCell {
  bar: number;
  tick: number;
  t: number;
  pitches: number[];
  /** strike: matches a strum or lone note; muted: matches a muted stroke; false: matches nothing. */
  match: "strike" | "muted" | "false";
  /** The stroke kind it matched. */
  of?: StrokeKind;
}
interface ClipCell {
  id: string;
  family: string;
  beats: number;
  offset: number;
  truth: TruthCell[];
  written: WrittenCell[];
  /** Per kind: pitch overlap and tick placement of the found strikes. */
  kinds: Record<
    StrokeKind,
    {
      truth: number;
      found: number;
      pitchTruth: number;
      pitchHit: number;
      pitchWritten: number;
      tickOf: number;
      tickRight: number;
    }
  >;
  /** Per written size (1, 2, 3 for 3 or more pitches). */
  sizes: Record<
    "1" | "2" | "3",
    { written: number; strike: number; muted: number; false: number }
  >;
}

function byKind(clip: Clip, det: readonly Attack[]): ClipCell {
  const truth = clip.attacks;
  const pairs = match(
    truth.map((t) => t.time),
    det.map((d) => d.t),
    WINDOW,
  );
  const truthOf = new Map(pairs.map(([i, j]) => [j, i]));
  const detOf = new Map(pairs.map(([i, j]) => [i, j]));
  // The offset the whole clip shares (bar phase), from the matched strums, else from every match.
  const diff = (i: number, j: number) =>
    det[j]!.start - Math.round(truth[i]!.beat * TICKS);
  const strums = pairs.filter(([i]) => truth[i]!.kind === "strum");
  const offset = modal(
    (strums.length
      ? strums
      : pairs.filter(([i]) => truth[i]!.kind !== "muted")
    ).map(([i, j]) => diff(i, j)),
  );
  const perBar = clip.spec.beats * TICKS;
  const empty = () => ({
    truth: 0,
    found: 0,
    pitchTruth: 0,
    pitchHit: 0,
    pitchWritten: 0,
    tickOf: 0,
    tickRight: 0,
  });
  const kinds = { down: empty(), up: empty(), single: empty(), muted: empty() };
  const cell: TruthCell[] = truth.map((t, i) => {
    const k = strokeKind(t);
    const j = detOf.get(i);
    kinds[k].truth++;
    const tick = Math.round(t.beat * TICKS);
    const out: TruthCell = {
      kind: k,
      bar: t.bar,
      tick: tick - t.bar * perBar,
      midis: t.midis,
      found: j !== undefined,
    };
    if (j !== undefined) {
      kinds[k].found++;
      out.written = det[j]!.pitches;
      if (k !== "muted") {
        const hit = t.midis.filter((m) => det[j]!.pitches.includes(m)).length;
        kinds[k].pitchTruth += t.midis.length;
        kinds[k].pitchHit += hit;
        kinds[k].pitchWritten += det[j]!.pitches.length;
        kinds[k].tickOf++;
        if (diff(i, j) === offset) kinds[k].tickRight++;
      }
    }
    return out;
  });
  const sizes = {
    "1": { written: 0, strike: 0, muted: 0, false: 0 },
    "2": { written: 0, strike: 0, muted: 0, false: 0 },
    "3": { written: 0, strike: 0, muted: 0, false: 0 },
  };
  const written: WrittenCell[] = det.map((d, j) => {
    const i = truthOf.get(j);
    const match: WrittenCell["match"] =
      i === undefined
        ? "false"
        : truth[i]!.kind === "muted"
          ? "muted"
          : "strike";
    const size = sizes[String(Math.min(3, d.n)) as "1" | "2" | "3"];
    size.written++;
    size[match]++;
    const tick = d.start - offset;
    const bar = Math.floor(tick / perBar);
    return {
      bar,
      tick: tick - bar * perBar,
      t: d.t,
      pitches: d.pitches,
      match,
      of: i === undefined ? undefined : strokeKind(truth[i]!),
    };
  });
  return {
    id: clip.spec.id,
    family: familyOf(clip.spec.id),
    beats: clip.spec.beats,
    offset,
    truth: cell,
    written,
    kinds,
    sizes,
  };
}

// ---------- the run ----------

interface Row {
  clip: Clip;
  heard: Heard;
  tempo: number;
  meter: string;
  perBar: number;
  main: Tally;
  given: Tally;
  givenTempoOk: boolean;
  /** Chords written held (no strum heard) and struck, in the main run. */
  held: number;
  struck: number;
  singles: { truth: number; detected: number; tp: number };
  ticks: { right: number; of: number; offset: number };
  tempoOk: "ok" | "x2" | "x1/2" | "wrong";
  meterOk: boolean;
  phaseOk: boolean;
  noStrums: Tally;
  withHeld: Tally;
  raw: Tally;
  oracle: { raw: number; joined: number };
  audio: {
    all: PR;
    chord: PR;
    found: number;
    offset: number;
    extra: number;
    echoes: number;
  };
  joinedCount: number;
  cell: ClipCell;
}
interface PR {
  tp: number;
  found: number;
  truth: number;
  truthAll: number;
  onStrum: number;
}

function modal(xs: readonly number[]) {
  const counts = new Map<number, number>();
  for (const x of xs) counts.set(x, (counts.get(x) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
}

async function run(clip: Clip, setting: string): Promise<Row> {
  const heard = await listen(clip);
  const { raw, analysis, map } = heard;
  const { spec } = clip;
  const meter = { beats: spec.beats, beatType: 4 as const };
  // The sure attacks the app will send as lines.struck: the same output decoded again, or none.
  const decode = decodeOf(setting);
  const struck =
    setting === "muscriptor"
      ? toNotes(
          (
            JSON.parse(
              readFileSync(
                join(CACHE, "muscriptor-small", `${spec.id}.json`),
                "utf8",
              ),
            ) as { notes: TranscribedNote[] }
          ).notes,
          0,
        )
      : decode
        ? toNotes(decodePoly(heard.posterior, decode), 0)
        : null;
  const base = {
    title: spec.id,
    layout: "chords" as const,
    ...(struck ? { lines: { solo: [], melody: [], bass: [], struck } } : {}),
  };
  // What the writer reads: the struck notes when it has them.
  const src = struck ?? raw;
  const strummed = songScore(raw, analysis, map, { ...base, strums: true });
  const given = songScore(raw, analysis, map, {
    ...base,
    strums: true,
    meter,
    tempo: spec.bpm,
  });
  const held = songScore(raw, analysis, map, {
    title: spec.id,
    layout: "chords",
    strums: false,
  });
  const notesOf = (s: ReturnType<typeof songScore>) =>
    s.parts.flatMap((p) => p.notes as ScoreNote[]);
  const timeOf = (s: ReturnType<typeof songScore>) =>
    (s as unknown as { timeOf: (tick: number) => number }).timeOf;
  const attacks = clip.attacks;
  const atk = attacksOf(notesOf(strummed), timeOf(strummed));
  // A strum is detected only when it has a played time: a held chord is the fallback, counted on its own.
  const struckOnly = (list: Attack[]) => list.filter((a) => !a.held);
  const main = score(attacks, struckOnly(atk));
  const withHeld = score(attacks, atk);
  const givenTally = score(
    attacks,
    struckOnly(attacksOf(notesOf(given), timeOf(given))),
  );
  const noStrums = score(attacks, attacksOf(notesOf(held), timeOf(held)));
  // The chords written held, and struck: a start with a played time is a strum.
  const chordAttacks = atk.filter((a) => a.n >= 3);
  const heldCount = chordAttacks.filter((a) => a.held).length;
  // Singles: the lone notes written.
  const truthSingles = attacks.filter((a) => a.kind === "single");
  const singleDet = atk.filter((a) => a.n === 1);
  const singlePairs = match(
    truthSingles.map((t) => t.time),
    singleDet.map((d) => d.t),
    WINDOW,
  );
  // Written ticks against the true grid, up to the offset the clip shares.
  const offset = modal(main.tickDiffs);
  const right = main.tickDiffs.filter((d) => d === offset).length;
  const perBar = barTicks(strummed.meter);
  const tempoRatio = strummed.tempo / spec.bpm;
  const tempoOk =
    Math.abs(tempoRatio - 1) < 0.04
      ? "ok"
      : Math.abs(tempoRatio - 2) < 0.08
        ? "x2"
        : Math.abs(tempoRatio - 0.5) < 0.04
          ? "x1/2"
          : "wrong";
  const meterOk =
    strummed.meter.beats === spec.beats && strummed.meter.beatType === 4;
  // (a) No joinNotes: the rhythm as songScore finds it (from the joined notes), reduceChords on the raw ones.
  const joined = joinNotes(src);
  const changes =
    map?.bars.flatMap((b, i) =>
      i && b.chords[0]?.text !== map.bars[i - 1]!.chords.at(-1)?.text
        ? [b.time]
        : [],
    ) ?? [];
  const rhythm: Rhythm | null = findRhythm(
    [...joined].sort((a, b) => a.time - b.time),
    {
      beats: analysis?.beats ?? [],
      bars: map?.bars.map((b) => b.beat) ?? [],
      changes,
    },
  );
  const rawTally = rhythm
    ? score(
        attacks,
        struckOnly(
          attacksOf(
            reduceChords(src, rhythm, {
              strums: true,
              ...(struck ? { sure: true } : {}),
            }),
            (tick) => rhythm.timeOf(tick),
          ),
        ),
      )
    : score(attacks, []);
  // (c) Oracle: truth strums with 2 or more of their pitches starting within 50 ms.
  const evidence = (notes: readonly TranscribedNote[]) =>
    attacks.filter(
      (t) =>
        t.kind === "strum" &&
        new Set(
          notes
            .filter(
              (n) =>
                t.midis.includes(n.midi) && Math.abs(n.time - t.time) <= 0.05,
            )
            .map((n) => n.midi),
        ).size >= 2,
    ).length;
  // (d) The audio itself.
  const peaks = audioOnsets(clip.audio);
  const sounding = (t: number) =>
    new Set(
      joined
        .filter((n) => n.time <= t + 0.08 && n.time + n.duration >= t)
        .map((n) => n.midi),
    ).size >= 3;
  const pr = (list: number[]): PR => {
    const pairs = match(
      attacks.map((a) => a.time),
      list,
      WINDOW,
    );
    const hit = pairs.filter(([i]) => attacks[i]!.kind === "strum");
    return {
      tp: hit.length,
      found: list.length,
      truth: attacks.filter((a) => a.kind === "strum").length,
      truthAll: pairs.length,
      onStrum: hit.length,
    };
  };
  const all = pr(peaks);
  const inChord = pr(peaks.filter(sounding));
  const matchedPeaks = match(
    attacks.map((a) => a.time),
    peaks,
    WINDOW,
  );
  const offsets = matchedPeaks.map(([i, j]) => peaks[j]! - attacks[i]!.time);
  // Peaks that match nothing: how long after the last truth attack are they?
  const used = new Set(matchedPeaks.map(([, j]) => j));
  const extra = peaks.filter((_, j) => !used.has(j));
  const echoes = extra.filter((p) => {
    const before = Math.max(
      ...attacks.map((a) => a.time).filter((t) => t <= p),
    );
    return p - before >= WINDOW && p - before <= 0.25;
  }).length;
  return {
    clip,
    heard,
    tempo: strummed.tempo,
    meter: `${strummed.meter.beats}/${strummed.meter.beatType}`,
    perBar,
    main,
    given: givenTally,
    givenTempoOk: true,
    held: heldCount,
    struck: chordAttacks.length - heldCount,
    singles: {
      truth: truthSingles.length,
      detected: singleDet.length,
      tp: singlePairs.length,
    },
    ticks: {
      right,
      of: main.tickDiffs.length,
      offset: ((offset % perBar) + perBar) % perBar,
    },
    tempoOk,
    meterOk,
    phaseOk: meterOk && ((offset % perBar) + perBar) % perBar === 0,
    noStrums,
    withHeld,
    raw: rawTally,
    oracle: { raw: evidence(src), joined: evidence(joined) },
    audio: {
      all,
      chord: inChord,
      found: peaks.length,
      offset: median(offsets),
      extra: extra.length,
      echoes,
    },
    joinedCount: joined.length,
    cell: byKind(clip, struckOnly(atk)),
  };
}

// ---------- the report ----------

const pct = (v: number) => (100 * v).toFixed(0);
const sum = <T>(rows: T[], f: (r: T) => number) =>
  rows.reduce((a, r) => a + f(r), 0);

function prf(tp: number, det: number, truth: number) {
  const p = ratio(tp, det);
  const r = ratio(tp, truth);
  return { p, r, f: f1(p, r) };
}

async function main(setting: string) {
  const rows: Row[] = [];
  for (const spec of CLIPS) {
    if (only && spec.id !== only) continue;
    const started = Date.now();
    const row = await run(renderClip(spec), setting);
    rows.push(row);
    console.log(
      `${spec.id.padEnd(30)} ${row.heard.modelRan ? "model " : "cached"} strums ${row.main.tp}/${row.main.truth} det ${row.main.detected} ${((Date.now() - started) / 1000).toFixed(1)}s`,
    );
  }
  const out: string[] = [];
  const line = (s = "") => out.push(s);
  line(
    `Generated by tests/bench/strums/report.ts. ${rows.length} clips (rendered from the app's samples, strings ringing), ` +
      'Basic Pitch as the app\'s worker runs it, `songScore(..., { layout: "chords", strums: true })`. ' +
      "A strum is found when a written chord attack's played time is within +-60 ms of the truth (middle of the strings' starts). " +
      "App-like run: no meter or tempo given, the app's chord analysis and song map given.",
  );
  line();
  line("### Per clip (app-like run)");
  line();
  line(
    "| clip | tempo found/true | meter | phase | truth strums | detected | TP | recall % | precision % | F1 % | ticks right % | held / struck | singles TP/true (det) | given: F1 % |",
  );
  line("|---|---|---|---|---|---|---|---|---|---|---|---|---|---|");
  for (const r of rows) {
    const m = prf(r.main.tp, r.main.detected, r.main.truth);
    const g = prf(r.given.tp, r.given.detected, r.given.truth);
    line(
      `| ${r.clip.spec.id} | ${r.tempo}/${r.clip.spec.bpm}${r.tempoOk === "ok" ? "" : ` (${r.tempoOk})`} | ${r.meter}${r.meterOk ? "" : " WRONG"} | ${r.phaseOk ? "ok" : `off ${(r.ticks.offset / TICKS).toFixed(2)} beats`} | ${r.main.truth} | ${r.main.detected} | ${r.main.tp} | ${pct(m.r)} | ${pct(m.p)} | ${pct(m.f)} | ${r.ticks.of ? pct(r.ticks.right / r.ticks.of) : "-"} | ${r.held} / ${r.struck} | ${r.singles.tp}/${r.singles.truth} (${r.singles.detected}) | ${pct(g.f)} |`,
    );
  }
  const total = (pick: (r: Row) => Tally) => {
    const tp = sum(rows, (r) => pick(r).tp);
    const det = sum(rows, (r) => pick(r).detected);
    const truth = sum(rows, (r) => pick(r).truth);
    return { tp, det, truth, ...prf(tp, det, truth) };
  };
  const ov = total((r) => r.main);
  const giv = total((r) => r.given);
  const tickRight = sum(rows, (r) => r.ticks.right);
  const tickOf = sum(rows, (r) => r.ticks.of);
  const errors = rows.flatMap((r) => r.main.errors).map((e) => e * 1000);
  line();
  line("### Overall");
  line();
  line(
    "| run | truth strums | detected | TP | recall % | precision % | F1 % |",
  );
  line("|---|---|---|---|---|---|---|");
  const fmt = (name: string, t: ReturnType<typeof total>) =>
    line(
      `| ${name} | ${t.truth} | ${t.det} | ${t.tp} | ${pct(t.r)} | ${pct(t.p)} | ${pct(t.f)} |`,
    );
  fmt("strums:true, app-like (meter and tempo found)", ov);
  fmt("strums:true, meter and tempo given", giv);
  line();
  line(
    `Matched strums written at the right sixteenth (up to the clip's shared offset): ${tickOf ? pct(tickRight / tickOf) : "-"} % (${tickRight}/${tickOf}). ` +
      `Played-time error of matched strums: median ${median(errors).toFixed(0)} ms, 90th percentile |error| ${[...errors.map(Math.abs)].sort((a, b) => a - b)[Math.floor(0.9 * errors.length)]?.toFixed(0) ?? "-"} ms.`,
  );
  line(
    `Chords written held (no strum heard) vs struck, all clips: ${sum(rows, (r) => r.held)} held / ${sum(rows, (r) => r.struck)} struck. ` +
      `Meter right in ${rows.filter((r) => r.meterOk).length}/${rows.length} clips, tempo right in ${rows.filter((r) => r.tempoOk === "ok").length}/${rows.length}` +
      ` (${rows.filter((r) => r.tempoOk === "x2" || r.tempoOk === "x1/2").length} at double or half), bar phase right in ${rows.filter((r) => r.phaseOk).length}/${rows.length}.`,
  );
  const guitar = rows.filter(
    (r) => r.clip.spec.id.startsWith("g") && r.main.truth,
  );
  const piano = rows.filter((r) => r.clip.spec.id.startsWith("p"));
  const sub = (list: Row[]) => {
    const tp = sum(list, (r) => r.main.tp);
    return prf(
      tp,
      sum(list, (r) => r.main.detected),
      sum(list, (r) => r.main.truth),
    );
  };
  line(
    `Guitar clips with strums: recall ${pct(sub(guitar).r)} %, precision ${pct(sub(guitar).p)} %, F1 ${pct(sub(guitar).f)} %. Piano clips: recall ${pct(sub(piano).r)} %, precision ${pct(sub(piano).p)} %, F1 ${pct(sub(piano).f)} %.`,
  );
  line(
    `Counting a held chord that lands on a strum as found too, recall is ${pct(
      ratio(
        sum(rows, (r) => r.withHeld.tp),
        ov.truth,
      ),
    )} % (precision ${pct(
      ratio(
        sum(rows, (r) => r.withHeld.tp),
        sum(rows, (r) => r.withHeld.detected),
      ),
    )} %).`,
  );
  line();
  line("### Ablations");
  line();
  line(
    "| variant | truth strums | detected | TP | recall % | precision % | F1 % |",
  );
  line("|---|---|---|---|---|---|---|");
  fmt("strums:true, joinNotes (the app), struck chords only", ov);
  fmt(
    "(a) reduceChords on raw notes, no joinNotes",
    total((r) => r.raw),
  );
  fmt(
    "(b) strums:false (held chords): attacks written",
    total((r) => r.noStrums),
  );
  const truthStrums = sum(rows, (r) => r.main.truth);
  const oracleRaw = sum(rows, (r) => r.oracle.raw);
  const oracleJoined = sum(rows, (r) => r.oracle.joined);
  line();
  line(
    `(c) Oracle, truth strums with 2 or more of their pitches starting within +-50 ms: raw model notes ${oracleRaw}/${truthStrums} (${pct(oracleRaw / truthStrums)} %), after joinNotes ${oracleJoined}/${truthStrums} (${pct(oracleJoined / truthStrums)} %). ` +
      `Notes: ${sum(rows, (r) => r.heard.raw.length)} raw, ${sum(rows, (r) => r.joinedCount)} joined.`,
  );
  const aTp = sum(rows, (r) => r.audio.all.tp);
  const aFound = sum(rows, (r) => r.audio.all.found);
  const aAll = sum(rows, (r) => r.audio.all.truthAll);
  const cTp = sum(rows, (r) => r.audio.chord.tp);
  const cFound = sum(rows, (r) => r.audio.chord.found);
  const allTruth = sum(rows, (r) => r.clip.attacks.length);
  line();
  line(
    "(d) Spectral-flux onset detector on the audio (peaks within 60 ms of any truth attack count as real; recall is of truth strums):",
  );
  line();
  line(
    "| variant | peaks | on truth strum | on any truth attack | recall of strums % | precision (any attack) % | precision (strum) % |",
  );
  line("|---|---|---|---|---|---|---|");
  line(
    `| audio peaks | ${aFound} | ${aTp} | ${aAll} | ${pct(aTp / truthStrums)} | ${pct(aAll / aFound)} | ${pct(aTp / aFound)} |`,
  );
  const cAll = sum(rows, (r) => r.audio.chord.truthAll);
  line(
    `| audio peaks where 3+ pitches sound in the joined notes | ${cFound} | ${cTp} | ${cAll} | ${pct(cTp / truthStrums)} | ${pct(cAll / cFound)} | ${pct(cTp / cFound)} |`,
  );
  line();
  line(
    `Peaks matching no truth attack: ${sum(rows, (r) => r.audio.extra)}, of which ${sum(rows, (r) => r.audio.echoes)} fall 60-250 ms after one (a ring, a damped stroke) and ${sum(rows, (r) => r.audio.extra - r.audio.echoes)} elsewhere.`,
  );
  line();
  line(
    `${allTruth} truth attacks in all (strums, lone notes, muted strokes). Median peak time minus truth time: ${(median(rows.map((r) => r.audio.offset)) * 1000).toFixed(0)} ms.`,
  );
  line();
  line(
    "Per clip: oracle evidence (raw / joined, of truth strums), audio peaks recall of strums / precision of any attack, held-mode attacks, no-join variant:",
  );
  line();
  line(
    "| clip | oracle raw | oracle joined | audio recall % | audio precision % | (a) no-join F1 % | (b) held-mode recall % |",
  );
  line("|---|---|---|---|---|---|---|");
  for (const r of rows) {
    const a = prf(r.raw.tp, r.raw.detected, r.raw.truth);
    line(
      `| ${r.clip.spec.id} | ${r.oracle.raw}/${r.main.truth} | ${r.oracle.joined}/${r.main.truth} | ${pct(ratio(r.audio.all.tp, r.audio.all.truth))} | ${pct(ratio(r.audio.all.truthAll, r.audio.all.found))} | ${pct(a.f)} | ${pct(ratio(r.noStrums.tp, r.noStrums.truth))} |`,
    );
  }
  mkdirSync(CELLS, { recursive: true });
  const name = `struck-${setting.replace(":", "_")}`;
  writeFileSync(
    join(CELLS, `${name}.json`),
    JSON.stringify({
      setting,
      clips: rows.map((r) => r.cell),
      legacy: out,
    }),
  );
  console.log(
    `Cell ${name}: ${rows.length} clips, strums ${ov.tp}/${ov.truth}, detected ${ov.det}`,
  );
}

// ---------- the report: every cell side by side ----------

interface CellFile {
  setting: string;
  clips: ClipCell[];
  legacy: string[];
}

/** Columns, in order: the setting of lines.struck. */
const COLUMNS = ["none", "0.5:0.3", "0.6:0.4", "0.7:0.4", "muscriptor"];
const label = (v: string) =>
  v === "none"
    ? "no struck"
    : v === "muscriptor"
      ? "MuScriptor notes as struck"
      : `struck ${v.replace(":", "/")}`;
const KIND_NAME: Record<StrokeKind, string> = {
  down: "whole downstroke",
  up: "upstroke / some strings",
  single: "single picked note (1-2 strings)",
  muted: "muted stroke",
};

function sumKinds(clips: ClipCell[], kind: StrokeKind) {
  const t = {
    truth: 0,
    found: 0,
    pitchTruth: 0,
    pitchHit: 0,
    pitchWritten: 0,
    tickOf: 0,
    tickRight: 0,
  };
  for (const c of clips)
    for (const key of Object.keys(t) as (keyof typeof t)[])
      t[key] += c.kinds[kind][key];
  return t;
}
function sumSizes(clips: ClipCell[], sizes: ("1" | "2" | "3")[]) {
  const t = { written: 0, strike: 0, muted: 0, false: 0 };
  for (const c of clips)
    for (const z of sizes)
      for (const key of Object.keys(t) as (keyof typeof t)[])
        t[key] += c.sizes[z][key];
  return t;
}
/** Precision of a written class: written attacks on a strike over those not on a muted stroke. */
const precisionOf = (t: { strike: number; muted: number; written: number }) =>
  ratio(t.strike, t.written - t.muted);

function barText(
  c: ClipCell,
  bar: number,
  at: number,
  mark: (t: TruthCell) => boolean,
) {
  const near = (tick: number) => Math.abs(tick - at) <= 12;
  const letter = { down: "D", up: "U", single: "s", muted: "x" } as const;
  const truth = c.truth
    .filter((t) => t.bar === bar && near(t.tick))
    .sort((a, b) => a.tick - b.tick)
    .map(
      (t) =>
        `${t.tick}:${letter[t.kind]}[${t.midis.join(" ")}]${mark(t) ? "!" : ""}`,
    )
    .join("  ");
  const written = c.written
    .filter((w) => w.bar === bar && near(w.tick))
    .sort((a, b) => a.tick - b.tick)
    .map(
      (w) =>
        `${w.tick}:${w.pitches.join(" ")}${w.match === "false" ? "?" : w.match === "muted" ? "x" : ""}`,
    )
    .join("  ");
  return `${c.id} bar ${bar + 1} tick ${at}: truth ${truth || "-"} | written ${written || "-"}`;
}

async function assemble() {
  const cells = new Map<string, CellFile>();
  for (const f of readdirSync(CELLS))
    if (f.endsWith(".json"))
      cells.set(
        f.slice(0, -5),
        JSON.parse(readFileSync(join(CELLS, f), "utf8")) as CellFile,
      );
  const key = (v: string) => `struck-${v.replace(":", "_")}`;
  const present = COLUMNS.filter((c) => cells.has(key(c)));
  const clipsOf = (c: string) => cells.get(key(c))!.clips;
  const families = ["guitar strummed", "guitar picked/bass-chuck", "piano"];
  const out: string[] = [];
  const line = (x = "") => out.push(x);
  const previous = (() => {
    try {
      const text = readFileSync(join(HERE, "report.md"), "utf8");
      return text.match(/<!-- summary -->[\s\S]*<!-- \/summary -->/)?.[0];
    } catch {
      return undefined;
    }
  })();
  line("# Strum bench");
  line();
  line(previous ?? "<!-- summary -->\n(no summary yet)\n<!-- /summary -->");
  line();
  line(
    `Generated by tests/bench/strums/report.ts (\`--assemble\`) from ${present.length} cells. 14 clips rendered from the app's samples with known attack times ` +
      "(12 guitar, 2 piano; strings ringing through the next stroke), Basic Pitch run once and cached, `notes` the app's own decode, " +
      '`songScore(..., { layout: "chords", strums: true, lines: { struck } })` read back. A cell is a setting of `struck`, the sure attacks a host sends ' +
      "(`none`: an old host sends none; `0.6/0.4`: the cached output decoded again at onset 0.6, frame 0.4, shortest 5). A written attack is a start tick at which notes start across both staves, with a played time " +
      "(a chord written held has none and is left out). A truth stroke is found when a written attack's played time is within +-60 ms of the middle of the strings' starts, " +
      "one-to-one, nearest first. No meter or tempo given: the app's chord analysis and song map are. Stroke kinds: whole downstroke (every string of the shape), upstroke / some strings " +
      "(an upstroke, or a downstroke of the top 3-4 strings), single picked note (1 or 2 strings), muted stroke (a dead stroke: a written attack on it is ignored, neither credit nor penalty).",
  );
  line();
  line("## 1. No struck notes against the sure attacks, all strikes");
  line();
  line(
    "Strikes = whole downstrokes + upstrokes + single notes (muted ones apart). Precision = written attacks on a strike / written attacks not on a muted stroke. " +
      "Pitches: share of the struck pitches that were written at a found strike, and share of the written pitches that were struck. Ticks: found strikes written at the right sixteenth up to the clip's shared offset.",
  );
  line();
  line(
    "| cell | strikes | found | recall % | written | false | precision % | F1 % | struck pitches written % | written pitches struck % | ticks right % | muted: truth / written on |",
  );
  line("|---|---|---|---|---|---|---|---|---|---|---|---|");
  for (const c of present) {
    const clips = clipsOf(c);
    const ks = (["down", "up", "single"] as StrokeKind[]).map((k) =>
      sumKinds(clips, k),
    );
    const truth = ks.reduce((a, k) => a + k.truth, 0);
    const found = ks.reduce((a, k) => a + k.found, 0);
    const sz = sumSizes(clips, ["1", "2", "3"]);
    const p = precisionOf(sz);
    const r = ratio(found, truth);
    const m = sumKinds(clips, "muted");
    line(
      `| ${label(c)} | ${truth} | ${found} | ${pct(r)} | ${sz.written - sz.muted} | ${sz.false} | ${pct(p)} | ${pct(f1(p, r))} | ${pct(
        ratio(
          ks.reduce((a, k) => a + k.pitchHit, 0),
          ks.reduce((a, k) => a + k.pitchTruth, 0),
        ),
      )} | ${pct(
        ratio(
          ks.reduce((a, k) => a + k.pitchHit, 0),
          ks.reduce((a, k) => a + k.pitchWritten, 0),
        ),
      )} | ${pct(
        ratio(
          ks.reduce((a, k) => a + k.tickRight, 0),
          ks.reduce((a, k) => a + k.tickOf, 0),
        ),
      )} | ${m.truth} / ${sz.muted} |`,
    );
  }
  line();
  line("## 2. By stroke kind");
  line();
  line(
    "Recall is of that kind. Precision cannot be split by kind (a false attack matches nothing), so it is that of the written attacks of the same size: " +
      "3 or more pitches for the two strum kinds, 1 or 2 pitches for single notes. F1 pairs the two.",
  );
  for (const k of ["down", "up", "single"] as StrokeKind[]) {
    line();
    line(`### ${KIND_NAME[k]}`);
    line();
    line(
      "| cell | truth | found | recall % | precision of its written size % | F1 % | struck pitches written % | written pitches struck % | ticks right % |",
    );
    line("|---|---|---|---|---|---|---|---|---|");
    for (const c of present) {
      const clips = clipsOf(c);
      const t = sumKinds(clips, k);
      const p = precisionOf(
        sumSizes(clips, k === "single" ? ["1", "2"] : ["3"]),
      );
      const r = ratio(t.found, t.truth);
      line(
        `| ${label(c)} | ${t.truth} | ${t.found} | ${pct(r)} | ${pct(p)} | ${pct(f1(p, r))} | ${pct(ratio(t.pitchHit, t.pitchTruth))} | ${pct(ratio(t.pitchHit, t.pitchWritten))} | ${pct(ratio(t.tickRight, t.tickOf))} |`,
      );
    }
  }
  line();
  line("### muted stroke");
  line();
  line("| cell | truth | written on a muted stroke | % |");
  line("|---|---|---|---|");
  for (const c of present) {
    const t = sumKinds(clipsOf(c), "muted");
    line(
      `| ${label(c)} | ${t.truth} | ${t.found} | ${pct(ratio(t.found, t.truth))} |`,
    );
  }
  line();
  line("### Written attacks by size");
  line();
  line(
    "| cell | size | written | on a strike | on a muted stroke | false | precision % |",
  );
  line("|---|---|---|---|---|---|---|");
  for (const c of present)
    for (const [z, name] of [
      ["1", "1 pitch"],
      ["2", "2 pitches"],
      ["3", "3 or more"],
    ] as const) {
      const t = sumSizes(clipsOf(c), [z]);
      line(
        `| ${label(c)} | ${name} | ${t.written} | ${t.strike} | ${t.muted} | ${t.false} | ${pct(precisionOf(t))} |`,
      );
    }
  line();
  line("## 3. By clip family");
  line();
  line(
    "Found / truth by stroke kind, then false attacks and precision, per family.",
  );
  for (const fam of families) {
    line();
    line(
      `### ${fam} (${clipsOf(present[0]!)
        .filter((c) => c.family === fam)
        .map((c) => c.id.split("-")[0])
        .join(" ")})`,
    );
    line();
    line(
      "| cell | whole down | upstroke / some | single | muted (on) | false attacks | precision % | strikes recall % | F1 % |",
    );
    line("|---|---|---|---|---|---|---|---|---|");
    for (const c of present) {
      const clips = clipsOf(c).filter((x) => x.family === fam);
      const k = (kind: StrokeKind) => sumKinds(clips, kind);
      const cnt = (kind: StrokeKind) => `${k(kind).found}/${k(kind).truth}`;
      const sz = sumSizes(clips, ["1", "2", "3"]);
      const found = k("down").found + k("up").found + k("single").found;
      const truth = k("down").truth + k("up").truth + k("single").truth;
      const p = precisionOf(sz);
      const r = ratio(found, truth);
      line(
        `| ${label(c)} | ${cnt("down")} | ${cnt("up")} | ${cnt("single")} | ${cnt("muted")} | ${sz.false} | ${pct(p)} | ${pct(r)} | ${pct(f1(p, r))} |`,
      );
    }
  }
  // ---- losses and additions, now writer: strict against app decode ----
  const appCell = "none";
  const strictCell = "0.6:0.4";
  if (cells.has(key(appCell)) && cells.has(key(strictCell))) {
    const app = clipsOf(appCell);
    const strict = clipsOf(strictCell);
    const lost = (kind: StrokeKind) =>
      app.flatMap((c, ci) =>
        c.truth.flatMap((t, i) =>
          t.kind === kind && t.found && !strict[ci]!.truth[i]!.found
            ? [{ c, ci, t, i }]
            : [],
        ),
      );
    const gained = (kind: StrokeKind) =>
      app.flatMap((c, ci) =>
        c.truth.flatMap((t, i) =>
          t.kind === kind && !t.found && strict[ci]!.truth[i]!.found
            ? [{ c, ci, t, i }]
            : [],
        ),
      );
    line();
    line(
      "## 4. What the sure attacks (struck 0.6/0.4) lose and what no struck notes add",
    );
    line();
    line(
      "| stroke kind | truth | found with no struck | found with struck | lost with struck (found with none, not with struck) | found only with struck |",
    );
    line("|---|---|---|---|---|---|");
    for (const k of KINDS) {
      const a = sumKinds(app, k);
      const s = sumKinds(strict, k);
      line(
        `| ${KIND_NAME[k]} | ${a.truth} | ${a.found} | ${s.found} | ${lost(k).length} | ${gained(k).length} |`,
      );
    }
    // Written attacks at times the other decode does not write.
    const near = (list: WrittenCell[], w: WrittenCell) =>
      list.some((o) => Math.abs(o.t - w.t) <= WINDOW);
    const extra = app.flatMap((c, ci) =>
      c.written
        .filter((w) => w.match === "false" && !near(strict[ci]!.written, w))
        .map((w) => ({ c, w })),
    );
    const falseApp = sumSizes(app, ["1", "2", "3"]).false;
    const falseStrict = sumSizes(strict, ["1", "2", "3"]).false;
    line();
    line(
      `False attacks: ${falseApp} with no struck, ${falseStrict} with struck 0.6/0.4. ${extra.length} of the no-struck false attacks are at times where struck writes nothing within 60 ms ` +
        `(by size: ${["1", "2", "3"].map((z) => `${z === "3" ? "3+" : z} pitch${z === "1" ? "" : "es"}: ${extra.filter((e) => Math.min(3, e.w.pitches.length) === Number(z)).length}`).join(", ")}).`,
    );
    line();
    line(
      "Examples, one beat either side of the stroke (bar-level), `tick:pitches` with 12 ticks to a quarter note and ticks counted from the bar line. Truth: `D` whole downstroke, `U` upstroke / some strings, `s` single note, `x` muted stroke, `!` = not found in this cell. " +
        "Written: `?` = on no stroke, `x` = on a muted stroke. Written ticks are moved by the clip's shared offset, so a right tick equals the truth tick.",
    );
    const pick = <T extends { c: ClipCell }>(list: T[], n = 3) => {
      const seen = new Set<string>();
      const out2: T[] = [];
      for (const x of list)
        if (!seen.has(x.c.id) && out2.length < n)
          (seen.add(x.c.id), out2.push(x));
      return out2;
    };
    line();
    line("### Strokes the struck notes lose (no struck found them)");
    for (const k of ["down", "up", "single", "muted"] as StrokeKind[]) {
      const list = pick(lost(k), 4);
      if (!list.length) continue;
      line();
      line(`**${KIND_NAME[k]}** (${lost(k).length} lost)`);
      for (const { c, ci, t, i } of list) {
        line(
          `- struck: ${barText(strict[ci]!, t.bar, t.tick, (x) => x === strict[ci]!.truth[i])}`,
        );
        line(`  - no struck: ${barText(c, t.bar, t.tick, (x) => x === t)}`);
      }
    }
    line();
    line("### False attacks no struck adds (struck writes nothing there)");
    for (const z of [3, 2, 1]) {
      const list = pick(
        extra.filter((e) => Math.min(3, e.w.pitches.length) === z),
        4,
      );
      if (!list.length) continue;
      line();
      line(
        `**${z === 3 ? "3 or more pitches" : `${z} pitch${z === 1 ? "" : "es"}`}**`,
      );
      for (const { c, w } of list) {
        const ci = app.indexOf(c);
        line(`- no struck: ${barText(c, w.bar, w.tick, (t) => !t.found)}`);
        line(
          `  - struck: ${barText(strict[ci]!, w.bar, w.tick, (t) => !t.found)}`,
        );
      }
    }
    for (const [cell, title] of [
      [appCell, "no struck"],
      [strictCell, "struck 0.6/0.4"],
    ] as const) {
      line();
      line(`### Typical failures that remain, ${title}`);
      const clips = clipsOf(cell);
      const missed = (k: StrokeKind) =>
        clips.flatMap((c) =>
          c.truth.flatMap((t) => (t.kind === k && !t.found ? [{ c, t }] : [])),
        );
      const all = (k: StrokeKind) => missed(k);
      for (const k of ["down", "up", "single"] as StrokeKind[]) {
        const list = pick(all(k), 3);
        if (!list.length) continue;
        line();
        line(`**${KIND_NAME[k]} not found** (${all(k).length})`);
        for (const { c, t } of list)
          line(`- ${barText(c, t.bar, t.tick, (x) => x === t)}`);
      }
      for (const [name, cond] of [
        ["false, 3 or more pitches", (w: WrittenCell) => w.pitches.length >= 3],
        ["false, 1 or 2 pitches", (w: WrittenCell) => w.pitches.length < 3],
      ] as const) {
        const list = clips.flatMap((c) =>
          c.written
            .filter((w) => w.match === "false" && cond(w))
            .map((w) => ({ c, w })),
        );
        line();
        line(`**${name}** (${list.length})`);
        for (const { c, w } of pick(list, 3))
          line(`- ${barText(c, w.bar, w.tick, (t) => !t.found)}`);
      }
    }
  }
  // ---- reproduction of the old numbers, and the old detail ----
  const old = cells.get(key("none"));
  const now = cells.get(key("0.6:0.4"));
  line();
  line("## 5. The old report's numbers");
  line();
  line(
    "The first report scored only written attacks of 2 or more pitches as strums (singles apart): 480 truth strums, 562 detected, 437 found, recall 91 %, precision 78 %, F1 84 %, with the app decode and the writer before struck notes existed. " +
      "The cell `no struck` is the writer with no struck notes (an old host): it should reproduce those numbers, and the first row below is that scoring for it. The per-clip detail (section 6) is for struck 0.6/0.4.",
  );
  const overall = (f?: CellFile) =>
    f?.legacy.find((l) => l.startsWith("| strums:true, app-like"));
  line();
  line(
    "| cell | old-style overall row (truth strums, detected, TP, recall %, precision %, F1 %) |",
  );
  line("|---|---|");
  if (old)
    line(
      `| no struck | ${overall(old)
        ?.split("|")
        .slice(2, 8)
        .map((x) => x.trim())
        .join(" / ")} |`,
    );
  if (now)
    line(
      `| struck 0.6/0.4 | ${overall(now)
        ?.split("|")
        .slice(2, 8)
        .map((x) => x.trim())
        .join(" / ")} |`,
    );
  if (now) {
    line();
    line(
      "## 6. Per clip, ablations and the audio onsets (old scoring, struck 0.6/0.4)",
    );
    line();
    for (const l of now.legacy.slice(2)) line(l);
  }
  writeFileSync(join(HERE, "report.md"), out.join("\n") + "\n");
  console.log(
    `Report: ${join(HERE, "report.md")} from ${present.length} cells`,
  );
}

/** The clips as 32-bit float mono WAVs, the input of run_models.py muscriptor-small (and a jobs file beside them). */
function writeWavs() {
  const dir = join(CACHE, "wav");
  mkdirSync(dir, { recursive: true });
  const jobs: [string, string][] = [];
  for (const spec of CLIPS) {
    const { audio } = renderClip(spec);
    const head = Buffer.alloc(44);
    head.write("RIFF", 0, "ascii");
    head.writeUInt32LE(36 + audio.length * 4, 4);
    head.write("WAVEfmt ", 8, "ascii");
    head.writeUInt32LE(16, 16);
    head.writeUInt16LE(3, 20);
    head.writeUInt16LE(1, 22);
    head.writeUInt32LE(RATE, 24);
    head.writeUInt32LE(RATE * 4, 28);
    head.writeUInt16LE(4, 32);
    head.writeUInt16LE(32, 34);
    head.write("data", 36, "ascii");
    head.writeUInt32LE(audio.length * 4, 40);
    const path = join(dir, `${spec.id}.wav`);
    writeFileSync(
      path,
      Buffer.concat([
        head,
        Buffer.from(audio.buffer, audio.byteOffset, audio.byteLength),
      ]),
    );
    jobs.push([spec.id, path]);
  }
  writeFileSync(join(dir, "jobs.json"), JSON.stringify(jobs));
  console.log(`${jobs.length} WAVs in ${dir}`);
}

if (process.argv.includes("--wav")) writeWavs();
else if (assembling) await assemble();
else for (const setting of STRUCK) await main(setting);
