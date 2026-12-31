/**
 * How strict can Basic Pitch's posterior be decoded before real guitar attacks are lost? Sweeps the app's
 * decodePoly thresholds on the 24 cached GuitarSet run clips, classifies the false notes, searches for the
 * feature that separates real attacks from re-starts of ringing strings, and tries a stricter bar for re-struck
 * pitches. Thresholds are also chosen on the even-index clips and tested on the odd ones (and the reverse).
 *
 *   npx tsx tests/bench/guitarset/decoder-sweep.ts      # writes decoder-sweep.md
 *
 * Runs no model: reads the cached posteriors (bench.ts `hear` writes them) and the clips' audio for `rises`.
 * Makes no sound. Never touches the holdout clips.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  frameTime,
  NOTES,
  POLY,
  rises,
  decodePoly,
  type Posterior,
} from "../../../apps/web/src/sandbox/transcription/note-lines";
import { SAMPLE_RATE } from "../../../apps/web/src/sandbox/transcription/transcribe";
import { resample } from "../chords/recording-path";
import { CACHE, audioPath, readTruth, type Truth } from "./clips";
import { manifest } from "./bench.ts";

const HERE = import.meta.dirname;
const MIDI_LOW = 21;
const TOL_DEFAULT = 11;

// ---------- copies of small bench.ts / app functions (bench.ts is being edited by another agent) ----------
function loadPosterior(path: string): Posterior {
  const bytes = readFileSync(path);
  const length = bytes.readUInt32LE(4);
  const n = length * NOTES;
  const body = new Float32Array(
    bytes.buffer.slice(bytes.byteOffset + 16, bytes.byteOffset + 16 + n * 8),
  );
  return { length, frames: body.slice(0, n), onsets: body.slice(n, 2 * n) };
}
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

interface Est {
  midi: number;
  time: number;
  duration: number;
  velocity: number;
  /** Start and end frame (end exclusive) and pitch row. */
  t0: number;
  t1: number;
  n: number;
}
const round = (v: number) => Math.round(v * 1000) / 1000;

