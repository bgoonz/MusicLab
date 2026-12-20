/**
 * Where the GuitarSet page errors go, with the TRUE beats and downbeats handed to the writer as the known
 * grid (ScoreOptions.grid; bench.ts `write` with KNOWN_GRID=1).
 *
 *   npx tsx tests/bench/guitarset/errors.ts      # writes errors.md (reads only caches; never runs a model)
 *
 * Sources: O (the truth notes) and A (Basic Pitch as the app runs it, from the cache). Every truth note lands
 * in exactly one bucket (see errors.md). The `right` bucket is bench.ts's own page metric (same bar, same
 * tick, same MIDI, after the same whole-beat offset); this file fails loudly when the two ever disagree.
 * Makes no sound.
 */
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { TranscribedNote } from "@practice-lab/protocol";
import { joinNotes, pickLine } from "../../../packages/sdk/src/song/lines";
import {
  choose,
  moments,
  readings,
  type Reading,
} from "../../../packages/sdk/src/song/rhythm";
import {
  songScore,
  splitHands,
  type SongScore,
} from "../../../packages/sdk/src/song/score";
import { barTicks } from "../../../packages/sdk/src/song/types";
import {
  hear,
  manifest,
  feel,
  pageMetrics,
  swung,
  truthTick,
  withGrid,
  write,
  type Heard,
} from "./bench";
import { CACHE, STYLE_NAME, audioPath, readTruth, type Truth } from "./clips";

process.env.KNOWN_GRID = "1";
const HERE = import.meta.dirname;

type Sys = "oracle" | "basic-pitch" | "guitar-gaps" | "dettato" | "yourmt3";
const SYS: Sys[] = [
  "oracle",
  "basic-pitch",
  "guitar-gaps",
  "dettato",
  "yourmt3",
];
const SNAME: Record<Sys, string> = {
  oracle: "O",
  "basic-pitch": "A",
  "guitar-gaps": "B",
  dettato: "C",
  yourmt3: "D",
};
const SLABEL: Record<Sys, string> = {
  oracle: "O truth notes",
  "basic-pitch": "A Basic Pitch",
  "guitar-gaps": "B guitar-gaps",
  dettato: "C Dettato",
  yourmt3: "D YourMT3+",
};
type Variant = "chords+strums" | "piano" | "line";
type Options = Parameters<typeof songScore>[3];

// ---------- small helpers ----------
const mean = (xs: number[]) =>
  xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : NaN;
const quant = (xs: number[], q: number) => {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const p = q * (s.length - 1);
  const lo = Math.floor(p);
  return s[lo]! + (s[Math.min(s.length - 1, lo + 1)]! - s[lo]!) * (p - lo);
};
const pct = (v: number, d = 1) =>
  Number.isFinite(v) ? (v * 100).toFixed(d) : "–";
const mod = (a: number, n: number) => ((a % n) + n) % n;
const table = (head: string[], body: (string | number)[][]) =>
  [
    `| ${head.join(" | ")} |`,
    `|${head.map(() => " --- ").join("|")}|`,
    ...body.map((r) => `| ${r.join(" | ")} |`),
  ].join("\n");

/** Truth position as a float in 12-tick quarters (before rounding), same frame as bench.ts's truthTick. */
function truthFloat(truth: Truth, time: number): number {
  const b = truth.beats;
  let i = 0;
  while (i + 2 < b.length && b[i + 1]! <= time) i++;
  const frac = (time - b[i]!) / (b[i + 1]! - b[i]!);
  return (i - truth.barBeats[0]!) * 12 + frac * 12;
}
/** The time (seconds) of a truth tick on the click beats (extrapolated past either end). */
function tickTime(truth: Truth, tick: number): number {
  const b = truth.beats;
  const at = truth.barBeats[0]! + tick / 12;
  const i = Math.max(0, Math.min(b.length - 2, Math.floor(at)));
  return b[i]! + (at - i) * (b[i + 1]! - b[i]!);
}

// ---------- the written score as flat notes ----------
interface W {
  start: number; // written tick
  g: number; // start + offset (truth frame)
  midi: number;
  time: number; // played time (seconds); for held chords from timeOf
  timeless: boolean;
  length: number;
  used: boolean;
  truthIdx: number; // the truth note matched, or -1
}

// ---------- buckets ----------
const BUCKETS = [
  "right",
  "no-written-note",
  "tick-off",
  "strum-collapsed",
] as const;
type Bucket = (typeof BUCKETS)[number];

interface NoteRec {
  clip: string;
  mode: "comp" | "solo";
  style: string;
  system: Sys;
  variant: Variant;
  bucket: Bucket;
  sub: string; // sub-split inside the bucket
  d: number | null; // written - truth, ticks
  amb: boolean;
  offMs: number;
  chordCat?: string;
  beatKey?: number; // truth beat index of the note
}
interface Extra {
  clip: string;
  mode: "comp" | "solo";
  system: Sys;
  kind: string;
}

const GRID_NAMES = {
  simple: ["none", "eighths", "sixteenths", "triplets", "sextuplets"],
  swung: ["none", "swung eighths", "triplets", "sixteenths"],
  compound: ["none", "thirds (eighths)", "sixths (sixteenths)"],
} as const;
const NEEDED = [
  "none",
  "eighths",
  "late eighth only",
  "sixteenths",
  "triplets",
  "mixed/sextuplets",
] as const;
const CHOSEN = [
  "none",
  "eighths",
  "swung eighths",
  "sixteenths",
  "triplets",
  "sextuplets",
  "compound",
  "(empty beat)",
] as const;
const chosenLabel = (kind: "simple" | "swung" | "compound", idx: number) => {
  const n = GRID_NAMES[kind][idx]!;
  if (kind === "compound") return idx === 0 ? "none" : "compound";
  return n === "thirds (eighths)" ? "compound" : n;
};
/** What a beat's truth ticks need (ticks mod 12, 12 per click beat). */
function needed(ticks: Set<number>): (typeof NEEDED)[number] {
  const s = [...ticks];
  const only = (ok: number[]) => s.every((t) => ok.includes(t));
  if (only([0])) return "none";
  if (only([0, 6])) return "eighths";
  if (only([0, 8]) || only([0, 4])) return "late eighth only";
  if (only([0, 3, 6, 9])) return "sixteenths";
  if (only([0, 4, 8])) return "triplets";
  return "mixed/sextuplets";
}

interface ClipOut {
  hit: number; // right truth notes (= right written notes, paired one to one)
  writtenN: number; // written notes in the bars the truth covers
  recs: NoteRec[];
  extras: Extra[];
  page: number; // bench's exact
  offset: number;
  grid: {
    kind: "simple" | "swung" | "compound";
    shares: Record<string, number>;
    beats: number;
  } | null;
  swing: boolean;
  tempo: number;
  meter: string;
  gridApplied: boolean;
  timeless: number;
  rightFarTime: number; // right matches whose played time is more than 60 ms apart
  n: number;
  rightShare: number;
  score: SongScore;
  // for sketches
  refTicks: { tick: number; midi: number }[];
  written: W[];
  perBar: number;
  confusion: { needed: string; chosen: string; notes: number; lost: number }[];
}

