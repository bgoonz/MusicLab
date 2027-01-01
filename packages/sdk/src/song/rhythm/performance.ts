import type { SheetPerformance } from "../../score/sheet-timing";
import { barTicks, TICKS, type SongScore } from "../types";

export interface SongPerformanceOptions {
  /** Each note sounds at least as long as the page has it: for a model that hears a held note's end early. */
  held?: boolean;
}

/**
 * How a song was played, for `<lab-sheet>.play({ performance })`: every note and drum hit at its own moment, as long as it
 * was held, where the page rounds them to one tempo (31 December 2026: a page played as printed sounded wrong to Bryan,
 * most of all in its lengths). Null for a score that wasn't written from a recording.
 */
export function songPerformance(
  score: SongScore,
  { held }: SongPerformanceOptions = {},
): SheetPerformance | null {
  const { timeOf } = score;
  if (!timeOf) return null;
  const at = (tick: number) => (tick + score.pickup) / (4 * TICKS);
  const times: [number, number][] = [];
  for (
    let tick = -score.pickup;
    tick <= score.bars * barTicks(score.meter);
    tick += TICKS / 2
  )
    times.push([at(tick), timeOf(tick)]);
  if (times.length < 2) return null;
  const notes = score.parts.flatMap((part, index) => [
    ...part.notes.flatMap((n) => {
      if (n.time === undefined) return [];
      let seconds = n.duration ?? 0;
      if (held)
        seconds = Math.max(
          seconds,
          timeOf(n.start + n.length) - timeOf(n.start),
        );
      return [
        {
          part: index,
          at: at(n.start),
          midi: n.midi,
          time: n.time,
          seconds: Math.max(0.03, seconds),
          ...(n.loudness === undefined ? {} : { loudness: n.loudness }),
        },
      ];
    }),
    // A drum hit: every drum of that moment.
    ...(part.hits ?? []).flatMap(({ start, time }) =>
      time === undefined ? [] : [{ part: index, at: at(start), time }],
    ),
  ]);
  return { times, notes };
}
