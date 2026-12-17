/**
 * The seam between the bench and the score writers: `transcribeToScore(heard, writer)` gives the written
 * score (`SongScore`, ticks) and where each tick sounds in the recording (`timeOf`, for the notes-in-seconds
 * measures and the bar-line check).
 *
 * - "new" (default): packages/sdk/src/song/score.ts as the app calls it: every note (decodePoly), with the
 *   single-line decoder's lines (decodeLine SOLO for one instrument alone; MELODY and BASS for a band) and
 *   the piano layout for solo piano. Analysis and map are null when the analysis refused the clip.
 * - "old": the first release's writer (old-score.ts, frozen at bb8100c6) on decodePoly's notes, its
 *   sixteenths in 4/4 converted to ticks; no score at all without a beat and bars.
 *
 * `timeOf`: a writer may return it with the score. Otherwise the old writer's ticks sit on the analysis's
 * beats from `map.bars[0].beat`, and the new writer's are fitted (`fitTimeOf`) to the notes it was given:
 * the tempo line that lines most written notes up with heard ones, refined bar by bar.
 */
import type { TranscribedNote } from "@practice-lab/protocol";
import { songScore } from "../../../packages/sdk/src/song/score";
import { barTicks, TICKS, type SongScore } from "../../../packages/sdk/src/song/types";
import { songScore as oldSongScore } from "./old-score";
import type { Heard } from "./pipeline";

export type WriterName = "old" | "new";

export interface Written {
  score: SongScore;
  /** Seconds in the recording of a tick of the score. */
  timeOf: (tick: number) => number;
}

/** The old writer's shape: sixteenths, 4/4, no pickup. */
type OldScore = ReturnType<typeof oldSongScore>;

/** The sixteenth-based score as a `SongScore`: ×3 ticks, 4/4, no pickup, no sections. */
export function fromSixteenths(old: OldScore): SongScore {
  const k = TICKS / 4;
  return {
    title: old.title,
    key: old.key,
    tempo: old.tempo,
    meter: { beats: 4, beatType: 4 },
    pickup: 0,
    bars: old.bars,
    parts: old.parts.map((p) => ({
      name: p.name,
      clef: p.clef,
      notes: p.notes.map((n) => ({ start: n.start * k, length: n.length * k, midi: n.midi })),
      ...(p.hits ? { hits: p.hits.map((h) => ({ start: h.start * k, drums: h.drums })) } : {}),
    })),
    chords: old.chords.map((c) => ({ start: c.start * k, text: c.text })),
    sections: [],
  };
}

/** Seconds of a beat position (fractional index into `beats`), extended at either end at the nearest tempo. */
export function beatTime(beats: readonly number[], beat: number) {
  const n = beats.length;
  if (n < 2) return beats[0] ?? 0;
  const i = Math.floor(beat);
  if (i < 0) return beats[0]! + beat * (beats[1]! - beats[0]!);
  if (i >= n - 1) return beats[n - 1]! + (beat - n + 1) * (beats[n - 1]! - beats[n - 2]!);
  return beats[i]! + (beat - i) * (beats[i + 1]! - beats[i]!);
}

/**
 * A tick → seconds map for a score that didn't say where its ticks sound: first the offset (at the score's
 * tempo, scaled 0.9 to 1.1) that puts most written onsets within 60 ms of a heard onset of the same pitch,
 * then each bar line moved (±150 ms) the same way, with straight lines between bar lines.
 */
export function fitTimeOf(score: SongScore, heard: readonly TranscribedNote[]): (tick: number) => number {
  const written = score.parts.flatMap((p) => p.notes);
  const fallback = (tick: number) => (tick * 60) / ((score.tempo || 100) * TICKS);
  if (!written.length || !heard.length || !score.tempo) return fallback;
  const byPitch = new Map<number, number[]>();
  for (const n of heard) {
    const list = byPitch.get(n.midi) ?? [];
    list.push(n.time);
    byPitch.set(n.midi, list);
  }
  const near = (midi: number, t: number, tol: number) =>
    (byPitch.get(midi) ?? []).some((h) => Math.abs(h - t) <= tol);
  const hits = (notes: typeof written, at: (tick: number) => number) =>
    notes.reduce((s, n) => s + (near(n.midi, at(n.start), 0.06) ? 1 : 0), 0);
  let best = { score: -1, at: fallback };
  for (let scale = 0.9; scale <= 1.1001; scale += 0.01) {
    const spt = (60 / (score.tempo * TICKS)) * scale;
    // Offsets: every heard onset minus every written onset of the same pitch, for the first notes.
    const offsets = new Set<number>();
    for (const w of written.slice(0, 12))
      for (const h of byPitch.get(w.midi) ?? []) offsets.add(Math.round((h - w.start * spt) * 100) / 100);
    for (const off of offsets) {
      const at = (tick: number) => off + tick * spt;
      const s = hits(written, at);
      if (s > best.score) best = { score: s, at };
    }
  }
  const bar = barTicks(score.meter);
  const lines: number[] = [];
  for (let b = 0; b <= score.bars + 1; b++) {
    const t0 = best.at(b * bar);
    const inBar = written.filter((n) => n.start >= (b - 1) * bar && n.start < (b + 1) * bar);
    let top = { s: -1, d: 0 };
    for (let d = -0.15; d <= 0.1501; d += 0.01) {
      const at = (tick: number) => best.at(tick) + d;
      const s = hits(inBar, at) - Math.abs(d) * 0.01;
      if (s > top.s) top = { s, d };
    }
    lines.push(t0 + top.d);
  }
  return (tick: number) => {
    const b = tick / bar;
    if (b <= 0 || b >= lines.length - 1) return best.at(tick) + (b <= 0 ? lines[0]! - best.at(0) : 0);
    const i = Math.floor(b);
    return lines[i]! + (b - i) * (lines[i + 1]! - lines[i]!);
  };
}

const EMPTY = (title: string): SongScore => ({
  title,
  key: null,
  tempo: 0,
  meter: { beats: 4, beatType: 4 },
  pickup: 0,
  bars: 0,
  parts: [],
  chords: [],
  sections: [],
});

/** The written score of a clip, as the app would print it. */
export function transcribeToScore(heard: Heard, writer: WriterName = "new"): Written {
  const title = heard.clip.truth.score.title;
  const { analysis, map } = heard;
  if (writer === "old") {
    if (!analysis || !map || !map.bars.length) return { score: EMPTY(title), timeOf: () => 0 };
    const out = oldSongScore(heard.notes, analysis, map, { title });
    const firstBeat = map.bars[0]!.beat;
    return {
      score: fromSixteenths(out),
      timeOf: (tick) => beatTime(analysis.beats, firstBeat + tick / TICKS),
    };
  }
  const kind = heard.clip.truth.piece.kind;
  const options =
    kind === "piano"
      ? { layout: "piano" as const }
      : kind === "band"
        ? { melodyNotes: heard.lines.melody, bassNotes: heard.lines.bass }
        : { melodyNotes: heard.lines.solo };
  const out = songScore(heard.notes, analysis, map, { title, ...options }) as SongScore & {
    timeOf?: (tick: number) => number;
  };
  const given = kind === "piano" ? heard.notes : kind === "band" ? [...heard.lines.melody, ...heard.lines.bass] : heard.lines.solo;
  return { score: out, timeOf: typeof out.timeOf === "function" ? out.timeOf : fitTimeOf(out, given) };
}
