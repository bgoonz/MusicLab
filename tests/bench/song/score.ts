/**
 * The song bench's scoring: how close Song Studio's analysis (the app's chord-features.ts in a worker,
 * then lab.theory.songMap) and score (lab.media.transcribe's Basic Pitch notes, then
 * lab.notation.songScore) come to a synthetic song's known answers. Pure functions plus one
 * `scoreSong` that runs the pipeline as the app does, in Node.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { ChordAnalysis, TranscribedNote } from "@practice-lab/protocol";
import { analyseChords } from "../../../apps/web/src/sandbox/chord-features";
import { SAMPLE_RATE } from "../../../apps/web/src/sandbox/transcribe";
import { songMap, type SongMap } from "../../../packages/sdk/src/song/form";
import {
  songScore,
  type ScoreNote,
} from "../../../packages/sdk/src/song/score";
import { resample, transcribeClip } from "../chords/recording-path";
import type { Note, Truth } from "./arrange";

const NAMES: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

/** "Am7/G" → root 9, family "min" | "maj" | "dim" | "other"; null for N.C. */
export function readSymbol(
  text: string,
): { root: number; family: string } | null {
  const m = /^([A-G])([b#]?)([^/]*)/.exec(text);
  if (!m) return null;
  const root =
    (NAMES[m[1]!]! + (m[2] === "#" ? 1 : m[2] === "b" ? 11 : 0)) % 12;
  const q = m[3] ?? "";
  const family =
    q.startsWith("dim") || q.startsWith("m7b5")
      ? "dim"
      : q.startsWith("m") && !q.startsWith("maj")
        ? "min"
        : q.startsWith("sus") || q === "aug"
          ? "other"
          : "maj";
  return { root, family };
}

const truthFamily = (q: string) =>
  q === "minor" || q === "minor7" ? "min" : q === "diminished" ? "dim" : "maj";

/** Matched pairs within `tolerance` seconds, one to one, nearest first: precision, recall and F. */
export function fMeasure(
  est: readonly number[],
  ref: readonly number[],
  tolerance: number,
) {
  const used = new Set<number>();
  let hits = 0;
  for (const t of est) {
    let best = -1;
    for (let i = 0; i < ref.length; i++)
      if (
        !used.has(i) &&
        Math.abs(ref[i]! - t) <= tolerance &&
        (best < 0 || Math.abs(ref[i]! - t) < Math.abs(ref[best]! - t))
      )
        best = i;
    if (best >= 0) {
      used.add(best);
      hits++;
    }
  }
  const p = est.length ? hits / est.length : 0;
  const r = ref.length ? hits / ref.length : 0;
  return { precision: p, recall: r, f: p + r ? (2 * p * r) / (p + r) : 0 };
}

/** The chart's chord at each time: a bar's chord, or its two halves. */
function chartAt(map: SongMap, analysis: ChordAnalysis) {
  const spans: { time: number; end: number; text: string }[] = [];
  const beat = (i: number) =>
    analysis.beats[Math.min(i, analysis.beats.length - 1)] ?? 0;
  map.bars.forEach((bar, b) => {
    const end = map.bars[b + 1]?.time ?? beat(bar.beat + 4);
    if (bar.chords.length === 2) {
      const mid = beat(bar.beat + 2);
      spans.push({ time: bar.time, end: mid, text: bar.chords[0]!.text });
      spans.push({ time: mid, end, text: bar.chords[1]!.text });
    } else spans.push({ time: bar.time, end, text: bar.chords[0]!.text });
  });
  return (t: number) =>
    spans.find((s) => s.time <= t && t < s.end)?.text ?? "N.C.";
}

export interface ChordScore {
  /** Share of the song's time (10 ms steps) with the right root, and the right root and major/minor. */
  root: number;
  majmin: number;
}

export function scoreChords(
  truth: Truth,
  at: (t: number) => string,
): ChordScore {
  let frames = 0;
  let root = 0;
  let majminFrames = 0;
  let majmin = 0;
  for (const chord of truth.chords)
    for (let t = chord.time + 0.005; t < chord.end; t += 0.01) {
      frames++;
      const est = readSymbol(at(t));
      if (est?.root === chord.root) root++;
      const fam = truthFamily(chord.quality);
      if (fam === "dim") continue;
      majminFrames++;
      if (est?.root === chord.root && est.family === fam) majmin++;
    }
  return { root: root / frames, majmin: majmin / majminFrames };
}

export function scoreSections(truth: Truth, map: SongMap) {
  const est = map.sections.slice(1).map((s) => s.start);
  const ref = truth.sections.slice(1).map((s) => s.start);
  const bounds = fMeasure(est, ref, 2);
  // Labels: per truth bar, does the section we put it in have the same name?
  let bars = 0;
  let same = 0;
  for (const down of truth.downbeats) {
    const t = down + 0.05;
    const ref = truth.sections.find(
      (s) => s.start <= t + 0.01 && t < s.end,
    )?.label;
    const mine = map.sections
      .find((s) => s.start <= t && t < s.end)
      ?.label.toLowerCase();
    if (!ref) continue;
    bars++;
    if (mine === ref) same++;
  }
  return {
    boundaries: bounds.f,
    labels: bars ? same / bars : 0,
    form: map.form,
  };
}

/** Note F-measure: onset within `tolerance` s and the same pitch (or pitch class, `octaves`). */
export function scoreNotes(
  est: Note[],
  ref: Note[],
  tolerance = 0.07,
  octaves = false,
) {
  const used = new Set<number>();
  let hits = 0;
  for (const n of est) {
    let best = -1;
    for (let i = 0; i < ref.length; i++) {
      const r = ref[i]!;
      if (used.has(i) || Math.abs(r.time - n.time) > tolerance) continue;
      if (octaves ? (r.midi - n.midi) % 12 !== 0 : r.midi !== n.midi) continue;
      if (
        best < 0 ||
        Math.abs(r.time - n.time) < Math.abs(ref[best]!.time - n.time)
      )
        best = i;
    }
    if (best >= 0) {
      used.add(best);
      hits++;
    }
  }
  const p = est.length ? hits / est.length : 0;
  const r = ref.length ? hits / ref.length : 0;
  return p + r ? (2 * p * r) / (p + r) : 0;
}

/** Score notes (sixteenths from the first bar line) back to seconds on the analysis's beats. */
function toSeconds(
  notes: ScoreNote[],
  map: SongMap,
  analysis: ChordAnalysis,
): Note[] {
  const first = map.bars[0]?.beat ?? 0;
  const beats = analysis.beats;
  const time = (beat: number) => {
    const i = Math.floor(beat);
    if (i < 0) return beats[0]! + beat * (beats[1]! - beats[0]!);
    if (i >= beats.length - 1) {
      const step = beats.at(-1)! - beats.at(-2)!;
      return beats.at(-1)! + (beat - beats.length + 1) * step;
    }
    return beats[i]! + (beat - i) * (beats[i + 1]! - beats[i]!);
  };
  return notes.map((n) => {
    const t = time(first + n.start / 4);
    return {
      midi: n.midi,
      time: t,
      duration: time(first + (n.start + n.length) / 4) - t,
      velocity: 1,
    };
  });
}

/**
 * Basic Pitch over a whole song, 60 s at a time (the app transcribes at most 90 s a call). The notes are
 * kept in `cache` (a JSON file) when given, since the model takes about twice the song's length here.
 */
export async function transcribeSong(
  audio: Float32Array,
  rate: number,
  cache?: string,
): Promise<TranscribedNote[]> {
  if (cache && existsSync(cache))
    return JSON.parse(readFileSync(cache, "utf8")) as TranscribedNote[];
  const out: TranscribedNote[] = [];
  const step = 60 * rate;
  for (let at = 0; at < audio.length; at += step) {
    const part = audio.subarray(at, Math.min(audio.length, at + step));
    if (part.length < rate) break;
    const notes = await transcribeClip(part, rate);
    for (const n of notes) out.push({ ...n, time: n.time + at / rate });
  }
  if (cache) writeFileSync(cache, JSON.stringify(out));
  return out;
}

export interface SongResult {
  id: string;
  tempo: { truth: number; found: number };
  key: { truth: string; found: string; right: boolean };
  tuning: { truth: number; found: number };
  beats: number;
  downbeats: number;
  chart: ChordScore;
  sections: ReturnType<typeof scoreSections>;
  progression: string;
  notes?: {
    melody: { mix: number; mixPitchClass: number; stem: number };
    bass: { mix: number; mixPitchClass: number; stem: number };
  };
  seconds: number;
}

export async function scoreSong(
  song: {
    mix: Float32Array;
    stems: { melody: Float32Array; bass: Float32Array };
    truth: Truth;
    /** The song's cache folder: the transcribed notes are kept there. */
    dir?: string;
  },
  rate: number,
  options: { notes?: boolean } = {},
): Promise<SongResult> {
  const started = performance.now();
  const truth = song.truth;
  const analysis = await analyseChords(
    resample(song.mix, rate, SAMPLE_RATE),
    SAMPLE_RATE,
  );
  const map = songMap(analysis);
  const keyRight =
    !!map.key &&
    map.key.tonic === truth.key.tonic &&
    map.key.mode === truth.key.mode;
  const result: SongResult = {
    id: truth.id,
    tempo: { truth: truth.tempo, found: Math.round(analysis.tempo * 10) / 10 },
    key: {
      truth: truth.key.name,
      found: map.key?.name ?? "none",
      right: keyRight,
    },
    tuning: { truth: truth.tuningCents, found: Math.round(analysis.tuning) },
    beats: fMeasure(analysis.beats, truth.beats, 0.07).f,
    downbeats: fMeasure(
      map.bars.map((b) => b.time),
      truth.downbeats,
      0.07,
    ).f,
    chart: scoreChords(truth, chartAt(map, analysis)),
    sections: scoreSections(truth, map),
    progression: map.progression?.text ?? "",
    seconds: 0,
  };
  if (options.notes) {
    const cache = (name: string) =>
      song.dir && existsSync(join(song.dir, "mix.wav"))
        ? join(song.dir, `${name}.notes.json`)
        : undefined;
    const mixNotes = await transcribeSong(song.mix, rate, cache("mix"));
    const fromMix = songScore(mixNotes, analysis, map);
    const melodyMix = toSeconds(fromMix.parts[0]!.notes, map, analysis);
    const bassMix = toSeconds(fromMix.parts[1]!.notes, map, analysis);
    // With a perfect stem: the same pipeline on the one instrument alone.
    const melodyStem = songScore(
      await transcribeSong(song.stems.melody, rate, cache("melody")),
      analysis,
      map,
      { bass: false, split: 0 },
    );
    const bassStem = songScore(
      await transcribeSong(song.stems.bass, rate, cache("bass")),
      analysis,
      map,
      { melody: false, split: 128 },
    );
    const m = truth.tracks.melody;
    const b = truth.tracks.bass;
    result.notes = {
      melody: {
        mix: scoreNotes(melodyMix, m),
        mixPitchClass: scoreNotes(melodyMix, m, 0.07, true),
        stem: scoreNotes(
          toSeconds(melodyStem.parts[0]!.notes, map, analysis),
          m,
        ),
      },
      bass: {
        mix: scoreNotes(bassMix, b),
        mixPitchClass: scoreNotes(bassMix, b, 0.07, true),
        stem: scoreNotes(toSeconds(bassStem.parts[0]!.notes, map, analysis), b),
      },
    };
  }
  result.seconds = Math.round((performance.now() - started) / 100) / 10;
  return result;
}
