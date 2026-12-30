/**
 * The round-trip bench's measures: the written score against the true one. Pure (no audio, no model),
 * so roundtrip.test.ts checks them on hand-made scores.
 *
 * - Notes in seconds, as mir_eval.transcription defines them: onset F (same pitch, onset within 50 ms)
 *   and onset-plus-offset F (offset also within 20 % of the true note's length, or 50 ms if more), one to
 *   one by maximum matching.
 * - Notation, after lining the two scores up by whole bars: each true note paired with at most one
 *   written note near it (within a quarter), then whether its pitch, its place in the bar and its written
 *   length are right; true notes with no partner are missing, written ones extra.
 * - Meter, tempo (and half or double), bar lines, pickup, key; ties and tiny rests a bar.
 * - The headline, "same score": F over notes with all three right (precision over the written notes,
 *   recall over the true ones).
 */
import type { ChordKey } from "../../../packages/sdk/src/recordings/chord-beats";
import {
  barTicks,
  TICKS,
  type Meter,
  type ScoreNote,
  type SongScore,
} from "../../../packages/sdk/src/song/types";

export interface TimedNote {
  midi: number;
  time: number;
  duration: number;
}

export interface FScore {
  precision: number;
  recall: number;
  f: number;
  matched: number;
}

const fOf = (matched: number, est: number, ref: number): FScore => {
  const precision = est ? matched / est : ref ? 0 : 1;
  const recall = ref ? matched / ref : est ? 0 : 1;
  return {
    precision,
    recall,
    f: precision + recall ? (2 * precision * recall) / (precision + recall) : 0,
    matched,
  };
};

/** Maximum bipartite matching (Kuhn's augmenting paths): `edges[i]` lists the refs est i may pair with. */
function maxMatching(edges: number[][], refCount: number) {
  const owner = new Int32Array(refCount).fill(-1);
  const tryEst = (i: number, seen: Uint8Array): boolean => {
    for (const r of edges[i]!) {
      if (seen[r]) continue;
      seen[r] = 1;
      if (owner[r]! < 0 || tryEst(owner[r]!, seen)) {
        owner[r] = i;
        return true;
      }
    }
    return false;
  };
  let count = 0;
  for (let i = 0; i < edges.length; i++)
    if (edges[i]!.length && tryEst(i, new Uint8Array(refCount))) count++;
  return { count, owner };
}

/**
 * mir_eval's note F: pitch equal (whole semitones here), onset within `onset` s, and with `offsets`
 * the offset within max(`offsetRatio` × the true length, `offsetMin`).
 */
export function noteF(
  est: readonly TimedNote[],
  ref: readonly TimedNote[],
  options: { onset?: number; offsets?: boolean; offsetRatio?: number; offsetMin?: number; octaves?: boolean } = {},
): FScore {
  const onset = options.onset ?? 0.05;
  const ratio = options.offsetRatio ?? 0.2;
  const min = options.offsetMin ?? 0.05;
  const edges = est.map((e) => {
    const list: number[] = [];
    ref.forEach((r, j) => {
      if (options.octaves ? (e.midi - r.midi) % 12 !== 0 : e.midi !== r.midi) return;
      if (Math.abs(e.time - r.time) > onset + 1e-9) return;
      if (
        options.offsets &&
        Math.abs(e.time + e.duration - (r.time + r.duration)) > Math.max(ratio * r.duration, min) + 1e-9
      )
        return;
      list.push(j);
    });
    return list;
  });
  return fOf(maxMatching(edges, ref.length).count, est.length, ref.length);
}

/** All pitched notes of some parts, in time order. */
export function notesOf(score: SongScore, parts?: readonly string[]): ScoreNote[] {
  return score.parts
    .filter((p) => p.clef !== "percussion" && (!parts || parts.includes(p.name)))
    .flatMap((p) => p.notes)
    .sort((a, b) => a.start - b.start || a.midi - b.midi);
}

export interface NotePair {
  truth: ScoreNote;
  written: ScoreNote | null;
  pitch: boolean;
  octave: boolean;
  position: boolean;
  length: boolean;
}

export interface Notation {
  /** Bars the written score was moved by to line up (written bar b + shift = true bar b). */
  shiftBars: number;
  truthNotes: number;
  writtenNotes: number;
  /** Shares of the true notes. */
  pitch: number;
  position: number;
  length: number;
  all: number;
  /** Written notes with no true partner, and true notes with none, as counts. */
  extra: number;
  missing: number;
  /** "Same score": F over notes with pitch, place and length right. */
  same: FScore;
  pairs: NotePair[];
}

