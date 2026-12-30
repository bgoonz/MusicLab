/**
 * What the app does with a recording, in Node: the app's own chord analysis (chord-features.ts, at 22 050
 * Hz), `lab.theory.songMap`, Spotify's Basic Pitch (tests/bench/chords/recording-path.ts `hearClip`), then
 * the app's decoders (apps/web/src/sandbox/transcription/note-lines.ts: `decodePoly` for every note, `decodeLine` for a
 * single line) and the score writer (writer.ts).
 *
 * Basic Pitch is slow on TensorFlow.js's CPU backend (about twice the clip's length), so its raw output is
 * cached per clip in `<clip dir>/heard/`, keyed by a hash of the audio:
 *
 * - `posterior.bin`: the model's posteriorgrams, frames (note sounding) and onsets (note starting), 88
 *   notes a frame (MIDI 21 to 108), about 86 frames a second, as Float32 (`loadPosterior`). Every
 *   decoder runs on these, so a new decoder needs no model run;
 * - `analysis.json`: the chord analysis (beats, chroma, energy, tempo, tuning), or why it refused.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { ChordAnalysis, TranscribedNote } from "@practice-lab/protocol";
import { analyseChords } from "../../../apps/web/src/sandbox/chord-chart/chord-features";
import {
  BASS,
  decodeLine,
  decodePoly,
  MELODY,
  NOTES,
  loudness,
  rises,
  SOLO,
  type Posterior,
} from "../../../apps/web/src/sandbox/transcription/note-lines";
import { SAMPLE_RATE, toNotes } from "../../../apps/web/src/sandbox/transcription/transcribe";
import { songMap, type SongMap } from "../../../packages/sdk/src/song/form";
import { hearClip, resample } from "../chords/recording-path";
import type { Clip } from "./perform";

/** A clip after the listening, before the score writer. */
export interface Heard {
  clip: Clip;
  /** Null when the chord analysis refused the clip (too quiet, too short) or found no beat. */
  analysis: ChordAnalysis | null;
  analysisError?: string;
  map: SongMap | null;
  posterior: Posterior;
  /** Every note (decodePoly), as lab.media.transcribe gives them. */
  notes: TranscribedNote[];
  /** Single lines (decodeLine): one instrument alone, a band's top line and its bass line. */
  lines: { solo: TranscribedNote[]; melody: TranscribedNote[]; bass: TranscribedNote[] };
}

function writePosterior(path: string, p: Posterior) {
  const head = Buffer.alloc(16);
  head.write("BPPG", 0, "ascii");
  head.writeUInt32LE(p.length, 4);
  head.writeUInt32LE(NOTES, 8);
  writeFileSync(
    path,
    Buffer.concat([
      head,
      Buffer.from(p.frames.buffer, p.frames.byteOffset, p.frames.byteLength),
      Buffer.from(p.onsets.buffer, p.onsets.byteOffset, p.onsets.byteLength),
    ]),
  );
}

/** The cached posteriorgrams of a clip folder. */
export function loadPosterior(dir: string): Posterior {
  const bytes = readFileSync(join(dir, "heard", "posterior.bin"));
  const length = bytes.readUInt32LE(4);
  const n = length * NOTES;
  const body = new Float32Array(bytes.buffer.slice(bytes.byteOffset + 16, bytes.byteOffset + 16 + n * 8));
  return { length, frames: body.slice(0, n), onsets: body.slice(n, 2 * n) };
}

const audioHash = (audio: Float32Array) =>
  createHash("sha1")
    .update(new Uint8Array(audio.buffer, audio.byteOffset, audio.byteLength))
    .digest("hex");