function analyse(
  clip: { id: string; mode: "comp" | "solo"; style: string },
  system: Sys,
  variant: Variant,
  truth: Truth,
  h: Heard,
  notes: TranscribedNote[],
  joined: TranscribedNote[],
  options: Options,
  score: SongScore,
  page: ReturnType<typeof pageMetrics>,
): ClipOut {
  const comp = clip.mode === "comp";
  const triplet = feel(truth).triplet;
  const perBar = barTicks(score.meter);
  const sc = score.swing === true;
  const fix = (t: number) => (triplet && sc && mod(t, 12) === 8 ? t - 2 : t);
  const raw = truth.notes.map((n) => truthTick(truth, n.time, triplet));
  const ref = raw.map((t, i) => ({ tick: fix(t), midi: truth.notes[i]!.midi }));
  const pos = (g: number, per: number) =>
    `${Math.floor(g / per)}:${mod(g, per)}`;
  const flat = score.parts.flatMap((p) => p.notes);
  // The whole-beat offset: the same search as bench.ts pageMetrics.
  let best = { exact: -1, offset: 0 };
  for (let o = -8; o <= 8; o++) {
    const pool = new Map<string, number>();
    for (const n of flat) {
      const k = `${pos(n.start + o * 12, perBar)}:${n.midi}`;
      pool.set(k, (pool.get(k) ?? 0) + 1);
    }
    let hit = 0;
    for (const r of ref) {
      const k = `${pos(r.tick, 48)}:${r.midi}`;
      const c = pool.get(k) ?? 0;
      if (c) {
        hit++;
        pool.set(k, c - 1);
      }
    }
    if (hit > best.exact) best = { exact: hit, offset: o };
  }
  if (
    best.offset !== page.offset ||
    Math.abs(best.exact / ref.length - page.exact) > 1e-12
  )
    throw new Error(
      `${clip.id} ${system} ${variant}: bucket "right" ${best.exact}/${ref.length} offset ${best.offset} differs from bench.ts page ${page.exact} offset ${page.offset}`,
    );
  const o = best.offset;
  const barLo = Math.min(...ref.map((r) => Math.floor(r.tick / 48)));
  const barHi = Math.max(...ref.map((r) => Math.floor(r.tick / 48)));
  const written: W[] = flat.map((n) => {
    const timeless = n.time === undefined;
    return {
      start: n.start,
      g: n.start + o * 12,
      midi: n.midi,
      time: n.time ?? score.timeOf!(n.start),
      timeless,
      length: n.length,
      used: false,
      truthIdx: -1,
    };
  });
  // Pass 1 (bench semantics): a truth note is right when a written note has its (bar, tick, MIDI); pair them
  // nearest in played time inside each key.
  const wk = new Map<string, W[]>();
  for (const w of written) {
    const k = `${pos(w.g, perBar)}:${w.midi}`;
    (wk.get(k) ?? wk.set(k, []).get(k)!).push(w);
  }
  const rightOf = new Set<number>();
  const byTruthKey = new Map<string, number[]>();
  ref.forEach((r, i) => {
    const k = `${pos(r.tick, 48)}:${r.midi}`;
    (byTruthKey.get(k) ?? byTruthKey.set(k, []).get(k)!).push(i);
  });
  let rightFar = 0;
  for (const [k, ids] of byTruthKey) {
    const ws = wk.get(k);
    if (!ws) continue;
    const pairs: [number, W, number][] = [];
    for (const i of ids)
      for (const w of ws)
        pairs.push([i, w, Math.abs(w.time - truth.notes[i]!.time)]);
    pairs.sort((a, b) => a[2] - b[2]);
    for (const [i, w, dt] of pairs) {
      if (w.used || w.truthIdx >= 0 || rightOf.has(i)) continue;
      w.used = true;
      w.truthIdx = i;
      rightOf.add(i);
      if (dt > 0.06) rightFar++;
    }
  }
  if (rightOf.size !== best.exact)
    throw new Error(`${clip.id}: right ${rightOf.size} != ${best.exact}`);
  // Pass 2: the rest by pitch and played time, ±60 ms, nearest unused.
  const cand: [number, W, number][] = [];
  truth.notes.forEach((t, i) => {
    if (rightOf.has(i)) return;
    for (const w of written)
      if (!w.used && w.midi === t.midi && Math.abs(w.time - t.time) <= 0.06)
        cand.push([i, w, Math.abs(w.time - t.time)]);
  });
  cand.sort((a, b) => a[2] - b[2]);
  const matched = new Map<number, W>();
  for (const [i, w] of cand) {
    if (w.used || matched.has(i)) continue;
    w.used = true;
    w.truthIdx = i;
    matched.set(i, w);
  }
  // Strum groups: written notes sharing a start tick.
  const groups = new Map<number, W[]>();
  for (const w of written)
    (groups.get(w.start) ?? groups.set(w.start, []).get(w.start)!).push(w);
  const isRightW = (w: W) => w.truthIdx >= 0 && rightOf.has(w.truthIdx);
  // What the model produced (for "never produced") and the notes the writer's line took.
  const input: readonly TranscribedNote[] =
    system === "basic-pitch" && !comp && options?.lines?.solo
      ? options.lines.solo
      : notes;
  const near = (
    list: readonly { midi: number; time: number }[],
    t: number,
    m: number,
  ) => list.some((x) => x.midi === m && Math.abs(x.time - t) <= 0.06);
  const lineNotes =
    variant === "line"
      ? (options?.lines?.solo ?? pickLine(notes, "top", 0))
      : [];
  const dropStage = (t: Truth["notes"][number]): string => {
    if (!near(input, t.time, t.midi)) return "never produced";
    if (
      written.some(
        (w) =>
          w.midi === t.midi &&
          Math.abs(w.time - t.time) > 0.06 &&
          Math.abs(w.time - t.time) <= 0.25,
      )
    )
      return "same pitch written 60-250 ms from the onset (outside the match window)";
    if (variant === "line") {
      if (!options?.lines?.solo && !near(joined, t.time, t.midi))
        return "lost in joinNotes (merged, shadow or lead piece)";
      if (!near(lineNotes, t.time, t.midi))
        return "lost in pickLine (one note a moment)";
      return "dropped after placing (same start and pitch, or range)";
    }
    if (!near(joined, t.time, t.midi))
      return "lost in joinNotes (merged, shadow or lead piece)";
    if (variant === "piano")
      return "dropped after placing (same start and pitch, or range)";
    return written.some((w) => Math.abs(w.time - t.time) <= 0.06)
      ? "chord reduction: strum written without this pitch"
      : "chord reduction: no strum or attack written there";
  };
  // Chord categories (chords+strums): pitch in the written chord of its half bar?
  const span = score.meter.beats % 2 === 0 ? perBar / 2 : perBar;
  const chordCat = (t: Truth["notes"][number], right: boolean) => {
    const at = score.tickAt!(t.time);
    const w0 = Math.floor(at / span);
    const inChord = flat.some(
      (n) =>
        n.midi === t.midi &&
        n.start < (w0 + 1) * span &&
        n.start + n.length > w0 * span,
    );
    if (!inChord) return "pitch not in the written chord of its half bar";
    const attack = written.some((w) => Math.abs(w.time - t.time) <= 0.06);
    if (!attack) return "in chord, no strum written at that time";
    return right
      ? "in chord, strum at that time, right place"
      : "in chord, strum at that time, other tick or pitch";
  };
  // Truth beat index of each note, for the confusion table.
  const beatOf = (time: number) => {
    const b = truth.beats;
    let i = 0;
    while (i + 2 < b.length && b[i + 1]! <= time) i++;
    return i;
  };
  const recs: NoteRec[] = [];
  const unit = triplet ? 4 : 3;
  truth.notes.forEach((t, i) => {
    const fl = truthFloat(truth, t.time);
    const amb = Math.abs(fl - raw[i]!) > 0.35 * unit;
    const offMs = (t.time - tickTime(truth, raw[i]!)) * 1000;
    const base = {
      clip: clip.id,
      mode: clip.mode,
      style: clip.style,
      system,
      variant,
      amb,
      offMs,
      beatKey: beatOf(t.time),
    };
    const right = rightOf.has(i);
    const cc = variant === "chords+strums" ? chordCat(t, right) : undefined;
    if (right) {
      recs.push({ ...base, bucket: "right", sub: "", d: 0, chordCat: cc });
      return;
    }
    const w = matched.get(i);
    if (!w) {
      const stage = dropStage(t);
      recs.push({
        ...base,
        bucket: "no-written-note",
        sub: stage,
        d: null,
        chordCat: cc,
      });
      return;
    }
    const d = w.g - ref[i]!.tick;
    const g = groups.get(w.start)!;
    if (comp && g.length >= 2 && g.some((x) => x !== w && isRightW(x))) {
      recs.push({
        ...base,
        bucket: "strum-collapsed",
        sub: "",
        d,
        chordCat: cc,
      });
      return;
    }
    const t12 = mod(ref[i]!.tick, 12);
    const w12 = mod(w.g, 12);
    const rawT12 = mod(raw[i]!, 12);
    let sub: string;
    if (d % 48 === 0) sub = "whole bar(s) off";
    else if (d % 12 === 0) sub = "whole beat(s) off";
    else if (
      triplet &&
      !sc &&
      rawT12 === 8 &&
      (w12 === 6 || w12 === 9) &&
      Math.abs(d) <= 3
    )
      sub = "swing: truth late eighth, written straight (not marked swing)";
    else if ([4, 8].includes(w12) && [0, 3, 6, 9].includes(t12))
      sub = "triplet/straight: truth straight, written triplet";
    else if ([0, 3, 6, 9].includes(w12) && [4, 8].includes(t12))
      sub = "triplet/straight: truth triplet, written straight";
    else if (Math.abs(d) === 3) sub = "±1 sixteenth";
    else sub = "other";
    recs.push({ ...base, bucket: "tick-off", sub, d, chordCat: cc });
  });
  // Extras: written notes with no truth note.
  const extras: Extra[] = [];
  for (const w of written) {
    if (w.truthIdx >= 0) continue;
    let kind: string | null = null;
    for (const t of truth.notes) {
      const dt = Math.abs(t.time - w.time);
      const dm = Math.abs(t.midi - w.midi);
      if (dt <= 0.06 && dm === 0) kind = "double (same pitch written twice)";
      else if (dt <= 0.06 && dm % 12 === 0 && dm) kind = "octave error";
      else if (dt <= 0.06 && (dm === 1 || dm === 2))
        kind = "semitone/tone error";
      if (kind) break;
    }
    if (!kind)
      for (const t of truth.notes)
        if (
          t.midi === w.midi &&
          t.time < w.time - 0.06 &&
          w.time <= t.time + t.duration + 0.05
        ) {
          kind = "re-attack of a ringing note";
          break;
        }
    if (!kind)
      kind =
        system === "basic-pitch" && near(input, w.time, w.midi)
          ? "model's spurious note (no truth)"
          : "writer-added (chord fill / unmatched)";
    extras.push({ clip: clip.id, mode: clip.mode, system, kind });
  }
  const writtenN = written.filter((w) => {
    const bar = Math.floor(w.g / perBar);
    return bar >= barLo && bar <= barHi;
  }).length;
  if (writtenN !== page.written || best.exact !== page.hit)
    throw new Error(
      `${clip.id} ${system} ${variant}: written in range ${writtenN} / right ${best.exact} differ from bench.ts page ${page.written} / ${page.hit}`,
    );
  return {
    hit: best.exact,
    writtenN,
    recs,
    extras,
    page: page.exact,
    offset: o,
    grid: null,
    swing: sc,
    tempo: score.tempo,
    meter: `${score.meter.beats}/${score.meter.beatType}`,
    gridApplied: true,
    timeless: written.filter((w) => w.timeless).length,
    rightFarTime: rightFar,
    n: ref.length,
    rightShare: best.exact / ref.length,
    score,
    refTicks: ref,
    written,
    perBar,
    confusion: [],
  };
}

