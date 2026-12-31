import { Chord, Interval, Note } from "tonal";
import { chordScale } from "./bass";
import { splitSlash } from "../../chords/chord-symbol";
import type { BassNote } from "./bass-lines";

/**
 * Walking bass from real phrases: bass lines a player recorded over chord progressions (JJazzLab's
 * jjSwing phrase database, LGPL 2.1; built by scripts/sounds/band/build-bass-phrases.ts), cut into every 1 to 4
 * bar window, then matched to the chart: a window fits when its chords change on the same beats and
 * its roots move by the same intervals, the chord kinds agree and every note on a strong beat belongs
 * to the chart's chord. The best fit (longest first, leading into the chord after it, not used lately)
 * is moved to the chart's key and an octave near the last note, and played with the player's own time
 * and dynamics. The method follows jjSwing's (Jerome Lelasseux); this is our own code. Pure.
 */

/** [beat from the session's start, MIDI note, length in beats, velocity 1–127]. */
export type BassPhraseNote = [
  beat: number,
  midi: number,
  duration: number,
  velocity: number,
];

/** One recorded take over a chord progression. */
export interface BassPhraseSession {
  id: string;
  bars: number;
  tags: string[];
  /** The note the line was leading to after its last bar (MIDI), when the session names one. */
  target?: number;
  /** [beat from the start, chord symbol], one where each chord starts. */
  chords: [beat: number, symbol: string][];
  notes: BassPhraseNote[];
}

/** A bass-phrases/<style>.json file. */
export interface BassPhraseFile {
  version: 1;
  style: string;
  source: string;
  sessions: BassPhraseSession[];
}

export type ChordKind = "maj" | "dom" | "min" | "half" | "dim" | "sus" | "aug";

/** A chord's family, from its intervals: what decides which of a line's notes fit it. */
export function chordKind(symbol: string): ChordKind | null {
  const chord = Chord.get(splitSlash(symbol)[0]!);
  if (chord.empty) return null;
  const has = new Set(
    chord.intervals.map((i) => (((Interval.semitones(i) ?? 0) % 12) + 12) % 12),
  );
  const minor = has.has(3) && !has.has(4);
  if (minor && has.has(6) && !has.has(7)) return has.has(10) ? "half" : "dim";
  if (minor) return "min";
  if (!has.has(4) && !has.has(3) && has.has(5)) return "sus";
  if (has.has(4) && has.has(10)) return "dom";
  if (has.has(4) && has.has(8) && !has.has(7)) return "aug";
  return "maj";
}

function bassOf(symbol: string): number | null {
  const [main, slash] = splitSlash(symbol);
  const name = slash ?? Chord.get(main!).tonic ?? undefined;
  if (!name) return null;
  const chroma = Note.chroma(name);
  return chroma === undefined || Number.isNaN(chroma) ? null : chroma;
}

interface WindowChord {
  /** Beat from the window's start. */
  beat: number;
  symbol: string;
  bass: number;
  kind: ChordKind;
}

/** Every 1–4 bar stretch of a session that starts on its chord's bass note. */
export interface PhraseWindow {
  /** "session:first bar" for each bar it covers, so a phrase isn't heard twice in a row. */
  bars: string[];
  length: number;
  tags: string[];
  chords: WindowChord[];
  notes: BassNote[];
  /** The note that followed the window in the recording (MIDI), if known. */
  after?: number;
}

export interface BassPhrases {
  style: string;
  /** Windows by the shape of their chords: length, beats of the changes and root movement. */
  windows: Map<string, PhraseWindow[]>;
  /** Scales the recording's velocities so its usual note plays at the band's usual loudness. */
  velocityScale: number;
}

const shapeOf = (length: number, chords: { beat: number; bass: number }[]) =>
  `${length}|${chords
    .map((c) => `${c.beat}:${(((c.bass - chords[0]!.bass) % 12) + 12) % 12}`)
    .join(",")}`;

