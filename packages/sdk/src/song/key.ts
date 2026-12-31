import { keyName, type ChordKey } from "../chords/chord-names";

/** Krumhansl–Kessler profiles, for a key from written notes alone. */
const MAJOR = [
  6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88,
];
const MINOR = [
  6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17,
];
/** The key of written notes: how long each pitch class lasts, and the note the tune ends on. */
export function keyOfNotes(
  notes: readonly { midi: number; length: number }[],
  /** Only the keys with this many sharps (flats: negative) at the clef. */
  fifths?: number,
): ChordKey | null {
  if (notes.length < 4) return null;
  const total = new Array<number>(12).fill(0);
  for (const n of notes) total[n.midi % 12]! += Math.min(48, n.length);
  const last = notes.at(-1)!.midi % 12;
  const sum = total.reduce((a, b) => a + b, 0);
  const mean = sum / 12;
  const spread = Math.hypot(...total.map((v) => v - mean)) || 1;
  const list: { tonic: number; mode: "major" | "minor"; r: number }[] = [];
  for (let tonic = 0; tonic < 12; tonic++)
    for (const mode of ["major", "minor"] as const) {
      if (fifths !== undefined && signature(tonic, mode) !== wrap(fifths))
        continue;
      const profile = mode === "major" ? MAJOR : MINOR;
      const pm = profile.reduce((a, b) => a + b, 0) / 12;
      const ps = Math.hypot(...profile.map((v) => v - pm));
      let dot = 0;
      for (let i = 0; i < 12; i++)
        dot += (total[i]! - mean) * (profile[(i - tonic + 12) % 12]! - pm);
      list.push({
        tonic,
        mode,
        r: dot / (spread * ps) + (last === tonic ? 0.12 : 0),
      });
    }
  list.sort((a, b) => b.r - a.r);
  const best = list[0]!;
  return {
    tonic: best.tonic,
    mode: best.mode,
    name: `${keyName(best.tonic, best.mode)} ${best.mode}`,
    confidence: Math.max(0, Math.min(1, (best.r - list[1]!.r) * 5)),
  };
}

const wrap = (fifths: number) => ((fifths % 12) + 12) % 12;
const signature = (tonic: number, mode: "major" | "minor") =>
  wrap((mode === "major" ? tonic : tonic + 3) * 7);

/**
 * The key of a piece written note by note, by its signature: the one with the fewest accidentals on the page
 * (31 December 2026: 12 of 12 piano recordings, where the sound's own key was right in 7). Major or minor is then
 * read from how long each note lasts.
 */
export function keyByAccidentals(
  notes: readonly { midi: number; length: number }[],
): ChordKey | null {
  if (notes.length < 24) return null;
  const count = new Array<number>(12).fill(0);
  for (const n of notes) count[((n.midi % 12) + 12) % 12]!++;
  let best = { fifths: 0, out: Infinity };
  // Fewer sharps or flats first, so an equal count takes the plainer signature.
  for (const fifths of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6]) {
    let out = 0;
    // The seven notes of the signature are seven fifths in a row, from the one under its major tonic: these are the other five.
    for (let i = 6; i < 11; i++) out += count[(wrap(fifths + i) * 7) % 12]!;
    if (out < best.out) best = { fifths, out };
  }
  return keyOfNotes(notes, best.fifths);
}

/** How many of the notes need an accidental in this key. */
function accidentals(
  notes: readonly { midi: number }[],
  { tonic, mode }: ChordKey,
) {
  const fifths = signature(tonic, mode);
  // Fifths up from the note under the major tonic: the signature's own seven come first.
  return notes.filter(({ midi }) => wrap(wrap(midi) * 7 - fifths + 1) > 6)
    .length;
}

/**
 * The key of a band's page: the one heard, unless another signature clearly suits the notes better, with one note in
 * twenty fewer to mark. Not on less: a tune that never plays its fourth or its seventh fits two signatures equally well,
 * and the one with the fewest accidentals alone was then wrong more often than the key heard; and a
 * model's wrong notes can favour a neighbour by nearly that much (31 December 2026).
 */
export function keyForNotes(
  notes: readonly { midi: number; length: number }[],
  heard: ChordKey | null,
): ChordKey | null {
  const plainest = keyByAccidentals(notes);
  if (!heard || !plainest) return heard ?? plainest;
  const saved = accidentals(notes, heard) - accidentals(notes, plainest);
  return saved > notes.length / 20 ? plainest : heard;
}
