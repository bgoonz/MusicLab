import type { TranscribedNote } from "@practice-lab/protocol";
import type { Rhythm } from "./rhythm";
import { TICKS, type ScoreNote } from "../types";

/**
 * One instrument's notes as long as they rang (20 December 2026; Bryan's take of sustained chords with
 * a few notes moving over them came out as two lines of short notes, and sounded choppy). A staff used to
 * be one voice: every note was cut where the next one on its staff started. A guitar's strings and a
 * piano's keys ring on under what is played next, and the note model hears how long. So:
 *
 * 1. Notes struck together are written together (`gather`): a rolled chord's notes land a sixteenth
 *    apart and were put on different ticks.
 * 2. Each note lasts as long as it was heard to ring, up to where its own pitch is struck again
 *    (`ring`). It ends where another note of its staff starts or on a beat, never in between, so the
 *    page shows a held note tied under the notes that move (musicxml.ts writes the ties).
 * 3. The top of what is struck is the tune for a lead sheet (`topLine`).
 */

/** Notes played within this of each other (seconds) were struck together… */
const TOGETHER = 0.14;
/**
 * …and within this share of a sixteenth at the song's speed there: from 108 BPM a sixteenth is shorter than
 * TOGETHER, and a run came out as pairs struck together (31 December 2026). On 336 GuitarSet clips written as a
 * named guitar, neighbours of a run under 0.14 s apart were joined 62 % of the time without this and 8 % with it;
 * strums split went from 2.3 % to 1.3 %. 0.8 joined 27 %.
 */
const OF_SIXTEENTH = 0.6;
/** …but a strum is spread about this much (seconds) at any speed. */
const STRUM = 0.05;
/** …when they were written no further apart than this (ticks: a sixteenth). */
const APART = 3;
/** A note that rings this share of the way to the next place it could end is written to there. */
const FILLS = 0.62;
/** The tune stays within this many semitones under its usual note; what is lower is the accompaniment. */
const UNDER = 8;

/** How strong a place in the beat is: the beat, its half, a sixteenth or a triplet, anything else. */
const weak = (tick: number) => {
  const at = ((tick % TICKS) + TICKS) % TICKS;
  return at === 0 ? 0 : at === 6 ? 1 : at % 3 === 0 || at % 4 === 0 ? 2 : 3;
};

/** Notes struck together get one place on the page: the strongest of theirs. Each keeps its end. */
export function gather(
  notes: readonly ScoreNote[],
  rhythm: Pick<Rhythm, "ticksAt" | "timeOf">,
): ScoreNote[] {
  const together = (time: number) => {
    const tick = rhythm.ticksAt(time);
    const sixteenth = rhythm.timeOf(tick + APART) - rhythm.timeOf(tick);
    return Math.min(TOGETHER, Math.max(STRUM, OF_SIXTEENTH * sixteenth));
  };
  const out = notes.map((n) => ({ ...n }));
  const timed = out
    .filter((n) => n.time !== undefined)
    .sort((a, b) => a.time! - b.time!);
  for (let i = 0; i < timed.length; ) {
    let j = i + 1;
    const first = timed[i]!.time!;
    const within = together(first);
    while (j < timed.length && timed[j]!.time! - first < within) j++;
    const group = timed.slice(i, j);
    i = j;
    const starts = [...new Set(group.map((n) => n.start))];
    if (starts.length < 2) continue;
    if (Math.max(...starts) - Math.min(...starts) > APART) continue;
    const count = (s: number) => group.filter((n) => n.start === s).length;
    const start = starts.sort(
      (a, b) => weak(a) - weak(b) || count(b) - count(a) || a - b,
    )[0]!;
    for (const n of group) {
      const end = n.start + n.length;
      n.start = start;
      n.length = Math.max(1, end - start);
    }
  }
  // One note for each pitch at each place.
  const seen = new Map<string, ScoreNote>();
  for (const n of out) {
    const key = `${n.start}:${n.midi}`;
    const had = seen.get(key);
    if (!had || n.length > had.length) seen.set(key, n);
  }
  return [...seen.values()].sort(
    (a, b) => a.start - b.start || a.midi - b.midi,
  );
}

/**
 * The notes of one staff, each as long as it rang. `heard` is everything the model heard (joined into
 * whole notes): a written note is as long as the heard note of its pitch it was read from.
 */
