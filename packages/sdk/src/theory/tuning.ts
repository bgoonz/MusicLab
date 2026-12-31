import { Interval, Note } from "tonal";
import type { PitchReading } from "../input/analysis";
import { NAMING_SYSTEMS, noteLabel, type NamingSystem } from "./note-names";

/**
 * Tuner settings, as TonalEnergy, Peterson and Cleartune offer them: a reference pitch, a
 * temperament, written pitch for transposing instruments, and note names as letters or solfège.
 * Pure, so it's unit-tested; lab.score.pitch / lab.score.cents and <lab-tuner> use it.
 */

/** Cents from equal temperament for each degree above the key's tonic (index 0 = tonic). */
export const TEMPERAMENTS = {
  equal: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  /** 5-limit just intonation: pure thirds and fifths over the tonic. */
  just: [0, 11.7, 3.9, 15.6, -13.7, -2, -9.8, 2, 13.7, -15.6, 17.6, -11.7],
  /** Stacked pure fifths from the tonic (sharps above, flats below). */
  pythagorean: [0, 13.7, 3.9, -5.9, 7.8, -2, 11.7, 2, -7.8, 5.9, -3.9, 9.8],
} as const;

export type TemperamentName = keyof typeof TEMPERAMENTS;
/** Any naming system from note-names.ts; "letter", "solfege" and "movable-do" keep their original output. */
export type NoteNames = NamingSystem;

export interface TuningOptions {
  /** A4 in Hz, 400–499. Default 440. */
  reference?: number;
  /** A named temperament or 12 cent offsets from equal temperament, tonic first. Default "equal". */
  temperament?: TemperamentName | readonly number[];
  /** The key the temperament and movable do are built on, e.g. "D" or "Bb". Default "C". */
  key?: string;
  /**
   * For transposing instruments: semitones from sounding to written pitch, or the instrument's key:
   * "Bb" (trumpet, clarinet, soprano sax: +2), "Eb" (alto sax: +9), "F" (horn: +7). A tenor sax is 14 and
   * a baritone sax 21. Default 0.
   */
  transpose?: number | "Bb" | "Eb" | "F" | "C";
  /**
   * How names are shown: "letter" (C#4), "solfege" (fixed do: Do♯4), "movable-do" (Di, from the key), or
   * any other NamingSystem ("german", "solfege-ti", "ut", "movable-do-la", "chromatic-do", "degree",
   * "degree-name", "integer"), named by noteLabel in the written key. Default "letter".
   */
  names?: NoteNames;
  /**
   * How letter and fixed-do names spell the black keys, with real ♯ and ♭ signs: "key" (the way the
   * written key spells them, B♭ in F; with no `key`, the common names C♯ E♭ F♯ A♭ B♭), "sharp" or
   * "flat". Leave it out for the original plain-text sharps ("A#4"), which tools may compare against.
   */
  accidentals?: "key" | "sharp" | "flat";
}

export interface TunedReading extends PitchReading {
  /** The nearest note as the player reads it: written pitch, named as asked, e.g. "Re4" or "D4". */
  name: string;
  /** The written MIDI note (equal to `midi` unless `transpose` is set). */
  written: number;
}

const INSTRUMENT_KEYS = { C: 0, Bb: 2, Eb: 9, F: 7 } as const;
const NAME_IDS = new Set<string>(NAMING_SYSTEMS.map((s) => s.id));
const LETTERS = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
];
/** Letter index (C = 0) and alteration for each pitch class, by spelling. */
const SPELLINGS = {
  sharp: [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6],
  flat: [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6],
  // With no key to go by: the names musicians say most (C♯ E♭ F♯ A♭ B♭).
  common: [0, 0, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6],
} as const;
const NATURAL_PC = [0, 2, 4, 5, 7, 9, 11];
const LETTER_NAMES = ["C", "D", "E", "F", "G", "A", "B"];
const FIXED_DO_NAMES = ["Do", "Re", "Mi", "Fa", "Sol", "La", "Si"];

