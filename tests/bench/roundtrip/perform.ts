/**
 * A piece's score played back as audio with the band's recorded samples (as tests/bench/song/render.ts
 * does: the nearest sampled note, played faster or slower), in two versions:
 *
 * - "exact": every note on its tick at the written tempo (swung eighths at 2:1 when the piece swings);
 * - "human": seeded, so the same every run: onsets off by a few milliseconds, the tempo drifting a few
 *   percent, louder and softer notes, slightly short or overlapping notes, a strum's strings spread, and
 *   light room noise.
 * A recorded note is started early by its own attack time, so where it is heard to start lands on its tick.
 *
 * The mix (48 kHz mono, 16-bit) and what was played are cached in
 * `.cache/listening-bench/roundtrip/<piece>-<version>/`, keyed by a hash of the piece and this file.
 * Nothing is played aloud.
 */
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { barTicks, TICKS } from "../../../packages/sdk/src/song/types";
import { writeWav } from "../song/render";
import { degradeMix, isClean, makeWarp, performLayer, planOf, suffixOf } from "../realism";
import {
  CACHE,
  loadNote,
  RATE,
  readWav,
  recordedNotes,
} from "../tuner/samples";
import { truthOf, type Piece, type PieceTruth, type TruthPart } from "./corpus";

export type Version = "exact" | "human";
export const VERSIONS: Version[] = ["exact", "human"];

/** A note as played: seconds in the file. */
export interface Played {
  midi: number;
  time: number;
  duration: number;
  velocity: number;
  /** The written tick it was played for. */
  tick?: number;
}

/** What was played, for scoring in seconds and for the oracle beat grid. */
export interface Performance {
  id: string;
  version: Version;
  /** The scored parts' notes (melody and bass roles), as played, in time order. */
  notes: Played[];
  /** Every quarter-note beat's time, from the pickup's first beat to the end (index `pickupBeats` is bar 1). */
  beats: number[];
  pickupBeats: number;
  /** The time of each full bar line, bar 1 first, and the end of the last bar. */
  downbeats: number[];
  seconds: number;
}

export interface Clip {
  id: string;
  version: Version;
  truth: PieceTruth;
  performance: Performance;
  audio: Float32Array;
  rate: number;
  /** The clip's cache folder. */
  dir: string;
  cached: boolean;
}

const VERSION = 3;
const LEAD = 0.6;
const TAIL = 1.2;
const FADE = 0.06;
const PEAK = 0.9;
const LEVELS = { melody: 0.12, bass: 0.1, comp: 0.05, drums: 0.06 };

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
function seeded(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return mulberry32(h);
}
/** About normal, mean 0, sd 1. */
const gauss = (rand: () => number) =>
  (rand() + rand() + rand() + rand() - 2) * Math.sqrt(3);

/** Ticks → seconds: the tempo map (with drift when human) and the swing. */
function clock(piece: Piece, pickup: number, version: Version, rand: () => number) {
  const total = pickup + piece.bars * barTicks(truthOf(piece).score.meter) + 96;
  const base = 60 / (piece.tempo * TICKS);
  // Per tick seconds; human: a slow wave of ±2.5 % plus a small random walk, about ±4 % at most.
  const at = new Float64Array(total + 1);
  const phase = rand() * Math.PI * 2;
  const period = 24 + rand() * 24; // beats
  let walk = 0;
  for (let t = 0; t < total; t++) {
    let factor = 1;
    if (version === "human") {
      if (t % TICKS === 0) walk = Math.max(-0.015, Math.min(0.015, walk + gauss(rand) * 0.004));
      factor = 1 + 0.025 * Math.sin(phase + (2 * Math.PI * t) / (period * TICKS)) + walk;
    }
    at[t + 1] = at[t]! + base / factor;
  }
  const raw = (tick: number) => {
    const t = Math.max(0, Math.min(total, tick + pickup));
    const i = Math.min(total - 1, Math.floor(t));
    return LEAD + at[i]! + (t - i) * (at[i + 1]! - at[i]!);
  };
  const swing = (tick: number) => {
    if (!piece.swing) return tick;
    const beat = Math.floor(tick / TICKS) * TICKS;
    const p = tick - beat;
    return beat + (p <= 6 ? (p * 8) / 6 : 8 + ((p - 6) * 4) / 6);
  };
  return { time: (tick: number) => raw(swing(tick)), straight: raw };
}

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
/**
 * A recorded note from where it starts to sound (40 dB under its peak, less 2 ms): the mp3s open with 13 to 27
 * ms of silence (encoder delay), which would put every note late against its written time.
 */
