import { walkingBass } from "./bass/bass";
import {
  answerBelow,
  chordParts,
  chordSteps,
  nearestInBass,
  oneAtATime,
  type BassNote,
} from "./bass/bass-lines";
import type { DrumHit } from "./drums/drummer";
import type { BassStyle } from "./feel";

/**
 * How the band's players choose what to play, beyond a fixed pattern per bar (see
 * docs/plans/band-players.md): the bass takes its rhythm from the drummer's kick, walking lines are
 * drawn with the leanings measured in real bass lines, patterns are picked by weight and never twice
 * in a row, and everyone reads one energy value for the place in the form. Pure given `next`.
 */

/** Where a bar sits in the chart: `index` of `length` bars, on the `pass`-th time round (from 0). */
export interface Form {
  index: number;
  length: number;
  pass: number;
}

/**
 * How busy and loud the band plays here, 0–1: the first time round sits back, later rounds open up,
 * and the last two bars of a longer form lift into the top.
 */
export function energyAt(form?: Form): number {
  if (!form) return 0.6;
  const base = form.pass <= 0 ? 0.45 : form.pass === 1 ? 0.6 : 0.72;
  const lift = form.length >= 8 && form.index >= form.length - 2 ? 0.1 : 0;
  return Math.min(1, base + lift);
}

/**
 * Swing by tempo: players swing closer to even eighths as the tempo rises (Friberg and Sundström
 * 2002). Full triplet swing up to 110 bpm, a little under at 180, under half by 300. Light swing
 * (below 0.5, a sixteenth-note lilt) is left alone.
 */
export function swingForTempo(swing: number, bpm?: number): number {
  if (!bpm || !(swing >= 0.5)) return swing;
  const factor =
    bpm <= 110
      ? 1
      : bpm <= 180
        ? 1 - ((bpm - 110) / 70) * 0.15
        : Math.max(0.45, 0.85 - ((bpm - 180) / 120) * 0.4);
  return swing * factor;
}

/** One of `weights`' indexes, by weight. */
export function pickWeighted(weights: number[], next: () => number): number {
  const total = weights.reduce((sum, w) => sum + Math.max(0, w), 0);
  if (!(total > 0)) return 0;
  let at = next() * total;
  for (let i = 0; i < weights.length; i++) {
    at -= Math.max(0, weights[i]!);
    if (at < 0) return i;
  }
  return weights.length - 1;
}

/**
 * Weights for choosing one of several patterns the way a style engine does: the plain one (index 0)
 * leads at the start of a four-bar phrase, patterns as busy as the `energy` asks are likelier, one that
 * leads into the next chord is likelier in a phrase's last bar, and the last two choices are avoided.
 */
export function variantWeights(
  patterns: { notes: number; leads?: boolean }[],
  context: { bar: number; energy: number; recent: readonly number[] },
): number[] {
  const busiest = Math.max(...patterns.map((p) => p.notes));
  const sparsest = Math.min(...patterns.map((p) => p.notes));
  const span = Math.max(1, busiest - sparsest);
  const place = ((context.bar % 4) + 4) % 4;
  return patterns.map((pattern, i) => {
    let weight = 1;
    if (i === 0) weight *= place === 0 ? 2.2 : 1.3;
    const busy = (pattern.notes - sparsest) / span;
    weight *= Math.exp(-Math.abs(busy - context.energy) * 1.5);
    if (place === 3 && pattern.leads) weight *= 1.8;
    if (patterns.length > 1 && context.recent.at(-1) === i) weight *= 0.15;
    if (patterns.length > 2 && context.recent.at(-2) === i) weight *= 0.5;
    return weight;
  });
}

const LOW = 28;
const HIGH = 55;
const inBass = (midi: number) =>
  midi < LOW ? midi + 12 : midi > HIGH + 2 ? midi - 12 : midi;

/**
 * A note leading into `target` (the next root). Jazz and funk lines most often come from a half step
 * below, then a half step above, a whole step, and now and then the target's fifth: the "fifth to
 * root" move taught in books is rare in real lines (FiloBass, Riley and Dixon 2023). Pop, ballad and
 * hip-hop lines (`plain`) stay inside the key: a whole step, the fifth, seldom a half step.
 */