// ---------- the rhythm the writer read (recomputed the way findRhythm does) ----------
function readRhythm(
  h: Heard,
  truth: Truth,
  system: Sys,
  variant: Variant,
  notes: readonly TranscribedNote[],
  options: Options,
  score: SongScore,
  written: readonly W[],
) {
  if (!h.analysis || !h.map) return null;
  const g = { beats: truth.beats, downbeats: truth.downbeats };
  const { analysis, map } = withGrid(h.analysis, h.map, g);
  const heard = joinNotes(notes);
  let forPulse: TranscribedNote[];
  if (variant === "line")
    forPulse = [...(options?.lines?.solo ?? pickLine(notes, "top", 0))];
  else {
    const [right, left] = splitHands(heard);
    forPulse = [...right, ...left].map((i) => heard[i]!);
  }
  const changes =
    map.bars.flatMap((b, i) =>
      i && b.chords[0]?.text !== map.bars[i - 1]!.chords.at(-1)?.text
        ? [b.time]
        : [],
    ) ?? [];
  const hints = {
    beats: analysis.beats,
    ...(variant === "line"
      ? {}
      : { bars: map.bars.map((b) => b.beat), changes }),
    grid: g,
  };
  const found = readings(
    moments([...forPulse].sort((a, b) => a.time - b.time)),
    hints,
  );
  const best = choose(found);
  if (!best) return null;
  const p = best.pulse;
  const kind = p.compound ? "compound" : p.swing ? "swung" : "simple";
  if (
    best.meter.meter.beats !== score.meter.beats ||
    best.meter.meter.beatType !== score.meter.beatType ||
    p.swing !== (score.swing === true)
  )
    throw new Error(
      `rhythm replica differs from the score (${best.meter.meter.beats}/${best.meter.meter.beatType} vs ${score.meter.beats}/${score.meter.beatType})`,
    );
  // The reading the placed notes got: the pulse's own for a line of its own notes; for strums, the strum
  // moments read again on the same beats (rhythm.place does this).
  let placedR: Reading = p.r;
  let beats = p.beats;
  if (variant === "chords+strums") {
    const seen = new Map<number, TranscribedNote>();
    for (const w of written)
      if (!seen.has(w.start))
        seen.set(w.start, {
          midi: 60,
          time: w.time,
          duration: 0.1,
          velocity: 0.7,
        });
    const again = readings(
      moments([...seen.values()].sort((a, b) => a.time - b.time)),
      hints,
    ).find((x) => x.pulse.compound === p.compound && x.pulse.swing === p.swing);
    if (again) {
      placedR = again.pulse.r;
      beats = again.pulse.beats;
    }
  }
  return { kind, pulse: p, placedR, beats } as const;
}