/** Pair true and written notes, a quarter at most apart: the same pitch first, then the octave, then the nearest. */
function pairNotes(truth: readonly ScoreNote[], written: readonly ScoreNote[], shift: number) {
  const cands: { t: number; w: number; cost: number }[] = [];
  truth.forEach((t, i) => {
    written.forEach((w, j) => {
      const d = Math.abs(w.start + shift - t.start);
      if (d > TICKS) return;
      // Pitch first: a right note in the wrong place is a place error, not a wrong pitch next door.
      const pitch = w.midi === t.midi ? 0 : (w.midi - t.midi) % 12 === 0 ? 13 : 26;
      cands.push({ t: i, w: j, cost: d + pitch });
    });
  });
  cands.sort((a, b) => a.cost - b.cost || a.t - b.t || a.w - b.w);
  const tUsed = new Int32Array(truth.length).fill(-1);
  const wUsed = new Uint8Array(written.length);
  for (const c of cands) {
    if (tUsed[c.t]! >= 0 || wUsed[c.w]) continue;
    tUsed[c.t] = c.w;
    wUsed[c.w] = 1;
  }
  return tUsed;
}

/** The written score against the true one, note by note, after the best whole-bar shift (±2 bars). */
export function notation(
  truth: SongScore,
  written: SongScore,
  options: { truthParts?: readonly string[]; writtenParts?: readonly string[] } = {},
): Notation {
  const tNotes = notesOf(truth, options.truthParts);
  const wNotes = notesOf(written, options.writtenParts);
  const bar = barTicks(truth.meter);
  let best: { shift: number; tUsed: Int32Array; exact: number } | null = null;
  for (const k of [0, -1, 1, -2, 2]) {
    const shift = k * bar;
    const tUsed = pairNotes(tNotes, wNotes, shift);
    let exact = 0;
    tUsed.forEach((w, i) => {
      if (w >= 0 && wNotes[w]!.midi === tNotes[i]!.midi && wNotes[w]!.start + shift === tNotes[i]!.start) exact++;
    });
    if (!best || exact > best.exact) best = { shift, tUsed, exact };
  }
  const { shift, tUsed } = best!;
  const pairs: NotePair[] = tNotes.map((t, i) => {
    const w = tUsed[i]! >= 0 ? wNotes[tUsed[i]!]! : null;
    return {
      truth: t,
      written: w,
      pitch: !!w && w.midi === t.midi,
      octave: !!w && w.midi !== t.midi && (w.midi - t.midi) % 12 === 0,
      position: !!w && w.start + shift === t.start,
      length: !!w && w.length === t.length,
    };
  });
  const n = tNotes.length || 1;
  const count = (f: (p: NotePair) => boolean) => pairs.filter(f).length;
  const allRight = count((p) => p.pitch && p.position && p.length);
  const matched = count((p) => !!p.written);
  return {
    shiftBars: shift / bar,
    truthNotes: tNotes.length,
    writtenNotes: wNotes.length,
    pitch: count((p) => p.pitch) / n,
    position: count((p) => p.position) / n,
    length: count((p) => p.length) / n,
    all: allRight / n,
    extra: wNotes.length - matched,
    missing: tNotes.length - matched,
    same: fOf(allRight, wNotes.length, tNotes.length),
    pairs,
  };
}

export type TempoVerdict = "right" | "half" | "double" | "3:2" | "2:3" | "wrong" | "none";

/** The written tempo (quarters a minute) against the true one, within 4 %. */
export function tempoVerdict(found: number, truth: number): TempoVerdict {
  if (!found) return "none";
  const r = found / truth;
  const near = (x: number) => Math.abs(r / x - 1) <= 0.04;
  return near(1) ? "right" : near(0.5) ? "half" : near(2) ? "double" : near(1.5) ? "3:2" : near(2 / 3) ? "2:3" : "wrong";
}

export const meterRight = (a: Meter, b: Meter) => a.beats === b.beats && a.beatType === b.beatType;

export const keyRight = (found: ChordKey | null, truth: ChordKey | null) =>
  !truth ? !found : !!found && found.tonic === truth.tonic && found.mode === truth.mode;

/**
 * Bar lines in seconds: the written score's (its bar lines at `timeOf`) against the true ones, F within
 * 70 ms. "Phase right" when F is 0.8 or more: the right bars, not just the right beats.
 */
export function barLines(
  written: SongScore,
  timeOf: (tick: number) => number,
  trueDownbeats: readonly number[],
) {
  if (!written.bars) return { f: 0, phaseRight: false };
  const bar = barTicks(written.meter);
  const est: number[] = [];
  for (let b = 0; b < written.bars; b++) est.push(timeOf(b * bar));
  const ref = trueDownbeats.slice(0, -1);
  const edges = est.map((t) => ref.flatMap((r, j) => (Math.abs(r - t) <= 0.07 ? [j] : [])));
  const f = fOf(maxMatching(edges, ref.length).count, est.length, ref.length).f;
  return { f, phaseRight: f >= 0.8 };
}

/** Note values a reader writes as one note: whole to sixteenth, dotted, and triplets. */
const VALUES = [48, 36, 24, 18, 12, 9, 8, 6, 4, 3, 2, 1].sort((a, b) => b - a);