function approachTo(
  target: number,
  from: number,
  next: () => number,
  plain = false,
) {
  const kind = pickWeighted(
    plain ? [0.1, 0.02, 0.53, 0.35] : [0.4, 0.25, 0.25, 0.1],
    next,
  );
  const note =
    kind === 0
      ? target - 1
      : kind === 1
        ? target + 1
        : kind === 2
          ? from <= target
            ? target - 2
            : target + 2
          : target - 5 >= LOW
            ? target - 5
            : target + 7;
  return inBass(note);
}

export interface BassSegment {
  symbol: string;
  /** Beat in the bar where the chord starts. */
  beat: number;
  beats: number;
  /** The chord after it ("" if none). */
  next: string;
}

/** A bass note whose `beat` is from the bar's start; `played` beats are the drummer's own time. */
export interface PlayedBassNote extends BassNote {
  chord: string;
  /** The beat is as the drummer played it: don't swing or nudge it. */
  played?: boolean;
}

/** Bass styles that take their rhythm from the kick drum. */
export const KICK_STYLES: ReadonlySet<BassStyle> = new Set<BassStyle>([
  "pop",
  "ballad",
  "funk",
  "hip-hop",
  "motown",
]);

export interface KickBassOptions {
  style: BassStyle;
  /** The last bass note (MIDI). */
  previous?: number;
  energy?: number;
  /** The drummer is playing a fill: leave it room. */
  fill?: boolean;
  next: () => number;
}

/**
 * A bass part for one 4/4 bar locked to the drummer: a note where each kick falls (at the drummer's
 * own time), the root on each chord change, mostly roots with fifths and octaves between, and a note
 * leading into the next chord before a change. Funk adds dead notes on some ghosted snares. Returns []
 * when the bar has no kick to follow (the caller then plays the style's written line).
 */
