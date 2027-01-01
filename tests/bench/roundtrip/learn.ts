/**
 * Learns rhythm.ts's WEIGHTS from written tunes (tunes.ts: 47 to learn from, 23 held out and only printed):
 *
 *   npx tsx tests/bench/roundtrip/learn.ts [--write] [--list] [--ridge=0.02]
 *
 * Each tune is played on paper, no audio: exactly, then as a person would be heard (drifting tempo, loose
 * onsets, let-go notes, a note missed, split or added now and then), whole and in excerpts, beside the
 * kind of beat the app's tracker finds (often double). The reader lists every reading with its evidence
 * (readings()); the right one is known, so the weights are a softmax choice among them, fitted by gradient
 * descent. `--write` puts them into rhythm.ts. Makes no sound.
 */
import { readFileSync, writeFileSync } from "node:fs";
import type { TranscribedNote } from "@practice-lab/protocol";
import {
  choose,
  findRhythm,
  moments,
  readings,
  WEIGHTS,
  type Hypothesis,
  type RhythmHints,
} from "../../../packages/sdk/src/song/rhythm/rhythm";
import {
  barTicks,
  TICKS,
  type SongScore,
} from "../../../packages/sdk/src/song/types";
import { truthOf, type Piece } from "./corpus";
import { notation } from "./metrics";
import { TUNES, type Tune } from "./tunes";

const arg = (name: string) =>
  process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);

function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The tune's notes as they might be heard. `seed` 0 is exact. */
function perform(score: SongScore, swing: boolean, seed: number) {
  const rand = random(seed * 7919 + score.title.length * 31 + score.bars);
  const gauss = () => (rand() + rand() + rand() + rand() - 2) * Math.sqrt(3);
  const human = seed > 0;
  const tick = 60 / (score.tempo * TICKS);
  const wave = 2 * Math.PI * rand();
  const span = (20 + 30 * rand()) * TICKS;
  const swung = (t: number) => {
    if (!swing) return t;
    const beat = Math.floor(t / TICKS) * TICKS;
    const p = t - beat;
    return beat + (p <= 6 ? (p * 8) / 6 : 8 + ((p - 6) * 4) / 6);
  };
  const at = (t: number) => {
    const x = swung(t) + score.pickup;
    const drift = human
      ? ((0.03 * span) / (2 * Math.PI)) *
        Math.sin((2 * Math.PI * x) / span + wave)
      : 0;
    return 0.5 + (x + drift) * tick;
  };
  const out: TranscribedNote[] = [];
  for (const n of score.parts[0]!.notes) {
    const from = at(n.start) + (human ? 0.011 * gauss() : 0);
    const length =
      (at(n.start + n.length) - at(n.start)) *
      (human ? 0.8 + 0.2 * rand() : 0.97);
    const velocity = human
      ? Math.max(0.2, Math.min(1, 0.6 + 0.12 * gauss()))
      : 0.7;
    const luck = human ? rand() : 1;
    if (luck < 0.015) continue;
    if (luck < 0.03 && length > 0.4) {
      out.push({ midi: n.midi, time: from, duration: length / 2, velocity });
      out.push({
        midi: n.midi,
        time: from + length / 2,
        duration: length / 2,
        velocity,
      });
    } else out.push({ midi: n.midi, time: from, duration: length, velocity });
    if (luck > 0.985 && human)
      out.push({
        midi: n.midi + 12,
        time: from + length * 0.4,
        duration: 0.08,
        velocity: 0.3,
      });
  }
  return {
    notes: out.sort((a, b) => a.time - b.time),
    at: (t: number) => at(t),
    rand,
  };
}

/** Bars `from` to `to` of a tune as a tune of its own (its pickup kept only from the start). */
function excerpt(score: SongScore, from: number, to: number): SongScore {
  const bar = barTicks(score.meter);
  const part = score.parts[0]!;
  return {
    ...score,
    pickup: from ? 0 : score.pickup,
    bars: to - from,
    parts: [
      {
        ...part,
        notes: part.notes
          .filter(
            (n) =>
              n.start >= (from ? from * bar : -score.pickup) &&
              n.start < to * bar,
          )
          .map((n) => ({
            ...n,
            start: n.start - from * bar,
            length: Math.min(n.length, to * bar - n.start),
          })),
      },
    ],
  };
}

interface Case {
  tune: Tune;
  label: string;
  score: SongScore;
  notes: TranscribedNote[];
  hints: RhythmHints;
  found: Hypothesis[];
  right: boolean[];
}

/** The app's own tunes that the audio bench doesn't use: more to learn from. */
const bundled: Tune[] = [
  ["pl-au-clair", 100],
  ["pl-eine-kleine", 130],
  ["pl-frere-jacques", 110],
  ["pl-lightly-row", 108],
  ["pl-london-bridge", 112],
  ["pl-mary", 108],
  ["pl-oh-susanna", 104],
  ["pl-old-macdonald", 112],
  ["pl-row-your-boat", 96],
  ["pl-twinkle-alto", 90],
  ["pl-yankee-doodle", 112],
  ["red-apple-rag-fiddle", 110],
  ["bach-cello-suite-1-menuet-2", 112],
].flatMap(([file, tempo]) => {
  const tune: Tune = {
    id: String(file),
    title: String(file),
    kind: "tune",
    tempo: Number(tempo),
    heldOut: false,
    abc: readFileSync(
      new URL(
        `../../../apps/sandbox/public/scores/abc/${file}.abc`,
        import.meta.url,
      ),
      "utf8",
    ),
  };
  return [tune];
});

