import type { ChordAnalysis, TranscribedNote } from "@practice-lab/protocol";
import type { ChordKey } from "../chord-beats";
import type { SongMap } from "./form";
import { findRhythm, moments, type Rhythm } from "./rhythm";
import { joinNotes, pickLine } from "./lines";
import {
  barTicks,
  type DrumName,
  type Meter,
  type ScoreNote,
  type ScorePart,
  type SongScore,
} from "./types";

export type { DrumName, ScoreNote, ScorePart, SongScore } from "./types";
export { joinNotes, pickLine } from "./lines";

/**
 * A score from a song (Song Studio): the notes the app heard, read as rhythm (rhythm.ts) and written out as
 * parts. It needs no chords and no beats from the audio: a tune hummed on its own still gives a score.
 */

export type Layout = "auto" | "line" | "piano" | "band";

export interface ScoreOptions {
  title?: string;
  /** Which lines to write; default both. */
  melody?: boolean;
  bass?: boolean;
  /**
   * What was recorded. "line": one voice or instrument playing single notes. "piano": one instrument playing
   * chords, on two staves. "band": a melody and a bass line picked from everything. "auto" decides.
   */
  layout?: Layout;
  /** The MIDI note that parts melody from bass, default 55 (G3): the bass line stays under it. */
  split?: number;
  /**
   * Lines the app decoded one note at a time (Transcription.lines), or each heard in its own stem of a
   * separated song (lab.media.stems), used whole instead of picking them out of `notes`.
   */
  melodyNotes?: readonly TranscribedNote[];
  bassNotes?: readonly TranscribedNote[];
  drums?: readonly { drum: DrumName; time: number; strength?: number }[];
  /** The musician's own correction, over what was heard. */
  meter?: Meter;
  tempo?: number;
}

/** How many notes sound at once while anything sounds. */
export function thickness(notes: readonly TranscribedNote[]): number {
  if (!notes.length) return 0;
  const edges = notes.flatMap((n) => [
    { t: n.time + 0.03, d: 1 },
    { t: n.time + Math.max(0.04, n.duration - 0.03), d: -1 },
  ]);
  edges.sort((a, b) => a.t - b.t || a.d - b.d);
  let on = 0;
  let last = 0;
  let sounding = 0;
  let sum = 0;
  for (const e of edges) {
    if (on > 0) {
      sounding += e.t - last;
      sum += on * (e.t - last);
    }
    on += e.d;
    last = e.t;
  }
  return sounding ? sum / sounding : 1;
}

/** Krumhansl–Kessler profiles, for a key from written notes alone. */
const MAJOR = [
  6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88,
];
const MINOR = [
  6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17,
];
const KEY_NAMES = [
  "C",
  "Db",
  "D",
  "Eb",
  "E",
  "F",
  "F#",
  "G",
  "Ab",
  "A",
  "Bb",
  "B",
];
const MINOR_NAMES = [
  "C",
  "C#",
  "D",
  "Eb",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "Bb",
  "B",
];

/** The key of written notes: how long each pitch class lasts, and the note the tune ends on. */
export function keyOfNotes(
  notes: readonly { midi: number; length: number }[],
): ChordKey | null {
  if (notes.length < 4) return null;
  const total = new Array<number>(12).fill(0);
  for (const n of notes) total[n.midi % 12]! += Math.min(48, n.length);
  const last = notes.at(-1)!.midi % 12;
  const sum = total.reduce((a, b) => a + b, 0);
  const mean = sum / 12;
  const spread = Math.hypot(...total.map((v) => v - mean)) || 1;
  const list: { tonic: number; mode: "major" | "minor"; r: number }[] = [];
  for (let tonic = 0; tonic < 12; tonic++)
    for (const mode of ["major", "minor"] as const) {
      const profile = mode === "major" ? MAJOR : MINOR;
      const pm = profile.reduce((a, b) => a + b, 0) / 12;
      const ps = Math.hypot(...profile.map((v) => v - pm));
      let dot = 0;
      for (let i = 0; i < 12; i++)
        dot += (total[i]! - mean) * (profile[(i - tonic + 12) % 12]! - pm);
      list.push({
        tonic,
        mode,
        r: dot / (spread * ps) + (last === tonic ? 0.12 : 0),
      });
    }
  list.sort((a, b) => b.r - a.r);
  const best = list[0]!;
  return {
    tonic: best.tonic,
    mode: best.mode,
    name: `${(best.mode === "major" ? KEY_NAMES : MINOR_NAMES)[best.tonic]!} ${best.mode}`,
    confidence: Math.max(0, Math.min(1, (best.r - list[1]!.r) * 5)),
  };
}