/** A pitch class as letter index and alteration (-1, 0, 1) under an `accidentals` choice. */
function spelled(
  pc: number,
  accidentals: "key" | "sharp" | "flat",
  key: string | undefined,
  transpose: number,
) {
  let table: readonly number[] =
    accidentals === "key" ? SPELLINGS.common : SPELLINGS[accidentals];
  if (accidentals === "key" && key !== undefined) {
    const written = Note.get(writtenKey(key, transpose));
    // Flat keys (F, B♭, E♭…) spell with flats; the rest with sharps.
    table =
      written.alt < 0 || written.name === "F"
        ? SPELLINGS.flat
        : SPELLINGS.sharp;
  }
  const letter = table[pc]!;
  return { letter, alt: pc - NATURAL_PC[letter]! };
}

const FIXED_DO = [
  "Do",
  "Do♯",
  "Re",
  "Re♯",
  "Mi",
  "Fa",
  "Fa♯",
  "Sol",
  "Sol♯",
  "La",
  "La♯",
  "Si",
];
/** Chromatic movable-do syllables (sharps rising), tonic first. */
const MOVABLE_DO = [
  "Do",
  "Di",
  "Re",
  "Ri",
  "Mi",
  "Fa",
  "Fi",
  "Sol",
  "Si",
  "La",
  "Li",
  "Ti",
];

function resolve(options: TuningOptions = {}) {
  const reference = options.reference ?? 440;
  if (!(reference >= 400 && reference <= 499))
    throw new RangeError("tuning: reference must be 400 to 499 Hz");
  const temperament =
    typeof options.temperament === "string" || options.temperament === undefined
      ? TEMPERAMENTS[options.temperament ?? "equal"]
      : options.temperament;
  if (
    !temperament ||
    temperament.length !== 12 ||
    temperament.some((c) => !Number.isFinite(c) || Math.abs(c) > 50)
  ) {
    throw new RangeError(
      `tuning: temperament must be one of ${Object.keys(TEMPERAMENTS).join(", ")} or 12 offsets of at most 50 cents`,
    );
  }
  const key = Note.chroma(options.key ?? "C");
  if (key === undefined || Number.isNaN(key))
    throw new RangeError(`tuning: unknown key "${options.key}"`);
  const transpose =
    typeof options.transpose === "string"
      ? INSTRUMENT_KEYS[options.transpose]
      : (options.transpose ?? 0);
  if (
    transpose === undefined ||
    !Number.isInteger(transpose) ||
    Math.abs(transpose) > 24
  )
    throw new RangeError(
      "tuning: transpose must be Bb, Eb, F, C or whole semitones (±24)",
    );
  const names = options.names ?? "letter";
  if (!NAME_IDS.has(names))
    throw new RangeError(
      `tuning: names must be one of ${[...NAME_IDS].join(", ")}`,
    );
  const accidentals = options.accidentals;
  if (
    accidentals !== undefined &&
    !["key", "sharp", "flat"].includes(accidentals)
  )
    throw new RangeError(
      'tuning: accidentals must be "key", "sharp" or "flat"',
    );
  return { reference, temperament, key, transpose, names, accidentals };
}

/** Semitones from sounding to written pitch under these settings (B♭ → 2). */
export function transposition(options?: TuningOptions) {
  return resolve(options).transpose;
}

/** Frequency of a (sounding) MIDI note under these settings. */
export function frequencyOf(midi: number, options?: TuningOptions) {
  const { reference, temperament, key } = resolve(options);
  const degree = (((midi - key) % 12) + 12) % 12;
  return (
    reference * 2 ** ((midi - 69) / 12) * 2 ** (temperament[degree]! / 1200)
  );
}