const cases: Case[] = [];
for (const tune of [...TUNES, ...bundled]) {
  const piece: Piece = {
    id: tune.id,
    title: tune.title,
    kind: tune.kind === "bass" ? "bass" : "melody",
    heldOut: tune.heldOut,
    source: "",
    tempo: tune.tempo,
    bars: 16,
    ...(tune.swing ? { swing: true } : {}),
    parts: [
      {
        name: "Line",
        clef: tune.kind === "bass" ? "bass" : "treble",
        instrument: "flute",
        role: "melody",
        abc: { text: tune.abc },
      },
    ],
  };
  const whole = truthOf(piece).score as SongScore;
  const bar = barTicks(whole.meter);
  whole.bars = Math.ceil(
    Math.max(...whole.parts[0]!.notes.map((n) => n.start + n.length)) / bar,
  );
  for (let seed = 0; seed < 8; seed++) {
    const pick = random(seed * 104729 + tune.id.length * 613 + tune.tempo);
    let score = whole;
    if (seed >= 4) {
      const from = seed % 2 ? Math.floor(pick() * (whole.bars - 5)) : 0;
      const length =
        4 + Math.floor(pick() * Math.min(8, whole.bars - from - 3));
      score = excerpt(whole, from, Math.min(whole.bars, from + length));
      if (score.parts[0]!.notes.length < 8) continue;
    }
    const { notes, at } = perform(score, !!tune.swing, seed);
    const compound = score.meter.beatType === 8;
    const beat = compound ? (bar / score.meter.beats) * 3 : TICKS;
    const end = score.bars * bar;
    // The tracker's beats: right, double, half, four for three, or none.
    const luck = pick();
    const step =
      luck < 0.6
        ? beat
        : luck < 0.75
          ? beat / 2
          : luck < 0.83
            ? beat * 2
            : luck < 0.9
              ? (beat * 3) / 4
              : 0;
    const beats: number[] = [];
    if (step)
      for (
        let t = -score.pickup + (pick() < 0.8 ? 0 : beat / 2);
        t <= end;
        t += step
      )
        beats.push(at(t) + 0.012 * (pick() - 0.5));
    const hints: RhythmHints = beats.length > 4 ? { beats } : {};
    const list = moments(notes);
    const found = readings(list, hints);
    const lines: number[] = [];
    for (let b = 0; b < score.bars; b++) lines.push(at(b * bar));
    const period = at(beat) - at(0);
    const late = score.parts[0]!.notes.some(
      (n) => ((n.start % 12) + 12) % 12 === 6,
    );
    const right = found.map((h) => {
      if (
        h.meter.meter.beats !== score.meter.beats ||
        h.meter.compound !== compound
      )
        return false;
      if (!compound && tune.swing && late !== h.pulse.swing) return false;
      if (!tune.swing && h.pulse.swing) return false;
      const { beats: b } = h.pulse;
      const mine = (b.at(-1)! - b[0]!) / (b.length - 1);
      if (Math.abs(Math.log2(mine / period)) > 0.1) return false;
      let hit = 0;
      for (const line of lines) {
        let near = Infinity;
        for (let i = h.phase; i < b.length; i += h.meter.beats)
          near = Math.min(near, Math.abs(b[i]! - line));
        if (near < Math.min(0.1, period * 0.2)) hit++;
      }
      return hit >= lines.length * 0.75;
    });
    cases.push({
      tune,
      label: `${tune.id} ${seed}${seed >= 4 ? " excerpt" : ""}`,
      score,
      notes,
      hints,
      found,
      right,
    });
  }
}

const keys = [
  ...new Set(
    cases.flatMap((c) => c.found.flatMap((h) => Object.keys(h.evidence))),
  ),
].filter(
  // Nothing here to learn these from: one line, no chords, no drums. Set by hand in rhythm.ts.
  (k) => !/^(thick|change|chart|kick|snare|backbeat)/.test(k),
);
/**
 * Set by hand: several notes at once, a new chord and the chord chart's bars fall where bars start; a kit's
 * kick falls on them and its snare between (measured on the band songs, tests/bench/roundtrip/band-report.ts).
 */
const BY_HAND: Record<string, number> = {
  thick: 1,
  thickMiddle: 0.4,
  change: 3,
  changeMiddle: 1,
  chart: 0.8,
  kick: 3,
  kickMiddle: 0.5,
  snare: -4,
  snareMiddle: -3,
  backbeat: 8,
};
const table = (list: Case[]) =>
  list
    .filter((c) => c.right.some(Boolean))
    .map((c) => ({
      right: c.right,
      x: c.found.map((h) => Float64Array.from(keys, (k) => h.evidence[k] ?? 0)),
    }));
