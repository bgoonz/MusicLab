import {
  AbcNotation,
  Array as TonalArray,
  Chord,
  ChordDictionary,
  ChordType,
  Collection,
  Core,
  DurationValue,
  Interval,
  Key,
  Midi,
  Mode,
  Note,
  Pattern,
  PcSet,
  Pcset,
  Progression,
  Range,
  RomanNumeral,
  Scale,
  ScaleDictionary,
  ScaleType,
  TimeSignature,
} from "tonal";
import {
  CHORD_TYPES,
  chordOf,
  chordSymbol,
  type ChordKey,
} from "../chords/chord-names";
import { NAMING_SYSTEMS, noteLabel, octaveName } from "./note-names";
import { spellMidi } from "./spelling";
import { voiceChord } from "../sound/sound";

const INTERVAL_NAMES = [
  "unison",
  "minor 2nd",
  "major 2nd",
  "minor 3rd",
  "major 3rd",
  "perfect 4th",
  "tritone",
  "perfect 5th",
  "minor 6th",
  "major 6th",
  "minor 7th",
  "major 7th",
  "octave",
];

/** lab.theory.scaleNotes. */
export function scaleNotes(name: string, octave = 4, octaves = 1): string[] {
  const scale = Scale.get(name);
  if (scale.empty) throw new RangeError(`Unknown scale "${name}"`);
  const result: string[] = [];
  let previous = -Infinity;
  for (let o = 0; o < octaves; o++) {
    for (const pc of scale.notes) {
      let midi = Note.midi(`${pc}${octave + o}`) ?? 60;
      while (midi <= previous) midi += 12;
      previous = midi;
      result.push(spellMidi(pc, midi));
    }
  }
  const top = Note.midi(`${scale.notes[0]}${octave + octaves}`);
  if (top !== null) {
    let midi = top;
    while (midi <= previous) midi += 12;
    result.push(spellMidi(scale.notes[0]!, midi));
  }
  return result;
}

/** tonal.js but for the parts few tools use, which optional.ts loads (optional-tonal.ts). */
const Tonal = {
  ...Core,
  AbcNotation,
  Array: TonalArray,
  Chord,
  ChordDictionary,
  ChordType,
  Collection,
  Core,
  DurationValue,
  Interval,
  Key,
  Midi,
  Mode,
  Note,
  Pattern,
  PcSet,
  Pcset,
  Progression,
  Range,
  RomanNumeral,
  Scale,
  ScaleDictionary,
  ScaleType,
  TimeSignature,
  Tonal: Core,
};

/** What lab.theory has beyond this file: the bigger parts, which a tool may never use (optional.ts). */
type Extras = typeof import("../optional/optional-tonal") &
  typeof import("../optional/optional-song-map") &
  typeof import("../optional/optional-numerals") &
  typeof import("../optional/optional-hint");

