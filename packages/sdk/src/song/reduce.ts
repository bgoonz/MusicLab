import type { TranscribedNote } from "@practice-lab/protocol";
import type { Rhythm } from "./rhythm";
import { barTicks, type ScoreNote } from "./types";

/**
 * One instrument playing chords, written as a player would write it down (19 December 2026; Bryan's take
 * of one guitar came out as a scatter of single notes). A note model hears a strummed chord as dozens of
 * short pieces, some of them repeats and overtones; laid on a staff one by one they read as noise. So:
 *
 * 1. The song is cut into half bars (whole bars in a meter with an odd number of beats).
 * 2. In each, a pitch belongs to the chord when it sounds for a quarter of it, and at least a third as
 *    long as the pitch that sounds longest (a stray note or an overtone is brief). Three pitches or more
 *    are a chord; fewer are a line.
 * 3. A chord is written once, held for as long as the same pitches go on (tied over bar lines). A half bar
 *    that only has notes of the chord beside it (its bass note struck alone before the strum, or left
 *    ringing after it) is part of that chord.
 * 4. A line (a run between two chords, a tune) keeps its own notes, placed on the beat as any line is.
 */

/** A pitch is in a half bar's chord when it sounds for this share of it… */
const SOUNDS = 0.25;
/** …and for at least this much of what the longest-sounding pitch does. */
const BESIDE = 0.33;
/**
 * A line's note is written when it is not much softer than the song's usual note, and either lasts this
 * long (seconds) or is as loud as the usual one: the rest is a pick scraping or an overtone.
 */
const LINE_SECONDS = 0.12;

export function reduceChords(
  notes: readonly TranscribedNote[],
  rhythm: Rhythm,
): ScoreNote[] {
  if (!notes.length) return [];
  const perBar = barTicks(rhythm.meter);
  const span = rhythm.meter.beats % 2 === 0 ? perBar / 2 : perBar;
  const spans = notes.map((note) => {
    const from = rhythm.ticksAt(note.time);
    return {
      midi: note.midi,
      from,
      to: Math.max(from + 1, rhythm.ticksAt(note.time + note.duration)),
    };
  });
  const first = Math.floor(Math.min(...spans.map((s) => s.from)) / span);
  const last = Math.ceil(Math.max(...spans.map((s) => s.to)) / span);
  // What sounds in each half bar, and for how long.
  const windows: { chord: number[] | null; heard: Map<number, number> }[] = [];
  for (let w = first; w < last; w++) {
    const heard = new Map<number, number>();
    for (const s of spans) {
      const overlap = Math.min(s.to, (w + 1) * span) - Math.max(s.from, w * span);
      if (overlap > 0) heard.set(s.midi, (heard.get(s.midi) ?? 0) + overlap);
    }
    const longest = Math.max(0, ...heard.values());
    const chord = [...heard]
      .filter(([, ticks]) => ticks >= SOUNDS * span && ticks >= BESIDE * longest)
      .map(([midi]) => midi)
      .sort((a, b) => a - b);
    // A note two octaves clear of the rest of the chord is an overtone the model heard as a note.
    while (chord.length > 3 && chord.at(-1)! - chord.at(-2)! > 24) chord.pop();
    windows.push({ chord: chord.length >= 3 ? chord : null, heard });
  }
  // A half bar with only the chord's own notes beside a chord is that chord: its bass before the strum,
  // or the chord ringing on.
  const within = (heard: Map<number, number>, chord: number[]) => {
    const real = [...heard].filter(([, ticks]) => ticks >= 0.1 * span);
    return real.length > 0 && real.every(([midi]) => chord.includes(midi));
  };
  for (let i = 0; i < windows.length; i++) {
    const here = windows[i]!;
    if (here.chord) continue;
    const next = windows[i + 1]?.chord;
    const before = windows[i - 1]?.chord;
    if (next && within(here.heard, next)) here.chord = next;
    else if (before && within(here.heard, before)) here.chord = before;
  }
  const out: ScoreNote[] = [];
  const same = (a: number[], b: number[]) =>
    a.length === b.length && a.every((midi, i) => midi === b[i]);
  for (let i = 0; i < windows.length; ) {
    const chord = windows[i]!.chord;
    if (!chord) {
      i++;
      continue;
    }
    let end = i + 1;
    while (end < windows.length && windows[end]!.chord && same(windows[end]!.chord!, chord))
      end++;
    for (const midi of chord)
      out.push({ start: (first + i) * span, length: (end - i) * span, midi });
    i = end;
  }
  // The lines between the chords: their own notes, on the beat, each ending by the next chord.
  const velocities = notes.map((n) => n.velocity).sort((a, b) => a - b);
  const usual = velocities[Math.floor(velocities.length / 2)] ?? 0;
  for (const placed of rhythm.place(notes)) {
    const w = Math.floor(placed.start / span) - first;
    if (w < 0 || w >= windows.length || windows[w]!.chord) continue;
    const note = notes[placed.index]!;
    if (
      note.velocity < 0.6 * usual ||
      (note.duration < LINE_SECONDS && note.velocity < usual)
    )
      continue;
    const room = (first + w + 1) * span - placed.start;
    out.push({
      start: placed.start,
      length: Math.max(1, Math.min(placed.length, room)),
      midi: note.midi,
    });
  }
  return out.sort((a, b) => a.start - b.start || a.midi - b.midi);
}