/** A part's clef by where most of its notes lie. */
const clefFor = (notes: readonly { midi: number }[]): "treble" | "bass" => {
  const sorted = notes.map((n) => n.midi).sort((a, b) => a - b);
  return (sorted[Math.floor(sorted.length / 2)] ?? 60) < 55 ? "bass" : "treble";
};

/**
 * Two hands: at each moment the notes are split where each hand stays within reach and near where it was, so a
 * melody that dips below middle C stays in the right hand.
 */
export function splitHands(
  notes: readonly TranscribedNote[],
): [right: number[], left: number[]] {
  const right: number[] = [];
  const left: number[] = [];
  let r = 67;
  let l = 48;
  for (const m of moments(notes)) {
    const ids = [...m.notes].sort((a, b) => notes[a]!.midi - notes[b]!.midi);
    let best = { cost: Infinity, cut: 0 };
    for (let cut = 0; cut <= ids.length; cut++) {
      const low = ids.slice(0, cut).map((i) => notes[i]!.midi);
      const high = ids.slice(cut).map((i) => notes[i]!.midi);
      let cost = 0;
      for (const [hand, centre] of [
        [low, l],
        [high, r],
      ] as const) {
        if (!hand.length) continue;
        const span = hand.at(-1)! - hand[0]!;
        const mean = hand.reduce((a, b) => a + b, 0) / hand.length;
        cost +=
          Math.max(0, span - 12) * 3 +
          Math.max(0, hand.length - 5) * 10 +
          0.1 * Math.abs(mean - centre) * Math.sqrt(hand.length);
      }
      // Notes far on the wrong side of middle C.
      for (const n of low) cost += Math.max(0, n - 62) * 0.15;
      for (const n of high) cost += Math.max(0, 56 - n) * 0.15;
      if (cost < best.cost) best = { cost, cut };
    }
    const low = ids.slice(0, best.cut);
    const high = ids.slice(best.cut);
    left.push(...low);
    right.push(...high);
    const mean = (list: number[]) =>
      list.reduce((a, i) => a + notes[i]!.midi, 0) / list.length;
    if (low.length) l = 0.7 * l + 0.3 * mean(low);
    if (high.length) r = 0.7 * r + 0.3 * mean(high);
  }
  return [right, left];
}

/** Notes of one staff that start together share a stem, so they get one length; none runs into the next. */
function oneVoice(notes: ScoreNote[]): ScoreNote[] {
  const sorted = [...notes].sort(
    (a, b) => a.start - b.start || a.midi - b.midi,
  );
  const starts = [...new Set(sorted.map((n) => n.start))];
  const out: ScoreNote[] = [];
  starts.forEach((start, i) => {
    const group = sorted.filter((n) => n.start === start);
    const space = (starts[i + 1] ?? Infinity) - start;
    const length = Math.min(space, Math.max(...group.map((n) => n.length)));
    const seen = new Set<number>();
    for (const n of group) {
      if (seen.has(n.midi)) continue;
      seen.add(n.midi);
      out.push({ start, length, midi: n.midi });
    }
  });
  return out;
}

