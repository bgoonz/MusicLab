/**
 * Where the GuitarSet page errors go, with the TRUE beats and downbeats handed to the writer as the known
 * grid (ScoreOptions.grid; bench.ts `write` with KNOWN_GRID=1).
 *
 *   npx tsx tests/bench/guitarset/errors.ts                       # writes errors.md (reads only caches; never runs a model)
 *   npx tsx tests/bench/guitarset/errors.ts --struck=0.6:0.4,none  # system A's struck notes (lines.struck): one column group per value
 *
 * --struck: `none` = no struck notes (an old host), `onset:frame` = Basic Pitch decoded with those settings
 * (shortest 5); default 0.6:0.4, the first value is the one the detailed sections are for. A's `notes` stay the
 * app's own decode; O, B, C, D send their own notes as struck (precise sources).
 *
 * Sources: O (the truth notes), A (Basic Pitch, from the cache), B, C, D.
 * Every truth note lands in exactly one bucket (see errors.md). The `right` bucket is bench.ts's own page
 * metric (same bar, same accepted tick, same MIDI, after the same whole-beat offset); this file recomputes it
 * on its own and fails loudly when the two ever disagree (best shift and fixed origin both).
 * Makes no sound.
 */
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { TranscribedNote } from "@practice-lab/protocol";
import { joinNotes, pickLine } from "../../../packages/sdk/src/song/rhythm/lines";
import {
  choose,
  moments,
  readings,
  type Reading,
} from "../../../packages/sdk/src/song/rhythm/rhythm";
import {
  songScore,
  splitHands,
  type SongScore,
} from "../../../packages/sdk/src/song/score";
import { barTicks } from "../../../packages/sdk/src/song/types";
import {
  beatF,
  beatThis,
  compOptions,
  DEFAULT_STRUCK,
  hear,
  manifest,
  muscriptorRun,
  muscriptorScore,
  noteMetrics,
  parseStruck,
  struckName,
  feel,
  pageMetrics,
  spellings,
  swung,
  truthAttacks,
  truthTick,
  withGrid,
  write,
  type Heard,
} from "./bench";
import { runTaps, tapsBlock, type TapClip } from "./taps";
import { CACHE, STYLE_NAME, audioPath, readTruth, type Truth } from "./clips";

process.env.KNOWN_GRID = "1";
const HERE = import.meta.dirname;

type Sys =
  | "oracle"
  | "basic-pitch"
  | "guitar-gaps"
  | "dettato"
  | "yourmt3"
  | "muscriptor-small"
  | "muscriptor-medium";
