/**
 * Strum bench: how well the written score finds where a guitar or piano is strummed again.
 *
 *   scripts/heavy.sh pnpm exec tsx tests/bench/strums/report.ts [--only=<clip id>] [--fresh]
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
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { ChordAnalysis, TranscribedNote } from "@practice-lab/protocol";
import { analyseChords } from "../../../apps/web/src/sandbox/chord-features";
import { decodePoly, NOTES, type Posterior } from "../../../apps/web/src/sandbox/note-lines";
import { toNotes } from "../../../apps/web/src/sandbox/transcribe";
import { songMap, type SongMap } from "../../../packages/sdk/src/song/form";
import { joinNotes } from "../../../packages/sdk/src/song/lines";
import { reduceChords } from "../../../packages/sdk/src/song/reduce";
import { findRhythm, type Rhythm } from "../../../packages/sdk/src/song/rhythm";
import { songScore } from "../../../packages/sdk/src/song/score";
import { barTicks, TICKS, type ScoreNote } from "../../../packages/sdk/src/song/types";
import { hearClip } from "../chords/recording-path";
import { CLIPS, RATE, renderClip, type Clip, type TruthAttack } from "./render";

const HERE = fileURLToPath(new URL("./", import.meta.url));
const CACHE = fileURLToPath(new URL("../../../.cache/strums/", import.meta.url));
const only = process.argv.find((a) => a.startsWith("--only="))?.slice(7);
const fresh = process.argv.includes("--fresh");
const WINDOW = 0.06;

// ---------- the model, cached ----------

interface Heard {
  raw: TranscribedNote[];
  analysis: ChordAnalysis | null;
  map: SongMap | null;
  modelRan: boolean;
}

async function listen(clip: Clip): Promise<Heard> {
  mkdirSync(CACHE, { recursive: true });
  const hash = createHash("sha1")
    .update(new Uint8Array(clip.audio.buffer, clip.audio.byteOffset, clip.audio.byteLength))
    .digest("hex")
    .slice(0, 10);
  const base = join(CACHE, `${clip.spec.id}-${hash}`);
  let posterior: Posterior;
  let analysis: ChordAnalysis | null;
  const ran = fresh || !existsSync(`${base}.bin`) || !existsSync(`${base}.json`);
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
        Buffer.from(posterior.frames.buffer, posterior.frames.byteOffset, posterior.frames.byteLength),
        Buffer.from(posterior.onsets.buffer, posterior.onsets.byteOffset, posterior.onsets.byteLength),
      ]),
    );
    writeFileSync(`${base}.json`, JSON.stringify(analysis));
  } else {
    const bytes = readFileSync(`${base}.bin`);
    const length = bytes.readUInt32LE(0);
    const body = new Float32Array(bytes.buffer.slice(bytes.byteOffset + 8, bytes.byteOffset + 8 + length * NOTES * 8));
    posterior = { length, frames: body.slice(0, length * NOTES), onsets: body.slice(length * NOTES) };
    analysis = JSON.parse(readFileSync(`${base}.json`, "utf8")) as ChordAnalysis | null;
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
  return { raw: toNotes(decodePoly(posterior), 0), analysis, map, modelRan: ran };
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

function attacksOf(notes: readonly ScoreNote[], timeOf: (tick: number) => number): Attack[] {
  const by = new Map<number, ScoreNote[]>();
  for (const n of notes) by.set(n.start, [...(by.get(n.start) ?? []), n]);
  return [...by]
    .sort((a, b) => a[0] - b[0])
    .map(([start, group]) => {
      const times = group.flatMap((n) => (n.time === undefined ? [] : [n.time]));
      const pitches = [...new Set(group.map((n) => n.midi))].sort((a, b) => a - b);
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
function match(truth: readonly number[], found: readonly number[], window: number): [number, number][] {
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
  const edges = [70, 300, 1000, 3000, 9000].map((f) => Math.round((f * N) / RATE));
  const hann = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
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
    for (let b = 0; b < N / 2; b++) current[b] = Math.log1p(10 * Math.hypot(re[b]!, im[b]!));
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
  const floor = 0.1 * [...novelty].sort((a, b) => a - b)[Math.floor(0.95 * frames)]!;
  const half = 50;
  const peaks: { t: number; v: number }[] = [];
  for (let t = 3; t < frames - 3; t++) {
    const v = novelty[t]!;
    let top = true;
    for (let d = -3; d <= 3; d++) if (novelty[t + d]! > v) top = false;
    if (!top) continue;
    const around = Array.from(novelty.slice(Math.max(0, t - half), Math.min(frames, t + half + 1)));
    const m = median(around);
    const mad = median(around.map((x) => Math.abs(x - m)));
    if (v > Math.max(floor, m + k * 1.4826 * mad)) peaks.push({ t, v });
  }
  const kept: { t: number; v: number }[] = [];
  for (const p of peaks.sort((a, b) => b.v - a.v))
    if (kept.every((q) => Math.abs(q.t - p.t) * 0.01 >= 0.06)) kept.push(p);
  return kept.map((p) => (p.t * hop + N / 2) / RATE).sort((a, b) => a - b);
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
  audio: { all: PR; chord: PR; found: number; offset: number; extra: number; echoes: number };
  joinedCount: number;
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

async function run(clip: Clip): Promise<Row> {
  const heard = await listen(clip);
  const { raw, analysis, map } = heard;
  const { spec } = clip;
  const meter = { beats: spec.beats, beatType: 4 as const };
  const base = { title: spec.id, layout: "chords" as const };
  const strummed = songScore(raw, analysis, map, { ...base, strums: true });
  const given = songScore(raw, analysis, map, { ...base, strums: true, meter, tempo: spec.bpm });
  const held = songScore(raw, analysis, map, { ...base, strums: false });
  const notesOf = (s: ReturnType<typeof songScore>) => s.parts.flatMap((p) => p.notes as ScoreNote[]);
  const timeOf = (s: ReturnType<typeof songScore>) => (s as unknown as { timeOf: (tick: number) => number }).timeOf;
  const attacks = clip.attacks;
  const atk = attacksOf(notesOf(strummed), timeOf(strummed));
  // A strum is detected only when it has a played time: a held chord is the fallback, counted on its own.
  const struckOnly = (list: Attack[]) => list.filter((a) => !a.held);
  const main = score(attacks, struckOnly(atk));
  const withHeld = score(attacks, atk);
  const givenTally = score(attacks, struckOnly(attacksOf(notesOf(given), timeOf(given))));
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
    Math.abs(tempoRatio - 1) < 0.04 ? "ok" : Math.abs(tempoRatio - 2) < 0.08 ? "x2" : Math.abs(tempoRatio - 0.5) < 0.04 ? "x1/2" : "wrong";
  const meterOk = strummed.meter.beats === spec.beats && strummed.meter.beatType === 4;
  // (a) No joinNotes: the rhythm as songScore finds it (from the joined notes), reduceChords on the raw ones.
  const joined = joinNotes(raw);
  const changes =
    map?.bars.flatMap((b, i) => (i && b.chords[0]?.text !== map.bars[i - 1]!.chords.at(-1)?.text ? [b.time] : [])) ?? [];
  const rhythm: Rhythm | null = findRhythm([...joined].sort((a, b) => a.time - b.time), {
    beats: analysis?.beats ?? [],
    bars: map?.bars.map((b) => b.beat) ?? [],
    changes,
  });
  const rawTally = rhythm
    ? score(attacks, struckOnly(attacksOf(reduceChords(raw, rhythm, { strums: true }), (tick) => rhythm.timeOf(tick))))
    : score(attacks, []);
  // (c) Oracle: truth strums with 2 or more of their pitches starting within 50 ms.
  const evidence = (notes: readonly TranscribedNote[]) =>
    attacks.filter(
      (t) =>
        t.kind === "strum" &&
        new Set(notes.filter((n) => t.midis.includes(n.midi) && Math.abs(n.time - t.time) <= 0.05).map((n) => n.midi)).size >= 2,
    ).length;
  // (d) The audio itself.
  const peaks = audioOnsets(clip.audio);
  const sounding = (t: number) =>
    new Set(joined.filter((n) => n.time <= t + 0.08 && n.time + n.duration >= t).map((n) => n.midi)).size >= 3;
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
    const before = Math.max(...attacks.map((a) => a.time).filter((t) => t <= p));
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
    singles: { truth: truthSingles.length, detected: singleDet.length, tp: singlePairs.length },
    ticks: { right, of: main.tickDiffs.length, offset: ((offset % perBar) + perBar) % perBar },
    tempoOk,
    meterOk,
    phaseOk: meterOk && ((offset % perBar) + perBar) % perBar === 0,
    noStrums,
    withHeld,
    raw: rawTally,
    oracle: { raw: evidence(raw), joined: evidence(joined) },
    audio: { all, chord: inChord, found: peaks.length, offset: median(offsets), extra: extra.length, echoes },
    joinedCount: joined.length,
  };
}

// ---------- the report ----------

const pct = (v: number) => (100 * v).toFixed(0);
const sum = <T>(rows: T[], f: (r: T) => number) => rows.reduce((a, r) => a + f(r), 0);

function prf(tp: number, det: number, truth: number) {
  const p = ratio(tp, det);
  const r = ratio(tp, truth);
  return { p, r, f: f1(p, r) };
}

/** Notes around a time, for the examples. */
function around(notes: readonly TranscribedNote[], t: number, before = 0.08, after = 0.14) {
  return notes
    .filter((n) => n.time >= t - before && n.time <= t + after)
    .sort((a, b) => a.time - b.time || a.midi - b.midi)
    .map((n) => `${n.midi}@${Math.round((n.time - t) * 1000)}ms/${Math.round(n.duration * 1000)}ms/v${n.velocity.toFixed(2)}`)
    .join(" ");
}

