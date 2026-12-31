/** Pure helpers for <lab-note-highway> (no DOM), so they can be tested in Node. */

const BLACK = [1, 3, 6, 8, 10];

export const isBlack = (midi: number) =>
  BLACK.includes(((midi % 12) + 12) % 12);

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
  if (!isBlack(midi))
    return { left: whites.indexOf(midi) * width, width, black: false };
  const below = whites.indexOf(midi - 1);
  if (below < 0) return null; // a black key at the very bottom edge has no white key to sit on
  return {
    left: (below + 1) * width - width * 0.3,
    width: width * 0.6,
    black: true,
  };
}

export interface HighwayNote {
  /** Audio-clock time the note should be played (as lab.clock's `time` and score.expected() give). */
  time: number;
  /** MIDI number. */
  pitch: number;
  /** Seconds it lasts. */
  duration: number;
  id: string | number;
  /** On a fretboard: the string (0 is the lowest, as <lab-fretboard> numbers them) and fret. */
  string?: number;
  fret?: number;
}

/**
 * Where a note is drawn, in pixels from the top of a highway `height` tall that shows `lead`
 * seconds: it lands on the bottom edge at its time and then passes below it. Null when it's out of
 * view (not yet in, or gone).
 */
export function noteBox(
  note: Pick<HighwayNote, "time" | "duration">,
  now: number,
  lead: number,
  height: number,
  shortest = 4,
) {
  const perSecond = height / lead;
  const bottom = height - (note.time - now) * perSecond;
  const length = Math.max(shortest, note.duration * perSecond);
  const top = bottom - length;
  if (top > height || bottom < 0) return null;
  return { top, height: length };
}

/**
 * Where a note goes on a neck when no string is given: the highest string (open strings lowest
 * first, MIDI) that reaches it within `frets`. Null when none does. `starts`: the fret each string
 * starts at, where it sounds its open note (a banjo's short fifth string: 5); 0 when left out.
 */
export function placeOnNeck(
  midi: number,
  tuning: readonly number[],
  frets: number,
  starts: readonly number[] = [],
) {
  for (let string = tuning.length - 1; string >= 0; string--) {
    const start = starts[string] ?? 0;
    const fret = midi - tuning[string]! + start;
    if (fret >= start && fret <= frets) return { string, fret };
  }
  return null;
}

export interface ShowNote {
  time: number;
  /** MIDI number or name; on a fretboard it may be left out when string and fret are given. */
  pitch?: number | string;
  duration?: number;
  id?: string | number;
  string?: number;
  fret?: number;
}

/**
 * Read notes given to show(): MIDI numbers or note names, a short default length, ids by position.
 * With a `neck` (a fretboard's tuning, frets and starts), each note gets a string and fret: the ones given,
 * or placed by placeOnNeck; a note that doesn't fit the neck is left out.
 */
export function readNotes(
  notes: readonly ShowNote[],
  toMidi: (pitch: number | string) => number | null,
  neck?: {
    tuning: readonly number[];
    frets: number;
    starts?: readonly number[];
  },
): HighwayNote[] {
  const read: HighwayNote[] = [];
  notes.forEach((note, i) => {
    if (!Number.isFinite(note.time)) return;
    const given =
      Number.isInteger(note.string) && Number.isInteger(note.fret)
        ? { string: note.string!, fret: note.fret! }
        : null;
    let pitch = note.pitch === undefined ? null : toMidi(note.pitch);
    let place: { string: number; fret: number } | null = null;
    if (neck) {
      if (given) {
        const open = neck.tuning[given.string];
        const start = neck.starts?.[given.string] ?? 0;
        if (open === undefined || given.fret < start || given.fret > neck.frets)
          return;
        place = given;
        pitch ??= open + given.fret - start;
      } else if (pitch !== null) {
        place = placeOnNeck(pitch, neck.tuning, neck.frets, neck.starts);
      }
      if (!place) return;
    }
    if (pitch === null) return;
    read.push({
      time: note.time,
      pitch,
      duration: Math.max(0, note.duration ?? 0.2),
      id: note.id ?? i,
      ...(place ?? {}),
    });
  });
  return read.sort((a, b) => a.time - b.time);
}