// ---------- run ----------
const clips = manifest.run;
const all: ClipOut[] = [];
const keyOf = (c: string, s: Sys, v: Variant) => `${c}|${s}|${v}`;
const outs = new Map<string, ClipOut>();
const extraRecs: Extra[] = [];
const recs: NoteRec[] = [];
interface Shift {
  clip: string;
  mode: "comp" | "solo";
  style: string;
  system: Sys;
  medMs: number;
  before: number;
  after: number;
}
const shifts: Shift[] = [];
interface Offs {
  clip: string;
  mode: "comp" | "solo";
  style: string;
  med: number;
  q1: number;
  q3: number;
  n: number;
  changed: number;
}
const offs: Offs[] = [];
const confusion = new Map<
  string,
  { beats: number; notes: number; lost: number }
>();
const clipInfo = new Map<
  string,
  {
    kind: string;
    swing: boolean;
    shares: Record<string, number>;
    tempo: number;
    meter: string;
    truthTempo: number;
    truthMeter: string;
    gridApplied: boolean;
  }
>();

const argPartial = process.argv.find((a) => a.startsWith("--partial="));
const partials = argPartial
  ? argPartial.slice("--partial=".length).split(",")
  : [""];
interface Loaded {
  clip: (typeof clips)[number];
  truth: Truth;
  h: Heard;
  rawTicks: number[];
  med: number;
}
const loaded: Loaded[] = [];
for (const clip of clips) {
  // Never compute a model here: stop when a cache is missing.
  for (const f of [
    join(CACHE, "app", `${clip.id}.posterior.bin`),
    join(CACHE, "app", `${clip.id}.analysis.json`),
    join(CACHE, "app", `${clip.id}.secs.json`),
    audioPath(clip.id),
    ...SYS.filter((s) => s !== "oracle" && s !== "basic-pitch").map((s) =>
      join(CACHE, s, `${clip.id}.json`),
    ),
  ])
    if (!existsSync(f)) throw new Error(`Not cached, stopping: ${f}`);
  const truth = readTruth(clip.id);
  const h = await hear(clip.id, audioPath(clip.id));
  h.notes.oracle = truth.notes.map((n) => ({
    midi: n.midi,
    time: n.time,
    duration: n.duration,
    velocity: 0.7,
  }));
  const triplet = feel(truth).triplet;
  // Player against click: each truth note's signed distance from the tick it was assigned.
  const rawTicks = truth.notes.map((n) => truthTick(truth, n.time, triplet));
  const off = truth.notes.map(
    (n, i) => (n.time - tickTime(truth, rawTicks[i]!)) * 1000,
  );
  const med = quant(off, 0.5);
  const changed = truth.notes.filter(
    (n, i) => truthTick(truth, n.time - med / 1000, triplet) !== rawTicks[i],
  ).length;
  offs.push({
    clip: clip.id,
    mode: clip.mode,
    style: clip.style,
    med,
    q1: quant(off, 0.25),
    q3: quant(off, 0.75),
    n: off.length,
    changed,
  });
  loaded.push({ clip, truth, h, rawTicks, med });
}

/** One row per partial value x system x mode, for the comparison table (main variant, summed over clips). */
const cmp = new Map<string, { truthN: number; written: number; hit: number }>();
for (const [pi, partial] of partials.entries()) {
  if (partial) process.env.PARTIAL = partial;
  else delete process.env.PARTIAL;
  for (const { clip, truth, h, rawTicks, med } of loaded) {
    const comp = clip.mode === "comp";
    const variants: Variant[] = !comp
      ? ["line"]
      : pi === 0
        ? ["chords+strums", "piano", "line"]
        : ["chords+strums"];
    for (const system of SYS) {
      const notes = h.notes[system]!;
      for (const variant of variants) {
        const options: Options =
          variant === "chords+strums"
            ? { layout: "chords", strums: true }
            : variant === "piano"
              ? { layout: "piano" }
              : {
                  layout: "line",
                  ...(!comp && system === "basic-pitch" && h.solo
                    ? { lines: { solo: h.solo, melody: [], bass: [] } }
                    : {}),
                };
        const score = write(notes, h, "truth", truth, null, options);
        if (!score) throw new Error("no score");
        const page = pageMetrics(truth, score, clip.style, comp);
        if (variant === (comp ? "chords+strums" : "line")) {
          const k = `${partial}|${system}|${clip.mode}`;
          const c = cmp.get(k) ?? { truthN: 0, written: 0, hit: 0 };
          c.truthN += truth.notes.length;
          c.written += page.written;
          c.hit += page.hit;
          cmp.set(k, c);
        }
        if (pi > 0) continue;
        const o = analyse(
          clip,
          system,
          variant,
          truth,
          h,
          notes,
          joinNotes(notes),
          options,
          score,
          page,
        );
        o.gridApplied = Boolean(h.analysis && h.map);
        const main = variant === (comp ? "chords+strums" : "line");
        const rr = readRhythm(
          h,
          truth,
          system,
          variant,
          notes,
          options,
          score,
          o.written,
        );
        if (rr) {
          const names = GRID_NAMES[rr.kind];
          const used = new Set(rr.pulse.r.beat);
          const shares: Record<string, number> = {};
          for (const b of used) {
            const nm = chosenLabel(rr.kind, rr.pulse.r.grid[b]!);
            shares[nm] = (shares[nm] ?? 0) + 1;
          }
          for (const k of Object.keys(shares)) shares[k]! /= used.size;
          o.grid = { kind: rr.kind, shares, beats: used.size };
          void names;
          // Confusion: the grid the truth notes of each beat need against the grid chosen for it.
          const byBeat = new Map<number, number[]>();
          o.recs.forEach((r, i) => {
            const list = byBeat.get(r.beatKey!) ?? [];
            list.push(i);
            byBeat.set(r.beatKey!, list);
          });
          const chosenAt = (beatTime: number) => {
            let j = 0;
            for (let k = 1; k < rr.beats.length; k++)
              if (
                Math.abs(rr.beats[k]! - beatTime) <
                Math.abs(rr.beats[j]! - beatTime)
              )
                j = k;
            const has = rr.placedR.beat.includes(j);
            return has
              ? chosenLabel(rr.kind, rr.placedR.grid[j]!)
              : "(empty beat)";
          };
          if (main)
            for (const [bi, ids] of byBeat) {
              const ticks = new Set(ids.map((i) => mod(rawTicks[i]!, 12)));
              const need = needed(ticks);
              const ch = chosenAt(truth.beats[bi]!);
              const key = `${need}|${ch}|${SNAME[system]}|${clip.mode}`;
              const c = confusion.get(key) ?? { beats: 0, notes: 0, lost: 0 };
              c.beats++;
              c.notes += ids.length;
              c.lost += ids.filter((i) => o.recs[i]!.bucket !== "right").length;
              confusion.set(key, c);
              // Tick-off notes by the grid chosen for their beat.
              for (const i of ids)
                if (o.recs[i]!.bucket === "tick-off")
                  o.recs[i]!.sub += ` @${ch}`;
            }
        }
        if (main) {
          const info = clipInfo.get(`${clip.id}|${SNAME[system]}`);
          void info;
          clipInfo.set(`${clip.id}|${SNAME[system]}`, {
            kind: o.grid?.kind ?? "–",
            swing: o.swing,
            shares: o.grid?.shares ?? {},
            tempo: o.tempo,
            meter: o.meter,
            truthTempo: truth.tempo,
            truthMeter: `${truth.meter.beats}/${truth.meter.beatType}`,
            gridApplied: o.gridApplied,
          });
          extraRecs.push(...o.extras);
          // The shifted run: notes handed to the writer moved by minus the clip's median offset.
          const sh = (list: TranscribedNote[]) =>
            list.map((n) => ({ ...n, time: n.time - med / 1000 }));
          const sOptions: Options = options?.lines?.solo
            ? {
                ...options,
                lines: { solo: sh(options.lines.solo), melody: [], bass: [] },
              }
            : options;
          const sScore = write(sh(notes), h, "truth", truth, null, sOptions);
          const sPage = sScore
            ? pageMetrics(truth, sScore, clip.style, comp)
            : null;
          shifts.push({
            clip: clip.id,
            mode: clip.mode,
            style: clip.style,
            system,
            medMs: med,
            before: page.exact,
            after: sPage?.exact ?? NaN,
          });
        }
        outs.set(keyOf(clip.id, system, variant), o);
        recs.push(...o.recs);
        all.push(o);
      }
    }
    console.log(`PARTIAL=${partial || "(base)"}`, clip.id, "done");
  }
}