/** How many written notes (tied together) a length needs from `start`: split at bar lines, then into values. */
export function piecesOf(start: number, length: number, meter: Meter, pickup = 0) {
  const bar = barTicks(meter);
  let pieces = 0;
  let at = start;
  const end = start + length;
  while (at < end) {
    // The pickup bar ends at 0; full bars every `bar` ticks from there.
    const barEnd = at < 0 ? 0 : (Math.floor(at / bar) + 1) * bar;
    let left = Math.min(end, barEnd) - at;
    while (left > 0) {
      const v = VALUES.find((x) => x <= left) ?? left;
      left -= v;
      pieces++;
    }
    at = Math.min(end, barEnd);
  }
  void pickup;
  return pieces;
}

export interface Readability {
  ties: number;
  tinyRests: number;
  bars: number;
  tiesPerBar: number;
  tinyRestsPerBar: number;
}

/**
 * Ties (a note needing more than one written value, or crossing a bar line) and tiny rests (a gap of a
 * sixteenth or less between one note or chord and the next in a part), counted over the score's bars.
 */
export function readability(score: SongScore, parts?: readonly string[]): Readability {
  let ties = 0;
  let tiny = 0;
  for (const part of score.parts) {
    if (part.clef === "percussion" || (parts && !parts.includes(part.name))) continue;
    const notes = [...part.notes].sort((a, b) => a.start - b.start);
    let prevEnd: number | null = null;
    let prevStart: number | null = null;
    for (const n of notes) {
      ties += piecesOf(n.start, n.length, score.meter, score.pickup) - 1;
      if (prevStart !== n.start && prevEnd !== null) {
        const gap = n.start - prevEnd;
        if (gap > 0 && gap <= 3) tiny++;
      }
      if (prevStart !== n.start) prevEnd = n.start + n.length;
      else prevEnd = Math.max(prevEnd ?? 0, n.start + n.length);
      prevStart = n.start;
    }
  }
  const bars = Math.max(1, score.bars + (score.pickup ? 1 : 0));
  return { ties, tinyRests: tiny, bars, tiesPerBar: ties / bars, tinyRestsPerBar: tiny / bars };
}

// ----- readable text -----

const NAMES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
export const pitchName = (midi: number) => `${NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;
const VALUE_NAMES: Record<number, string> = {
  48: "w",
  36: "h.",
  24: "h",
  18: "q.",
  12: "q",
  9: "e.",
  8: "q3",
  6: "e",
  4: "e3",
  3: "s",
  2: "s3",
  1: "t",
};
const lengthName = (ticks: number) =>
  VALUE_NAMES[ticks] ?? `${ticks}t`;

/**
 * Bars of a score as text, a part a line: "| E4 q  E4 q  F4 q  G4 q |". A note crossing the bar line
 * ends with "~"; a rest is "r"; a chord is "C4+E4". Bars from `from` (−1 is the pickup) for `count` bars.
 */
export function scoreText(score: SongScore, options: { from?: number; count?: number; parts?: readonly string[] } = {}) {
  const bar = barTicks(score.meter);
  const from = options.from ?? (score.pickup ? -1 : 0);
  const count = options.count ?? 4;
  const lines: string[] = [];
  for (const part of score.parts) {
    if (part.clef === "percussion" || (options.parts && !options.parts.includes(part.name))) continue;
    const cells: string[] = [];
    for (let b = from; b < from + count && b < score.bars; b++) {
      const start = b < 0 ? -score.pickup : b * bar;
      const end = b < 0 ? 0 : start + bar;
      const groups = new Map<number, ScoreNote[]>();
      for (const n of part.notes) {
        if (n.start + n.length <= start || n.start >= end) continue;
        const s = Math.max(start, n.start);
        const g = groups.get(s) ?? [];
        g.push(n);
        groups.set(s, g);
      }
      const tokens: string[] = [];
      let at = start;
      for (const s of [...groups.keys()].sort((a, b) => a - b)) {
        if (s > at) tokens.push(`r ${lengthName(s - at)}`);
        const g = groups.get(s)!.sort((a, b) => a.midi - b.midi);
        const e = Math.min(end, Math.max(...g.map((n) => n.start + n.length)));
        const crosses = g.some((n) => n.start + n.length > end);
        const tied = g.some((n) => n.start < start);
        tokens.push(`${tied ? "~" : ""}${g.map((n) => pitchName(n.midi)).join("+")} ${lengthName(e - s)}${crosses ? "~" : ""}`);
        at = Math.max(at, e);
      }
      if (at < end && tokens.length) tokens.push(`r ${lengthName(end - at)}`);
      cells.push(tokens.length ? tokens.join("  ") : `r ${lengthName(end - start)}`);
    }
    lines.push(`${part.name.padEnd(16)}| ${cells.join(" | ")} |`);
  }
  return lines.join("\n");
}