/** A note's name the way the player reads it (written pitch, named as asked). */
export function noteName(midi: number, options?: TuningOptions) {
  const { key, transpose, names, accidentals } = resolve(options);
  const written = midi + transpose;
  const pc = ((written % 12) + 12) % 12;
  const octave = Math.floor(written / 12) - 1;
  if (names === "movable-do")
    return MOVABLE_DO[(((pc - ((key + transpose) % 12)) % 12) + 12) % 12]!;
  if (accidentals && (names === "letter" || names === "solfege")) {
    const { letter, alt } = spelled(pc, accidentals, options?.key, transpose);
    const sign = alt > 0 ? "♯" : alt < 0 ? "♭" : "";
    return `${(names === "solfege" ? FIXED_DO_NAMES : LETTER_NAMES)[letter]}${sign}${octave}`;
  }
  if (names === "letter" || names === "solfege")
    return `${(names === "solfege" ? FIXED_DO : LETTERS)[pc]}${octave}`;
  // The other systems: noteLabel, in the key the player reads (the concert key moved to written pitch).
  return noteLabel(written, {
    names,
    key: writtenKey(options?.key ?? "C", transpose),
  });
}

/** The concert key moved to written pitch, spelled simply: concert Eb on a B♭ instrument → "F". */
function writtenKey(key: string, transpose: number) {
  // The tuning's key is a tonic (major); uppercase it so noteLabel doesn't read "c" as C minor.
  const moved = Note.transpose(
    key.charAt(0).toUpperCase() + key.slice(1),
    Interval.fromSemitones(transpose),
  );
  return Math.abs(Note.get(moved).alt) < 2 ? moved : Note.simplify(moved);
}

/** Cents between a frequency and a sounding MIDI note under these settings (positive = sharp). */
export function centsFromNote(
  hz: number,
  midi: number,
  options?: TuningOptions,
) {
  return 1200 * Math.log2(hz / frequencyOf(midi, options));
}

/** The nearest note to a frequency under these settings, with cents, written pitch and name. */
export function tune(
  hz: number,
  clarity = 1,
  options?: TuningOptions,
): TunedReading {
  const { reference, transpose } = resolve(options);
  const guess = Math.round(69 + 12 * Math.log2(hz / reference));
  // A temperament moves notes by up to 50 cents, so the nearest note may be a neighbour.
  let midi = guess;
  let cents = centsFromNote(hz, guess, options);
  for (const candidate of [guess - 1, guess + 1]) {
    const c = centsFromNote(hz, candidate, options);
    if (Math.abs(c) < Math.abs(cents)) [midi, cents] = [candidate, c];
  }
  return {
    hz,
    midi,
    note: `${LETTERS[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`,
    cents: Math.round(cents),
    clarity,
    name: noteName(midi, options),
    written: midi + transpose,
  };
}

/** Fractional MIDI pitch for a frequency against the reference only (for pitch traces): 69.12 = A4, 12 cents sharp. */
export function exactPitch(hz: number, options?: TuningOptions) {
  return 69 + 12 * Math.log2(hz / resolve(options).reference);
}

/**
 * The tool's own tuning, set with lab.tuning.set(): lab.mic readings, pitch traces, <lab-tuner> and
 * lab.tuning.frequency/name follow it. Unset (null), everything stays A4 = 440, equal temperament, letters.
 */
export function createToolTuning() {
  let current: Readonly<TuningOptions> | null = null;
  return {
    /** Use these settings across the tool (throws RangeError on bad ones), or null to go back to A440. */
    set(options: TuningOptions | null | undefined) {
      if (options === null || options === undefined) {
        current = null;
        return;
      }
      resolve(options);
      const temperament = Array.isArray(options.temperament)
        ? Object.freeze([...options.temperament])
        : options.temperament;
      current = Object.freeze({
        ...options,
        ...(temperament === undefined ? {} : { temperament }),
      });
    },
    /** The settings in use, or null for the default (A4 = 440, equal, letters). */
    get current() {
      return current;
    },
  };
}