/** Check and cut a phrase file into windows; null for anything that isn't one (the band then walks by rule). */
export function parseBassPhrases(data: unknown): BassPhrases | null {
  const file = data as Partial<BassPhraseFile> | null;
  if (!file || file.version !== 1 || !Array.isArray(file.sessions)) return null;
  const windows = new Map<string, PhraseWindow[]>();
  const velocities: number[] = [];
  for (const session of file.sessions as BassPhraseSession[]) {
    if (
      !session ||
      !Array.isArray(session.chords) ||
      !Array.isArray(session.notes) ||
      !(session.bars > 0)
    )
      continue;
    const chords: WindowChord[] = [];
    for (const [beat, symbol] of session.chords) {
      const bass = bassOf(String(symbol));
      const kind = chordKind(String(symbol));
      if (bass === null || !kind || !Number.isFinite(beat)) continue;
      chords.push({ beat, symbol, bass, kind });
    }
    const notes = session.notes
      .filter(
        (n) =>
          Array.isArray(n) &&
          n.every(Number.isFinite) &&
          n[1] >= 20 &&
          n[1] <= 70,
      )
      .map(([beat, midi, duration, velocity]) => ({
        beat,
        midi,
        duration,
        velocity,
      }));
    if (!chords.length || !notes.length) continue;
    for (const note of notes) velocities.push(note.velocity);
    for (let start = 0; start < session.bars; start++) {
      for (
        let length = 1;
        length <= 4 && start + length <= session.bars;
        length++
      ) {
        const from = start * 4;
        const to = from + length * 4;
        const sounding = chords.findLast((c) => c.beat <= from)!;
        if (!sounding) continue;
        const inside = [
          { ...sounding, beat: 0 },
          ...chords
            .filter((c) => c.beat > from && c.beat < to)
            .map((c) => ({ ...c, beat: c.beat - from })),
        ];
        const played = notes
          .filter((n) => n.beat >= from - 0.2 && n.beat < to - 0.2)
          .map((n) => ({
            beat: Math.round((n.beat - from) * 1000) / 1000,
            midi: n.midi,
            duration: Math.min(n.duration, to - n.beat + 0.05),
            velocity: n.velocity,
          }));
        // A line starts on the chord's bass note, on the beat, and keeps walking through every bar.
        const first = played[0];
        if (
          !first ||
          Math.abs(first.beat) > 0.2 ||
          first.midi % 12 !== inside[0]!.bass
        )
          continue;
        let thin = false;
        for (let bar = 0; bar < length; bar++)
          if (
            played.filter(
              (n) => n.beat >= bar * 4 - 0.2 && n.beat < bar * 4 + 3.8,
            ).length < 2
          )
            thin = true;
        if (thin) continue;
        const next = notes.find((n) => n.beat >= to - 0.2);
        const window: PhraseWindow = {
          bars: Array.from({ length }, (_, i) => `${session.id}:${start + i}`),
          length,
          tags: session.tags ?? [],
          chords: inside,
          notes: played,
          ...(next
            ? { after: next.midi }
            : start + length === session.bars && session.target
              ? { after: session.target }
              : {}),
        };
        const key = shapeOf(length, inside);
        const list = windows.get(key);
        if (list) list.push(window);
        else windows.set(key, [window]);
      }
    }
  }
  if (!windows.size) return null;
  velocities.sort((a, b) => a - b);
  const median = velocities[Math.floor(velocities.length / 2)] ?? 64;
  return {
    style: String(file.style ?? ""),
    windows,
    velocityScale: 0.7 / median,
  };
}

/** A chart chord for matching: its beat from the stretch's start. */
export interface ChartChord {
  beat: number;
  symbol: string;
}

export interface PhraseChoice {
  /** The window's notes moved to the chart, beats from the stretch's start. */
  notes: BassNote[];
  /** Bars it covers. */
  length: number;
  /** Ids of the recorded bars used. */
  bars: string[];
}

export interface FindPhraseOptions {
  /** The chart's chords for the next 1–4 bars (4/4), beats from the first bar's start. */
  chords: ChartChord[];
  /** How many bars of `chords` are known. */
  bars: number;
  /** The chord after the last known bar ("" if none). */
  after: (length: number) => string;
  /** The last bass note played (MIDI). */
  previous?: number;
  /** Recorded bars heard lately: not again. */
  recent?: readonly string[];
  bpm?: number;
  next: () => number;
}

const LOW = 28;
const HIGH = 57;
const STRONG = 0.15;

/** How well a recorded chord stands in for the chart's: 1 the same family, 0 not at all. */
function kindFit(source: ChordKind, target: ChordKind) {
  if (source === target) return 1;
  if (
    (source === "dom" && target === "sus") ||
    (source === "sus" && target === "dom")
  )
    return 0.5;
  if (
    (source === "dim" && target === "half") ||
    (source === "half" && target === "dim")
  )
    return 0.4;
  return 0;
}

/**
 * The best recorded phrase for the chart's next bars, moved to fit them; null when no window fits
 * (the band then walks by rule). Tries four bars, then three, two and one.
 */