/** The score of a song from its notes. `analysis` and `map` (lab.theory.songMap) add beats, chords and form. */
export function songScore(
  notes: readonly TranscribedNote[],
  analysis: ChordAnalysis | null = null,
  map: SongMap | null = null,
  options: ScoreOptions = {},
): SongScore {
  const split = options.split ?? 55;
  const heard = joinNotes(notes);
  const separate = Boolean(options.bassNotes || options.drums?.length);
  const layout: Layout =
    options.layout && options.layout !== "auto"
      ? options.layout
      : separate
        ? "band"
        : thickness(heard) < 1.3
          ? "line"
          : "band";
  const lines: {
    name: string;
    clef?: "treble" | "bass";
    notes: readonly TranscribedNote[];
  }[] = [];
  if (layout === "line") {
    if (options.melody !== false || options.bass !== false)
      lines.push({
        name: "Melody",
        notes: options.melodyNotes ?? pickLine(notes, "top", 0),
      });
  } else if (layout === "piano") {
    const [right, left] = splitHands(heard);
    if (options.melody !== false)
      lines.push({
        name: "Right hand",
        clef: "treble",
        notes: right.map((i) => heard[i]!),
      });
    if (options.bass !== false)
      lines.push({
        name: "Left hand",
        clef: "bass",
        notes: left.map((i) => heard[i]!),
      });
  } else {
    if (options.melody !== false)
      lines.push({
        name: "Melody",
        notes: options.melodyNotes ?? pickLine(notes, "top", split),
      });
    if (options.bass !== false)
      lines.push({
        name: "Bass",
        clef: "bass",
        notes: options.bassNotes ?? pickLine(notes, "bottom", split),
      });
  }
  // The pulse is read from everything that is written, with drums as the steadiest of it.
  const forPulse = lines.flatMap((l) => [...l.notes]);
  for (const h of options.drums ?? [])
    forPulse.push({
      midi: h.drum === "kick" ? 36 : 60,
      time: h.time,
      duration: 0.1,
      velocity: h.strength ?? 0.6,
    });
  const beats = analysis?.beats ?? [];
  const changes =
    map?.bars.flatMap((b, i) =>
      i && b.chords[0]?.text !== map.bars[i - 1]!.chords.at(-1)?.text
        ? [b.time]
        : [],
    ) ?? [];
  const rhythm = findRhythm(
    [...forPulse].sort((a, b) => a.time - b.time),
    {
      beats,
      bars: map?.bars.map((b) => b.beat) ?? [],
      changes,
      ...(options.meter ? { meter: options.meter } : {}),
      ...(options.tempo ? { tempo: options.tempo } : {}),
    },
  );
  const title = options.title ?? "Song";
  if (!rhythm)
    return {
      title,
      key: map?.key ?? null,
      tempo: map?.tempo || 100,
      meter: options.meter ?? { beats: 4, beatType: 4 },
      pickup: 0,
      bars: map?.bars.length ?? 0,
      parts: [],
      chords: [],
      sections: [],
    };
  const perBar = barTicks(rhythm.meter);
  let pickup = rhythm.pickup;
  const parts: ScorePart[] = lines.map((line) => {
    const placed = rhythm
      .place(line.notes)
      .map((r) => ({
        start: r.start,
        length: r.length,
        midi: line.notes[r.index]!.midi,
      }));
    return {
      name: line.name,
      clef: line.clef ?? clefFor(line.notes),
      notes: oneVoice(placed),
    };
  });
  if (options.drums?.length) parts.push(drumPart(options.drums, rhythm));
  const songEnd =
    map?.bars.length && analysis
      ? rhythm.ticksAt(analysis.end ?? analysis.beats.at(-1) ?? 0)
      : 0;
  const lastNote = Math.max(
    0,
    ...parts.flatMap((p) => p.notes.map((n) => n.start + n.length)),
  );
  let shift = 0;
  let bars = Math.max(
    1,
    Math.ceil(lastNote / perBar - 0.02),
    Math.round(songEnd / perBar),
  );
  const { chords, sections } = harmony(map, analysis, rhythm, perBar, bars);
  // A pickup longer than half a bar is a first bar with a rest.
  if (pickup > perBar / 2 || chords.some((c) => c.start < 0)) {
    for (const p of parts) {
      for (const n of p.notes) n.start += perBar;
      for (const h of p.hits ?? []) h.start += perBar;
    }
    for (const c of chords) c.start += perBar;
    for (const s of sections) if (s.bar) s.bar += 1;
    bars += 1;
    pickup = 0;
    shift = perBar;
  }
  for (const p of parts) {
    p.notes = p.notes
      .filter((n) => n.start >= -pickup && n.start < bars * perBar)
      .map((n) => ({
        ...n,
        length: Math.min(n.length, bars * perBar - n.start),
      }));
    if (p.hits)
      p.hits = p.hits.filter(
        (h) => h.start >= -pickup && h.start < bars * perBar,
      );
  }
  const all = parts.flatMap((p) => p.notes).sort((a, b) => a.start - b.start);
  return {
    title,
    key:
      map?.key && map.bars.length > 3 && layout !== "line"
        ? map.key
        : (keyOfNotes(all) ?? map?.key ?? null),
    tempo: rhythm.tempo,
    meter: rhythm.meter,
    pickup,
    bars,
    parts,
    chords,
    sections,
    ...(rhythm.swing ? { swing: true } : {}),
    timeOf: (tick) => rhythm.timeOf(tick - shift),
  };
}

