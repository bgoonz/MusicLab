/**
 * Renders the strum bench's clips: guitar and piano comping made from the app's own samples
 * (apps/sandbox/public/sounds/ms-basic) with KNOWN attack times. Unlike scripts/sounds/scores/render-chord-fixtures.ts,
 * every string keeps ringing until the same string is struck again, the chord changes (the fretting hand
 * damps the old strings), a muted stroke chokes everything, or the sample ends, so a re-strum happens on
 * top of strings still sounding, as on a real guitar. Upstrokes sound only the top strings and softer.
 * Deterministic (seeded). Mono, 22 050 Hz, nothing is played aloud.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const RATE = 22_050;
const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const SOUNDS = `${ROOT}apps/sandbox/public/sounds/ms-basic/`;
const WORK = join(tmpdir(), "practice-lab-strum-bench");
const LEAD = 0.8;

export type Kind = "strum" | "single" | "muted";

/** One stroke or picked note, as written in a pattern (positions in quarter-note beats within the bar). */
interface Stroke {
  at: number;
  /** Chord to play: "next" is the next bar's chord (a chord pushed early). */
  chord?: "this" | "next";
  strings?: "all" | "top4" | "top3" | number[];
  dir?: "D" | "U";
  vel?: number;
  /** Seconds the strings may ring, default until the sample ends. */
  hold?: number;
  muted?: boolean;
  /** Seconds of spread between the first and the last string. */
  spread?: number;
}

export interface ClipSpec {
  id: string;
  title: string;
  instrument: "steel-guitar" | "nylon-guitar" | "electric-guitar" | "piano";
  bpm: number;
  beats: number;
  /** One chord per bar. */
  bars: string[];
  /** Swung eighths: the off-beat eighth falls at two thirds of the beat. */
  swing?: boolean;
  /** The strokes of one bar. */
  bar: (b: number) => Stroke[];
  seed: number;
}

export interface TruthAttack {
  /** Seconds: the middle of the strings' starts (the moment a note model sees). */
  time: number;
  first: number;
  /** Quarter beats from the first bar line, as written (swung eighths straight). */
  beat: number;
  kind: Kind;
  /** Stroke direction. */
  dir: "D" | "U";
  /** Every string of the shape sounds (a whole strum, not the top strings or a few). */
  whole: boolean;
  midis: number[];
  chord: string;
  bar: number;
}

export interface Clip {
  spec: ClipSpec;
  audio: Float32Array;
  attacks: TruthAttack[];
  seconds: number;
}

// Open-position shapes, lowest string first.
const GUITAR: Record<string, number[]> = {
  C: [48, 52, 55, 60, 64],
  G: [43, 47, 50, 55, 59, 67],
  Am: [45, 52, 57, 60, 64],
  F: [41, 48, 53, 57, 60, 65],
  Em: [40, 47, 52, 55, 59, 64],
  D: [50, 57, 62, 66],
  Dm: [50, 57, 62, 65],
  A: [45, 52, 57, 61, 64],
  E: [40, 47, 52, 56, 59, 64],
  Bm: [47, 54, 59, 62, 66],
};

const PC: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};
/** Piano: bass octave, then the triad close above middle C. */
function pianoShape(chord: string): number[] {
  const root = PC[chord[0]!]!;
  const minor = chord.endsWith("m");
  const pcs = [root, (root + (minor ? 3 : 4)) % 12, (root + 7) % 12];
  const right: number[] = [];
  for (let m = 57; right.length < 3; m++)
    if (pcs.includes(m % 12)) right.push(m);
  return [36 + root, 48 + root, ...right];
}
const shape = (spec: ClipSpec, chord: string) =>
  spec.instrument === "piano" ? pianoShape(chord) : GUITAR[chord]!;

