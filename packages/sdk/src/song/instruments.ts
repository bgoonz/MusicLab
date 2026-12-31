/**
 * The instruments a score can name a part for (20 December 2026: Song Studio writes each instrument the
 * musician names on a part of its own, as MuScriptor heard it). The ids are MuScriptor's group names, which
 * Song Studio's "Instruments in the song" lists. Each says how its part is written, the way published parts
 * are: a bass guitar and a guitar an octave above how they sound, a keyboard on two staves, a tune or a
 * bass line one note at a time; and how it is named in MusicXML (its General MIDI program and MusicXML
 * sound), so a notation program opens it as that instrument.
 */

export type InstrumentRole = "lead" | "chords" | "keys" | "bass";

export interface ScoreInstrument {
  /** As the part is named on the page. */
  name: string;
  /** The same in short, for every line of the page after the first. */
  short: string;
  /** "lead": a tune, one note at a time. "chords": one staff that may hold notes under others. "keys": two
   * staves, the hands. "bass": a bass line, one note at a time. */
  role: InstrumentRole;
  /** Written this many octaves above how it sounds. */
  octave?: number;
  /** General MIDI program, 1 to 128 as MusicXML counts. */
  program: number;
  /** MusicXML's instrument sound (its sounds.xml). */
  sound: string;
}

export const SCORE_INSTRUMENTS: Record<string, ScoreInstrument> = {
  voice: {
    name: "Voice",
    short: "Vo.",
    role: "lead",
    program: 53,
    sound: "voice.vocals",
  },
  flutes: {
    name: "Flute",
    short: "Fl.",
    role: "lead",
    program: 74,
    sound: "wind.flutes.flute",
  },
  clarinet: {
    name: "Clarinet",
    short: "Cl.",
    role: "lead",
    program: 72,
    sound: "wind.reed.clarinet",
  },
  soprano_and_alto_sax: {
    name: "Saxophone",
    short: "Sax.",
    role: "lead",
    program: 66,
    sound: "wind.reed.saxophone.alto",
  },
  tenor_sax: {
    name: "Tenor Sax",
    short: "T. Sax.",
    role: "lead",
    program: 67,
    sound: "wind.reed.saxophone.tenor",
  },
  trumpet: {
    name: "Trumpet",
    short: "Tpt.",
    role: "lead",
    program: 57,
    sound: "brass.trumpet",
  },
  trombone: {
    name: "Trombone",
    short: "Tbn.",
    role: "lead",
    program: 58,
    sound: "brass.trombone",
  },
  violin: {
    name: "Violin",
    short: "Vln.",
    role: "lead",
    program: 41,
    sound: "strings.violin",
  },
  cello: {
    name: "Cello",
    short: "Vc.",
    role: "lead",
    program: 43,
    sound: "strings.cello",
  },
  synth_lead: {
    name: "Synth Lead",
    short: "Synth",
    role: "lead",
    program: 82,
    sound: "synth.tone.sawtooth",
  },
  acoustic_guitar: {
    name: "Acoustic Guitar",
    short: "A. Gtr.",
    role: "chords",
    octave: 1,
    program: 26,
    sound: "pluck.guitar.acoustic",
  },
  clean_electric_guitar: {
    name: "Electric Guitar",
    short: "E. Gtr.",
    role: "chords",
    octave: 1,
    program: 28,
    sound: "pluck.guitar.electric",
  },
  distorted_electric_guitar: {
    name: "Distorted Guitar",
    short: "D. Gtr.",
    role: "chords",
    octave: 1,
    program: 31,
    sound: "pluck.guitar.electric",
  },
  chromatic_percussion: {
    name: "Vibraphone",
    short: "Vib.",
    role: "chords",
    program: 12,
    sound: "pitched-percussion.vibraphone",
  },
  string_ensemble: {
    name: "Strings",
    short: "Str.",
    role: "chords",
    program: 49,
    sound: "strings.group",
  },
  synth_pad: {
    name: "Synth Pad",
    short: "Pad",
    role: "chords",
    program: 90,
    sound: "synth.pad.warm",
  },
  acoustic_piano: {
    name: "Piano",
    short: "Pno.",
    role: "keys",
    program: 1,
    sound: "keyboard.piano",
  },
  electric_piano: {
    name: "Electric Piano",
    short: "E. Pno.",
    role: "keys",
    program: 5,
    sound: "keyboard.piano.electric",
  },
  organ: {
    name: "Organ",
    short: "Org.",
    role: "keys",
    program: 17,
    sound: "keyboard.organ",
  },
  electric_bass: {
    name: "Bass Guitar",
    short: "Bass",
    role: "bass",
    octave: 1,
    program: 34,
    sound: "pluck.bass.electric",
  },
  acoustic_bass: {
    name: "Double Bass",
    short: "D. B.",
    role: "bass",
    octave: 1,
    program: 33,
    sound: "strings.contrabass",
  },
  contrabass: {
    name: "Double Bass",
    short: "D. B.",
    role: "bass",
    octave: 1,
    program: 44,
    sound: "strings.contrabass",
  },
};

/** A band's score, top to bottom: the tune, guitars, keys, then the bass (the drums go last). */
const ORDER: InstrumentRole[] = ["lead", "chords", "keys", "bass"];

/** The instrument for an id, or one written by its notes' range when the id is not known. */
export function scoreInstrument(id: string): ScoreInstrument {
  return (
    SCORE_INSTRUMENTS[id] ?? {
      name: id.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()),
      short: "",
      role: "chords",
      program: 1,
      sound: "keyboard.piano",
    }
  );
}

/** Where an instrument's part goes among the others (lower first). */
export const instrumentOrder = (id: string) =>
  ORDER.indexOf(scoreInstrument(id).role);

/**
 * How instruments that share a staff are written on it: a staff names every one of them ("Strings, Flute and
 * Trumpet"), and holds chords, since their notes sound together, unless they are all of one kind.
 */
export function sharedInstrument(ids: readonly string[]): ScoreInstrument {
  const all = ids.map(scoreInstrument);
  const [first] = all as [ScoreInstrument];
  if (all.length < 2) return first;
  const { octave: _, ...rest } = first;
  const alike = all.every((one) => one.role === first.role);
  const octave = all.every((one) => one.octave === first.octave)
    ? first.octave
    : undefined;
  const names = [...new Set(all.map((one) => one.name))];
  return {
    ...rest,
    ...(octave ? { octave } : {}),
    role: alike && first.role !== "lead" ? first.role : "chords",
    name: listed(names),
    short: [...new Set(all.map((one) => one.short || one.name))].join(", "),
  };
}

/** "Strings", "Strings and Flute", "Strings, Flute and Trumpet". */
const listed = (names: readonly string[]) =>
  names.length < 2
    ? (names[0] ?? "")
    : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