/** MuScriptor sizes with all 24 clips cached (E1 is small; medium joins as E1m when it was run). */
const MSIZES = (["small", "medium"] as const).filter((z) =>
  manifest.run.every((c) =>
    existsSync(join(CACHE, `muscriptor-${z}`, `${c.id}.json`)),
  ),
);
const SYS: Sys[] = [
  "oracle",
  "basic-pitch",
  "guitar-gaps",
  "dettato",
  "yourmt3",
  ...MSIZES.map((z) => `muscriptor-${z}` as Sys),
];
const SNAME: Record<Sys, string> = {
  oracle: "O",
  "basic-pitch": "A",
  "guitar-gaps": "B",
  dettato: "C",
  yourmt3: "D",
  "muscriptor-small": "E1",
  "muscriptor-medium": "E1m",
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
  swungN: number; // truth notes that are swung eighths (accept written tick 6 or 8)
  six: number; // of those, right at written tick 6
  eight: number; // right at written tick 8
  tripletFeel: boolean;
  swingMarked: boolean;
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
  const raw = truth.notes.map((n) => truthTick(truth, n.time, triplet));
  // Acceptable spellings, recomputed here on their own (bench.ts has them in `spellings`): a late triplet
  // eighth (tick 8) in a beat with no tick 4 is a swung eighth, and written 6 or 8 are both right.
  const has4 = new Set(
    raw.filter((t) => mod(t, 12) === 4).map((t) => Math.floor(t / 12)),
  );
  const acc = raw.map((t) =>
    triplet && mod(t, 12) === 8 && !has4.has(Math.floor(t / 12))
      ? [t, t - 2]
      : [t],
  );
  const pos = (g: number, per: number) =>
    `${Math.floor(g / per)}:${mod(g, per)}`;
  const flat = score.parts.flatMap((p) => p.notes);
  /** Truth notes right at one whole-beat offset: the key used (bar:tick:midi) and the accepted tick it was. */
  const hitsAt = (off: number) => {
    const pool = new Map<string, number>();
    for (const n of flat) {
      const k = `${pos(n.start + off * 12, perBar)}:${n.midi}`;
      pool.set(k, (pool.get(k) ?? 0) + 1);
    }
    const keyOf: (string | null)[] = [];
    const tickOf: (number | null)[] = [];
    let hit = 0,
      six = 0,
      eight = 0;
    truth.notes.forEach((t, i) => {
      keyOf[i] = null;
      tickOf[i] = null;
      for (const tick of acc[i]!) {
        const k = `${pos(tick, 48)}:${t.midi}`;
        const c = pool.get(k) ?? 0;
        if (!c) continue;
        hit++;
        pool.set(k, c - 1);
        keyOf[i] = k;
        tickOf[i] = tick;
        if (acc[i]!.length > 1) tick === acc[i]![0] ? eight++ : six++;
        break;
      }
    });
    return { hit, six, eight, keyOf, tickOf };
  };
  const ref = raw.map((t, i) => ({ tick: t, midi: truth.notes[i]!.midi }));
  // The whole-beat offset: the same search as bench.ts pageMetrics.
  let best = { exact: -1, offset: 0 };
  for (let o = -8; o <= 8; o++) {
    const hit = hitsAt(o).hit;
    if (hit > best.exact) best = { exact: hit, offset: o };
  }
  if (
    best.offset !== page.offset ||
    Math.abs(best.exact / ref.length - page.exact) > 1e-12
  )
    throw new Error(
      `${clip.id} ${system} ${variant}: bucket "right" ${best.exact}/${ref.length} offset ${best.offset} differs from bench.ts page ${page.exact} offset ${page.offset}`,
    );
  // The fixed origin, on its own: minus the written tick at the truth's first downbeat time, to a whole beat.
  const t0 = tickTime(truth, 0);
  const fixedTick = score.tickAt ? score.tickAt(t0) : NaN;
  const fixedOffset = Number.isFinite(fixedTick)
    ? Math.max(-8, Math.min(8, -Math.round(fixedTick / 12)))
    : 0;
  const fx = hitsAt(fixedOffset);
  if (fixedOffset !== page.fixedOffset || fx.hit !== page.fixed.hit)
    throw new Error(
      `${clip.id} ${system} ${variant}: fixed origin ${fx.hit} at ${fixedOffset} differs from bench.ts ${page.fixed.hit} at ${page.fixedOffset}`,
    );
  const o = best.offset;
  const bestHits = hitsAt(o);
  if (bestHits.six !== page.best.six || bestHits.eight !== page.best.eight)
    throw new Error(`${clip.id}: swung-eighth spellings differ from bench.ts`);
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
  bestHits.keyOf.forEach((k, i) => {
    if (k) (byTruthKey.get(k) ?? byTruthKey.set(k, []).get(k)!).push(i);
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
  /** The accepted tick nearest to a written tick (the truth's own tick when right). */
  const nearTick = (i: number, g: number) =>
    acc[i]!.reduce((a, b) => (Math.abs(b - g) < Math.abs(a - g) ? b : a));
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
    const d = w.g - nearTick(i, w.g);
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
    const t12 = mod(nearTick(i, w.g), 12);
    const w12 = mod(w.g, 12);
    let sub: string;
    if (d % 48 === 0) sub = "whole bar(s) off";
    else if (d % 12 === 0) sub = "whole beat(s) off";
    else if (acc[i]!.length > 1)
      sub = "swung eighth: written somewhere other than tick 6 or 8";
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
    swungN: acc.filter((a) => a.length > 1).length,
    six: bestHits.six,
    eight: bestHits.eight,
    tripletFeel: triplet,
    swingMarked: sc,
    rightShare: best.exact / ref.length,
    score,
    refTicks: ref.map((r, i) => ({ ...r, tick: bestHits.tickOf[i] ?? r.tick })),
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

// --struck=0.6:0.4,none : one run per value (system A's lines.struck); the first is the one the details are for.
const argStruck = process.argv.find((a) => a.startsWith("--struck="));
const polys = parseStruck(argStruck?.slice("--struck=".length));
const pname = struckName;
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

/** Page scores summed over clips, per poly index x system x mode x grid (main variant). */
interface Agg {
  truthN: number;
  attackN: number;
  bestHit: number;
  bestWritten: number;
  fixHit: number;
  fixWritten: number;
  aBestHit: number;
  aBestWritten: number;
  aFixHit: number;
  aFixWritten: number;
}
const agg = new Map<string, Agg>();
/** Fixed-origin page and attack scores per clip: `${clip}|${system key}|${grid}`. */
const clipPages = new Map<
  string,
  {
    truthN: number;
    attackN: number;
    hit: number;
    written: number;
    aHit: number;
    aWritten: number;
  }
>();
const addAgg = (
  pi: number,
  system: string,
  mode: "comp" | "solo",
  grid: "truth" | "own",
  page: ReturnType<typeof pageMetrics> | null,
  truthN: number,
  attackN: number,
  clip = "",
) => {
  if (pi === 0 && clip)
    clipPages.set(`${clip}|${system}|${grid}`, {
      truthN,
      attackN,
      hit: page?.fixed.hit ?? 0,
      written: page?.fixed.written ?? 0,
      aHit: page?.fixed.attackHit ?? 0,
      aWritten: page?.fixed.attackWritten ?? 0,
    });
  const k = `${pi}|${system}|${mode}|${grid}`;
  const c = agg.get(k) ?? {
    truthN: 0,
    attackN: 0,
    bestHit: 0,
    bestWritten: 0,
    fixHit: 0,
    fixWritten: 0,
    aBestHit: 0,
    aBestWritten: 0,
    aFixHit: 0,
    aFixWritten: 0,
  };
  c.truthN += truthN;
  c.attackN += attackN;
  if (page) {
    c.bestHit += page.best.hit;
    c.bestWritten += page.best.written;
    c.fixHit += page.fixed.hit;
    c.fixWritten += page.fixed.written;
    c.aBestHit += page.attackBest.attackHit;
    c.aBestWritten += page.attackBest.attackWritten;
    c.aFixHit += page.fixed.attackHit;
    c.aFixWritten += page.fixed.attackWritten;
  }
  agg.set(k, c);
};
/** System A's page per clip, fixed against best shift (default decode, both grids). */
interface ClipFix {
  clip: string;
  mode: "comp" | "solo";
  grid: "truth" | "own";
  truthN: number;
  bestOffset: number;
  bestHit: number;
  fixedOffset: number;
  fixedTick: number;
  fixedHit: number;
  attackN: number;
  aBestOffset: number;
  aBestHit: number;
  aFixHit: number;
  swing: boolean;
  failed: boolean;
}
const clipFix: ClipFix[] = [];
const mFailed: string[] = [];
const e3Info: {
  clip: string;
  size: string;
  meter: number | null;
  fixedOffset: number;
  fixedTick: number;
}[] = [];
const ownFailed: string[] = [];
for (const [pi, poly] of polys.entries()) {
  for (const { clip, truth, h: h0, rawTicks, med } of loaded) {
    const comp = clip.mode === "comp";
    // Another struck decode: only system A changes, so only A is written again.
    const h = h0;
    const sp = spellings(truth);
    const attackN = truthAttacks(truth, sp.raw).length;
    const variants: Variant[] = !comp
      ? ["line"]
      : pi === 0
        ? ["chords+strums", "piano", "line"]
        : ["chords+strums"];
    for (const system of pi === 0 ? SYS : (["basic-pitch"] as Sys[])) {
      const notes = h.notes[system]!;
      for (const variant of variants) {
        const options: Options =
          variant === "chords+strums"
            ? compOptions(h, system, poly)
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
          addAgg(
            pi,
            system,
            clip.mode,
            "truth",
            page,
            truth.notes.length,
            attackN,
            clip.id,
          );
          // The same, with the app's own beats (no known grid).
          let own: ReturnType<typeof pageMetrics> | null = null;
          try {
            const oscore = write(notes, h, "own", truth, null, options);
            if (oscore) own = pageMetrics(truth, oscore, clip.style, comp);
          } catch {
            own = null;
          }
          if (!own) ownFailed.push(`${clip.id} ${SNAME[system]}`);
          addAgg(
            pi,
            system,
            clip.mode,
            "own",
            own,
            truth.notes.length,
            attackN,
            clip.id,
          );
          if (pi === 0 && system === "basic-pitch")
            for (const [grid, pg] of [
              ["truth", page],
              ["own", own],
            ] as const)
              clipFix.push({
                clip: clip.id,
                mode: clip.mode,
                grid,
                truthN: truth.notes.length,
                bestOffset: pg?.best.offset ?? NaN,
                bestHit: pg?.best.hit ?? 0,
                fixedOffset: pg?.fixedOffset ?? NaN,
                fixedTick: pg?.fixedTick ?? NaN,
                fixedHit: pg?.fixed.hit ?? 0,
                attackN,
                aBestOffset: pg?.attackBest.offset ?? NaN,
                aBestHit: pg?.attackBest.attackHit ?? 0,
                aFixHit: pg?.fixed.attackHit ?? 0,
                swing: pg?.swingMarked ?? false,
                failed: !pg,
              });
        }
        if (pi > 0) continue;
        // What the writer reads in the strum layout: the struck notes when it has them.
        const read =
          variant === "chords+strums" && options?.lines?.struck
            ? options.lines.struck
            : notes;
        const o = analyse(
          clip,
          system,
          variant,
          truth,
          h,
          read,
          joinNotes(read),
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
          read,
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
          const sOptions: Options = options?.lines
            ? {
                ...options,
                lines: {
                  solo: sh(options.lines.solo),
                  melody: [],
                  bass: [],
                  ...(options.lines.struck
                    ? { struck: sh(options.lines.struck) }
                    : {}),
                },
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
    if (pi === 0)
      for (const size of MSIZES) {
        // E2: its notes through our writer with ITS OWN grid (regularised Beat This! beats, bar lines from its
        // fitted meter and first downbeat) as the known grid. E3: its own quantised MIDI as the page, no writer.
        const sys = `muscriptor-${size}` as Sys;
        const run = muscriptorRun(clip.id, size)!;
        const options: Options = comp
          ? compOptions(h, sys, poly)
          : { layout: "line" };
        let page2: ReturnType<typeof pageMetrics> | null = null;
        try {
          const sc = write(
            h.notes[sys]!,
            h,
            "beat-this",
            truth,
            {
              beats: run.beats,
              downbeats: run.downbeats,
            },
            options,
          );
          if (sc) page2 = pageMetrics(truth, sc, clip.style, comp);
        } catch {
          page2 = null;
        }
        if (!page2) mFailed.push(`${clip.id} E2 ${size}`);
        const sc3 = muscriptorScore(clip.id, size);
        const page3 = sc3 ? pageMetrics(truth, sc3, clip.style, comp) : null;
        if (!page3) mFailed.push(`${clip.id} E3 ${size}`);
        else
          e3Info.push({
            clip: clip.id,
            size,
            meter: run.meter,
            fixedOffset: page3.fixedOffset,
            fixedTick: page3.fixedTick,
          });
        const sp2 = spellings(truth);
        const attackN2 = truthAttacks(truth, sp2.raw).length;
        for (const [key, pg] of [
          [`${sys}:grid`, page2],
          [`${sys}:page`, page3],
        ] as const)
          addAgg(
            0,
            key,
            clip.mode,
            "truth",
            pg,
            truth.notes.length,
            attackN2,
            clip.id,
          );
      }
    console.log(`${pname(poly)}`, clip.id, "done");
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
const rpf = (hit: number, truth: number, written: number) => {
  const r = truth ? hit / truth : 0;
  const p = written ? hit / written : 0;
  return { r, p, f: f1(r, p) };
};
const cell3 = (x: { r: number; p: number; f: number }) =>
  `${pct(x.r)} / ${pct(x.p)} / ${pct(x.f)}`;
/** The rows of the comparison tables: one per system, and per decode for system A. */
const SROWS: { s: Sys; pi: number; label: string }[] = [
  { s: "oracle", pi: 0, label: "O truth notes" },
  ...polys.map((p, pi) => ({
    s: "basic-pitch" as Sys,
    pi,
    label: `A Basic Pitch, ${pname(p)}`,
  })),
  { s: "guitar-gaps", pi: 0, label: "B guitar-gaps" },
  { s: "dettato", pi: 0, label: "C Dettato" },
  { s: "yourmt3", pi: 0, label: "D YourMT3+" },
  ...MSIZES.flatMap((z) => [
    {
      s: `muscriptor-${z}` as Sys,
      pi: 0,
      label: `E1${z === "small" ? "" : "m"} MuScriptor ${z}, our writer`,
    },
    {
      s: `muscriptor-${z}:grid` as Sys,
      pi: 0,
      label: `E2${z === "small" ? "" : "m"} MuScriptor ${z}, our writer, its own grid`,
    },
    {
      s: `muscriptor-${z}:page` as Sys,
      pi: 0,
      label: `E3${z === "small" ? "" : "m"} MuScriptor ${z}, its own page`,
    },
  ]),
];
const aggOf = (pi: number, s: Sys, m: "comp" | "solo", g: "truth" | "own") =>
  agg.get(`${pi}|${s}|${m}|${g}`);
const scoresOf = (c: Agg) => ({
  best: rpf(c.bestHit, c.truthN, c.bestWritten),
  fixed: rpf(c.fixHit, c.truthN, c.fixWritten),
  aBest: rpf(c.aBestHit, c.attackN, c.aBestWritten),
  aFixed: rpf(c.aFixHit, c.attackN, c.aFixWritten),
});
const topCompact = table(
  [
    "System",
    "Mode",
    "page fixed R",
    "P",
    "F1",
    "attacks fixed R",
    "P",
    "F1",
    "own beats: page best-shift F1",
    "page fixed F1",
    "attacks fixed F1",
  ],
  SROWS.flatMap((r) =>
    (["comp", "solo"] as const).map((m) => {
      const t = scoresOf(aggOf(r.pi, r.s, m, "truth")!);
      const oa = aggOf(r.pi, r.s, m, "own");
      const o = oa ? scoresOf(oa) : null;
      return [
        r.label,
        m,
        pct(t.fixed.r),
        pct(t.fixed.p),
        pct(t.fixed.f),
        pct(t.aFixed.r),
        pct(t.aFixed.p),
        pct(t.aFixed.f),
        o ? pct(o.best.f) : "–",
        o ? pct(o.fixed.f) : "–",
        o ? pct(o.aFixed.f) : "–",
      ];
    }),
  ),
);
const fullTable = (g: "truth" | "own") =>
  table(
    [
      "System",
      "Mode",
      "Truth notes / attacks",
      "page best shift R / P / F1 %",
      "page fixed R / P / F1 %",
      "attacks best shift R / P / F1 %",
      "attacks fixed R / P / F1 %",
    ],
    SROWS.flatMap((r) =>
      (["comp", "solo"] as const).flatMap((m) => {
        const c = aggOf(r.pi, r.s, m, g);
        if (!c) return [];
        const x = scoresOf(c);
        return [
          [
            r.label,
            m,
            `${c.truthN} / ${c.attackN}`,
            cell3(x.best),
            cell3(x.fixed),
            cell3(x.aBest),
            cell3(x.aFixed),
          ],
        ];
      }),
    ),
  );
const clipFixRows = (g: "truth" | "own") =>
  clipFix
    .filter((c) => c.grid === g)
    .map((c) => [
      c.clip,
      c.mode,
      c.truthN,
      c.failed ? "no score" : `${c.bestOffset}`,
      pct(c.bestHit / c.truthN),
      c.failed
        ? "–"
        : `${c.fixedOffset} (written tick ${c.fixedTick.toFixed(1)})`,
      pct(c.fixedHit / c.truthN),
      c.aBestOffset,
      pct(c.aBestHit / c.attackN),
      pct(c.aFixHit / c.attackN),
      c.swing ? "yes" : "",
    ]);
const CLIPFIX_HEAD = [
  "Clip",
  "Mode",
  "Truth notes",
  "best shift (beats)",
  "page best-shift recall %",
  "fixed offset (beats)",
  "page fixed recall %",
  "attacks best shift (beats)",
  "attacks best-shift recall %",
  "attacks fixed recall %",
  "swing mark",
];
/** The marking is a property of the score: triplet-feel clips marked swing, and where the swung eighths went. */
const swingRows = SYS.flatMap((s) =>
  (["comp", "solo"] as const).map((m) => {
    const os = all.filter(
      (o) =>
        o.recs[0]?.system === s &&
        o.recs[0]?.mode === m &&
        o.recs[0]?.variant === mainVariant(m),
    );
    const tri = os.filter((o) => o.tripletFeel);
    const n = tri.reduce((t, o) => t + o.swungN, 0);
    const six = tri.reduce((t, o) => t + o.six, 0);
    const eight = tri.reduce((t, o) => t + o.eight, 0);
    return [
      `${SNAME[s]} ${m}`,
      `${tri.length} of ${os.length}`,
      tri.filter((o) => o.swingMarked).length,
      n,
      six,
      eight,
      n - six - eight,
    ];
  }),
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
  `# Where the GuitarSet page errors go (true beats as the known grid)\n\n${topCompact}\n\nR / P / F1 in %, summed over the 24 clips (comp: chords + strums, solo: line); F1 from the summed recall and precision. **page** = a note is right when a written note of its pitch sits at its (bar, tick); **attacks** = pitch ignored: a truth attack (truth onsets within 45 ms of the group's first onset are one attack, its tick is the one most of its notes were assigned) is right when a written tick is there; attack precision = right attacks / distinct written ticks in the bars the truth covers (a held chord's start counts as a written attack in comp). **fixed** = the written score's bars are used as they are (whole-beat offset from the score's own time map, see below); **best shift** = the best of the whole-beat offsets -8 to 8, which forgives a score whose bars are shifted. The left block gives the writer the true beats and downbeats as a known grid; the **own beats** block gives it the app's own analysis and map as hints (no known grid). Rows for system A are one per struck setting (\`--struck=\`; \`lines.struck\` is what Song Studio writes a strum from, \`none\` = an old host that sends none); A in solo mode is the app's \`decodeLine\`, which that setting does not change, so its solo rows repeat. A's \`notes\` are the app's own decode; B, C, D and O send their own notes as struck.\n\n## How the scores are made\n\n**Acceptable spellings.** In a clip whose measured feel is triplet, a truth note at tick 8 of a beat in which NO truth note sits at tick 4 is a swung eighth: a written note of its pitch at tick 6 OR tick 8 counts (still one written note per truth note). A truth note at tick 8 in a beat that has a truth note at tick 4 is a real triplet: only tick 8. Straight-feel clips: only the truth tick. This no longer depends on whether the writer marked the score swing; the marking is reported on its own (table below).\n\n**Fixed origin.** The written score counts ticks from its first full bar line (\`pickup\` ticks before it are negative); the truth counts them from its first downbeat (truth tick 0 = \`truth.beats[barBeats[0]]\`). \`score.tickAt(t)\` gives the written tick (a fraction) that second \`t\` falls on, shifts for pickups and intros included. With T = \`tickAt(time of the truth's first downbeat)\`, the fixed offset is minus T rounded to a whole beat of 12 ticks (clamped to -8 to 8 beats, as the search is), i.e. written tick + offset x 12 = truth tick, with written bar 1 beat 1 = the truth's if T is 0. Offset 0 in this sense means the written bar 1 beat 1 is the truth's first downbeat; a score that starts a bar or a beat early or late is scored as shifted, which best shift forgives. The per-clip table shows both offsets.\n\n## Page scores, truth grid (known beats)\n\n${fullTable("truth")}\n\n## Page scores, the app's own beats (hints, no known grid)\n\n${fullTable("own")}${ownFailed.length ? `\n\nThe writer gave no score for: ${ownFailed.join(", ")} (counted as nothing written).` : ""}\n\n## System A per clip: fixed against best shift (${pname(polys[0]!)})\n\nOwn beats:\n\n${table(CLIPFIX_HEAD, clipFixRows("own"))}\n\nTruth grid:\n\n${table(CLIPFIX_HEAD, clipFixRows("truth"))}\n\n## Swung eighths: where they were written, and the swing mark (truth grid)\n\nOnly triplet-feel clips. The swung eighths are the truth notes at tick 8 of a beat with no tick 4; of those that were right, how many sit at written tick 6 and how many at tick 8 (best shift). The mark is a property of the score: how many of the triplet-feel clips the writer marked swing.\n\n${table(["Source, mode", "triplet-feel clips (of all)", "marked swing", "swung eighths in the truth", "right at tick 6", "right at tick 8", "not right"], swingRows)}\n\n` +
    `## The truth's feel per clip (measured, not assumed from the style)\n\nFor each truth onset, x = its fraction of its beat; for a common lean L (-60 to +60 ms, 5 ms steps, subtracted from every onset) the mean distance in ms to the nearest of the straight set {0, 1/4, 1/2, 3/4, 1} and the triplet set {0, 1/3, 2/3, 1}, over onsets whose nearest position in both sets is not the beat itself; each set takes its best L. Triplet feel = triplet error / straight error < 1.2 and at least 5 onsets counted (counted: at the best straight lean / at the best triplet lean). \"unclear\" = ratio from 1.0 to 1.8. The lean is not applied to the truth ticks.\n\n${table(["Clip", "Mode", "Style", "Tempo", "Counted (s / t)", "Straight err ms @ lean ms", "Triplet err ms @ lean ms", "Ratio", "Verdict", "Flag", "Old (style) assumption", "Verdict changed"], feelRows)}\n\n## Summary\n\n${summary.join("\n")}\n\nShares are of all truth notes; the first of the two column groups below counts every note, the second only notes whose truth tick is not a coin flip. Generated by tests/bench/guitarset/errors.ts from the caches; nothing was run through a model.`,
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

// MuScriptor (E): raw notes, beats, runtime and per clip (private reference; see muscriptor.md)
if (MSIZES.length) {
  const modes = [
    ["all", (m: string) => m === m],
    ["comp", (m: string) => m === "comp"],
    ["solo", (m: string) => m === "solo"],
  ] as const;
  const noteSys: [Sys, string][] = SYS.filter((x) => x !== "oracle").map(
    (x) => [x, SNAME[x]] as [Sys, string],
  );
  const noteBody = noteSys.flatMap(([sys, name]) =>
    modes.map(([g, f]) => {
      const ms = loaded
        .filter((l) => f(l.clip.mode))
        .map((l) => noteMetrics(l.truth, l.h.notes[sys]!));
      return [
        name,
        g,
        ms.length,
        pct(mean(ms.map((m) => m.p))),
        pct(mean(ms.map((m) => m.r))),
        pct(mean(ms.map((m) => m.f1))),
        `${Math.round(mean(ms.map((m) => m.est)))}/${Math.round(mean(ms.map((m) => m.ref)))}`,
      ];
    }),
  );
  const rawNotes = `## Raw notes (onset within 50 ms, exact pitch, ends ignored; mean over clips)\n\n${table(["System", "Clips", "n", "P %", "R %", "F1 %", "Notes est/ref per clip"], noteBody)}\n\nA is the app's recall-first decode (\`notes\`), not its struck decode. E1 is MuScriptor${MSIZES.includes("medium") ? " (E1m: medium)" : ""}, all notes it wrote (guitar plus ${loaded.reduce((t, l) => t + (muscriptorRun(l.clip.id, "small")?.notes.filter((n) => n.instrument === "drums").length ?? 0), 0)} drum hits over the 24 clips).`;
  // Beats
  const bsrc = (
    name: string,
    f: (l: Loaded) => { b: number[]; d: number[] } | null,
  ) =>
    modes.map(([g, m]) => {
      const rs = loaded
        .filter((l) => m(l.clip.mode))
        .map((l) => ({ l, x: f(l) }))
        .filter((r) => r.x);
      return [
        name,
        g,
        rs.length,
        pct(mean(rs.map((r) => beatF(r.l.truth.beats, r.x!.b))), 1),
        pct(mean(rs.map((r) => beatF(r.l.truth.downbeats, r.x!.d))), 1),
      ];
    });
  const beatBody = [
    ...bsrc("app analysis", (l) =>
      l.h.analysis
        ? { b: l.h.analysis.beats, d: l.h.map?.bars.map((b) => b.time) ?? [] }
        : null,
    ),
    ...bsrc("Beat This! final0 (cached)", (l) => {
      const b = beatThis(l.clip.id);
      return b ? { b: b.beats, d: b.downbeats } : null;
    }),
    ...MSIZES.flatMap((z) => [
      ...bsrc(
        `E${z === "small" ? "" : "m"} MuScriptor ${z}, Beat This! beats as it ran them`,
        (l) => {
          const r = muscriptorRun(l.clip.id, z)!;
          return { b: r.raw_beats, d: r.raw_downbeats };
        },
      ),
      ...bsrc(
        `E${z === "small" ? "" : "m"} MuScriptor ${z}, its own grid (E2)`,
        (l) => {
          const r = muscriptorRun(l.clip.id, z)!;
          return { b: r.beats, d: r.downbeats };
        },
      ),
    ]),
  ];
  const same = (a: number[], b: number[]) =>
    a.length === b.length && a.every((t, i) => Math.abs(t - b[i]!) < 0.0015);
  const meterNote = MSIZES.map((z) => {
    const rs = loaded.map((l) => ({ l, r: muscriptorRun(l.clip.id, z)! }));
    const ratio = (x: (typeof rs)[number]) => x.r.tempo.bpm / x.l.truth.tempo;
    return `- ${z}: its own grid's meter found on ${rs.filter((x) => x.r.meter).length} of ${rs.length} clips (a bar line every N beats from its first downbeat; no meter = the beat model's own downbeats, and its MIDI has no time signature); its tempo within 4% of the truth's on ${rs.filter((x) => Math.abs(ratio(x) - 1) <= 0.04).length}, half or double on ${rs.filter((x) => Math.abs(ratio(x) - 0.5) <= 0.03 || Math.abs(ratio(x) - 2) <= 0.06).length}; MIDI not quantised (no beat subdivision found) on ${rs.filter((x) => x.r.tempo.beat_subdivision == null).length} clips.`;
  });
  const agreeLines = MSIZES.map((z) => {
    const rs = loaded.map((l) => ({
      c: beatThis(l.clip.id)!,
      r: muscriptorRun(l.clip.id, z)!,
    }));
    return `- ${z}: its raw Beat This! beats equal the cached \`beat-this-final0\` beats (same count, each within 1.5 ms) on ${rs.filter((x) => same(x.c.beats, x.r.raw_beats)).length} of ${rs.length} clips, its raw downbeats on ${rs.filter((x) => same(x.c.downbeats, x.r.raw_downbeats)).length}; beat F of raw against cached ${pct(mean(rs.map((x) => beatF(x.c.beats, x.r.raw_beats))), 1)}%, of its own grid against cached ${pct(mean(rs.map((x) => beatF(x.c.beats, x.r.beats))), 1)}% (downbeat F: ${pct(mean(rs.map((x) => beatF(x.c.downbeats, x.r.raw_downbeats))), 1)}% raw, ${pct(mean(rs.map((x) => beatF(x.c.downbeats, x.r.downbeats))), 1)}% own grid).`;
  });
  const beatBlock = `## Beat sources with MuScriptor (F at ±70 ms, no 5 s trim; mean over clips)\n\n${table(["Source", "Clips", "n", "Beat F %", "Downbeat F %"], beatBody)}\n\n${agreeLines.join("\n")}\n${meterNote.join("\n")}`;
  // Runtime
  const rt = MSIZES.map((z) => {
    const rs = loaded.map((l) => muscriptorRun(l.clip.id, z)!);
    const audio = rs.reduce((t, r) => t + r.audio_secs, 0);
    const secs = rs.reduce((t, r) => t + r.secs, 0);
    return [
      z,
      rs.length,
      mean(rs.map((r) => r.secs)).toFixed(1),
      (secs / audio).toFixed(3),
      ((secs / audio) * 60).toFixed(1),
      rs[0]!.secs > 0 ? "mps" : "",
    ];
  });
  const rtBlock = `## MuScriptor runtime on this Mac (Apple MPS, fp16; notes plus Beat This! twice; the model is loaded once and not counted)\n\n${table(["Size", "Clips", "Mean s per clip", "s per audio s", "s per audio minute", "device"], rt)}`;
  // Per clip
  const fixF = (key: string, att = false) => {
    const c = clipPages.get(key);
    if (!c) return "–";
    const f = att
      ? (2 * c.aHit) / (c.attackN + c.aWritten)
      : (2 * c.hit) / (c.truthN + c.written);
    return pct(f, 0);
  };
  const cols = (k: string, g: string) => [
    fixF(`${k}|${g}`),
    fixF(`${k}|${g}`, true),
  ];
  const perClip = loaded.map((l) => {
    const id = l.clip.id;
    const r = muscriptorRun(id, "small")!;
    return [
      id,
      `${l.truth.tempo} / ${Math.round(r.tempo.bpm)}`,
      r.meter ?? "–",
      ...cols(`${id}|basic-pitch`, "truth"),
      ...cols(`${id}|muscriptor-small`, "truth"),
      ...cols(`${id}|muscriptor-small:grid`, "truth"),
      ...cols(`${id}|muscriptor-small:page`, "truth"),
      ...cols(`${id}|basic-pitch`, "own"),
      ...cols(`${id}|muscriptor-small`, "own"),
    ];
  });
  const clipBlock = `## MuScriptor small per clip: page fixed F1 / attacks fixed F1 (%)\n\n${table(["Clip", "Tempo truth / its", "Meter", "A truth page", "A truth att.", "E1 truth page", "E1 truth att.", "E2 page", "E2 att.", "E3 page", "E3 att.", "A own page", "A own att.", "E1 own page", "E1 own att."], perClip)}\n\nA = Basic Pitch with struck ${pname(polys[0]!)}. Truth = the true beats as the known grid; own = the app's own beats as hints. E2 and E3 use MuScriptor's grid and page, not the truth's, and have no own-beats column.`;
  const failBlock = mFailed.length
    ? `\n\nNo score for: ${mFailed.join(", ")} (counted as nothing written).`
    : "";
  const e3Block = `### E3: how its own page was aligned to the truth\n\nIts quantised MIDI (480 ticks a quarter, mapped to our 12 by tick x 12/480) has bar 1 at MIDI tick 0 and writes empty leading bars so the notes start at tick >= 0. A tick maps to the recording through its tempo map and the \`muscriptor:bar_offset\` marker (recording time = playback time minus that offset). As for our scores, the fixed origin is the written tick at the truth's first downbeat time, rounded to a whole beat (the offset is minus that). Its bars come from its time signature; where it found no meter it writes none and 4/4 is assumed here. Per clip, the whole-beat offset (and the unrounded written tick) at the truth's first downbeat: ${e3Info
    .filter((e) => e.size === "small")
    .map((e) => `${e.clip} ${e.fixedOffset} (${e.fixedTick.toFixed(1)})`)
    .join(", ")}.`;
  md.splice(
    1,
    0,
    `${rawNotes}\n\n${beatBlock}\n\n${rtBlock}\n\n${clipBlock}${failBlock}\n\n${e3Block}`,
  );
}

// Taps: how much do a few taps buy (O and A with struck 0.6/0.4; see taps.ts)
{
  const tapClips: TapClip[] = loaded.map(({ clip, truth, h }) => ({
    clip,
    truth,
    h,
  }));
  const lineOptions = (c: TapClip, system: Sys): Options =>
    system === "basic-pitch" && c.h.solo
      ? { layout: "line", lines: { solo: c.h.solo, melody: [], bass: [] } }
      : { layout: "line" };
  const systemOf = (system: Sys, name: string) => ({
    name,
    notes: (c: TapClip) => c.h.notes[system]!,
    options: (c: TapClip): Options =>
      c.clip.mode === "comp"
        ? compOptions(
            c.h,
            system,
            system === "basic-pitch" ? DEFAULT_STRUCK : null,
          )
        : lineOptions(c, system),
  });
  const run = runTaps(
    tapClips,
    [systemOf("oracle", "O"), systemOf("basic-pitch", "A")],
    (m) => console.log(m),
  );
  md.splice(
    1,
    0,
    tapsBlock(
      tapClips,
      [systemOf("oracle", "O"), systemOf("basic-pitch", "A")],
      run,
    ),
  );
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