function pick(
  voicing: number[],
  strings: NonNullable<Stroke["strings"]>,
  piano: boolean,
): number[] {
  if (Array.isArray(strings))
    return strings.map((i) => voicing[Math.min(i, voicing.length - 1)]!);
  if (strings === "all") return voicing;
  if (piano) return voicing.slice(2);
  return voicing.slice(-(strings === "top3" ? 3 : 4));
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const manifest = JSON.parse(readFileSync(`${SOUNDS}manifest.json`, "utf8")) as {
  instruments: Record<string, { notes: number[] }>;
};
const decoded = new Map<string, Float32Array>();
function sampleFile(path: string): Float32Array {
  const known = decoded.get(path);
  if (known) return known;
  mkdirSync(WORK, { recursive: true });
  const wav = join(WORK, "decoded.wav");
  execFileSync("afconvert", [
    "-f",
    "WAVE",
    "-d",
    `LEF32@${RATE}`,
    "-c",
    "1",
    path,
    wav,
  ]);
  const bytes = readFileSync(wav);
  let offset = 12;
  let samples = new Float32Array(0);
  while (offset + 8 <= bytes.length) {
    const id = bytes.toString("ascii", offset, offset + 4);
    const size = bytes.readUInt32LE(offset + 4);
    if (id === "data") {
      samples = new Float32Array(Math.floor(size / 4));
      for (let i = 0; i < samples.length; i++)
        samples[i] = bytes.readFloatLE(offset + 8 + i * 4);
      break;
    }
    offset += 8 + size + (size % 2);
  }
  decoded.set(path, samples);
  return samples;
}

interface Voice {
  midi: number;
  time: number;
  vel: number;
  hold: number;
  /** Index of the stroke it belongs to. */
  stroke: number;
  chord: string;
  muted: boolean;
}

export function renderClip(spec: ClipSpec): Clip {
  const rand = mulberry32(spec.seed);
  const beat = 60 / spec.bpm;
  const piano = spec.instrument === "piano";
  const voices: Voice[] = [];
  const attacks: TruthAttack[] = [];
  spec.bars.forEach((chord, b) => {
    const next = spec.bars[b + 1] ?? chord;
    for (const s of spec.bar(b)) {
      const played = s.chord === "next" ? next : chord;
      const dir = s.dir ?? "D";
      const strings = s.strings ?? "all";
      let midis = pick(shape(spec, played), strings, piano);
      // A downstroke goes low to high, an upstroke high to low.
      const order = dir === "U" ? [...midis].reverse() : midis;
      const swung = spec.swing && Math.abs((s.at % 1) - 0.5) < 1e-6 ? 1 / 6 : 0;
      const position = b * spec.beats + s.at;
      const humanise = (rand() * 2 - 1) * 0.01;
      const start = LEAD + (position + swung) * beat + humanise;
      const spread = s.muted ? 0.012 : (s.spread ?? 0.01 + rand() * 0.03);
      const step = order.length > 1 ? spread / (order.length - 1) : 0;
      const stroke = attacks.length;
      const times = order.map((_, i) => start + i * step);
      order.forEach((midi, i) => {
        const jitter = 0.88 + rand() * 0.24;
        const accent = i === 0 && dir === "D" ? 1 : 0.88;
        voices.push({
          midi,
          time: times[i]!,
          vel: Math.min(
            1,
            (s.vel ?? (dir === "U" ? 0.5 : 0.8)) * jitter * accent,
          ),
          hold: s.hold ?? 6,
          stroke,
          chord: played,
          muted: Boolean(s.muted),
        });
      });
      midis = [...order];
      attacks.push({
        time: times.reduce((a, c) => a + c, 0) / times.length,
        first: times[0]!,
        beat: position,
        kind: s.muted ? "muted" : order.length >= 3 ? "strum" : "single",
        dir,
        whole: order.length === shape(spec, played).length,
        midis,
        chord: played,
        bar: b,
      });
    }
  });
  // How long each voice rings.
  voices.sort((a, b) => a.time - b.time);
  const chokes = voices.filter((v) => v.muted).map((v) => v.time);
  const ends = voices.map((v, i) => {
    let end = v.time + v.hold;
    let fade = 0.25;
    const again = voices.slice(i + 1).find((o) => o.midi === v.midi);
    if (again && again.time + 0.01 < end) {
      end = again.time + 0.01;
      fade = 0.04;
    }
    // The fretting hand leaves the chord: its strings stop at the next stroke of another chord.
    const change = voices.slice(i + 1).find((o) => o.chord !== v.chord);
    if (change && change.time + 0.03 < end) {
      end = change.time + 0.03;
      fade = 0.05;
    }
    const mute = chokes.find((c) => c > v.time + 0.005 && c < end);
    if (mute !== undefined) {
      end = mute + 0.01;
      fade = 0.03;
    }
    return { end, fade };
  });
  const last = Math.max(...voices.map((v) => v.time));
  const seconds = last + 4;
  const out = new Float32Array(Math.ceil(seconds * RATE));
  voices.forEach((v, i) => {
    const available = manifest.instruments[spec.instrument]!.notes;
    const nearest = available.reduce((a, c) =>
      Math.abs(c - v.midi) < Math.abs(a - v.midi) ? c : a,
    );
    const source = sampleFile(`${SOUNDS}${spec.instrument}/${nearest}.mp3`);
    const rate = 2 ** ((v.midi - nearest) / 12);
    const start = Math.round(v.time * RATE);
    const { end, fade } = ends[i]!;
    const length = Math.round((end - v.time + fade) * RATE);
    const fadeAt = Math.round((end - v.time) * RATE);
    const gain = v.vel ** 1.5;
    for (let n = 0; n < length; n++) {
      const at = n * rate;
      const k = Math.floor(at);
      if (k + 1 >= source.length) break;
      const o = start + n;
      if (o >= out.length) break;
      const release =
        n > fadeAt ? Math.max(0, 1 - (n - fadeAt) / (fade * RATE)) : 1;
      out[o]! +=
        (source[k]! + (source[k + 1]! - source[k]!) * (at - k)) *
        gain *
        release;
    }
  });
  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  for (let i = 0; i < out.length; i++) out[i]! *= 0.8 / peak;
  // The truth, with the written beat (swung eighths straight) for the grid check.
  return { spec, audio: out, attacks, seconds };
}

// ---------- patterns ----------

const eighths = (down: number[], up: number[], vel = 0.8): Stroke[] => [
  ...down.map((at) => ({ at, dir: "D" as const, vel })),
  ...up.map((at) => ({
    at,
    dir: "U" as const,
    strings: "top4" as const,
    vel: vel * 0.6,
  })),
];
const D = (at: number, vel = 0.8, extra: Partial<Stroke> = {}): Stroke => ({
  at,
  dir: "D",
  vel,
  ...extra,
});
const U = (at: number, vel = 0.5, extra: Partial<Stroke> = {}): Stroke => ({
  at,
  dir: "U",
  strings: "top4",
  vel,
  ...extra,
});

export const CLIPS: ClipSpec[] = [
  {
    id: "g01-quarters-70",
    title: "Steel, quarter-note downstrokes, 70 bpm, ringing",
    instrument: "steel-guitar",
    bpm: 70,
    beats: 4,
    bars: ["C", "G", "Am", "F", "C", "G", "Am", "F"].slice(0, 6),
    bar: () => [D(0, 0.85), D(1, 0.7), D(2, 0.75), D(3, 0.7)],
    seed: 1,
  },
  {
    id: "g02-eighths-du-90",
    title: "Steel, straight eighths down-up, 90 bpm",
    instrument: "steel-guitar",
    bpm: 90,
    beats: 4,
    bars: ["C", "G", "Am", "F", "C", "G", "Am", "F"],
    bar: () => eighths([0, 1, 2, 3], [0.5, 1.5, 2.5, 3.5]),
    seed: 2,
  },
  {
    id: "g03-folk-dduudu-100",
    title: "Nylon, folk pattern D DU UDU, 100 bpm",
    instrument: "nylon-guitar",
    bpm: 100,
    beats: 4,
    bars: ["G", "D", "Em", "C", "G", "D", "Em", "C"],
    bar: () => [D(0, 0.85), D(1, 0.75), U(1.5), U(2.5), D(3, 0.75), U(3.5)],
    seed: 3,
  },
  {
    id: "g04-anticipated-110",
    title: "Electric, chord pushed an eighth early, 110 bpm",
    instrument: "electric-guitar",
    bpm: 110,
    beats: 4,
    bars: ["Em", "C", "G", "D", "Em", "C", "G", "D"],
    bar: () => [
      D(0, 0.85),
      D(1.5, 0.7),
      U(2, 0.5),
      D(2.5, 0.7),
      D(3.5, 0.75, { chord: "next" }),
    ],
    seed: 4,
  },
  {
    id: "g05-boom-chuck-120",
    title: "Steel, boom-chuck (bass alone on 1 and 3), 120 bpm",
    instrument: "steel-guitar",
    bpm: 120,
    beats: 4,
    bars: ["G", "C", "G", "D", "G", "C", "D", "G"],
    bar: () => [
      D(0, 0.85, { strings: [0] }),
      D(1, 0.65, { strings: "top4", spread: 0.015 }),
      D(2, 0.8, { strings: [2] }),
      D(3, 0.65, { strings: "top4", spread: 0.015 }),
    ],
    seed: 5,
  },
  {
    id: "g06-reggae-stabs-80",
    title: "Electric, reggae off-beat stabs with rests, 80 bpm",
    instrument: "electric-guitar",
    bpm: 80,
    beats: 4,
    bars: ["Am", "Dm", "Am", "E", "Am", "Dm", "E", "Am"],
    bar: () =>
      [0.5, 1.5, 2.5, 3.5].map((at) =>
        D(at, 0.75, { strings: "top4", hold: 0.14, spread: 0.012 }),
      ),
    seed: 6,
  },
  {
    id: "g07-funk-16ths-95",
    title: "Electric, sixteenth funk strum with muted strokes, 95 bpm",
    instrument: "electric-guitar",
    bpm: 95,
    beats: 4,
    bars: ["Em", "A", "Em", "A", "Em", "A"],
    bar: () => {
      // x = muted, D/U = struck, . = rest, one character a sixteenth.
      const pattern = "DxUxDxUxD.UxDxU.";
      const strokes: Stroke[] = [];
      [...pattern].forEach((c, i) => {
        const at = i / 4;
        if (c === "D") strokes.push(D(at, 0.8, { hold: 0.25 }));
        else if (c === "U") strokes.push(U(at, 0.55, { hold: 0.25 }));
        else if (c === "x")
          strokes.push(D(at, 0.35, { muted: true, hold: 0.05 }));
      });
      return strokes;
    },
    seed: 7,
  },
  {
    id: "g08-fingerpick-76",
    title: "Steel, fingerpicked arpeggio (no strums), 76 bpm",
    instrument: "steel-guitar",
    bpm: 76,
    beats: 4,
    bars: ["Am", "C", "G", "Em", "Am", "C", "G", "Em"].slice(0, 6),
    bar: () =>
      [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].map((at, i) =>
        D(at, 0.6, { strings: [[0, 3, 2, 4, 1, 4, 2, 3][i]!], spread: 0 }),
      ),
    seed: 8,
  },
  {
    id: "g09-ballad-66",
    title: "Nylon, slow ballad, one ringing strum a bar, 66 bpm",
    instrument: "nylon-guitar",
    bpm: 66,
    beats: 4,
    bars: ["C", "G", "Am", "F", "C", "G", "Am", "F"],
    bar: () => [D(0, 0.8, { spread: 0.04 })],
    seed: 9,
  },
  {
    id: "g10-swing-eighths-120",
    title: "Steel, swung eighths down-up, 120 bpm",
    instrument: "steel-guitar",
    bpm: 120,
    beats: 4,
    bars: ["D", "Bm", "G", "A", "D", "Bm", "G", "A"],
    swing: true,
    bar: () => eighths([0, 1, 2, 3], [0.5, 1.5, 2.5, 3.5]),
    seed: 10,
  },
  {
    id: "g11-waltz-120",
    title: "Electric, 3/4 waltz bass-chord-chord, 120 bpm",
    instrument: "electric-guitar",
    bpm: 120,
    beats: 3,
    bars: ["G", "C", "D", "G", "G", "C", "D", "G"],
    bar: () => [
      D(0, 0.85, { strings: [0] }),
      D(1, 0.65, { strings: "top4", spread: 0.015 }),
      D(2, 0.65, { strings: "top4", spread: 0.015 }),
    ],
    seed: 11,
  },
  {
    id: "g12-eighths-fast-150",
    title: "Electric, fast straight eighths down-up, 150 bpm",
    instrument: "electric-guitar",
    bpm: 150,
    beats: 4,
    bars: ["Em", "C", "G", "D", "Em", "C", "G", "D"],
    bar: () =>
      eighths([0, 1, 2, 3], [0.5, 1.5, 2.5, 3.5], 0.8).map((s) => ({
        ...s,
        spread: 0.012,
      })),
    seed: 12,
  },
  {
    id: "p01-comping-syncopated-100",
    title: "Piano comping, syncopated, chord pushed early, 100 bpm",
    instrument: "piano",
    bpm: 100,
    beats: 4,
    bars: ["C", "Am", "F", "G", "C", "Am", "F", "G"],
    bar: () => [
      D(0, 0.7, { strings: "all", spread: 0.012 }),
      D(1.5, 0.55, { strings: [2, 3, 4], spread: 0.01 }),
      D(2.5, 0.6, { strings: [2, 3, 4], spread: 0.01 }),
      D(3.5, 0.6, { strings: "all", chord: "next", spread: 0.012 }),
    ],
    seed: 13,
  },
  {
    id: "p02-comping-halves-76",
    title: "Piano, block chords on every beat, long ring, 76 bpm",
    instrument: "piano",
    bpm: 76,
    beats: 4,
    bars: ["C", "Am", "F", "G", "C", "Am", "F", "G"].slice(0, 6),
    bar: () => [
      D(0, 0.7, { spread: 0.012 }),
      D(1, 0.55, { strings: [2, 3, 4], spread: 0.01 }),
      D(2, 0.6, { spread: 0.012 }),
      D(3, 0.55, { strings: [2, 3, 4], spread: 0.01 }),
    ],
    seed: 14,
  },
];