// ---------- the report ----------
const mainVariant = (m: "comp" | "solo"): Variant =>
  m === "comp" ? "chords+strums" : "line";
const sel = (f: (r: NoteRec) => boolean) => recs.filter(f);
const bucketCounts = (rs: NoteRec[]) => {
  const c = {
    right: 0,
    never: 0,
    dropped: 0,
    tick: 0,
    strum: 0,
  };
  for (const r of rs)
    if (r.bucket === "right") c.right++;
    else if (r.bucket === "no-written-note")
      r.sub === "never produced" ? c.never++ : c.dropped++;
    else if (r.bucket === "tick-off") c.tick++;
    else c.strum++;
  return c;
};
const f1 = (r: number, p: number) => (r + p ? (2 * r * p) / (r + p) : 0);
/** Recall, precision and F1 of the written pages behind a list of note records (summed over their clips). */
const prf = (rs: NoteRec[]) => {
  const keys = new Set(rs.map((r) => keyOf(r.clip, r.system, r.variant)));
  let hit = 0,
    written = 0;
  for (const k of keys) {
    const o = outs.get(k)!;
    hit += o.hit;
    written += o.writtenN;
  }
  const recall = hit / rs.length;
  const precision = written ? hit / written : 0;
  return { recall, precision, f1: f1(recall, precision), written };
};
const row = (label: string, rs: NoteRec[]) => {
  const un = rs.filter((r) => !r.amb);
  const a = bucketCounts(rs);
  const u = bucketCounts(un);
  const cell = (x: number, n: number) => `${pct(x / n)}`;
  const q = prf(rs);
  return [
    label,
    rs.length,
    cell(a.right, rs.length),
    pct(q.precision),
    pct(q.f1),
    cell(a.never, rs.length),
    cell(a.dropped, rs.length),
    cell(a.tick, rs.length),
    cell(a.strum, rs.length),
    `${pct(un.length / rs.length)}`,
    cell(u.right, un.length),
    cell(u.never, un.length),
    cell(u.dropped, un.length),
    cell(u.tick, un.length),
    cell(u.strum, un.length),
  ];
};
const BHEAD = [
  "Group",
  "Truth notes",
  "right % (recall)",
  "precision %",
  "F1 %",
  "no note: never produced %",
  "no note: dropped by writer %",
  "tick-off %",
  "strum-collapsed %",
  "unambiguous share %",
  "right (unamb) %",
  "never (unamb) %",
  "dropped (unamb) %",
  "tick-off (unamb) %",
  "strum-coll. (unamb) %",
];
const mainRecs = (s: Sys, m: "comp" | "solo") =>
  sel((r) => r.system === s && r.mode === m && r.variant === mainVariant(m));

const md: string[] = [];
const summary: string[] = [];
for (const s of SYS)
  for (const m of ["comp", "solo"] as const) {
    const rs = mainRecs(s, m);
    const c = bucketCounts(rs);
    const parts: [string, number][] = [
      ["right", c.right],
      ["tick-off", c.tick],
      ["strum-collapsed", c.strum],
      ["no note, dropped by writer", c.dropped],
      ["no note, never produced", c.never],
    ];
    parts.sort((a, b) => b[1] - a[1]);
    const un = rs.filter((r) => !r.amb);
    const q = prf(rs);
    summary.push(
      `- ${SNAME[s]} ${m} (${rs.length} notes, ${q.written} written): recall ${pct(q.recall, 0)}%, precision ${pct(q.precision, 0)}%, F1 ${pct(q.f1, 0)}%; ${parts
        .filter((p) => p[1] > 0)
        .slice(0, 4)
        .map((p) => `${p[0]} ${pct(p[1] / rs.length, 0)}%`)
        .join(
          ", ",
        )}; ${pct(1 - un.length / rs.length, 0)}% of notes sit on an ambiguous truth tick.`,
    );
  }