async function main() {
  const rows: Row[] = [];
  for (const spec of CLIPS) {
    if (only && spec.id !== only) continue;
    const started = Date.now();
    const row = await run(renderClip(spec));
    rows.push(row);
    console.log(
      `${spec.id.padEnd(30)} ${row.heard.modelRan ? "model " : "cached"} strums ${row.main.tp}/${row.main.truth} det ${row.main.detected} ${((Date.now() - started) / 1000).toFixed(1)}s`,
    );
  }
  const out: string[] = [];
  const line = (s = "") => out.push(s);
  line("# Strum bench");
  line();
  line(
    `Generated by tests/bench/strums/report.ts. ${rows.length} clips (rendered from the app's samples, strings ringing), ` +
      "Basic Pitch as the app's worker runs it, `songScore(..., { layout: \"chords\", strums: true })`. " +
      "A strum is found when a written chord attack's played time is within +-60 ms of the truth (middle of the strings' starts). " +
      "App-like run: no meter or tempo given, the app's chord analysis and song map given.",
  );
  line();
  line("## Per clip (app-like run)");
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
  line("## Overall");
  line();
  line("| run | truth strums | detected | TP | recall % | precision % | F1 % |");
  line("|---|---|---|---|---|---|---|");
  const fmt = (name: string, t: ReturnType<typeof total>) =>
    line(`| ${name} | ${t.truth} | ${t.det} | ${t.tp} | ${pct(t.r)} | ${pct(t.p)} | ${pct(t.f)} |`);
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
  const guitar = rows.filter((r) => r.clip.spec.id.startsWith("g") && r.main.truth);
  const piano = rows.filter((r) => r.clip.spec.id.startsWith("p"));
  const sub = (list: Row[]) => {
    const tp = sum(list, (r) => r.main.tp);
    return prf(tp, sum(list, (r) => r.main.detected), sum(list, (r) => r.main.truth));
  };
  line(
    `Guitar clips with strums: recall ${pct(sub(guitar).r)} %, precision ${pct(sub(guitar).p)} %, F1 ${pct(sub(guitar).f)} %. Piano clips: recall ${pct(sub(piano).r)} %, precision ${pct(sub(piano).p)} %, F1 ${pct(sub(piano).f)} %.`,
  );
  line(
    `Counting a held chord that lands on a strum as found too, recall is ${pct(ratio(sum(rows, (r) => r.withHeld.tp), ov.truth))} % (precision ${pct(ratio(sum(rows, (r) => r.withHeld.tp), sum(rows, (r) => r.withHeld.detected)))} %).`,
  );
  line();
  line("## Ablations");
  line();
  line("| variant | truth strums | detected | TP | recall % | precision % | F1 % |");
  line("|---|---|---|---|---|---|---|");
  fmt("strums:true, joinNotes (the app), struck chords only", ov);
  fmt("(a) reduceChords on raw notes, no joinNotes", total((r) => r.raw));
  fmt("(b) strums:false (held chords): attacks written", total((r) => r.noStrums));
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
  line("(d) Spectral-flux onset detector on the audio (peaks within 60 ms of any truth attack count as real; recall is of truth strums):");
  line();
  line("| variant | peaks | on truth strum | on any truth attack | recall of strums % | precision (any attack) % | precision (strum) % |");
  line("|---|---|---|---|---|---|---|");
  line(`| audio peaks | ${aFound} | ${aTp} | ${aAll} | ${pct(aTp / truthStrums)} | ${pct(aAll / aFound)} | ${pct(aTp / aFound)} |`);
  const cAll = sum(rows, (r) => r.audio.chord.truthAll);
  line(`| audio peaks where 3+ pitches sound in the joined notes | ${cFound} | ${cTp} | ${cAll} | ${pct(cTp / truthStrums)} | ${pct(cAll / cFound)} | ${pct(cTp / cFound)} |`);
  line();
  line(
    `Peaks matching no truth attack: ${sum(rows, (r) => r.audio.extra)}, of which ${sum(rows, (r) => r.audio.echoes)} fall 60-250 ms after one (a ring, a damped stroke) and ${sum(rows, (r) => r.audio.extra - r.audio.echoes)} elsewhere.`,
  );
  line();
  line(`${allTruth} truth attacks in all (strums, lone notes, muted strokes). Median peak time minus truth time: ${(median(rows.map((r) => r.audio.offset)) * 1000).toFixed(0)} ms.`);
  line();
  line("Per clip: oracle evidence (raw / joined, of truth strums), audio peaks recall of strums / precision of any attack, held-mode attacks, no-join variant:");
  line();
  line("| clip | oracle raw | oracle joined | audio recall % | audio precision % | (a) no-join F1 % | (b) held-mode recall % |");
  line("|---|---|---|---|---|---|---|");
  for (const r of rows) {
    const a = prf(r.raw.tp, r.raw.detected, r.raw.truth);
    line(
      `| ${r.clip.spec.id} | ${r.oracle.raw}/${r.main.truth} | ${r.oracle.joined}/${r.main.truth} | ${pct(ratio(r.audio.all.tp, r.audio.all.truth))} | ${pct(ratio(r.audio.all.truthAll, r.audio.all.found))} | ${pct(a.f)} | ${pct(ratio(r.noStrums.tp, r.noStrums.truth))} |`,
    );
  }
  line();
  line("## Examples: missed and false strums (model notes as midi@ms-from-truth/duration/velocity)");
  for (const r of rows) {
    const joined = joinNotes(r.heard.raw);
    const misses = r.main.missed.slice(0, 2);
    const falses = r.main.falseAlarms.slice(0, 2);
    if (!misses.length && !falses.length) continue;
    line();
    line(`### ${r.clip.spec.id}: ${r.main.missed.length} missed, ${r.main.falseAlarms.length} false`);
    for (const t of misses) {
      line(`- missed strum at ${t.time.toFixed(2)} s (bar ${t.bar + 1}, beat ${(t.beat % r.clip.spec.beats).toFixed(2)}, ${t.chord}, pitches ${t.midis.join(" ")})`);
      line(`  - raw: ${around(r.heard.raw, t.time) || "(nothing)"}`);
      line(`  - joined: ${around(joined, t.time) || "(nothing)"}`);
    }
    for (const d of falses) {
      line(`- false strum at ${d.t.toFixed(2)} s, written pitches ${d.pitches.join(" ")}${d.held ? " (held chord)" : ""}`);
      line(`  - raw: ${around(r.heard.raw, d.t) || "(nothing)"}`);
    }
  }
  const text = out.join("\n") + "\n";
  writeFileSync(join(HERE, "report.md"), text);
  console.log("\n" + text.split("## Examples")[0]);
  console.log(`Report: ${join(HERE, "report.md")}`);
}

await main();