export function kickBass(
  hits: readonly DrumHit[],
  segments: readonly BassSegment[],
  options: KickBassOptions,
): PlayedBassNote[] {
  const { style, next } = options;
  const energy = options.energy ?? 0.6;
  const kicks = hits
    .filter(
      (h) =>
        h.drum === "kick" &&
        h.velocity >= (energy < 0.5 && style !== "funk" ? 0.45 : 0.3),
    )
    .map((h) => ({ beat: Math.max(0, h.beat), velocity: h.velocity }))
    .sort((a, b) => a.beat - b.beat);
  if (!kicks.length) return [];
  const notes: PlayedBassNote[] = [];
  let previous = options.previous;
  let lastDegree = "";

  for (const segment of segments) {
    const chord = chordParts(segment.symbol);
    if (!chord) continue;
    const end = segment.beat + segment.beats;
    const root = nearestInBass(
      chord.bass,
      previous === undefined ? 38 : (previous + 76) / 3,
    );
    const after = chordParts(segment.next) ?? chord;
    const changes = Boolean(segment.next) && segment.next !== segment.symbol;
    const target = nearestInBass(after.bass, root);
    const { third, fifth } = chordSteps(chord);
    // A plain triad has no seventh to play: its sixth below the root, the fifth's neighbour.
    const seventh = chord.semis.has(11)
      ? 11
      : chord.semis.has(10) || style === "funk"
        ? 10
        : 9;
    const up = (semitones: number) =>
      root + semitones > HIGH ? root + semitones - 12 : root + semitones;

    // The onsets: this segment's kicks, never closer than a sixteenth, with the chord's first beat
    // always played, and room left under a fill.
    type Onset = { beat: number; velocity: number; played: boolean };
    let onsets: Onset[] = [];
    for (const kick of kicks) {
      if (kick.beat < segment.beat - 0.13 || kick.beat >= end - 0.13) continue;
      if (options.fill && kick.beat > segment.beat + 0.13 && kick.beat >= 2.4)
        continue;
      const last = onsets.at(-1);
      if (last && kick.beat - last.beat < 0.2) continue;
      onsets.push({ ...kick, played: true });
    }
    if (!onsets.length || onsets[0]!.beat > segment.beat + 0.13)
      onsets.unshift({ beat: segment.beat, velocity: 0.8, played: false });
    // A pop or Motown line doesn't sit on one note for a whole bar.
    if (
      (style === "pop" || style === "motown") &&
      onsets.length === 1 &&
      segment.beats >= 4
    )
      onsets.push({ beat: segment.beat + 2, velocity: 0.6, played: false });
    // Lead into a change when the drummer leaves the end of the chord open.
    const lastBeat = onsets.at(-1)!.beat;
    if (changes && segment.beats >= 2 && lastBeat < end - 1.05)
      onsets.push({ beat: end - 0.5, velocity: 0.55, played: false });
    onsets = onsets.sort((a, b) => a.beat - b.beat);

    onsets.forEach((onset, i) => {
      const gap = (onsets[i + 1]?.beat ?? end) - onset.beat;
      const first = i === 0;
      const last = i === onsets.length - 1;
      const onBeat = Math.abs(onset.beat - Math.round(onset.beat)) < 0.13;
      let midi = root;
      let degree = "R";
      if (first) {
        midi = root;
      } else if (last && changes && onset.beat >= end - 1.05 && next() < 0.85) {
        midi = approachTo(target, root, next, style !== "funk");
        degree = "A";
      } else {
        // Over a slash chord (C/G) the bass stays on its note or the octave: the fifth, seventh and third
        // are measured from the root, which it isn't playing.
        const weights =
          style === "funk"
            ? onBeat
              ? [0.7, 0.1, 0.2, 0, 0]
              : [0.35, 0.15, 0.3, 0.2, 0]
            : style === "ballad" || style === "hip-hop"
              ? onBeat
                ? [0.8, 0.15, 0.05, 0, 0]
                : [0.6, 0.2, 0.15, 0.05, 0]
              : onBeat
                ? [0.72, 0.14, 0.09, 0, 0.05]
                : [0.5, 0.2, 0.12, 0.06, 0.12];
        const names = ["R", "5", "8", "7", "3"];
        // Not the same colour note twice running.
        const adjusted = weights.map((w, k) =>
          chord.bass !== chord.tonic && names[k] !== "R" && names[k] !== "8"
            ? 0
            : k > 0 && names[k] === lastDegree
              ? w * 0.2
              : w,
        );
        degree = names[pickWeighted(adjusted, next)]!;
        midi =
          degree === "5"
            ? up(fifth)
            : degree === "8"
              ? root + 12 <= HIGH + 5
                ? root + 12
                : root
              : degree === "7"
                ? root - (12 - seventh) >= LOW
                  ? root - (12 - seventh)
                  : up(seventh)
                : degree === "3"
                  ? up(third)
                  : root;
      }
      lastDegree = degree;
      const short = style === "funk";
      const duration = short
        ? gap <= 0.3
          ? 0.2
          : Math.min(gap * 0.55, 0.5)
        : style === "ballad" || style === "hip-hop"
          ? Math.min(gap * 0.96, 2.9)
          : Math.min(gap * 0.9, 1.9);
      notes.push({
        beat: onset.beat,
        midi,
        duration: Math.max(0.15, duration),
        velocity: first
          ? Math.max(0.8, 0.55 + 0.35 * onset.velocity)
          : Math.min(0.9, 0.5 + 0.35 * onset.velocity),
        chord: segment.symbol,
        ...(onset.played ? { played: true } : {}),
      });
      previous = midi;
    });

    // Funk fills the gaps the kick leaves: a dead note on some of the drummer's ghosted snares, and
    // now and then an octave or seventh answering a backbeat on the next off-beat.
    if (style === "funk" && !options.fill) {
      const free = (beat: number) =>
        beat >= segment.beat &&
        beat < end - 0.1 &&
        !notes.some((n) => Math.abs(n.beat - beat) < 0.2);
      for (const hit of hits) {
        if (hit.drum !== "snare") continue;
        if (hit.velocity <= 0.35) {
          if (!free(hit.beat) || next() >= 0.3 + 0.3 * energy) continue;
          notes.push({
            beat: hit.beat,
            midi: root,
            duration: 0.15,
            velocity: 0.3,
            muted: true,
            chord: segment.symbol,
            played: true,
          });
        } else if (hit.velocity >= 0.6) {
          const beat = hit.beat + 0.5;
          if (!free(beat) || next() >= 0.2 + 0.4 * energy) continue;
          const seventhBelow = root - (12 - seventh);
          notes.push({
            beat,
            midi:
              // Over a slash chord the bass isn't the root, so nothing is a seventh below it.
              next() < 0.6 || seventhBelow < LOW || chord.bass !== chord.tonic
                ? root + 12 <= HIGH + 5
                  ? root + 12
                  : root
                : seventhBelow,
            duration: 0.2,
            velocity: 0.62,
            chord: segment.symbol,
            played: true,
          });
        }
      }
    }
  }
  return notes.sort((a, b) => a.beat - b.beat);
}