function sample(file: string) {
  let buffer = decoded.get(file);
  if (!buffer) {
    const raw = loadNote(file);
    let peak = 0;
    for (const v of raw) peak = Math.max(peak, Math.abs(v));
    let first = 0;
    while (first < raw.length && Math.abs(raw[first]!) < peak * 0.01) first++;
    buffer = raw.subarray(Math.max(0, first - Math.round(0.002 * RATE)));
    decoded.set(file, buffer);
    // Where the note is heard to start: its 10 ms loudness first reaches 30 % of its top in the first half
    // second (at most 80 ms in: a clarinet's or a violin's slow swell). A player starts the note that much
    // early, so the attack lands on the beat.
    const block = Math.round(0.01 * RATE);
    const env: number[] = [];
    for (let i = 0; i + block <= Math.min(buffer.length, RATE / 2); i += block) {
      let q = 0;
      for (let j = i; j < i + block; j++) q += buffer[j]! * buffer[j]!;
      env.push(Math.sqrt(q / block));
    }
    const top = Math.max(0, ...env);
    const k = env.findIndex((e) => e >= 0.3 * top);
    attacks.set(file, Math.min(0.08, Math.max(0, k) * 0.01));
  }
  return buffer;
}
const attacks = new Map<string, number>();

function renderPitched(out: Float32Array, notes: Played[], instrument: string) {
  const byNote = takesOf(instrument);
  const named = [...byNote.keys()];
  notes.forEach((note, index) => {
    const nearest = named.reduce((best, n) =>
      Math.abs(n - note.midi) < Math.abs(best - note.midi) ? n : best,
    );
    const takes = byNote.get(nearest)!;
    const loud = note.velocity > 0.7;
    const list = (loud ? takes.loud : takes.soft).length
      ? loud
        ? takes.loud
        : takes.soft
      : takes.loud;
    const src = sample(list[index % list.length]!);
    const ratio = 2 ** ((note.midi - nearest) / 12);
    const file = list[index % list.length]!;
    const start = Math.max(0, Math.round((note.time - attacks.get(file)! / ratio) * RATE));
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

function renderDrums(
  out: Float32Array,
  hits: { drum: string; time: number; velocity: number }[],
) {
  for (const hit of hits) {
    const layer = hit.velocity < 0.55 ? 40 : hit.velocity < 0.8 ? 80 : 120;
    const src = sample(`drums/${hit.drum}-v${layer}.mp3`);
    const start = Math.round(hit.time * RATE);
    const gain = 0.6 + 0.4 * hit.velocity;
    const n = Math.min(src.length, out.length - start);
    for (let i = 0; i < n; i++) out[start + i]! += src[i]! * gain;
  }
}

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

/** How a part's notes are played, version by version. */
function play(
  part: TruthPart,
  time: (tick: number) => number,
  version: Version,
  rand: () => number,
  meterBar: number,
): Played[] {
  const human = version === "human";
  const out: Played[] = [];
  const strum = part.role === "comp" && part.instrument.includes("guitar");
  // Group notes sharing a start (a chord) so a strum spreads them and a chord moves together.
  const groups = new Map<number, typeof part.notes>();
  for (const n of part.notes) {
    const g = groups.get(n.start) ?? [];
    g.push(n);
    groups.set(n.start, g);
  }
  const sd = part.role === "bass" ? 0.008 : part.role === "comp" ? 0.01 : 0.012;
  for (const [start, notes] of [...groups.entries()].sort((a, b) => a[0] - b[0])) {
    const shift = human ? gauss(rand) * sd : 0;
    const onBeat = start % TICKS === 0;
    const accent = ((start % meterBar) + meterBar) % meterBar === 0 ? 0.08 : onBeat ? 0.03 : 0;
    const velocity = human
      ? Math.max(0.3, Math.min(1, 0.68 + accent + gauss(rand) * 0.08))
      : 0.75;
    const up = strum && !onBeat;
    const ordered = [...notes].sort((a, b) => (up ? b.midi - a.midi : a.midi - b.midi));
    ordered.forEach((n, i) => {
      const spread = strum ? i * (human ? 0.011 + rand() * 0.006 : 0.012) : 0;
      const t = time(n.start) + shift + spread;
      const end = time(n.start + n.length);
      let duration = end - time(n.start);
      if (human) {
        if (part.role === "comp") duration *= 0.85 + rand() * 0.1;
        else if (rand() < 0.2) duration += 0.02 + rand() * 0.03; // legato overlap
        else duration *= 0.82 + rand() * 0.15; // a little short
      }
      out.push({ midi: n.midi, tick: n.start, time: Math.max(0, t), duration: Math.max(0.04, duration), velocity: velocity * (strum && i > 3 ? 0.85 : 1) });
    });
  }
  return out;
}

/**
 * The audio and the performance of a piece, without touching the cache. `realism` is a grade of
 * tests/bench/realism ("clean" leaves everything as it was): the layer messes up the played notes first,
 * then the rendered audio; every time in the returned performance is then true for that audio.
 */
export function performPiece(piece: Piece, version: Version, realism = "clean") {
  const truth = truthOf(piece);
  const { score } = truth;
  const plan = planOf(realism);
  const seed = `${piece.id}:${version}:${realism}`;
  const rand = seeded(`${piece.id}:${version}`);
  const { time, straight } = clock(piece, score.pickup, version, rand);
  const bar = barTicks(score.meter);
  const endTick = score.bars * bar;
  const warp = makeWarp(plan, seed, straight(bar) - straight(0), straight(endTick) + TAIL + 5);
  const seconds = warp(straight(endTick)) + TAIL;
  const length = Math.ceil(seconds * RATE);
  const mix = new Float32Array(length);
  const scoredNotes: Played[] = [];
  // What every part plays (the random numbers are drawn part by part, as they always were).
  type Hit = { drum: string; time: number; velocity: number };
  const parts: TruthPart[] = score.parts;
  const plays = parts.map((part) =>
    part.role === "drums"
      ? {
          part,
          hits: (part.hits ?? []).flatMap((h) =>
            h.drums.map((drum) => ({
              drum,
              time: time(h.start) + (version === "human" ? gauss(rand) * 0.006 : 0),
              velocity:
                version === "human"
                  ? Math.max(0.3, Math.min(1, (drum === "hat" ? 0.5 : 0.8) + gauss(rand) * 0.1))
                  : drum === "hat"
                    ? 0.5
                    : 0.8,
            })),
          ) as Hit[],
          played: [] as Played[],
        }
      : { part, hits: [] as Hit[], played: play(part, time, version, rand, bar) },
  );
  if (!isClean(realism)) {
    const layered = performLayer(
      plays.map((p) => ({
        key: p.part.name,
        role: p.part.role,
        notes: (p.part.role === "drums" ? p.hits.map((h) => ({ ...h, duration: 0 })) : p.played) as unknown as Played[],
      })),
      plan,
      seed,
      { warp },
    ).parts;
    plays.forEach((p, i) => {
      if (p.part.role === "drums") p.hits = (layered[i] as unknown as (Hit & { duration: number })[]).map(({ drum, time, velocity }) => ({ drum, time, velocity }));
      else p.played = layered[i] as Played[];
    });
  }
  for (const { part, hits, played } of plays) {
    const buffer = new Float32Array(length);
    if (part.role === "drums") renderDrums(buffer, hits);
    else {
      renderPitched(buffer, played, part.instrument);
      if (truth.scored.includes(part.name)) scoredNotes.push(...played);
    }
    const rms = activeRms(buffer);
    const level = part.level ?? LEVELS[part.role];
    const scale = rms ? level / rms : 0;
    for (let i = 0; i < length; i++) mix[i]! += buffer[i]! * scale;
  }
  let peak = 0;
  for (const v of mix) peak = Math.max(peak, Math.abs(v));
  const norm = peak ? PEAK / peak : 1;
  for (let i = 0; i < length; i++) mix[i]! *= norm;
  if (version === "human") {
    // Light room noise: brownish hiss about 50 dB under the peak, and a faint 60 Hz hum.
    let low = 0;
    for (let i = 0; i < length; i++) {
      const white = rand() * 2 - 1;
      low = 0.97 * low + 0.03 * white;
      mix[i]! += 0.0025 * white + 0.02 * low + 0.0008 * Math.sin((2 * Math.PI * 60 * i) / RATE);
    }
  }
  const pickupBeats = Math.ceil(score.pickup / TICKS);
  const beats: number[] = [];
  for (let k = -pickupBeats; k * TICKS <= endTick; k++) beats.push(warp(straight(k * TICKS)));
  const downbeats: number[] = [];
  for (let b = 0; b <= score.bars; b++) downbeats.push(warp(straight(b * bar)));
  scoredNotes.sort((a, b) => a.time - b.time || a.midi - b.midi);
  let audio: Float32Array = mix;
  let performance: Performance = {
    id: piece.id,
    version,
    notes: scoredNotes,
    beats,
    pickupBeats,
    downbeats,
    seconds,
  };
  if (!isClean(realism)) {
    // Detuned by resampling: the whole take's times scale by 1 / ratio.
    const degraded = degradeMix(mix, RATE, plan, seed);
    const by = (t: number) => t / degraded.ratio;
    audio = degraded.audio;
    performance = {
      ...performance,
      notes: scoredNotes.map((n) => ({ ...n, time: by(n.time), duration: by(n.duration) })),
      beats: beats.map(by),
      downbeats: downbeats.map(by),
      seconds: by(seconds),
    };
  }
  return { truth, performance, audio };
}

export const ROUNDTRIP = join(CACHE, "roundtrip");
const HERE = fileURLToPath(new URL(".", import.meta.url));

function hashOf(piece: Piece, version: Version, realism: string) {
  const hash = createHash("sha1").update(JSON.stringify([VERSION, piece, version]));
  for (const file of ["perform.ts"]) hash.update(readFileSync(join(HERE, file)));
  if (!isClean(realism)) {
    hash.update(realism);
    for (const file of ["index.ts", "codec.ts"]) hash.update(readFileSync(join(HERE, "../realism", file)));
  }
  // An ABC file's notes are part of the piece.
  for (const p of piece.parts)
    if (p.abc && "file" in p.abc)
      hash.update(
        readFileSync(
          fileURLToPath(new URL(`../../../apps/sandbox/public/scores/abc/${p.abc.file}`, import.meta.url)),
        ),
      );
  return hash.digest("hex");
}

/** The clip, from the cache when neither the piece nor this file has changed. */
export function renderClip(piece: Piece, version: Version, options: { fresh?: boolean; realism?: string } = {}): Clip {
  const realism = options.realism ?? "clean";
  const dir = join(ROUNDTRIP, `${piece.id}-${version}${suffixOf(realism)}`);
  const hash = hashOf(piece, version, realism);
  const hashFile = join(dir, "render.hash");
  const wav = join(dir, "mix.wav");
  const perf = join(dir, "performance.json");
  if (
    !options.fresh &&
    existsSync(hashFile) &&
    readFileSync(hashFile, "utf8") === hash &&
    existsSync(wav) &&
    existsSync(perf)
  )
    return {
      id: piece.id,
      version,
      truth: truthOf(piece),
      performance: JSON.parse(readFileSync(perf, "utf8")) as Performance,
      audio: readWav(wav),
      rate: RATE,
      dir,
      cached: true,
    };
  const { truth, performance, audio } = performPiece(piece, version, realism);
  mkdirSync(dir, { recursive: true });
  const before = existsSync(wav) ? readFileSync(wav) : undefined;
  writeWav(wav, audio);
  writeFileSync(perf, JSON.stringify(performance));
  writeFileSync(hashFile, hash);
  // What the model heard in the old audio no longer applies (pipeline.ts also checks the audio's hash); the same audio keeps it.
  if (!before?.equals(readFileSync(wav))) rmSync(join(dir, "heard"), { recursive: true, force: true });
  // Read back what was written, so a cached run and a fresh one hear the same 16-bit audio.
  return { id: piece.id, version, truth, performance, audio: readWav(wav), rate: RATE, dir, cached: false };
}