/** Listen to a clip as the app does, the model's output from the cache when the audio hasn't changed. */
export async function hear(
  clip: Clip,
  options: { fresh?: boolean } = {},
): Promise<Heard & { modelRan: boolean }> {
  const dir = join(clip.dir, "heard");
  mkdirSync(dir, { recursive: true });
  const hash = audioHash(clip.audio);
  const hashFile = join(dir, "audio.hash");
  const files = ["posterior.bin", "analysis.json"].map((f) => join(dir, f));
  const fresh =
    options.fresh ||
    !existsSync(hashFile) ||
    readFileSync(hashFile, "utf8") !== hash ||
    !files.every(existsSync);
  let stored: { analysis: ChordAnalysis | null; error?: string };
  if (fresh) {
    try {
      stored = {
        analysis: await analyseChords(resample(clip.audio, clip.rate, SAMPLE_RATE), SAMPLE_RATE),
      };
    } catch (error) {
      stored = { analysis: null, error: error instanceof Error ? error.message : String(error) };
    }
    writePosterior(files[0]!, await hearClip(clip.audio, clip.rate));
    writeFileSync(files[1]!, JSON.stringify(stored));
    writeFileSync(hashFile, hash);
  } else stored = JSON.parse(readFileSync(files[1]!, "utf8")) as typeof stored;
  const raw = loadPosterior(clip.dir);
  const samples = resample(clip.audio, clip.rate, SAMPLE_RATE);
  const posterior = { ...raw, rise: rises(samples, raw.length) };
  // As the app's worker hears one instrument alone (transcribe-worker.ts): its notes end where its sound does.
  const alone = { ...posterior, level: loudness(samples, raw.length) };
  let analysis = stored.analysis;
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
  return {
    clip,
    analysis,
    analysisError: stored.error ?? (stored.analysis && !analysis ? "no beat" : undefined),
    map,
    posterior,
    notes: toNotes(decodePoly(posterior), 0),
    lines: {
      solo: toNotes(decodeLine(alone, SOLO), 0),
      // As the app's worker hears a whole band: from the model alone (transcribe-worker.ts).
      melody: toNotes(decodeLine(raw, MELODY), 0),
      bass: toNotes(decodeLine(raw, BASS), 0),
    },
    modelRan: fresh,
  };
}

/**
 * The same clip with a perfect beat grid: the true beats (as played) in place of the analysis's, and a
 * map whose bars start on the true bar lines (every `barBeats` quarter beats: the old writer knows only 4/4;
 * by default the true bar, or two of them when a bar is not whole quarters, as in 3/8). The
 * notes and everything else are what was heard. Scoring this beside the real run splits the writer's
 * own losses from the beat tracker's.
 */
export function withTrueBeats(heard: Heard, barBeats?: number): Heard {
  const perf = heard.clip.performance;
  const { meter } = heard.clip.truth.score;
  const quarters = (meter.beats * 4) / meter.beatType;
  const every = barBeats ?? (Number.isInteger(quarters) ? quarters : quarters * 2);
  const base = heard.analysis;
  const beats = [...perf.beats];
  // Room for notes ringing past the last bar line.
  const step = beats.at(-1)! - beats.at(-2)!;
  for (let i = 0; i < 4; i++) beats.push(beats.at(-1)! + step);
  const pick = (list: number[][] | undefined, i: number) => list?.[Math.min(i, (list?.length ?? 1) - 1)] ?? new Array<number>(12).fill(0);
  const analysis: ChordAnalysis = {
    seconds: base?.seconds ?? perf.seconds,
    offset: 0,
    tuning: base?.tuning ?? 0,
    tempo: heard.clip.truth.score.tempo,
    beats,
    chroma: beats.map((_, i) => pick(base?.chroma, i)),
    bass: beats.map((_, i) => pick(base?.bass, i)),
    energy: beats.map((_, i) => base?.energy[Math.min(i, base.energy.length - 1)] ?? 1),
  };
  const bars: SongMap["bars"] = [];
  for (let b = perf.pickupBeats; b + 1 < beats.length - 4; b += every)
    bars.push({ beat: b, time: beats[b]!, chords: [{ text: "N.C." }] } as unknown as SongMap["bars"][number]);
  const map = {
    ...(heard.map ?? { sections: [], form: "", progression: null, text: "", beatsPerBar: 4 }),
    key: heard.clip.truth.score.key,
    tempo: heard.clip.truth.score.tempo,
    bars,
  } as SongMap;
  return { ...heard, analysis, map };
}