const learn = cases.filter((c) => !c.tune.heldOut);
const held = cases.filter((c) => c.tune.heldOut);
for (const [name, list] of [
  ["learn", learn],
  ["held out", held],
] as const)
  console.log(
    `${name}: ${list.length} cases, the right reading is among the choices in ${list.filter((c) => c.right.some(Boolean)).length}`,
  );

const ridge = Number(arg("ridge") ?? 0.02);
const data = table(learn);
// Evidence on one scale while learning.
const scale = keys.map((_, k) => {
  let s = 0;
  let n = 0;
  for (const c of data) {
    const mean = c.x.reduce((t, x) => t + x[k]!, 0) / c.x.length;
    for (const x of c.x) s += (x[k]! - mean) ** 2;
    n += c.x.length;
  }
  return Math.sqrt(s / n) || 1;
});
const w = new Float64Array(keys.length);
const m1 = new Float64Array(keys.length);
const m2 = new Float64Array(keys.length);
for (let step = 1; step <= 1500; step++) {
  const g = new Float64Array(keys.length);
  for (const c of data) {
    const s = c.x.map((x) =>
      x.reduce((t, v, k) => t + (v / scale[k]!) * w[k]!, 0),
    );
    const top = Math.max(...s);
    const e = s.map((v) => Math.exp(v - top));
    const all = e.reduce((a, b) => a + b, 0);
    const good = e.reduce((a, b, i) => a + (c.right[i] ? b : 0), 0) || 1e-300;
    c.x.forEach((x, i) => {
      const d = (c.right[i] ? e[i]! / good : 0) - e[i]! / all;
      if (Math.abs(d) > 1e-6)
        for (let k = 0; k < x.length; k++) g[k]! += (d * x[k]!) / scale[k]!;
    });
  }
  for (let k = 0; k < w.length; k++) {
    const d = g[k]! / data.length - ridge * w[k]!;
    m1[k] = 0.9 * m1[k]! + 0.1 * d;
    m2[k] = 0.999 * m2[k]! + 0.001 * d * d;
    w[k]! +=
      (0.03 * (m1[k]! / (1 - 0.9 ** step))) /
      (Math.sqrt(m2[k]! / (1 - 0.999 ** step)) + 1e-8);
  }
}
const found: Record<string, number> = {};
keys.forEach((k, i) => (found[k] = Number((w[i]! / scale[i]!).toFixed(2))));
Object.assign(found, BY_HAND);
for (const k of Object.keys(WEIGHTS)) delete WEIGHTS[k];
Object.assign(WEIGHTS, found);

const grade = (list: Case[]) => {
  let chosen = 0;
  let same = 0;
  for (const c of list) {
    const score = c.found.map((h) =>
      Object.entries(h.evidence).reduce(
        (s, [k, v]) => s + v * (WEIGHTS[k] ?? 0),
        0,
      ),
    );
    const ranked = c.found
      .map((h, i) => ({ ...h, score: score[i]!, i }))
      .sort((a, b) => b.score - a.score);
    const top = (choose(ranked) as (typeof ranked)[number]).i;
    const ok = c.right[top]!;
    if (ok) chosen++;
    const r = findRhythm(c.notes, c.hints);
    const written = r
      ? {
          ...c.score,
          pickup: r.pickup,
          bars: r.bars,
          meter: r.meter,
          parts: [
            {
              ...c.score.parts[0]!,
              notes: r.notes.map((n) => ({
                start: n.start,
                length: n.length,
                midi: c.notes[n.index]!.midi,
              })),
            },
          ],
        }
      : { ...c.score, parts: [] };
    const f = notation(c.score, written).same.f;
    same += f;
    if (process.argv.includes("--list") && !ok)
      console.log(
        `${c.tune.heldOut ? "*" : " "}${c.label.padEnd(34)} ${(100 * f).toFixed(0).padStart(3)}  ${r ? `${r.meter.beats}/${r.meter.beatType} ${r.tempo}${r.swing ? " swing" : ""} pickup ${r.pickup}` : "nothing"}  (true ${c.score.meter.beats}/${c.score.meter.beatType} ${c.tune.tempo}${c.tune.swing ? " swing" : ""} pickup ${c.score.pickup})${c.right.some(Boolean) ? "" : "  not among the choices"}`,
      );
  }
  return `right reading ${((100 * chosen) / list.length).toFixed(0)} %, same score F ${((100 * same) / list.length).toFixed(1)}`;
};
console.log(`learned from: ${grade(learn)}\nheld out:     ${grade(held)}`);
console.log(JSON.stringify(found));
if (process.argv.includes("--write")) {
  const file = new URL(
    "../../../packages/sdk/src/song/rhythm/rhythm.ts",
    import.meta.url,
  );
  const text = readFileSync(file, "utf8");
  const body = Object.entries(found)
    .map(([k, v]) => `  ${k}: ${v},`)
    .join("\n");
  writeFileSync(
    file,
    text.replace(
      /(export const WEIGHTS: Record<string, number> = )\{[^}]*\};/,
      `$1{\n${body}\n};`,
    ),
  );
  console.log("Written to rhythm.ts");
}
