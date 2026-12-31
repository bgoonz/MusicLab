import type { TranscribedNote } from "@practice-lab/protocol";

/** Lines picked out of notes heard several at a time (the older route: hosts that decode lines send them ready). */

/** A transcribed note shorter than this (seconds) is a click or an overtone, not a note. */
const SHORTEST = 0.06;
/** Notes starting within this (seconds) of each other start together. */
const TOGETHER = 0.05;

/** No bass line goes above this note (C4). */
const BASS_TOP = 60;
/** Pieces of one held note closer than this (seconds) are joined. */
const JOIN = 0.07;
/** A piece this much quieter than its neighbours starts the note again. */
const DIP = 0.75;
/** A low note's first piece this much quieter than the next is dropped: the attack is the next one. */
const DEEP = 0.6;
/** The same pitch is not started again sooner than this (seconds). */
const AGAIN = 0.15;

/**
 * The note model chops a held note into pieces that follow each other with no gap, and hears quiet
 * blips a semitone away or an octave up between them (vibrato, overtones). This joins the pieces of each
 * pitch back into one note and drops the blips, so a line can be picked from real notes.
 */
export function joinNotes(
  notes: readonly TranscribedNote[],
): TranscribedNote[] {
  const sorted = [...notes].sort((a, b) => a.time - b.time);
  // Chains of pieces of one pitch that follow each other without a gap.
  const open = new Map<number, TranscribedNote[]>();
  const chains: TranscribedNote[][] = [];
  for (const note of sorted) {
    const chain = open.get(note.midi);
    const last = chain?.at(-1);
    if (chain && last && note.time - (last.time + last.duration) < JOIN) {
      chain.push(note);
      continue;
    }
    const fresh = [note];
    open.set(note.midi, fresh);
    chains.push(fresh);
  }
  const out: TranscribedNote[] = [];
  const emit = (pieces: TranscribedNote[]) => {
    if (!pieces.length) return;
    // A much quieter first piece of a low note is the model hearing the attack early.
    const lead =
      pieces.length > 1 &&
      pieces[0]!.midi < BASS_TOP &&
      pieces[0]!.velocity < pieces[1]!.velocity * DEEP
        ? 1
        : 0;
    const first = pieces[lead]!;
    const end = pieces.at(-1)!;
    out.push({
      midi: first.midi,
      time: first.time,
      duration: end.time + end.duration - first.time,
      velocity: Math.max(...pieces.map((n) => n.velocity)),
      ...(first.loudness !== undefined ? { loudness: first.loudness } : {}),
    });
  };
  for (const chain of chains) {
    // The same note played again shows as a quieter piece between two louder ones.
    let from = 0;
    for (let i = 1; i + 1 < chain.length; i++) {
      const piece = chain[i]!;
      const dip =
        piece.velocity < chain[i - 1]!.velocity * DIP &&
        piece.velocity < chain[i + 1]!.velocity * DIP;
      if (!dip || piece.time - chain[from]!.time < AGAIN) continue;
      emit(chain.slice(from, i));
      from = i;
    }
    emit(chain.slice(from));
  }
  out.sort((a, b) => a.time - b.time);
  // A short, quiet note inside a longer, louder one a semitone, an octave or a twelfth away is its shadow.
  const SHADOWS = new Set([1, 12, 19, 24]);
  return out.filter((n) => {
    if (n.duration >= 0.2 && n.velocity >= 0.35) return true;
    return !out.some(
      (o) =>
        o !== n &&
        SHADOWS.has(Math.abs(o.midi - n.midi)) &&
        o.time <= n.time + 0.03 &&
        o.time + o.duration >= n.time + n.duration - 0.03 &&
        o.duration > n.duration * 1.5 &&
        o.velocity > n.velocity,
    );
  });
}

/**
 * One line from many notes: at each moment that notes start together, the highest (`top`) or lowest of
 * them on its side of the split, if it is loud enough next to its neighbours; each note lasts until the
 * next one in the line starts.
 */
export function pickLine(
  notes: readonly TranscribedNote[],
  side: "top" | "bottom",
  split: number,
): TranscribedNote[] {
  const pool = joinNotes(notes)
    .filter((n) => n.duration >= SHORTEST)
    .filter((n) =>
      side === "top" ? n.midi >= split : n.midi < Math.min(split, BASS_TOP),
    )
    .sort((a, b) => a.time - b.time || a.midi - b.midi);
  const line: TranscribedNote[] = [];
  let i = 0;
  while (i < pool.length) {
    let j = i;
    while (j < pool.length && pool[j]!.time - pool[i]!.time < TOGETHER) j++;
    const group = pool.slice(i, j);
    const loudest = Math.max(...group.map((n) => n.velocity));
    // The edge note, unless it is much quieter than the rest (a ringing overtone).
    const ordered = side === "top" ? [...group].reverse() : group;
    const pick =
      ordered.find((n) => n.velocity >= loudest * 0.5) ?? ordered[0]!;
    // A note inside a longer one already sounding, and below it (for the top line), is accompaniment.
    const prev = line.at(-1);
    const covered =
      prev &&
      prev.time + prev.duration > pick.time + pick.duration * 0.5 &&
      (side === "top" ? pick.midi < prev.midi : pick.midi > prev.midi);
    if (!covered) line.push({ ...pick });
    i = j;
  }
  for (let k = 0; k + 1 < line.length; k++) {
    const next = line[k + 1]!;
    line[k]!.duration = Math.min(line[k]!.duration, next.time - line[k]!.time);
  }
  return line;
}
