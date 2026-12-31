import { centsFromNote, type TuningOptions } from "./tuning";

/**
 * Tunings a chromatic tuner offers. `courses` are sounding MIDI notes, in string
 * order from the lowest (a re-entrant ukulele keeps G C E A, high G first).
 * An empty list means chromatic: any note. `transpose` is written pitch for winds
 * (a B♭ trumpet's written C sounds B♭). Names are what a player calls the string;
 * two D strings on one instrument get different names so the tuner can tell them apart.
 */

export interface TunerCourse {
  /** "E", "low D", "high g". */
  name: string;
  /** Sounding MIDI note. */
  midi: number;
}

export interface TunerInstrument {
  id: string;
  /** Short name for a menu, inside its group. */
  label: string;
  group: "Chromatic" | "Guitar" | "Bass" | "Ukulele" | "Strings" | "Winds";
  courses: readonly TunerCourse[];
  /**
   * Written pitch: a key, or semitones for the low saxes, written an octave above the others in their key.
   * Omitted for concert-pitch instruments.
   */
  transpose?: "Bb" | "Eb" | "F" | number;
}

const strings = (
  ...pairs: (readonly [string, number])[]
): readonly TunerCourse[] => pairs.map(([name, midi]) => ({ name, midi }));

export const TUNER_INSTRUMENTS: readonly TunerInstrument[] = [
  { id: "chromatic", label: "Any note", group: "Chromatic", courses: [] },
  {
    id: "guitar",
    label: "Standard",
    group: "Guitar",
    courses: strings(
      ["low E", 40],
      ["A", 45],
      ["D", 50],
      ["G", 55],
      ["B", 59],
      ["high E", 64],
    ),
  },
  {
    id: "guitar-flat",
    label: "Half step down",
    group: "Guitar",
    courses: strings(
      ["low E♭", 39],
      ["A♭", 44],
      ["D♭", 49],
      ["G♭", 54],
      ["B♭", 58],
      ["high E♭", 63],
    ),
  },
  {
    id: "guitar-down",
    label: "Whole step down",
    group: "Guitar",
    courses: strings(
      ["low D", 38],
      ["G", 43],
      ["C", 48],
      ["F", 53],
      ["A", 57],
      ["high D", 62],
    ),
  },
  {
    id: "guitar-drop-d",
    label: "Drop D",
    group: "Guitar",
    courses: strings(
      ["low D", 38],
      ["A", 45],
      ["D", 50],
      ["G", 55],
      ["B", 59],
      ["E", 64],
    ),
  },
  {
    id: "guitar-drop-c",
    label: "Drop C",
    group: "Guitar",
    courses: strings(
      ["low C", 36],
      ["G", 43],
      ["C", 48],
      ["F", 53],
      ["A", 57],
      ["D", 62],
    ),
  },
  {
    id: "guitar-dadgad",
    label: "DADGAD",
    group: "Guitar",
    courses: strings(
      ["low D", 38],
      ["A", 45],
      ["D", 50],
      ["G", 55],
      ["high A", 57],
      ["high D", 62],
    ),
  },
  {
    id: "guitar-open-g",
    label: "Open G",
    group: "Guitar",
    courses: strings(
      ["low D", 38],
      ["G", 43],
      ["D", 50],
      ["high G", 55],
      ["B", 59],
      ["high D", 62],
    ),
  },
  {
    id: "guitar-open-d",
    label: "Open D",
    group: "Guitar",
    courses: strings(
      ["low D", 38],
      ["A", 45],
      ["D", 50],
      ["F♯", 54],
      ["high A", 57],
      ["high D", 62],
    ),
  },
  {
    id: "bass",
    label: "4-string",
    group: "Bass",
    courses: strings(["E", 28], ["A", 33], ["D", 38], ["G", 43]),
  },
  {
    id: "bass-5",
    label: "5-string",
    group: "Bass",
    courses: strings(["B", 23], ["E", 28], ["A", 33], ["D", 38], ["G", 43]),
  },
  {
    id: "bass-drop-d",
    label: "Drop D",
    group: "Bass",
    courses: strings(["low D", 26], ["A", 33], ["D", 38], ["G", 43]),
  },
  {
    id: "ukulele",
    label: "Standard",
    group: "Ukulele",
    courses: strings(["G", 67], ["C", 60], ["E", 64], ["A", 69]),
  },
  {
    id: "ukulele-low-g",
    label: "Low G",
    group: "Ukulele",
    courses: strings(["G", 55], ["C", 60], ["E", 64], ["A", 69]),
  },
  {
    id: "ukulele-baritone",
    label: "Baritone",
    group: "Ukulele",
    courses: strings(["D", 50], ["G", 55], ["B", 59], ["E", 64]),
  },
  {
    id: "violin",
    label: "Violin",
    group: "Strings",
    courses: strings(["G", 55], ["D", 62], ["A", 69], ["E", 76]),
  },
  {
    id: "viola",
    label: "Viola",
    group: "Strings",
    courses: strings(["C", 48], ["G", 55], ["D", 62], ["A", 69]),
  },
  {
    id: "cello",
    label: "Cello",
    group: "Strings",
    courses: strings(["C", 36], ["G", 43], ["D", 50], ["A", 57]),
  },
  {
    id: "double-bass",
    label: "Double bass",
    group: "Strings",
    courses: strings(["E", 28], ["A", 33], ["D", 38], ["G", 43]),
  },
  {
    id: "mandolin",
    label: "Mandolin",
    group: "Strings",
    courses: strings(["G", 55], ["D", 62], ["A", 69], ["E", 76]),
  },
  {
    id: "banjo",
    label: "5-string open G",
    group: "Strings",
    courses: strings(
      ["high g", 67],
      ["D", 50],
      ["G", 55],
      ["B", 59],
      ["high D", 62],
    ),
  },
  {
    id: "bb-wind",
    label: "B♭ trumpet, clarinet, soprano sax",
    group: "Winds",
    courses: [],
    transpose: "Bb",
  },
  {
    id: "bb-tenor",
    label: "B♭ tenor sax",
    group: "Winds",
    courses: [],
    transpose: 14,
  },
  {
    id: "eb-wind",
    label: "E♭ alto sax",
    group: "Winds",
    courses: [],
    transpose: "Eb",
  },
  {
    id: "eb-baritone",
    label: "E♭ baritone sax",
    group: "Winds",
    courses: [],
    transpose: 21,
  },
  {
    id: "f-horn",
    label: "Horn in F",
    group: "Winds",
    courses: [],
    transpose: "F",
  },
];