function drumPart(
  drums: NonNullable<ScoreOptions["drums"]>,
  rhythm: Rhythm,
): ScorePart {
  const order: DrumName[] = ["kick", "snare", "hat"];
  const asNotes = drums.map((h) => ({
    midi: 60,
    time: h.time,
    duration: 0.1,
    velocity: h.strength ?? 0.6,
  }));
  const at = new Map<number, Set<DrumName>>();
  for (const r of rhythm.place(asNotes)) {
    if (!at.has(r.start)) at.set(r.start, new Set());
    at.get(r.start)!.add(drums[r.index]!.drum);
  }
  return {
    name: "Drums",
    clef: "percussion",
    notes: [],
    hits: [...at.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([start, d]) => ({ start, drums: order.filter((x) => d.has(x)) })),
  };
}

/** The chart's chords and sections on the score's own bars. */
function harmony(
  map: SongMap | null,
  analysis: ChordAnalysis | null,
  rhythm: Rhythm,
  perBar: number,
  bars: number,
) {
  const chords: SongScore["chords"] = [];
  const sections: SongScore["sections"] = [];
  if (!map || !analysis) return { chords, sections };
  const beat = rhythm.meter.beatType === 8 ? 18 : 12;
  map.bars.forEach((bar, b) => {
    const end = map.bars[b + 1]?.time ?? analysis.end ?? bar.time + 2;
    bar.chords.forEach((c, half) => {
      if (c.text === "N.C." || c.text === "-") return;
      if (chords.at(-1)?.text === c.text) return;
      const time =
        bar.chords.length === 2 && half === 1 ? (bar.time + end) / 2 : bar.time;
      let start = Math.round(rhythm.ticksAt(time) / beat) * beat;
      // A chord heard a beat away from a bar line belongs on it.
      const line = Math.round(start / perBar) * perBar;
      if (half === 0 && Math.abs(start - line) <= beat) start = line;
      if (start >= bars * perBar) return;
      const last = chords.at(-1);
      if (last && start <= last.start) return;
      chords.push({ start, text: c.text });
    });
  });
  // Before the first bar: the same chord from the start.
  if (chords[0] && chords[0].start < 0 && (!chords[1] || chords[1].start > 0))
    chords[0].start = 0;
  for (const s of map.sections) {
    const bar = Math.max(0, Math.round(rhythm.ticksAt(s.start) / perBar));
    if (bar < bars && (!sections.length || bar > sections.at(-1)!.bar))
      sections.push({ bar, label: s.label });
  }
  return { chords, sections };
}
export { keyFifths, toMidiTracks, toMusicXML } from "./musicxml";