const cmpCell = (partial: string, s: Sys, m: "comp" | "solo") => {
  const c = cmp.get(`${partial}|${s}|${m}`)!;
  const r = c.hit / c.truthN;
  const p = c.written ? c.hit / c.written : 0;
  return { c, r, p, f: f1(r, p) };
};
const topBase = table(
  [
    "System",
    "Mode",
    "Truth notes",
    "Written notes",
    "recall %",
    "precision %",
    "F1 %",
  ],
  SYS.flatMap((s) =>
    (["comp", "solo"] as const).map((m) => {
      const x = cmpCell(partials[0]!, s, m);
      return [
        SLABEL[s],
        m,
        x.c.truthN,
        x.c.written,
        pct(x.r),
        pct(x.p),
        pct(x.f),
      ];
    }),
  ),
);
const pname = (p: string) => (p ? `PARTIAL=${p}` : "base");
const topCmp = table(
  [
    "System",
    "Mode",
    ...partials.map((p) => `${pname(p)}: recall / precision / F1 %`),
  ],
  SYS.flatMap((s) =>
    (["comp", "solo"] as const).map((m) => [
      SLABEL[s],
      m,
      ...partials.map((p) => {
        const x = cmpCell(p, s, m);
        return `${pct(x.r)} / ${pct(x.p)} / ${pct(x.f)}`;
      }),
    ]),
  ),
);
const feelRows = loaded.map(({ clip, truth }) => {
  const f = feel(truth);
  const old = swung(clip.style);
  return [
    clip.id,
    clip.mode,
    STYLE_NAME[clip.style] ?? clip.style,
    truth.tempo,
    `${f.counted[0]} / ${f.counted[1]}`,
    `${f.straight.err.toFixed(1)} @ ${f.straight.lean >= 0 ? "+" : ""}${f.straight.lean}`,
    `${f.tri.err.toFixed(1)} @ ${f.tri.lean >= 0 ? "+" : ""}${f.tri.lean}`,
    f.ratio.toFixed(2),
    f.triplet ? "triplet" : "straight",
    f.unclear ? "unclear" : "",
    old ? "triplet" : "straight",
    f.triplet !== old ? "CHANGED" : "",
  ];
});
md.push(
  `# Where the GuitarSet page errors go (true beats as the known grid)\n\n## Page recall, precision and F1 (${pname(partials[0]!)}; main variant: comp = chords + strums, solo = line)\n\nrecall = right truth notes / truth notes; precision = written notes that are some truth note's \`right\` match / written notes in the bars the truth covers; counts summed over the 24 clips, F1 from the summed recall and precision. Checked equal to bench.ts's \`pageMetrics\` for every run.\n\n${topBase}\n\n## Writer modes compared (${partials.length} run${partials.length > 1 ? "s" : ""}: ${partials.map(pname).join(", ")})\n\nSame table, one cell per writer mode (process.env.PARTIAL set before each write; the detailed sections below are for ${pname(partials[0]!)} only).\n\n${topCmp}\n\n## The truth's feel per clip (measured, not assumed from the style)\n\nFor each truth onset, x = its fraction of its beat; for a common lean L (-60 to +60 ms, 5 ms steps, subtracted from every onset) the mean distance in ms to the nearest of the straight set {0, 1/4, 1/2, 3/4, 1} and the triplet set {0, 1/3, 2/3, 1}, over onsets whose nearest position in both sets is not the beat itself; each set takes its best L. Triplet feel = triplet error < 0.7 x straight error and at least 12 onsets counted (counted: at the best straight lean / at the best triplet lean). \"unclear\" = ratio from 0.6 to 1.0. The lean is not applied to the truth ticks.\n\n${table(["Clip", "Mode", "Style", "Tempo", "Counted (s / t)", "Straight err ms @ lean ms", "Triplet err ms @ lean ms", "Ratio", "Verdict", "Flag", "Old (style) assumption", "Verdict changed"], feelRows)}\n\n## Summary\n\n${summary.join("\n")}\n\nShares are of all truth notes; the first of the two column groups below counts every note, the second only notes whose truth tick is not a coin flip. Generated by tests/bench/guitarset/errors.ts from the caches; nothing was run through a model.`,
);

md.push(
  "## Buckets by system and mode (comp: chords + strums; solo: line)\n\n" +
    table(
      BHEAD,
      SYS.flatMap((s) =>
        (["comp", "solo"] as const).map((m) =>
          row(`${SNAME[s]} ${m}`, mainRecs(s, m)),
        ),
      ),
    ) +
    "\n\nbucket `right` equals bench.ts's page % (same offset, same keys) for every clip, system and variant here: the script throws if one differs. Never produced = no note of that pitch with an onset within 60 ms in the source's output (O: impossible, and 0 here).",
);

// Sub-splits
const subTable = (
  bucket: Bucket,
  title: string,
  strip = (s: string) => s.replace(/ @.*$/, ""),
) => {
  const keys = new Set<string>();
  const cnt = new Map<string, number>();
  const groups = SYS.flatMap((s) =>
    (["comp", "solo"] as const).map((m) => [s, m] as const),
  );
  for (const [s, m] of groups)
    for (const r of mainRecs(s, m))
      if (r.bucket === bucket) {
        const k = strip(r.sub);
        keys.add(k);
        cnt.set(`${k}|${s}|${m}`, (cnt.get(`${k}|${s}|${m}`) ?? 0) + 1);
      }
  const n = (s: Sys, m: "comp" | "solo") => mainRecs(s, m).length;
  return (
    `### ${title}\n\n` +
    table(
      [
        "Sub-bucket",
        ...groups.map(([s, m]) => `${SNAME[s]} ${m} (% of all notes)`),
      ],
      [...keys].sort().map((k) => [
        k,
        ...groups.map(([s, m]) => {
          const c = cnt.get(`${k}|${s}|${m}`) ?? 0;
          return `${pct(c / n(s, m))} (${c})`;
        }),
      ]),
    )
  );
};
md.push(
  "## Sub-splits\n\n" +
    subTable("tick-off", "Bucket 3, tick-off, by kind of disagreement") +
    "\n\n" +
    subTable("no-written-note", "Bucket 2, no written note, by stage") +
    "\n\nBucket 4 (strum-collapsed, comp only) is in the first table; its tick differences are in the histogram.",
);

// By style
md.push(
  "## By style (main variant)\n\n" +
    table(
      BHEAD,
      SYS.flatMap((s) =>
        Object.keys(STYLE_NAME).map((st) =>
          row(
            `${SNAME[s]} ${STYLE_NAME[st]}`,
            sel(
              (r) =>
                r.system === s &&
                r.style === st &&
                r.variant === mainVariant(r.mode),
            ),
          ),
        ),
      ),
    ),
);

// Per clip
const clipRows: (string | number)[][] = [];
for (const clip of clips)
  for (const s of SYS) {
    const o = outs.get(keyOf(clip.id, s, mainVariant(clip.mode)))!;
    const rs = o.recs;
    const c = bucketCounts(rs);
    const n = rs.length;
    const info = clipInfo.get(`${clip.id}|${SNAME[s]}`)!;
    const shares = Object.entries(info.shares)
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) => `${k} ${pct(v, 0)}`)
      .join(", ");
    clipRows.push([
      clip.id,
      SNAME[s],
      n,
      pct(o.page),
      pct(c.right / n),
      pct(o.hit / o.writtenN),
      pct(c.never / n),
      pct(c.dropped / n),
      pct(c.tick / n),
      pct(c.strum / n),
      o.offset,
      `${info.kind}${info.swing ? " + swing mark" : ""}`,
      shares || "–",
      `${info.tempo} ${info.meter} vs ${info.truthTempo} ${info.truthMeter}`,
      info.gridApplied
        ? "yes"
        : "NO (no analysis: grid not passed by bench.ts write)",
    ]);
  }
md.push(
  "## Per clip\n\n" +
    table(
      [
        "Clip",
        "Src",
        "Truth notes",
        "bench page %",
        "right %",
        "precision %",
        "never %",
        "dropped %",
        "tick-off %",
        "strum-coll. %",
        "Offset (beats)",
        "Grid kind chosen",
        "Per-beat subdivision share (beats with a note)",
        "Tempo, meter written vs truth",
        "Truth grid applied",
      ],
      clipRows,
    ) +
    "\n\nbench page % and right % are equal by construction (checked). Subdivision share is over the beats that hold a note in the pulse's own reading (`readings`/`choose`, recomputed as findRhythm does; tempo, meter and swing were checked equal to the score's).",
);

