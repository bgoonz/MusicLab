import { Chord, Note, Scale } from "tonal";
import { splitSlash } from "../chords/chord-symbol";
import { mulberry32, seedNumber } from "../theory/random";

/**
 * Melodic exercises that sound like music: a motif, then an answer. The motif is a short rhythm
 * and contour; the answer repeats the rhythm and the shape, moved to fit its chord, and the last
 * note of the phrase lands on a chord tone (the root on the last chord). Strong beats take chord
 * tones, weak beats step through the scale between them. Pure and repeatable for a seed.
 */

export interface PhraseNote {
  /** Beat from the start of the phrase. */
  beat: number;
  duration: number;
  midi: number;
  /** Scientific pitch, e.g. "E4". */
  note: string;
  /** The chord this note sounds over. */
  chord: string;
  /** True when the note is in its chord. */
  chordTone: boolean;
}

export interface PhraseOptions {
  /** One chord per bar, repeated as needed: ["Dm7", "G7", "Cmaj7", "Cmaj7"]. */
  chords: string[];
  /** Bars in the phrase. Default: the number of chords (at least 2). */
  bars?: number;
  /** Scale for passing notes, e.g. "C major" or "D dorian". Default: from the first chord. */
  scale?: string;
  beatsPerBar?: number;
  /** Lowest and highest MIDI note. Default 60–79 (C4–G5). */
  range?: [number, number];
  /** "sparse" (quarters and halves) or "busy" (eighths too). Default "sparse". */
  density?: "sparse" | "busy";
  seed?: string | number;
}

export interface Phrase {
  notes: PhraseNote[];
  /** The motif's length in bars (the answer copies it). */
  motifBars: number;
  bars: number;
  beatsPerBar: number;
}

const SPARSE: number[][] = [
  [1, 1, 2],
  [2, 1, 1],
  [1, 1, 1, 1],
  [1.5, 0.5, 2],
  [1, 2, 1],
];
const BUSY: number[][] = [
  [0.5, 0.5, 1, 2],
  [1, 0.5, 0.5, 2],
  [0.5, 0.5, 0.5, 0.5, 2],
  [1.5, 0.5, 1, 1],
  [1, 0.5, 0.5, 1, 1],
];

function pitchClasses(symbol: string): number[] {
  const [main] = splitSlash(symbol);
  const chord = Chord.get(main);
  return chord.empty ? [] : chord.notes.map((n) => Note.chroma(n) ?? 0);
}

function rootClass(symbol: string): number | null {
  const [main] = splitSlash(symbol);
  const tonic = Chord.get(main).tonic;
  return tonic ? (Note.chroma(tonic) ?? null) : null;
}

function defaultScale(symbol: string): string {
  const [main] = splitSlash(symbol);
  const chord = Chord.get(main);
  const tonic = chord.tonic ?? "C";
  const minor = chord.quality === "Minor" || chord.quality === "Diminished";
  return `${tonic} ${minor ? "dorian" : chord.aliases.some((a) => a === "7" || a === "dom") ? "mixolydian" : "major"}`;
}

/** Bar rhythm in beats, scaled to the bar length (the patterns above are for 4 beats). */
function fitRhythm(cells: number[], beats: number): number[] {
  if (beats === 4) return cells;
  const out: number[] = [];
  let left = beats;
  for (const cell of cells) {
    if (left <= 0) break;
    const length = Math.min(cell, left);
    out.push(length);
    left -= length;
  }
  if (left > 0) out.push(left);
  return out;
}

