/**
 * Layout maths for <lab-pitch-trace>, kept apart from the element so it can be unit-tested without a DOM.
 */
import { Note } from "tonal";
import type { TracePoint } from "../input/trace";

/** Readings further apart than this are drawn as separate strokes (a breath, a new note). */
export const GAP_SECONDS = 0.25;
/** The narrowest pitch range shown, in semitones, so a steady note isn't stretched across the box. */
export const MIN_SPAN = 7;
/** "A4 C5" → MIDI numbers; anything unreadable is skipped. */
export function parseTargets(value: string | null): number[] {
  return (value ?? "")
    .split(/[\s,]+/)
    .map((name) => Note.midi(name))
    .filter((midi): midi is number => typeof midi === "number");
}

/** The pitches to show: from/to when given, else around the targets and what was sung, at least MIN_SPAN wide. */
export function pitchRange(points: readonly TracePoint[], targets: readonly number[], from: number | null, to: number | null) {
  if (from !== null && to !== null && to > from) return { low: from, high: to };
  const values = [...targets, ...points.map((p) => p.pitch)];
  if (!values.length) return { low: 60, high: 72 };
  let low = Math.floor(Math.min(...values)) - 2;
  let high = Math.ceil(Math.max(...values)) + 2;
  if (high - low < MIN_SPAN) {
    const middle = (low + high) / 2;
    low = Math.floor(middle - MIN_SPAN / 2);
    high = low + MIN_SPAN;
  }
  return { low, high };
}

/** Each stroke is a run of readings with no gap longer than GAP_SECONDS. */
export function strokes(points: readonly TracePoint[]): TracePoint[][] {
  const result: TracePoint[][] = [];
  for (const point of points) {
    const current = result.at(-1);
    if (current && point.time - current.at(-1)!.time <= GAP_SECONDS) current.push(point);
    else result.push([point]);
  }
  return result;
}

/** Cents from the nearest target (or the nearest note when there are no targets). */
export function centsOff(pitch: number, targets: readonly number[]) {
  const nearest = targets.length ? targets.reduce((best, t) => (Math.abs(t - pitch) < Math.abs(best - pitch) ? t : best)) : Math.round(pitch);
  return { note: nearest, cents: Math.round((pitch - nearest) * 100) };
}