const byId = new Map(
  TUNER_INSTRUMENTS.map((instrument) => [instrument.id, instrument]),
);

export function tunerInstrument(id: string): TunerInstrument | undefined {
  return byId.get(id);
}

function sameCourse(a: TunerCourse, b: TunerCourse) {
  return a.name === b.name && a.midi === b.midi;
}

/**
 * The open string closest to `hz`. `held` stays selected until another string is
 * at least 15 cents closer, so the choice does not flicker at the midpoint.
 * Null for a chromatic instrument.
 */
export function nearestCourse(
  hz: number,
  instrument: TunerInstrument,
  options?: TuningOptions,
  held?: TunerCourse | null,
): { course: TunerCourse; cents: number } | null {
  if (!instrument.courses.length || !(hz > 0)) return null;
  let best = instrument.courses[0]!;
  let bestAbs = Infinity;
  for (const course of instrument.courses) {
    const abs = Math.abs(centsFromNote(hz, course.midi, options));
    if (abs < bestAbs) {
      best = course;
      bestAbs = abs;
    }
  }
  if (held && instrument.courses.some((course) => sameCourse(course, held))) {
    const heldAbs = Math.abs(centsFromNote(hz, held.midi, options));
    if (heldAbs <= bestAbs + 15)
      best = instrument.courses.find((course) => sameCourse(course, held))!;
  }
  return { course: best, cents: centsFromNote(hz, best.midi, options) };
}
