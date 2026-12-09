import { Note } from "tonal";

/**
 * A MIDI note named with the given pitch class, so notes follow the key's spelling (C# in A major, not
 * Db). The octave is the pitch's: B#3 is MIDI 60. Falls back to tonal's flat spelling if `pc` doesn't fit.
 */
export function spellMidi(pc: string, midi: number): string {
  const base = Math.floor(midi / 12) - 1;
  for (const octave of [base, base - 1, base + 1])
    if (Note.midi(`${pc}${octave}`) === midi) return `${pc}${octave}`;
  return Note.fromMidi(midi);
}