export function findPhrase(
  library: BassPhrases,
  options: FindPhraseOptions,
): PhraseChoice | null {
  const { next } = options;
  const recent = new Set(options.recent ?? []);
  for (let length = Math.min(4, options.bars); length >= 1; length--) {
    const end = length * 4;
    const chords = options.chords
      .filter((c) => c.beat < end)
      .map((c) => ({
        ...c,
        bass: bassOf(c.symbol),
        kind: chordKind(c.symbol),
      }));
    if (
      !chords.length ||
      chords[0]!.beat !== 0 ||
      chords.some((c) => c.bass === null || !c.kind)
    )
      continue;
    const target = chords as (ChartChord & { bass: number; kind: ChordKind })[];
    const candidates = library.windows.get(shapeOf(length, target));
    if (!candidates?.length) continue;
    const scales = target.map((c) => {
      const [main] = splitSlash(c.symbol);
      const tonic = Note.chroma(Chord.get(main!).tonic ?? "") ?? c.bass;
      return new Set([
        c.bass,
        ...chordScale(c.symbol).map((s) => (tonic + s) % 12),
      ]);
    });
    const tones = target.map((c) => {
      const [main] = splitSlash(c.symbol);
      const chord = Chord.get(main!);
      const tonic = Note.chroma(chord.tonic ?? "") ?? c.bass;
      return new Set([
        c.bass,
        ...chord.intervals.map(
          (i) => (tonic + ((Interval.semitones(i) ?? 0) % 12) + 12) % 12,
        ),
      ]);
    });
    const chordAt = (beat: number) => {
      let at = 0;
      for (let i = 0; i < target.length; i++)
        if (target[i]!.beat <= beat + STRONG) at = i;
      return at;
    };
    const afterSymbol = options.after(length);
    const afterBass = afterSymbol ? bassOf(afterSymbol) : null;
    let best: { score: number; notes: BassNote[]; bars: string[] } | null =
      null;
    for (const window of candidates) {
      if (window.bars.some((id) => recent.has(id))) continue;
      let fit = 0;
      for (let i = 0; i < target.length; i++)
        fit += kindFit(window.chords[i]!.kind, target[i]!.kind);
      fit /= target.length;
      if (
        fit <= 0 ||
        target.some((t, i) => kindFit(window.chords[i]!.kind, t.kind) === 0)
      )
        continue;
      const shift =
        (((target[0]!.bass - window.chords[0]!.bass) % 12) + 12) % 12;
      // Every note on a beat belongs to the chart's chord there; a new chord's first note is its bass.
      let fits = true;
      for (const note of window.notes) {
        const beat = Math.round(note.beat);
        if (Math.abs(note.beat - beat) > STRONG) continue;
        const i = chordAt(note.beat);
        const pc = (note.midi + shift) % 12;
        // Where a chord arrives, a tone of that chord.
        const arrives = Math.abs(target[i]!.beat - note.beat) <= STRONG;
        if (!(arrives ? tones[i]! : scales[i]!).has(pc)) {
          fits = false;
          break;
        }
      }
      if (!fits) continue;
      // The octave that keeps the line in the bass register and nearest the last note.
      const near = options.previous ?? 38;
      let octave: number | null = null;
      for (let k = -3; k <= 3; k++) {
        const moved = window.notes.map((n) => n.midi + shift + 12 * k);
        if (Math.min(...moved) < LOW || Math.max(...moved) > HIGH) continue;
        if (
          octave === null ||
          Math.abs(moved[0]! - near) <
            Math.abs(window.notes[0]!.midi + shift + 12 * octave - near)
        )
          octave = k;
      }
      if (octave === null) continue;
      const move = shift + 12 * octave;
      const first = window.notes[0]!.midi + move;
      let score = 50 * fit + length * 6 + next() * 14;
      if (first === options.previous) score -= 25;
      else if (
        options.previous !== undefined &&
        Math.abs(first - options.previous) <= 2
      )
        score += 8;
      else if (
        options.previous !== undefined &&
        Math.abs(first - options.previous) > 7
      )
        score -= 8;
      // Where the recorded line was going: the next chord's bass, as the chart needs it.
      if (afterBass !== null && window.after !== undefined) {
        const recordedLead =
          (((window.after - window.chords[0]!.bass) % 12) + 12) % 12;
        const neededLead = (((afterBass - target[0]!.bass) % 12) + 12) % 12;
        if (recordedLead === neededLead) score += 25;
        else {
          const last = (window.notes.at(-1)!.midi + move) % 12;
          const gap = Math.min(
            (last - afterBass + 12) % 12,
            (afterBass - last + 12) % 12,
          );
          score += gap <= 2 ? 10 : -10;
        }
      }
      const slow = window.tags.includes("slow");
      const fast = window.tags.includes("fast");
      if (
        options.bpm &&
        ((slow && options.bpm > 150) || (fast && options.bpm < 110))
      )
        score -= 15;
      if (!best || score > best.score)
        best = {
          score,
          bars: window.bars,
          notes: window.notes.map((n) => ({
            beat: n.beat,
            midi: n.midi + move,
            duration: Math.max(0.12, n.duration),
            velocity: Math.min(
              0.95,
              Math.max(0.2, n.velocity * library.velocityScale),
            ),
          })),
        };
    }
    if (best && best.score > 40)
      return { notes: best.notes, length, bars: best.bars };
  }
  return null;
}
