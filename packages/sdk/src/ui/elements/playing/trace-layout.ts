/**
 * Layout maths for <lab-pitch-trace>, kept apart from the element so it can be unit-tested without a DOM.
 */
import { Note } from "tonal";
import type { TracePoint } from "../../../input/trace";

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
export function pitchRange(
  points: readonly TracePoint[],
  targets: readonly number[],
  from: number | null,
  to: number | null,
) {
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
    if (current && point.time - current.at(-1)!.time <= GAP_SECONDS)
      current.push(point);
    else result.push([point]);
  }
  return result;
}

/** Cents from the nearest target (or the nearest note when there are no targets). */
export function centsOff(pitch: number, targets: readonly number[]) {
  const nearest = targets.length
    ? targets.reduce((best, t) =>
        Math.abs(t - pitch) < Math.abs(best - pitch) ? t : best,
      )
    : Math.round(pitch);
  return { note: nearest, cents: Math.round((pitch - nearest) * 100) };
}

/** One reading in <lab-tuner history>: seconds (any clock), cents from the note shown, and that note. */
export interface CentsPoint {
  time: number;
  cents: number;
  note?: string;
}

/**
 * The tuner's pitch-history strip as SVG polyline point lists: newest at the right edge (`now`),
 * `seconds` across `width`, −50 cents at the bottom and +50 at the top of `height`. The line breaks
 * at gaps and where the note changes, so a new note doesn't draw a jump.
 */
export function historyStrokes(
  points: readonly CentsPoint[],
  now: number,
  seconds: number,
  width: number,
  height: number,
): string[] {
  const result: string[][] = [];
  let previous: CentsPoint | undefined;
  for (const point of points) {
    if (point.time < now - seconds || point.time > now) {
      previous = undefined;
      continue;
    }
    const x = width - ((now - point.time) / seconds) * width;
    const y =
      height / 2 -
      (Math.max(-50, Math.min(50, point.cents)) / 50) * (height / 2);
    const xy = `${x.toFixed(1)},${y.toFixed(1)}`;
    if (
      previous &&
      point.time - previous.time <= GAP_SECONDS &&
      point.note === previous.note
    )
      result.at(-1)!.push(xy);
    else result.push([xy]);
    previous = point;
  }
  return result.map((stroke) => stroke.join(" "));
}

/** A spoken summary of the last `seconds` of a tuner's readings, for screen readers. */
/** "1 cent", "12 cents". */
export const centsText = (n: number) => `${n} ${n === 1 ? "cent" : "cents"}`;

export function historySummary(
  points: readonly CentsPoint[],
  now: number,
  seconds: number,
  tolerance: number,
): string {
  const recent = points.filter((p) => p.time >= now - seconds && p.time <= now);
  const span = `last ${Math.round(seconds)} seconds`;
  if (recent.length < 3) return `Pitch history, ${span}: nothing heard`;
  const mean = recent.reduce((sum, p) => sum + p.cents, 0) / recent.length;
  const deviation = Math.sqrt(
    recent.reduce((sum, p) => sum + (p.cents - mean) ** 2, 0) / recent.length,
  );
  const inTune = Math.round(
    (recent.filter((p) => Math.abs(p.cents) <= tolerance).length /
      recent.length) *
      100,
  );
  const average =
    Math.round(mean) === 0
      ? "centred"
      : `on average ${centsText(Math.abs(Math.round(mean)))} ${mean > 0 ? "sharp" : "flat"}`;
  return `Pitch history, ${span}: in tune ${inTune}% of the time, ${average}, wavering ${centsText(Math.round(deviation))}`;
}