export function ring(
  notes: readonly ScoreNote[],
  heard: readonly TranscribedNote[],
  rhythm: Pick<Rhythm, "ticksAt">,
  perBeat: number = TICKS,
): ScoreNote[] {
  const sorted = [...notes].sort(
    (a, b) => a.start - b.start || a.midi - b.midi,
  );
  const byPitch = new Map<number, TranscribedNote[]>();
  for (const h of heard) {
    const list = byPitch.get(h.midi);
    if (list) list.push(h);
    else byPitch.set(h.midi, [h]);
  }
  const starts = [...new Set(sorted.map((n) => n.start))];
  return sorted.map((n) => {
    // Its own pitch struck again ends it.
    let limit = Infinity;
    for (const o of sorted)
      if (o.midi === n.midi && o.start > n.start)
        limit = Math.min(limit, o.start);
    const written = Math.min(n.start + n.length, limit);
    if (n.time === undefined) return { ...n, length: written - n.start };
    let end = n.time + (n.duration ?? 0);
    for (const h of byPitch.get(n.midi) ?? [])
      if (h.time <= n.time + 0.1 && h.time + h.duration >= n.time - 0.02)
        end = Math.max(end, h.time + h.duration);
    const rang = Math.min(limit, rhythm.ticksAt(end));
    // Where it may end: the next notes of its staff, and the beats.
    let to = n.start;
    for (;;) {
      const beat = (Math.floor(to / perBeat) + 1) * perBeat;
      const next = Math.min(beat, starts.find((s) => s > to) ?? Infinity);
      if (next > limit || rang < to + FILLS * (next - to)) break;
      to = next;
    }
    return { ...n, length: Math.max(1, Math.max(to, written) - n.start) };
  });
}

/**
 * One hand of a piano as a pianist reads it (31 December 2026). Fingers leave a chord a little apart, and overlap the next
 * one as they move on: a note let go up to a sixteenth after the next of its hand is written to there, not tied into it,
 * and a chord's notes that were all let go before it share one length. What is held longer stays held.
 */
export function oneHand(notes: readonly ScoreNote[]): ScoreNote[] {
  const starts = [...new Set(notes.map((n) => n.start))].sort((a, b) => a - b);
  const longest = new Map<number, number>();
  const ends = notes.map((n) => {
    const next = starts.find((s) => s > n.start) ?? Infinity;
    const over = n.start + n.length - next;
    const length = over > 0 && over <= APART ? next - n.start : n.length;
    if (n.start + length <= next)
      longest.set(n.start, Math.max(longest.get(n.start) ?? 0, length));
    return { next, length };
  });
  return notes.map((n, i) => {
    const { next, length } = ends[i]!;
    if (n.start + length > next) return { ...n, length };
    const together = longest.get(n.start)!;
    const room = next - n.start;
    return {
      ...n,
      length: room !== Infinity && together >= FILLS * room ? room : together,
    };
  });
}

/**
 * The tune of an instrument playing chords and a line at once: the highest note struck at each place,
 * left out when a higher note of the tune is still ringing over it (the accompaniment under a held
 * note), or when it is far under where the tune usually is (a bass note struck alone).
 */
export function topLine(notes: readonly ScoreNote[]): ScoreNote[] {
  const tops = new Map<number, ScoreNote>();
  for (const n of notes) {
    const top = tops.get(n.start);
    if (!top || n.midi > top.midi) tops.set(n.start, n);
  }
  const order = [...tops.values()].sort((a, b) => a.start - b.start);
  if (!order.length) return [];
  // Where the tune usually is: the note three quarters of the way up the tops.
  const heights = order.map((n) => n.midi).sort((a, b) => a - b);
  const usual = heights[Math.floor(heights.length * 0.75)]!;
  const line: ScoreNote[] = [];
  for (const n of order) {
    if (n.midi < usual - UNDER) continue;
    const last = line.at(-1);
    if (last && last.midi > n.midi && last.start + last.length > n.start + 1)
      continue;
    line.push({ ...n });
  }
  // One note at a time.
  line.forEach((n, i) => {
    const next = line[i + 1];
    if (next) n.length = Math.max(1, Math.min(n.length, next.start - n.start));
  });
  return line;
}
