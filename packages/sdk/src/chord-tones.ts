import { Chord, Note } from "tonal";
import { splitSlash } from "./chord-symbol";

/** What a fretted shape of a chord has to sound, as pitch classes 0–11. Pure. */
export interface ChordTones {
  root: number;
  /** The slash bass, or the root. */
  bass: number;
  /** Every chord note, the root first; a bass that isn't a chord note is left out. */
  tones: number[];
  /**
   * The notes that make the chord. Players leave out the perfect 5th of a chord of four or more notes,
   * the 9th under an 11th or 13th, and the 11th under a 13th: six strings and four fingers run out.
   */
  needed: number[];
  /** The same on four strings, where a chord of five or more notes may leave its root to the bass. */
  fourStrings: number[];
}

/** Null when the symbol isn't a chord. */
export function chordTones(symbol: string): ChordTones | null {
  const [main, slash] = splitSlash(symbol);
  const chord = Chord.get(main);
  if (chord.empty || !chord.tonic) return null;
  const root = Note.chroma(chord.tonic);
  const bass = slash ? Note.chroma(slash) : root;
  const chroma = chord.notes.map((note) => Note.chroma(note));
  const has = (pattern: RegExp) => chord.intervals.some((i) => pattern.test(i));
  const spare = (interval: string) =>
    (interval === "5P" && chord.notes.length >= 4) ||
    (interval === "9M" && has(/^1[13]/)) ||
    (interval === "11P" && has(/^13/));
  const needed = new Set(
    chroma.filter((_, i) => !spare(chord.intervals[i]!)).concat(bass),
  );
  const tones = [...new Set(chroma)];
  return {
    root,
    bass,
    tones,
    needed: [...needed],
    fourStrings: [...needed].filter(
      (pc) => pc !== root || (tones.length < 5 && needed.size <= 4),
    ),
  };
}

/** A chord type's name in chord-shapes.ts: "0,4,7", or "0,4,7/2" over a bass that isn't a chord note. */
export function shapeKey({ root, bass, tones }: ChordTones): string {
  const above = (pc: number) => (pc - root + 12) % 12;
  const type = tones
    .map(above)
    .sort((a, b) => a - b)
    .join(",");
  return tones.includes(bass) ? type : `${type}/${above(bass)}`;
}
