/** Note and chord names for the acceptance probes (probes.ts), apart so unit tests can import them. */

const LETTER: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

/** "Eb4" → 63, "F#" → pitch class only (octave 4). Null for anything else. */
export function midiOf(name: string): number | null {
  const m = /^([A-Ga-g])([#♯]{1,2}|[b♭]{1,2})?(-?\d)?$/.exec(name.trim());
  if (!m) return null;
  const accidental = m[2] ?? "";
  const shift = [...accidental].reduce(
    (sum, ch) => sum + (ch === "#" || ch === "♯" ? 1 : -1),
    0,
  );
  const octave = m[3] === undefined ? 4 : Number(m[3]);
  return (octave + 1) * 12 + LETTER[m[1]!.toUpperCase()]! + shift;
}

export const pc = (midi: number) => ((midi % 12) + 12) % 12;

/** Semitones above the root for the chord qualities `lab.sound.chord` takes (matched whole). */
const QUALITIES: [string, number[]][] = [
  ["m7b5", [0, 3, 6, 10]],
  ["maj7", [0, 4, 7, 11]],
  ["dim7", [0, 3, 6, 9]],
  ["sus2", [0, 2, 7]],
  ["sus4", [0, 5, 7]],
  ["min", [0, 3, 7]],
  ["dim", [0, 3, 6]],
  ["aug", [0, 4, 8]],
  ["M7", [0, 4, 7, 11]],
  ["m7", [0, 3, 7, 10]],
  ["ø", [0, 3, 6, 10]],
  ["°", [0, 3, 6]],
  ["+", [0, 4, 8]],
  ["m", [0, 3, 7]],
  ["7", [0, 4, 7, 10]],
  ["6", [0, 4, 7, 9]],
  ["9", [0, 4, 7, 10, 14]],
  ["", [0, 4, 7]],
];

/**
 * A chord symbol's notes as MIDI numbers around octave 4 ("Bb" → Bb D F, "F#m7" → F# A C# E, "G7/B"
 * adds B). Only pitch classes matter to the key check. Null for anything that isn't a chord symbol.
 */
export function chordPitches(symbol: string): number[] | null {
  const m = /^([A-Ga-g])([#♯b♭]?)(.*?)(?:\/([A-Ga-g][#♯b♭]?))?$/.exec(
    symbol.trim(),
  );
  if (!m) return null;
  const root = midiOf(`${m[1]}${m[2]}4`);
  const quality = QUALITIES.find(([q]) => q === m[3]);
  if (root === null || !quality) return null;
  const notes = quality[1].map((i) => root + i);
  const bass = m[4] ? midiOf(m[4]) : null;
  return bass === null ? notes : [bass, ...notes];
}