/** tonal.js (Note, Chord, Scale, Interval, Key, Progression, …) plus a few shortcuts. */
export function createTheory({
  chordTimeline,
  chordChart,
  chordKey,
  romanNumeral,
  songMap,
  numeral,
  analyze,
  numerals,
  toneRow,
  hint,
  ...rareTonal
}: Extras) {
  return {
    ...Tonal,
    ...rareTonal,
    chordTimeline,
    /**
     * A chord chart from lab.media.analyze: `{ key, tempo, beatsPerBar, bars: [{ time, chords: [{ text,
     * alternative }] }], text }`, a chord a bar or two (on the half bar), four bars a line in `text`.
     */
    chordChart,
    /** The likely key of lab.media.analyze's result: `{ tonic, mode, name: "G major", confidence }`, or null. */
    chordKey,
    /**
     * A chord symbol from its parts, as every chord namer here writes it: chordSymbol(7, "m6") → "Gm6";
     * chordSymbol(6, "dim7", { key }) → "F#dim7" in G minor; chordSymbol(2, "", { bass: 6 }) → "D/F#".
     * `root` and `bass` are pitch classes (0 = C), `quality` a suffix from `chordTypes`, `key` a chordKey
     * (or a chart's `key`) to spell in, `transpose` semitones to move it first.
     */
    chordSymbol,
    /** Every chord type the chord namers know: [{ suffix: "m7", tones: [0, 3, 7, 10] }, …]. */
    chordTypes: CHORD_TYPES,
    /**
     * A song's map from lab.media.analyze: sections (Intro, Verse, Chorus…) with their chord loops and
     * numerals, the form, and the progression heard most: `{ key, tempo, bars, sections, form, progression, text }`.
     */
    songMap,
    /** A chord symbol as a Roman numeral in a chordKey: romanNumeral("Am", key of C) → "vi". */
    romanNumeral,

    /** A note in any naming system: noteLabel("Bb3", { names: "german" }) → "B3", noteLabel(61, { names: "chromatic-do", key: "A" }) → "Mi". */
    noteLabel,
    /** "subcontra" … "five-line" for octaves 0–8: octaveName("C4") → "one-line". */
    octaveName,
    /** The naming systems noteLabel takes: [{ id, label, example }], for a settings menu. */
    namingSystems: NAMING_SYSTEMS,

    /** A Roman numeral spelled in a key: numeral("V65/V", "C").notes → ["F#","A","C","D"]. */
    numeral,
    /** The numeral for some notes in a key, or null: analyze(["F3","Ab3","Db4"], "C").numeral → "N6". */
    analyze,
    /** Every numeral analyze can return in a key, for quizzes: numerals("c", { sevenths: false }). */
    numerals,

    /**
     * One-line hints after a wrong quiz answer, saying what separates the pick from the right answer:
     * hint.interval("M3", "m3") → "A half step wider: major 3rd, not minor 3rd." See REFERENCE.md.
     */
    hint,

    /** A twelve-tone row's matrix, labels and every P, R, I and RI form. */
    toneRow,

    /** Chord notes voiced upward from the root: chordNotes("Dm7", 3) → ["D3","F3","A3","C4"]. */
    chordNotes: voiceChord,

    /** Scale notes with octaves: scaleNotes("A minor pentatonic", 3) → ["A3","C4","D4","E4","G4","A4"]. */
    scaleNotes,

    /** Name of an interval in semitones: intervalName(7) → "perfect 5th". */
    intervalName(semitones: number): string {
      const octaves = Math.floor(Math.abs(semitones) / 12);
      const within = Math.abs(semitones) % 12;
      if (within === 0 && octaves > 0)
        return octaves === 1 ? "octave" : `${octaves} octaves`;
      const base = INTERVAL_NAMES[within] ?? `${within} semitones`;
      return octaves > 0
        ? `${base} + ${octaves} octave${octaves > 1 ? "s" : ""}`
        : base;
    },

    /**
     * Notes that start together, named as chords: from lab.takes.transcribe or lab.looper.transcribe
     * ({ midi, time, velocity }). Notes starting within `window` seconds of the first are one group;
     * quieter than `minVelocity` are left out (overtones a recording adds). → [{ time, midi, symbol,
     * names }]. `symbol` is the chord as the rest of the SDK writes it ("C", "Am7", "C/E", "Gm6"), spelled
     * in `key` when one is given, or null when the notes are no chord it names (a single note, an
     * interval). `names` are tonal's Chord.detect guesses, best first, in tonal's own spelling ("CM",
     * "CM/E"): kept for tools that compare them.
     */
    chordsIn(
      notes: readonly { midi: number; time: number; velocity?: number }[],
      options: {
        window?: number;
        minVelocity?: number;
        key?: ChordKey | null;
      } = {},
    ) {
      const window = options.window ?? 0.12;
      const minVelocity = options.minVelocity ?? 0.25;
      const heard = notes
        .filter((n) => (n.velocity ?? 1) >= minVelocity)
        .slice()
        .sort((a, b) => a.time - b.time);
      const groups: {
        time: number;
        midi: number[];
        symbol: string | null;
        names: string[];
      }[] = [];
      for (const note of heard) {
        const last = groups[groups.length - 1];
        if (last && note.time - last.time <= window) {
          if (!last.midi.includes(note.midi)) last.midi.push(note.midi);
        } else
          groups.push({
            time: note.time,
            midi: [note.midi],
            symbol: null,
            names: [],
          });
      }
      for (const group of groups) {
        group.midi.sort((a, b) => a - b);
        const classes = [
          ...new Set(
            group.midi.map((m) =>
              Tonal.Note.pitchClass(Tonal.Note.fromMidiSharps(m)),
            ),
          ),
        ];
        group.names = classes.length > 1 ? Tonal.Chord.detect(classes) : [];
        const chord = chordOf(group.midi, group.midi[0]);
        group.symbol = chord
          ? chordSymbol(chord.root, chord.quality, {
              key: options.key ?? null,
              bass: chord.bass,
            })
          : null;
      }
      return groups;
    },

    /** Note name of a MIDI number: noteName(61) → "C#4", noteName(61, { flats: true }) → "Db4". */
    noteName(
      midi: number,
      options: { flats?: boolean; octave?: boolean } = {},
    ): string {
      // tonal's fromMidi spells black keys with flats; fromMidiSharps with sharps.
      const spelled = options.flats
        ? Tonal.Note.fromMidi(midi)
        : Tonal.Note.fromMidiSharps(midi);
      return options.octave === false
        ? Tonal.Note.pitchClass(spelled)
        : spelled;
    },
  };
}

export type Theory = ReturnType<typeof createTheory>;
