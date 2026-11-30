import * as Tonal from "tonal";
import { voiceChord } from "./sound";
import { chordToRoman, diatonicNumerals, romanToChord } from "./roman";
import { guitarLead, guitarShapes, voiceLead, voicing } from "./voicings";

const INTERVAL_NAMES = [
  "unison", "minor 2nd", "major 2nd", "minor 3rd", "major 3rd", "perfect 4th", "tritone",
  "perfect 5th", "minor 6th", "major 6th", "minor 7th", "major 7th", "octave",
];

/** tonal.js (Note, Chord, Scale, Interval, Key, Progression, …) plus a few shortcuts. */
export function createTheory() {
  return {
    ...Tonal,

    /** Chord notes voiced upward from the root: chordNotes("Dm7", 3) → ["D3","F3","A3","C4"]. */
    chordNotes: voiceChord,

    /** One voicing: voicing("Cmaj7", { style: "drop2", inversion: 1 }). See voicings.ts. */
    voicing,

    /** Voicings for a progression that move as little as possible: voiceLead(["Dm7","G7","Cmaj7"]). */
    voiceLead,

    /** Playable guitar shapes for a chord, lowest position first: guitarShapes("C")[0].frets → [null,3,2,0,1,0]. */
    guitarShapes,

    /** Guitar shapes for a progression that keep the hand close: guitarLead(["C","Am","F","G"]). */
    guitarLead,

    /** The chord for a Roman numeral in a key: romanToChord("V7/V", "C") → "D7"; "iiø7" in "A minor" → "Bm7b5". */
    romanToChord,

    /** The Roman numeral for a chord in a key: chordToRoman("Bm7b5", "C") → "viiø7". */
    chordToRoman,

    /** A key's diatonic chords as { numeral, chord }: diatonicNumerals("G", { sevenths: true }). */
    diatonicNumerals,

    /** Scale notes with octaves: scaleNotes("A minor pentatonic", 3) → ["A3","C4","D4","E4","G4","A4"]. */
    scaleNotes(name: string, octave = 4, octaves = 1): string[] {
      const scale = Tonal.Scale.get(name);
      if (scale.empty) throw new RangeError(`Unknown scale "${name}"`);
      const result: string[] = [];
      let previous = -Infinity;
      for (let o = 0; o < octaves; o++) {
        for (const pc of scale.notes) {
          let midi = Tonal.Note.midi(`${pc}${octave + o}`) ?? 60;
          while (midi <= previous) midi += 12;
          previous = midi;
          result.push(Tonal.Note.fromMidi(midi));
        }
      }
      const top = Tonal.Note.midi(`${scale.notes[0]}${octave + octaves}`);
      if (top !== null) {
        let midi = top;
        while (midi <= previous) midi += 12;
        result.push(Tonal.Note.fromMidi(midi));
      }
      return result;
    },

    /** Name of an interval in semitones: intervalName(7) → "perfect 5th". */
    intervalName(semitones: number): string {
      const octaves = Math.floor(Math.abs(semitones) / 12);
      const within = Math.abs(semitones) % 12;
      if (within === 0 && octaves > 0) return octaves === 1 ? "octave" : `${octaves} octaves`;
      const base = INTERVAL_NAMES[within] ?? `${within} semitones`;
      return octaves > 0 ? `${base} + ${octaves} octave${octaves > 1 ? "s" : ""}` : base;
    },

    /** Note name of a MIDI number: noteName(61) → "C#4", noteName(61, { flats: true }) → "Db4". */
    noteName(midi: number, options: { flats?: boolean; octave?: boolean } = {}): string {
      // Tonal's fromMidi spells black keys with flats; sharps are the documented default.
      const spelled = options.flats ? Tonal.Note.fromMidi(midi) : Tonal.Note.fromMidiSharps(midi);
      return options.octave === false ? Tonal.Note.pitchClass(spelled) : spelled;
    },
  };
}

export type Theory = ReturnType<typeof createTheory>;
