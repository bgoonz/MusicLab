/** Pure helpers for <lab-note-highway> (no DOM), so they can be tested in Node. */

const BLACK = [1, 3, 6, 8, 10];

export const isBlack = (midi: number) => BLACK.includes(((midi % 12) + 12) % 12);

/**
 * Where a note's lane sits across a keyboard from `from` to `to` (MIDI), in percent of its width,
 * the way <lab-keyboard> lays out its keys: white keys share the width, a black key is 60% of a
 * white key and straddles the line after the white key below it. Null outside the range.
 */
export function laneFor(midi: number, from: number, to: number) {
  if (midi < from || midi > to) return null;
  const whites: number[] = [];
  for (let m = from; m <= to; m++) if (!isBlack(m)) whites.push(m);
  const width = 100 / whites.length;
  if (!isBlack(midi)) return { left: whites.indexOf(midi) * width, width, black: false };
  const below = whites.indexOf(midi - 1);
  if (below < 0) return null; // a black key at the very bottom edge has no white key to sit on
  return { left: (below + 1) * width - width * 0.3, width: width * 0.6, black: true };
}

export interface HighwayNote {
  /** Audio-clock time the note should be played (as lab.clock's `time` and score.expected() give). */
  time: number;
  /** MIDI number. */
  pitch: number;
  /** Seconds it lasts. */
  duration: number;
  id: string | number;
}

/**
 * Where a note is drawn, in pixels from the top of a highway `height` tall that shows `lead`
 * seconds: it lands on the bottom edge at its time and then passes below it. Null when it's out of
 * view (not yet in, or gone).
 */
export function noteBox(note: Pick<HighwayNote, "time" | "duration">, now: number, lead: number, height: number) {
  const perSecond = height / lead;
  const bottom = height - (note.time - now) * perSecond;
  const length = Math.max(4, note.duration * perSecond);
  const top = bottom - length;
  if (top > height || bottom < 0) return null;
  return { top, height: length };
}

/** Read notes given to show(): MIDI numbers or note names, a short default length, ids by position. */
export function readNotes(
  notes: readonly { time: number; pitch: number | string; duration?: number; id?: string | number }[],
  toMidi: (pitch: number | string) => number | null,
): HighwayNote[] {
  const read: HighwayNote[] = [];
  notes.forEach((note, i) => {
    const pitch = toMidi(note.pitch);
    if (pitch === null || !Number.isFinite(note.time)) return;
    read.push({ time: note.time, pitch, duration: Math.max(0, note.duration ?? 0.2), id: note.id ?? i });
  });
  return read.sort((a, b) => a.time - b.time);
}