// Histogram
const histRows: (string | number)[][] = [];
const hist = (rs: NoteRec[]) => {
  const m = new Map<string, number>();
  for (const r of rs) {
    const d = r.d!;
    const k =
      d % 3 === 0 && Math.abs(d) <= 24
        ? `${d / 3 >= 0 ? "+" : ""}${d / 3} sixteenths`
        : Math.abs(d) <= 12
          ? `${d >= 0 ? "+" : ""}${d} ticks (not a sixteenth)`
          : "beyond ±12 ticks (" +
            (d % 12 === 0 ? "whole beats" : "other") +
            ")";
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  return m;
};
const hkeys = new Set<string>();
const hs = new Map<string, Map<string, number>>();
for (const s of SYS)
  for (const m of ["comp", "solo"] as const)
    for (const b of ["tick-off", "strum-collapsed"] as const) {
      const rs = mainRecs(s, m).filter((r) => r.bucket === b);
      if (!rs.length) continue;
      const hh = hist(rs);
      hs.set(`${SNAME[s]} ${m} ${b}`, hh);
      for (const k of hh.keys()) hkeys.add(k);
    }
const order = (k: string) => {
  const m = /^([+-]?\d+) /.exec(k);
  return k.startsWith("beyond")
    ? 999
    : m
      ? Number(m[1]) * (k.includes("sixteenths") ? 3 : 1)
      : 0;
};
for (const k of [...hkeys].sort((a, b) => order(a) - order(b)))
  histRows.push([k, ...[...hs.keys()].map((g) => hs.get(g)!.get(k) ?? 0)]);
md.push(
  "## Tick differences (written − truth, in sixteenths; 1 sixteenth = 3 ticks)\n\n" +
    table(["Difference", ...hs.keys()], histRows) +
    "\n\nCounts of notes. Differences are written tick (after the whole-beat offset) minus the truth tick the note was assigned; a bar boundary does not matter here.",
);

// Extras
const exKinds = new Set(extraRecs.map((e) => e.kind));
md.push(
  "## Written notes with no truth note (extras)\n\n" +
    table(
      [
        "Kind",
        ...SYS.flatMap((s) =>
          (["comp", "solo"] as const).map((m) => `${SNAME[s]} ${m}`),
        ),
      ],
      [...exKinds]
        .sort()
        .map((k) => [
          k,
          ...SYS.flatMap((s) =>
            (["comp", "solo"] as const).map(
              (m) =>
                extraRecs.filter(
                  (e) => e.kind === k && e.system === s && e.mode === m,
                ).length,
            ),
          ),
        ]),
    ) +
    "\n\nTotals written per group for scale: " +
    SYS.flatMap((s) =>
      (["comp", "solo"] as const).map(
        (m) =>
          `${SNAME[s]} ${m} ${all
            .filter(
              (o) =>
                o.score &&
                o.recs[0]?.system === s &&
                o.recs[0]?.mode === m &&
                o.recs[0]?.variant === mainVariant(m),
            )
            .reduce((t, o) => t + o.written.length, 0)}`,
      ),
    ).join(", ") +
    ".",
);

// 1. Player vs click
const offRows = offs.map((o) => [
  o.clip,
  o.n,
  o.med.toFixed(1),
  `${o.q1.toFixed(1)} to ${o.q3.toFixed(1)}`,
  (o.q3 - o.q1).toFixed(1),
  o.changed,
  (() => {
    const s = shifts.filter((x) => x.clip === o.clip);
    const O = s.find((x) => x.system === "oracle")!;
    return `${pct(O.before)} → ${pct(O.after)}`;
  })(),
  (() => {
    const A = shifts.find(
      (x) => x.clip === o.clip && x.system === "basic-pitch",
    )!;
    return `${pct(A.before)} → ${pct(A.after)}`;
  })(),
]);
const grpOff = (label: string, f: (r: NoteRec) => boolean) => {
  const xs = recs
    .filter(
      (r) => r.system === "oracle" && r.variant === mainVariant(r.mode) && f(r),
    )
    .map((r) => r.offMs);
  return [
    label,
    xs.length,
    quant(xs, 0.5).toFixed(1),
    `${quant(xs, 0.25).toFixed(1)} to ${quant(xs, 0.75).toFixed(1)}`,
    (quant(xs, 0.75) - quant(xs, 0.25)).toFixed(1),
  ];
};
const shiftMean = (s: Sys, m: "comp" | "solo" | "all") => {
  const xs = shifts.filter(
    (x) => x.system === s && (m === "all" || x.mode === m),
  );
  return `${pct(mean(xs.map((x) => x.before)))} → ${pct(mean(xs.map((x) => x.after)))}`;
};
md.push(
  "## Player against the click\n\nOffset = a truth note's onset minus the time of the truth tick it was assigned, in ms (positive = played late), over all truth notes. The writer's right share with the notes shifted by minus each clip's median (truth beats and truth ticks unchanged) is `before → after` (mean over clips, `right` = bench page %).\n\n" +
    table(
      ["Group", "Notes", "Median ms", "IQR ms (Q1 to Q3)", "IQR width"],
      [
        grpOff("all", () => true),
        grpOff("comp", (r) => r.mode === "comp"),
        grpOff("solo", (r) => r.mode === "solo"),
        ...Object.keys(STYLE_NAME).map((st) =>
          grpOff(STYLE_NAME[st]!, (r) => r.style === st),
        ),
      ],
    ) +
    "\n\n" +
    table(
      [
        "Group",
        "O right % shifted",
        "A right % shifted",
        "truth notes changing tick after minus-median",
      ],
      (["all", "comp", "solo"] as const).map((m) => {
        const os = offs.filter((o) => m === "all" || o.mode === m);
        const tot = os.reduce((t, o) => t + o.n, 0);
        const ch = os.reduce((t, o) => t + o.changed, 0);
        return [
          m,
          shiftMean("oracle", m),
          shiftMean("basic-pitch", m),
          `${ch} of ${tot} (${pct(ch / tot)}%)`,
        ];
      }),
    ) +
    "\n\n" +
    table(
      [
        "Clip",
        "Notes",
        "Median ms",
        "IQR ms",
        "IQR width",
        "Notes changing tick",
        "O right shifted",
        "A right shifted",
      ],
      offRows,
    ),
);

// 2. Variants
const varRows: (string | number)[][] = [];
for (const s of SYS)
  for (const v of ["chords+strums", "piano", "line"] as Variant[]) {
    const rs = sel(
      (r) => r.system === s && r.mode === "comp" && r.variant === v,
    );
    varRows.push(row(`${SNAME[s]} comp, ${v}`, rs));
  }
const chordCats = new Set<string>();
for (const r of recs) if (r.chordCat) chordCats.add(r.chordCat);
md.push(
  "## Comp clips: chord reduction against tick placement\n\nThe same 12 comp clips, truth grid, written three ways: layout chords with strums (the app's), piano (every note placed, no chord reduction) and line (one note a moment).\n\n" +
    table(BHEAD, varRows) +
    "\n\n### Chords + strums: what the chord reduction did to each truth note\n\nA truth note's half bar's written chord = the pitches of written notes that overlap that half bar (written frame, `score.tickAt` of its played time).\n\n" +
    table(
      ["Category (share of all truth notes)", "O comp", "A comp"],
      [...chordCats].sort().map((k) => [
        k,
        ...SYS.map((s) => {
          const rs = sel(
            (r) =>
              r.system === s &&
              r.mode === "comp" &&
              r.variant === "chords+strums",
          );
          return pct(rs.filter((r) => r.chordCat === k).length / rs.length);
        }),
      ]),
    ),
);

// 3. Confusion
const cfRows: (string | number)[][] = [];
for (const sys of ["O", "A"])
  for (const m of ["comp", "solo"]) {
    md.push;
    for (const nd of NEEDED)
      cfRows.push([
        `${sys} ${m}`,
        nd,
        ...CHOSEN.map((ch) => {
          const c = confusion.get(`${nd}|${ch}|${sys}|${m}`);
          return c ? `${c.beats} / ${c.notes} / ${c.lost}` : "";
        }),
      ]);
  }
md.push(
  "## Grid needed against grid chosen, per beat\n\nPer truth beat that holds a truth note: rows are the grid the truth notes of that beat need (their ticks within the beat; `late eighth only` = a note at 2/3 or 1/3 of the beat and nothing finer); columns the subdivision rhythm.ts chose for that beat. Cells: beats / truth notes / notes not `right`. For comp (chords + strums) the chosen grid is the one the strums were placed with (strum moments read again on the pulse, as `rhythm.place` does); for solo the pulse's own reading.\n\n" +
    table(["Source, mode", "Needed", ...CHOSEN], cfRows),
);
{
  const lost = new Map<string, number>();
  for (const r of recs)
    if (r.bucket === "tick-off" && r.variant === mainVariant(r.mode)) {
      const m = / @(.*)$/.exec(r.sub);
      const k = `${SNAME[r.system]} ${r.mode}|${m ? m[1] : "–"}`;
      lost.set(k, (lost.get(k) ?? 0) + 1);
    }
  const chosen = [
    ...new Set([...lost.keys()].map((k) => k.split("|")[1]!)),
  ].sort();
  md.push(
    "### Tick-off notes by the grid chosen for their beat\n\n" +
      table(
        ["Chosen grid", "O comp", "O solo", "A comp", "A solo"],
        chosen.map((c) => [
          c,
          ...["O comp", "O solo", "A comp", "A solo"].map(
            (g) => lost.get(`${g}|${c}`) ?? 0,
          ),
        ]),
      ),
  );
}

// Worst clips with sketches
const sketchOf = (o: ClipOut, truth: Truth, bars: [number, number]) => {
  const lines: string[] = [];
  const tn = truth.notes;
  const byBar = (
    items: { g: number; midi: number; per: number }[],
    b: number,
  ) => {
    const at = new Map<number, number[]>();
    for (const it of items)
      if (Math.floor(it.g / it.per) === b)
        (
          at.get(mod(it.g, it.per)) ??
          at.set(mod(it.g, it.per), []).get(mod(it.g, it.per))!
        ).push(it.midi);
    return [...at.entries()]
      .sort((x, y) => x[0] - y[0])
      .map(
        ([t, m]) => `${t}:${[...new Set(m)].sort((x, y) => x - y).join(".")}`,
      )
      .join(" ");
  };
  const T = tn.map((_, i) => ({
    g: o.refTicks[i]!.tick,
    midi: tn[i]!.midi,
    per: 48,
  }));
  const Wn = o.written.map((w) => ({ g: w.g, midi: w.midi, per: o.perBar }));
  for (let b = bars[0]; b <= bars[1]; b++) {
    lines.push(`bar ${b + 1}  truth: ${byBar(T, b) || "–"}`);
    lines.push(`       written: ${byBar(Wn, b) || "–"}`);
  }
  return lines.join("\n");
};
md.push(
  "## The three worst clips per mode (by O's right share), 6 typical bars each",
);
for (const m of ["comp", "solo"] as const) {
  const worst = clips
    .filter((c) => c.mode === m)
    .map((c) => ({ c, o: outs.get(keyOf(c.id, "oracle", mainVariant(m)))! }))
    .sort((a, b) => a.o.rightShare - b.o.rightShare)
    .slice(0, 3);
  for (const { c, o } of worst) {
    const truth = readTruth(c.id);
    const perBar = new Map<number, { n: number; wrong: number }>();
    o.recs.forEach((r, i) => {
      const b = Math.floor(o.refTicks[i]!.tick / 48);
      const e = perBar.get(b) ?? { n: 0, wrong: 0 };
      e.n++;
      if (r.bucket !== "right") e.wrong++;
      perBar.set(b, e);
    });
    const overall = 1 - o.rightShare;
    let pick: [number, number] | null = null;
    let gap = Infinity;
    const keys = [...perBar.keys()].sort((a, b) => a - b);
    for (const b0 of keys) {
      let n = 0,
        wrong = 0,
        full = true;
      for (let b = b0; b < b0 + 6; b++) {
        if (!perBar.get(b)) full = false;
        n += perBar.get(b)?.n ?? 0;
        wrong += perBar.get(b)?.wrong ?? 0;
      }
      if (n < 8 || !full) continue;
      const g = Math.abs(wrong / n - overall);
      if (g < gap) {
        gap = g;
        pick = [b0, b0 + 5];
      }
    }
    const info = clipInfo.get(`${c.id}|O`)!;
    md.push(
      `### ${c.id} (${m}; O right ${pct(o.rightShare, 0)}%, ${info.kind}${info.swing ? " swing" : ""}, written ${info.tempo} ${info.meter} vs truth ${info.truthTempo} ${info.truthMeter}, offset ${o.offset} beats)\n\nTicks are 12 to a quarter; each cell \`tick:pitches\` (MIDI); bars are the truth's from its first downbeat, written positions after the offset.\n\n\`\`\`\n${pick ? sketchOf(o, truth, pick) : "(no window)"}\n\`\`\``,
    );
  }
}

// Notes on the checks
md.push(
  `## Checks\n\n- right == bench.ts page for all ${all.length} clip/system/variant runs (script throws otherwise).\n- Clips where bench.ts's \`write\` could not pass the truth grid (no app analysis): ${
    [...clipInfo.entries()]
      .filter(([, v]) => !v.gridApplied)
      .map(([k]) => k)
      .join(", ") || "none"
  }.\n- Written notes without a played time (held chords): ${all.reduce((t, o) => t + o.timeless, 0)} (their time is \`timeOf(start)\`).\n- Right matches whose played time is more than 60 ms from the truth onset (bench's page ignores time): ${all.reduce((t, o) => t + o.rightFarTime, 0)} of ${all.reduce((t, o) => t + o.recs.filter((r) => r.bucket === "right").length, 0)}.`,
);
writeFileSync(join(HERE, "errors.md"), md.join("\n\n") + "\n");
console.log("wrote errors.md");