export function phrase(options: PhraseOptions): Phrase {
  const chords = options.chords.filter((c) => pitchClasses(c).length > 0);
  if (chords.length === 0)
    return {
      notes: [],
      motifBars: 0,
      bars: 0,
      beatsPerBar: options.beatsPerBar ?? 4,
    };
  const beatsPerBar = Math.max(2, Math.round(options.beatsPerBar ?? 4));
  const bars = Math.max(2, Math.round(options.bars ?? chords.length));
  const [low, high] = options.range ?? [60, 79];
  const rng = mulberry32(
    seedNumber(options.seed ?? `${chords.join(" ")}:${bars}`),
  );
  const pick = <T>(items: readonly T[]): T =>
    items[Math.floor(rng() * items.length)]!;

  const scaleName = options.scale ?? defaultScale(chords[0]!);
  const scaleInfo = Scale.get(scaleName);
  const scaleClasses = new Set(
    (scaleInfo.empty ? Scale.get("C major") : scaleInfo).notes.map(
      (n) => Note.chroma(n) ?? 0,
    ),
  );
  const chordAt = (bar: number) => chords[bar % chords.length]!;
  const inScale = (midi: number, bar: number) =>
    scaleClasses.has(midi % 12) ||
    pitchClasses(chordAt(bar)).includes(midi % 12);
  const isChordTone = (midi: number, bar: number) =>
    pitchClasses(chordAt(bar)).includes(midi % 12);
  const clampRange = (midi: number) => Math.max(low, Math.min(high, midi));

  const nearest = (
    target: number,
    bar: number,
    test: (midi: number, bar: number) => boolean,
  ) => {
    for (let d = 0; d <= 12; d += 1) {
      for (const candidate of d === 0 ? [target] : [target - d, target + d]) {
        if (candidate >= low && candidate <= high && test(candidate, bar))
          return candidate;
      }
    }
    return clampRange(target);
  };
  const stepFrom = (midi: number, direction: number, bar: number) => {
    for (let m = midi + direction; m >= low && m <= high; m += direction)
      if (inScale(m, bar)) return m;
    return midi;
  };

  // The motif: one or two bars (two when the phrase has four or more bars).
  const motifBars = bars >= 4 ? 2 : 1;
  const rhythms = Array.from({ length: motifBars }, () =>
    fitRhythm(
      pick(options.density === "busy" ? BUSY : SPARSE).slice(),
      beatsPerBar,
    ),
  );
  // Contour: +1 up a step, -1 down a step, 0 a chord-tone leap (on strong beats).
  const contours = rhythms.map((cells) =>
    cells.map((_, i) => (i === 0 ? 0 : pick([1, 1, -1, -1, 0]))),
  );

  const notes: PhraseNote[] = [];
  let previous = nearest(Math.round((low + high) / 2), 0, isChordTone);
  for (let bar = 0; bar < bars; bar += 1) {
    const unit = bar % motifBars;
    const cells = rhythms[unit]!;
    const contour = contours[unit]!;
    // The answer goes the other way at its start, so the phrase rises then falls (or the reverse).
    const answer = Math.floor(bar / motifBars) % 2 === 1;
    let beat = 0;
    cells.forEach((length, i) => {
      const chord = chordAt(bar);
      const strong =
        beat === 0 || (beatsPerBar % 2 === 0 && beat === beatsPerBar / 2);
      let midi: number;
      if (i === 0)
        midi = nearest(previous + (answer ? 2 : -1), bar, isChordTone);
      else if (contour[i] === 0 || strong)
        midi = nearest(
          previous + contour[i]! * (answer ? -3 : 3),
          bar,
          isChordTone,
        );
      else midi = stepFrom(previous, answer ? -contour[i]! : contour[i]!, bar);
      notes.push({
        beat: bar * beatsPerBar + beat,
        duration: length,
        midi,
        note: Note.fromMidi(midi),
        chord,
        chordTone: isChordTone(midi, bar),
      });
      previous = midi;
      beat += length;
    });
  }

  // End on the last chord's root (or a chord tone), held.
  const last = notes[notes.length - 1];
  if (last) {
    const lastBar = bars - 1;
    const root = rootClass(chordAt(lastBar));
    last.midi =
      root === null
        ? nearest(last.midi, lastBar, isChordTone)
        : nearest(last.midi, lastBar, (m) => m % 12 === root);
    last.note = Note.fromMidi(last.midi);
    last.chordTone = isChordTone(last.midi, lastBar);
  }
  return { notes, motifBars, bars, beatsPerBar };
}
