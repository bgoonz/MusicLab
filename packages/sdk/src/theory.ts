import * as Tonal from "tonal";
import { chordTimeline } from "./chord-timeline";
import { spellMidi } from "./spelling";
import { voiceChord } from "./sound";

const INTERVAL_NAMES = [
  "unison", "minor 2nd", "major 2nd", "minor 3rd", "major 3rd", "perfect 4th", "tritone",
  "perfect 5th", "minor 6th", "major 6th", "minor 7th", "major 7th", "octave",
];

/** tonal.js (Note, Chord, Scale, Interval, Key, Progression, …) plus a few shortcuts. */
export function createTheory() {
  return {
    ...Tonal,
    chordTimeline,

    /** Chord notes voiced upward from the root: chordNotes("Dm7", 3) → ["D3","F3","A3","C4"]. */
    chordNotes: voiceChord,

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
          result.push(spellMidi(pc, midi));
        }
      }
      const top = Tonal.Note.midi(`${scale.notes[0]}${octave + octaves}`);
      if (top !== null) {
        let midi = top;
        while (midi <= previous) midi += 12;
        result.push(spellMidi(scale.notes[0]!, midi));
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

    /**
     * Notes that start together, named as chords: from lab.takes.transcribe or lab.looper.transcribe
     * ({ midi, time, velocity }). Notes starting within `window` seconds of the first are one group;
     * quieter than `minVelocity` are left out (overtones a recording adds). → [{ time, midi, names }],
     * `names` from tonal's Chord.detect, best first, the lowest note as the bass ([] for a single note).
     */
    chordsIn(notes: readonly { midi: number; time: number; velocity?: number }[], options: { window?: number; minVelocity?: number } = {}) {
      const window = options.window ?? 0.12;
      const minVelocity = options.minVelocity ?? 0.25;
      const heard = notes.filter((n) => (n.velocity ?? 1) >= minVelocity).slice().sort((a, b) => a.time - b.time);
      const groups: { time: number; midi: number[]; names: string[] }[] = [];
      for (const note of heard) {
        const last = groups[groups.length - 1];
        if (last && note.time - last.time <= window) {
          if (!last.midi.includes(note.midi)) last.midi.push(note.midi);
        } else groups.push({ time: note.time, midi: [note.midi], names: [] });
      }
      for (const group of groups) {
        group.midi.sort((a, b) => a - b);
        const classes = [...new Set(group.midi.map((m) => Tonal.Note.pitchClass(Tonal.Note.fromMidiSharps(m))))];
        group.names = classes.length > 1 ? Tonal.Chord.detect(classes) : [];
      }
      return groups;
    },

    /** Note name of a MIDI number: noteName(61) → "C#4", noteName(61, { flats: true }) → "Db4". */
    noteName(midi: number, options: { flats?: boolean; octave?: boolean } = {}): string {
      // tonal's fromMidi spells black keys with flats; fromMidiSharps with sharps.
      const spelled = options.flats ? Tonal.Note.fromMidi(midi) : Tonal.Note.fromMidiSharps(midi);
      return options.octave === false ? Tonal.Note.pitchClass(spelled) : spelled;
    },
  };
}

export type Theory = ReturnType<typeof createTheory>;