/** Onset-only matching, ±50 ms, same pitch, one to one (bench.ts matchNotes with the exact key). */
function matchNotes(
  ref: readonly { midi: number; time: number }[],
  est: readonly { midi: number; time: number }[],
  tol = 0.05,
) {
  const pairs: [number, number][] = [];
  const by = new Map<number, { r: number[]; e: number[] }>();
  const slot = (k: number) => {
    if (!by.has(k)) by.set(k, { r: [], e: [] });
    return by.get(k)!;
  };
  ref.forEach((n, i) => slot(n.midi).r.push(i));
  est.forEach((n, i) => slot(n.midi).e.push(i));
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

// ---------- the decoder, copied from note-lines.ts decodePoly with the extras this sweep needs ----------
interface Opts {
  onset: number;
  frame: number;
  shortest: number;
  /** Frames a note may dip under the floor and go on. */
  tolerance?: number;
  /** A pitch already sounding in the 3 frames before a start needs a raw onset of at least this. */
  restrike?: number;
}
/** `starts`: the decoder's per-frame start strength (onset blended with the frame posterior's own rise). */
function startsOf(p: Posterior) {
  const T = p.length;
  const { frames } = p;
  const starts = new Float32Array(T * NOTES);
  let onsetTop = 0;
  let riseTop = 0;
  for (let i = 0; i < T * NOTES; i++)
    onsetTop = Math.max(onsetTop, p.onsets[i]!);
  for (let t = 2; t < T; t++)
    for (let n = 0; n < NOTES; n++) {
      const i = t * NOTES + n;
      const rise = Math.max(
        0,
        Math.min(
          frames[i]! - frames[i - NOTES]!,
          frames[i]! - frames[i - 2 * NOTES]!,
        ),
      );
      starts[i] = rise;
      riseTop = Math.max(riseTop, rise);
    }
  for (let i = 0; i < T * NOTES; i++)
    starts[i] = Math.max(
      p.onsets[i]!,
      riseTop ? (starts[i]! * onsetTop) / riseTop : 0,
    );
  return starts;
}
function decode(p: Posterior, starts: Float32Array, o: Opts): Est[] {
  const T = p.length;
  const { frames } = p;
  const TOLERANCE = o.tolerance ?? TOL_DEFAULT;
  const left = frames.slice(0, T * NOTES);
  const out: Est[] = [];
  const keep = (from: number, to: number, n: number) => {
    let sum = 0;
    for (let t = from; t < to; t++) sum += frames[t * NOTES + n]!;
    const time = frameTime(from);
    out.push({
      midi: n + MIDI_LOW,
      time: round(Math.max(0, time)),
      duration: round(frameTime(to) - time),
      velocity: round(Math.min(1, sum / (to - from))),
      t0: from,
      t1: to,
      n,
    });
  };
  const clear = (t: number, n: number) => {
    left[t * NOTES + n] = 0;
    if (n + 1 < NOTES) left[t * NOTES + n + 1] = 0;
    if (n > 0) left[t * NOTES + n - 1] = 0;
  };
  for (let t = T - 2; t >= 0; t--)
    for (let n = NOTES - 1; n >= 0; n--) {
      const v = starts[t * NOTES + n]!;
      if (v <= o.onset) continue;
      if (t > 0 && starts[(t - 1) * NOTES + n]! >= v) continue;
      if (starts[(t + 1) * NOTES + n]! >= v) continue;
      if (o.restrike !== undefined && t >= 3) {
        const ringing =
          frames[(t - 1) * NOTES + n]! >= o.frame ||
          frames[(t - 2) * NOTES + n]! >= o.frame ||
          frames[(t - 3) * NOTES + n]! >= o.frame;
        if (ringing && p.onsets[t * NOTES + n]! < o.restrike) continue;
      }
      let i = t + 1;
      let k = 0;
      while (i < T - 1 && k < TOLERANCE) {
        k = left[i * NOTES + n]! < o.frame ? k + 1 : 0;
        i++;
      }
      i -= k;
      if (i - t <= o.shortest) continue;
      for (let u = t; u < i; u++) clear(u, n);
      keep(t, i, n);
    }
  const rest: number[] = [];
  for (let i = 0; i < left.length; i++) if (left[i]! > o.frame) rest.push(i);
  rest.sort((a, b) => left[b]! - left[a]!);
  const value = left.slice();
  for (const at of rest) {
    if (left[at] !== value[at]) continue;
    const n = at % NOTES;
    const mid = (at - n) / NOTES;
    left[at] = 0;
    const walk = (step: 1 | -1) => {
      let i = mid + step;
      let k = 0;
      while (i > 0 && i < T - 1 && k < TOLERANCE) {
        k = left[i * NOTES + n]! < o.frame ? k + 1 : 0;
        clear(i, n);
        i += step;
      }
      return i - step * (1 + k);
    };
    const to = walk(1);
    const from = walk(-1);
    if (to - from > o.shortest) keep(from, to, n);
  }
  return out.sort((a, b) => a.time - b.time || a.midi - b.midi);
}

// ---------- clips ----------
interface Clip {
  id: string;
  mode: "comp" | "solo";
  index: number;
  p: Posterior;
  starts: Float32Array;
  rise: Float32Array;
  truth: Truth;
}
const skipped: string[] = [];
const clips: Clip[] = [];
manifest.run.forEach((m, index) => {
  const pf = join(CACHE, "app", `${m.id}.posterior.bin`);
  const wav = audioPath(m.id);
  if (!existsSync(pf) || !existsSync(wav)) {
    skipped.push(m.id);
    return;
  }
  const p = loadPosterior(pf);
  const { audio, rate } = readWav(wav);
  const rise = rises(resample(audio, rate, SAMPLE_RATE), p.length);
  clips.push({
    id: m.id,
    mode: m.mode,
    index,
    p,
    starts: startsOf(p),
    rise,
    truth: readTruth(m.id),
  });
});
console.log(`clips ${clips.length}, skipped ${skipped.join(",") || "none"}`);

// sanity: my copy reproduces the app's decodePoly at POLY
{
  let same = 0;
  for (const c of clips) {
    const mine = decode(c.p, c.starts, POLY);
    const app = decodePoly(c.p, POLY);
    if (
      mine.length === app.length &&
      mine.every((n, i) => n.midi === app[i]!.midi)
    )
      same++;
  }
  console.log(
    `copy equals decodePoly (count and pitches) on ${same}/${clips.length} clips`,
  );
  if (same !== clips.length)
    throw new Error("decoder copy differs from decodePoly");
}

// ---------- metrics ----------
interface ClipScore {
  tp: number;
  est: number;
  ref: number;
}
const prf = (s: ClipScore) => {
  const p = s.est ? s.tp / s.est : 0;
  const r = s.ref ? s.tp / s.ref : 0;
  return { p, r, f: p + r ? (2 * p * r) / (p + r) : 0 };
};
interface Agg {
  p: number;
  r: number;
  f: number;
  est: number;
  ref: number;
  n: number;
}
const mean = (a: number[]) =>
  a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0;
function agg(scores: Map<Clip, ClipScore>, pick: (c: Clip) => boolean): Agg {
  const rows = [...scores]
    .filter(([c]) => pick(c))
    .map(([, s]) => ({ s, ...prf(s) }));
  return {
    p: mean(rows.map((r) => r.p)),
    r: mean(rows.map((r) => r.r)),
    f: mean(rows.map((r) => r.f)),
    est: mean(rows.map((r) => r.s.est)),
    ref: mean(rows.map((r) => r.s.ref)),
    n: rows.length,
  };
}
const all = () => true;
const isComp = (c: Clip) => c.mode === "comp";
const isSolo = (c: Clip) => c.mode === "solo";
const even = (c: Clip) => c.index % 2 === 0;
const odd = (c: Clip) => c.index % 2 === 1;
const scoreNotes = (c: Clip, est: Est[]): ClipScore => ({
  tp: matchNotes(c.truth.notes, est).length,
  est: est.length,
  ref: c.truth.notes.length,
});
const pc = (v: number) => (v * 100).toFixed(1);
const prfCell = (a: Agg) => `${pc(a.p)} / ${pc(a.r)} / ${pc(a.f)}`;

// ---------- 1. the sweep ----------
interface Setting extends Opts {
  label: string;
  scores: Map<Clip, ClipScore>;
}
function run(o: Opts): Setting {
  const scores = new Map<Clip, ClipScore>();
  for (const c of clips) scores.set(c, scoreNotes(c, decode(c.p, c.starts, o)));
  const label = `on ${o.onset} fr ${o.frame} sh ${o.shortest}${o.tolerance && o.tolerance !== TOL_DEFAULT ? ` tol ${o.tolerance}` : ""}${o.restrike !== undefined ? ` restrike ${o.restrike}` : ""}`;
  return { ...o, label, scores };
}
const settings: Setting[] = [];
for (const onset of [0.25, 0.3, 0.4, 0.5, 0.6, 0.7])
  for (const frame of [0.15, 0.25, 0.3, 0.4])
    for (const shortest of [5, 8, 11])
      settings.push(run({ onset, frame, shortest }));
// the one hidden option: how long a note may dip under the floor (a constant in the app), at the POLY point
const tolerance = [5, 20].map((tolerance) => run({ ...POLY, tolerance }));
console.log(`swept ${settings.length + tolerance.length} settings`);

const current = settings.find(
  (s) =>
    s.onset === POLY.onset &&
    s.frame === POLY.frame &&
    s.shortest === POLY.shortest,
)!;
const bestOf = (list: Setting[], pick: (c: Clip) => boolean) =>
  list.reduce((b, s) =>
    agg(s.scores, pick).f > agg(b.scores, pick).f ? s : b,
  );
const best = bestOf(settings, all);
const bestEven = bestOf(settings, even);
const bestOdd = bestOf(settings, odd);

// ---------- 2. features and false-note classes ----------
const FEATURES = [
  "velocity",
  "duration",
  "onsetPeak",
  "frameMean",
  "rise",
  "ringBefore",
] as const;
type Feature = (typeof FEATURES)[number];
const FEATURE_NOTE: Record<Feature, string> = {
  velocity: "decoder velocity (mean frame posterior over the whole note)",
  duration: "duration, s",
  onsetPeak: "raw onset posterior, max over frames start-2..start+2",
  frameMean: "frame posterior, mean over the first 5 frames of the note",
  rise: "`rises` value at the start frame, dB",
  ringBefore:
    "frame posterior at this pitch, mean of the 4 frames before the start",
};
interface Scored {
  clip: Clip;
  est: Est;
  hit: boolean;
  klass: "true" | "a restart" | "b octave" | "c semitone" | "d unrelated";
  f: Record<Feature, number>;
}
function features(c: Clip, e: Est): Record<Feature, number> {
  const { p } = c;
  let onsetPeak = 0;
  for (
    let t = Math.max(0, e.t0 - 2);
    t <= Math.min(p.length - 1, e.t0 + 2);
    t++
  )
    onsetPeak = Math.max(onsetPeak, p.onsets[t * NOTES + e.n]!);
  let fm = 0;
  let k = 0;
  for (let t = e.t0; t < Math.min(e.t1, e.t0 + 5); t++, k++)
    fm += p.frames[t * NOTES + e.n]!;
  let rb = 0;
  let kb = 0;
  for (let t = Math.max(0, e.t0 - 4); t < e.t0; t++, kb++)
    rb += p.frames[t * NOTES + e.n]!;
  return {
    velocity: e.velocity,
    duration: e.duration,
    onsetPeak,
    frameMean: k ? fm / k : 0,
    rise: c.rise[e.t0] ?? 0,
    ringBefore: kb ? rb / kb : 0,
  };
}
function classify(c: Clip, e: Est, hit: boolean): Scored["klass"] {
  if (hit) return "true";
  const sounding = (m: number) =>
    c.truth.notes.some(
      (t) =>
        t.midi === m &&
        e.time >= t.time - 0.05 &&
        e.time <= t.time + t.duration,
    );
  if (sounding(e.midi)) return "a restart";
  if ([12, 19, 24].some((d) => sounding(e.midi - d))) return "b octave";
  if (sounding(e.midi - 1) || sounding(e.midi + 1)) return "c semitone";
  return "d unrelated";
}
function scored(o: Opts): Scored[] {
  const out: Scored[] = [];
  for (const c of clips) {
    const est = decode(c.p, c.starts, o);
    const hits = new Set(matchNotes(c.truth.notes, est).map(([, e]) => e));
    est.forEach((e, i) =>
      out.push({
        clip: c,
        est: e,
        hit: hits.has(i),
        klass: classify(c, e, hits.has(i)),
        f: features(c, e),
      }),
    );
  }
  return out;
}
const quart = (v: number[]) => {
  if (!v.length) return "-";
  const s = [...v].sort((a, b) => a - b);
  const q = (x: number) =>
    s[Math.min(s.length - 1, Math.floor(x * (s.length - 1) + 0.5))]!;
  const f = (x: number) =>
    Math.abs(x) >= 100
      ? x.toFixed(0)
      : Math.abs(x) >= 10
        ? x.toFixed(1)
        : x.toFixed(2);
  return `${f(q(0.25))} / ${f(q(0.5))} / ${f(q(0.75))}`;
};
function classTable(notes: Scored[]) {
  const rows = [
    "true",
    "a restart",
    "b octave",
    "c semitone",
    "d unrelated",
  ] as const;
  const head = `| class | n | ${FEATURES.join(" | ")} |\n|---|---|${FEATURES.map(() => "---").join("|")}|\n`;
  return (
    head +
    rows
      .map((k) => {
        const sel = notes.filter((n) => n.klass === k);
        return `| ${k} | ${sel.length} | ${FEATURES.map((f) => quart(sel.map((n) => n.f[f]))).join(" | ")} |`;
      })
      .join("\n")
  );
}
const polyNotes = scored(POLY);
const bestNotes = scored(best);

// ---------- filters on POLY's notes ----------
const N = polyNotes.length;
const clipIdx = new Map(clips.map((c, i) => [c, i]));
const cl = Int32Array.from(polyNotes.map((n) => clipIdx.get(n.clip)!));
const hitF = Uint8Array.from(polyNotes.map((n) => (n.hit ? 1 : 0)));
const fv = FEATURES.map((f) => Float64Array.from(polyNotes.map((n) => n.f[f])));
const refs = clips.map((c) => c.truth.notes.length);
/** Mean per-clip F1 over `pickClip` clips, for notes where `keep(i)`; fast (hit flags from the unfiltered decode). */
function quickF(keep: (i: number) => boolean, pickClip: (c: Clip) => boolean) {
  const kept = new Float64Array(clips.length);
  const tp = new Float64Array(clips.length);
  for (let i = 0; i < N; i++)
    if (keep(i)) {
      kept[cl[i]!]!++;
      tp[cl[i]!]! += hitF[i]!;
    }
  let s = 0;
  let k = 0;
  clips.forEach((c, j) => {
    if (!pickClip(c)) return;
    const p = kept[j]! ? tp[j]! / kept[j]! : 0;
    const r = tp[j]! / refs[j]!;
    s += p + r ? (2 * p * r) / (p + r) : 0;
    k++;
  });
  return k ? s / k : 0;
}
interface Test {
  f: number;
  dir: 1 | -1;
  t: number;
}
const passes = (x: Test, i: number) =>
  x.dir === 1 ? fv[x.f]![i]! >= x.t : fv[x.f]![i]! <= x.t;
const showTest = (x: Test) =>
  `${FEATURES[x.f]} ${x.dir === 1 ? ">=" : "<="} ${Number(x.t.toPrecision(3))}`;
function thresholds(f: number, pickClip: (c: Clip) => boolean, steps: number) {
  const v = [...polyNotes.keys()]
    .filter((i) => pickClip(clips[cl[i]!]!))
    .map((i) => fv[f]![i]!)
    .sort((a, b) => a - b);
  const out = new Set<number>();
  for (let q = 1; q < steps; q++)
    out.add(v[Math.floor((q / steps) * (v.length - 1))]!);
  return [...out];
}
function bestSingle(f: number, pickClip: (c: Clip) => boolean): Test {
  let best: Test = { f, dir: 1, t: -Infinity };
  let bf = quickF(() => true, pickClip);
  for (const dir of [1, -1] as const)
    for (const t of thresholds(f, pickClip, 50)) {
      const x: Test = { f, dir, t };
      const s = quickF((i) => passes(x, i), pickClip);
      if (s > bf) {
        bf = s;
        best = x;
      }
    }
  return best;
}
function bestPair(pickClip: (c: Clip) => boolean): Test[] {
  let best: Test[] = [];
  let bf = quickF(() => true, pickClip);
  const th = FEATURES.map((_, f) => thresholds(f, pickClip, 16));
  for (let a = 0; a < FEATURES.length; a++)
    for (let b = a + 1; b < FEATURES.length; b++)
      for (const da of [1, -1] as const)
        for (const db of [1, -1] as const)
          for (const ta of th[a]!)
            for (const tb of th[b]!) {
              const xa: Test = { f: a, dir: da, t: ta };
              const xb: Test = { f: b, dir: db, t: tb };
              const s = quickF((i) => passes(xa, i) && passes(xb, i), pickClip);
              if (s > bf) {
                bf = s;
                best = [xa, xb];
              }
            }
  return best;
}
/** Exact numbers for a rule: drop the failing notes, re-match, per clip. */
function applyRule(rule: Test[]): Map<Clip, ClipScore> {
  const scores = new Map<Clip, ClipScore>();
  for (const c of clips) {
    const est = polyNotes
      .map((n, i) => ({ n, i }))
      .filter(({ n, i }) => n.clip === c && rule.every((x) => passes(x, i)))
      .map(({ n }) => n.est);
    scores.set(c, scoreNotes(c, est));
  }
  return scores;
}
const subsets: [string, (c: Clip) => boolean][] = [
  ["all", all],
  ["comp", isComp],
  ["solo", isSolo],
];
const cells = (
  s: Map<Clip, ClipScore>,
  pick: (c: Clip) => boolean = all,
  sep = " | ",
) => subsets.map(([, f]) => prfCell(agg(s, (c) => pick(c) && f(c)))).join(sep);

interface RuleRow {
  name: string;
  fit: Test[];
  full: Map<Clip, ClipScore>;
  evenFit: Test[];
  oddTest: Map<Clip, ClipScore>;
  oddFit: Test[];
  evenTest: Map<Clip, ClipScore>;
}
function ruleRow(
  name: string,
  find: (pick: (c: Clip) => boolean) => Test[],
): RuleRow {
  const fit = find(all);
  const evenFit = find(even);
  const oddFit = find(odd);
  return {
    name,
    fit,
    full: applyRule(fit),
    evenFit,
    oddTest: applyRule(evenFit),
    oddFit,
    evenTest: applyRule(oddFit),
  };
}
const rules: RuleRow[] = [
  ...FEATURES.map((_, f) =>
    ruleRow(FEATURES[f]!, (pick) => [bestSingle(f, pick)]),
  ),
  ruleRow("best pair", bestPair),
];
const showRule = (r: Test[]) =>
  r.length ? r.map(showTest).join(" AND ") : "(keep all)";

// ---------- 3. structural variant ----------
const structural: Setting[] = [];
for (const onset of [0.25, 0.3, 0.4, 0.5])
  for (const frame of [0.25, 0.4])
    for (const restrike of [0.5, 0.6, 0.7])
      structural.push(run({ onset, frame, shortest: 5, restrike }));
// the best decode sits on the edge of the grid: a few points beyond it
const beyond: Setting[] = [];
for (const onset of [0.7, 0.8, 0.9])
  for (const frame of [0.4, 0.5])
    for (const shortest of [5, 8]) beyond.push(run({ onset, frame, shortest }));
const bestStruct = bestOf(structural, all);
const bestStructEven = bestOf(structural, even);

// ---------- report ----------
const row = (s: Setting) =>
  `| ${s.label} | ${[all, isComp, isSolo].map((f) => prfCell(agg(s.scores, f))).join(" | ")} | ${agg(s.scores, isComp).est.toFixed(0)} / ${agg(s.scores, isComp).ref.toFixed(0)} | ${agg(s.scores, isSolo).est.toFixed(0)} / ${agg(s.scores, isSolo).ref.toFixed(0)} |`;
const tableHead =
  "| setting | all P/R/F | comp P/R/F | solo P/R/F | comp notes est / truth | solo notes est / truth |\n|---|---|---|---|---|---|\n";
const split = (s: Setting, fitOn: Setting, testPick: (c: Clip) => boolean) =>
  `${prfCell(agg(s.scores, testPick))}`;
const settingSummary = (name: string, s: Setting) =>
  `- ${name} (${s.label}): all ${prfCell(agg(s.scores, all))}; comp ${prfCell(agg(s.scores, isComp))}; solo ${prfCell(agg(s.scores, isSolo))}; even ${prfCell(agg(s.scores, even))}; odd ${prfCell(agg(s.scores, odd))}`;
const ruleSummary = (name: string, r: RuleRow) =>
  `- ${name} (${showRule(r.fit)}): all ${prfCell(agg(r.full, all))}; comp ${prfCell(agg(r.full, isComp))}; solo ${prfCell(agg(r.full, isSolo))}; chosen on even, tested on odd ${prfCell(agg(r.oddTest, odd))} (${showRule(r.evenFit)}); chosen on odd, tested on even ${prfCell(agg(r.evenTest, even))} (${showRule(r.oddFit)})`;
const bestFilter = rules.reduce((b, r) =>
  agg(r.full, all).f > agg(b.full, all).f ? r : b,
);
const bestSingleRule = rules
  .slice(0, FEATURES.length)
  .reduce((b, r) => (agg(r.full, all).f > agg(b.full, all).f ? r : b));

const md: string[] = [];
md.push(`# Decoder sweep: Basic Pitch posterior against real guitar attacks

Summary (P / R / F1 in %, mean over clips; note match: onset +-50 ms, exact pitch, one to one; ${clips.length} run clips${skipped.length ? `, skipped (no cached posterior): ${skipped.join(", ")}` : ""}):

${settingSummary("Current POLY", current)}
${settingSummary("Best-F1 decode (chosen on all 24)", best)}
- Best-F1 decode chosen on even clips only: ${bestEven.label}, tested on odd ${prfCell(agg(bestEven.scores, odd))}; chosen on odd: ${bestOdd.label}, tested on even ${prfCell(agg(bestOdd.scores, even))}
${ruleSummary("Best single-feature filter on POLY notes", bestSingleRule)}
${ruleSummary("Best two-feature filter on POLY notes", rules[rules.length - 1]!)}
${settingSummary("Best structural variant (higher onset bar for a ringing pitch)", bestStruct)}
- Structural variant chosen on even, tested on odd: ${bestStructEven.label} ${prfCell(agg(bestStructEven.scores, odd))}
- The only other \`PolyOptions\` fields are onset, frame and shortest; \`decodePoly\` never reads \`rise\` (the posterior's \`rise\` field is unused by it; \`rises\` feeds only decodeLine). A hidden constant, TOLERANCE (11 frames), is swept below.
- Features are computed from the cached posterior and the clip audio; the filter search uses hit flags from POLY's own matching (exact numbers are re-matched after dropping).

## 1. Decode sweep (${settings.length} settings + tolerance)

${tableHead}${[...settings, ...tolerance].map(row).join("\n")}

Sorted by mean F1 (all clips), top 12:

${tableHead}${[...settings, ...tolerance]
  .sort((a, b) => agg(b.scores, all).f - agg(a.scores, all).f)
  .slice(0, 12)
  .map(row)
  .join("\n")}

Even/odd for the decode sweep: even-chosen ${bestEven.label}: even ${prfCell(agg(bestEven.scores, even))}, odd ${prfCell(agg(bestEven.scores, odd))}. Odd-chosen ${bestOdd.label}: odd ${prfCell(agg(bestOdd.scores, odd))}, even ${prfCell(agg(bestOdd.scores, even))}.

## 2. False notes

Cells are quartiles q1 / median / q3. Classes: a = the same pitch is sounding in the truth at the note's start (a re-start of a ringing string), b = a truth note 12, 19 or 24 semitones below is sounding, c = a truth note a semitone away is sounding, d = nothing related. Features: ${FEATURES.map((f) => `${f}: ${FEATURE_NOTE[f]}`).join("; ")}.

### Current POLY (${current.label}): ${polyNotes.length} notes, ${polyNotes.filter((n) => n.hit).length} true

${classTable(polyNotes)}

### Best F1 (${best.label}): ${bestNotes.length} notes, ${bestNotes.filter((n) => n.hit).length} true

${classTable(bestNotes)}

## 3. Extra filter on POLY's notes

Threshold chosen to maximise mean per-clip F1; "even to odd" picks it on the even clips and reports the odd ones; "odd to even" the reverse. Cells all / comp / solo as P/R/F.

| rule | fit on all 24 | all | comp | solo |
|---|---|---|---|---|
| POLY unfiltered | - | ${cells(current.scores)} |
${rules.map((r) => `| ${r.name} | ${showRule(r.fit)} | ${cells(r.full)} |`).join("\n")}

| rule | chosen on even | tested on odd (all ; comp ; solo) | chosen on odd | tested on even (all ; comp ; solo) |
|---|---|---|---|---|
| POLY unfiltered | - | ${cells(current.scores, odd, " ; ")} | - | ${cells(current.scores, even, " ; ")} |
${rules.map((r) => `| ${r.name} | ${showRule(r.evenFit)} | ${cells(r.oddTest, odd, " ; ")} | ${showRule(r.oddFit)} | ${cells(r.evenTest, even, " ; ")} |`).join("\n")}

Best overall rule: ${bestFilter.name}.

## 4. Structural variant: a higher onset bar to re-strike a ringing pitch

A start needs a local peak above the onset threshold; if the pitch's frame posterior was at or above the frame threshold in any of the 3 frames before, the raw onset posterior at the start must also be at least X.

${tableHead}${structural.map(row).join("\n")}

## 5. Beyond the grid (the best decode is on its edge)

${tableHead}${beyond.map(row).join("\n")}
`);
writeFileSync(join(HERE, "decoder-sweep.md"), md.join("\n"));
console.log(md.slice(0, 1).join("").split("\n").slice(0, 16).join("\n"));
void split;