export interface WalkOptions {
  beats?: number;
  /** The last bass note (MIDI). */
  previous?: number;
  /** The chord is the one the last bar ended on: the line may start off its root. */
  held?: boolean;
  energy?: number;
  /** Two notes a bar (a "two feel") instead of four. */
  twoFeel?: boolean;
  bpm?: number;
  next: () => number;
}

/**
 * A walking line for one chord, drawn the way transcribed lines lean (FiloBass): the root when the
 * chord arrives, mostly steps, the next root approached by a half step far more often than from its
 * fifth, about two bars in three plain quarter notes and the rest with a skipped pick-up note. With
 * `twoFeel`, the root and fifth in half notes with the odd walk-up. Beats are from the chord's start
 * (a pick-up falls on an off-beat, for the arranger to swing).
 */
export function walkingLine(
  symbol: string,
  nextSymbol: string,
  options: WalkOptions,
): BassNote[] {
  const { next } = options;
  const length = options.beats ?? 4;
  const beats = Math.max(1, Math.round(length));
  const energy = options.energy ?? 0.6;
  const approach = (["below", "above", "step", "fifth"] as const)[
    pickWeighted([0.38, 0.24, 0.28, 0.1], next)
  ]!;
  const shape = Math.floor(next() * 5);
  const line = walkingBass(symbol, nextSymbol || symbol, {
    beats,
    previous: options.previous,
    approach,
    shape,
  });
  if (!line.length) return [];
  const held = options.bpm && options.bpm > 180 ? 0.85 : 0.93;

  if (options.twoFeel && beats >= 4) {
    const root = line[0]!;
    const other = answerBelow(symbol, root);
    const changes = Boolean(nextSymbol) && nextSymbol !== symbol;
    // Walk up into the change on the last beat (beat 4; later in a longer bar).
    const lead = changes && next() < 0.35 ? beats - 1 : beats;
    const notes: BassNote[] = [];
    for (let beat = 0; beat < lead; beat += 2)
      notes.push({
        beat,
        midi: beat % 4 ? other : root,
        duration: lead - beat < 2 ? 0.93 : 1.85,
        velocity: beat ? 0.64 : 0.78,
      });
    if (lead < beats)
      notes.push({
        beat: lead,
        midi: line.at(-1)!,
        duration: 0.93,
        velocity: 0.66,
      });
    return oneAtATime(notes, length);
  }

  const midis = [...line];
  // Over a chord that carries on, the bar can start on its third or fifth.
  if (options.held && beats >= 3 && next() < 0.3) {
    const chord = chordParts(symbol);
    if (chord) {
      const { third, fifth } = chordSteps(chord);
      const tones = [third, fifth]
        .map((t) => nearestInBass((chord.tonic + t) % 12, midis[0]!))
        .filter((m) => m !== midis[1] && m !== options.previous);
      if (tones.length) midis[0] = tones[Math.floor(next() * tones.length)]!;
    }
  }
  const notes: BassNote[] = midis.map((midi, i) => ({
    beat: i,
    midi,
    duration: held,
    // The line leans on one, and a little on two and four.
    velocity: i === 0 ? 0.8 : i % 2 === 1 ? 0.7 : 0.66,
  }));
  // About a third of bars: a soft pick-up on the off-beat before beat two or four, the note before
  // played again (a skip) or a half step under the note it leads to.
  if (beats >= 4 && next() < 0.18 + 0.3 * energy) {
    const to = next() < 0.5 ? 1 : 3;
    const skip = next() < 0.6;
    notes[to - 1]!.duration = 0.5;
    notes.push({
      beat: to - 0.5,
      midi: skip ? midis[to - 1]! : inBass(midis[to]! - 1),
      duration: 0.3,
      velocity: 0.42,
      ...(skip ? { muted: true } : {}),
    });
  }
  return oneAtATime(notes, length);
}
