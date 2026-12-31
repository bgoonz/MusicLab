/**
 * Sampled instruments rendered from MuseScore's "MS Basic" SoundFont (MIT) by
 * scripts/sounds/samples/render-sounds.ts. The script and the SDK share this list, so the two never disagree.
 */

export interface SampledInstrument {
  id: string;
  name: string;
  /** General MIDI program number (0-based). */
  program: number;
  /** Lowest and highest MIDI notes to render; samples are every `step` semitones in between. */
  low: number;
  high: number;
  /** Sustaining instruments (bowed, blown, organ) are rendered longer so held notes don't cut off. */
  sustain: boolean;
  /** Default release time in seconds when a note is let go. */
  release: number;
  /**
   * Level trim in dB for samples recorded hotter or softer than the rest (default 0), so instruments
   * sit level with each other without changing how they sound.
   */
  gain?: number;
}

export const SAMPLE_STEP = 3;

export const SAMPLED_INSTRUMENTS = [
  {
    id: "piano",
    name: "Grand piano",
    program: 0,
    low: 21,
    high: 108,
    sustain: false,
    release: 1,
  },
  {
    id: "electric-piano",
    name: "Electric piano",
    program: 4,
    low: 28,
    high: 91,
    sustain: false,
    release: 0.8,
    // About 5 LU louder than the other instruments (sound review round 1), and so every style on it.
    gain: -4,
  },
  {
    id: "organ",
    name: "Organ",
    program: 18,
    low: 36,
    high: 96,
    sustain: true,
    release: 0.15,
  },
  {
    id: "vibraphone",
    name: "Vibraphone",
    program: 11,
    low: 53,
    high: 89,
    sustain: false,
    release: 1.2,
  },
  {
    id: "marimba",
    name: "Marimba",
    program: 12,
    low: 45,
    high: 96,
    sustain: false,
    release: 0.4,
  },
  {
    id: "nylon-guitar",
    name: "Nylon-string guitar",
    program: 24,
    low: 40,
    high: 84,
    sustain: false,
    release: 0.6,
  },
  {
    id: "steel-guitar",
    name: "Steel-string guitar",
    program: 25,
    low: 40,
    high: 84,
    sustain: false,
    release: 0.6,
  },
  {
    id: "electric-guitar",
    name: "Clean electric guitar",
    program: 27,
    low: 40,
    high: 86,
    sustain: false,
    release: 1.1,
  },
  {
    id: "acoustic-bass",
    name: "Upright bass",
    program: 32,
    low: 28,
    high: 67,
    sustain: false,
    release: 0.4,
  },
  {
    id: "electric-bass",
    name: "Electric bass",
    program: 33,
    low: 28,
    high: 67,
    sustain: false,
    release: 0.3,
  },
  {
    id: "violin",
    name: "Violin",
    program: 40,
    low: 55,
    high: 100,
    sustain: true,
    release: 0.4,
  },
  {
    id: "cello",
    name: "Cello",
    program: 42,
    low: 36,
    high: 76,
    sustain: true,
    release: 0.4,
  },
  {
    id: "strings",
    name: "String ensemble",
    program: 48,
    low: 36,
    high: 96,
    sustain: true,
    release: 0.6,
  },
  {
    id: "choir",
    name: "Choir",
    program: 52,
    low: 48,
    high: 84,
    sustain: true,
    release: 0.6,
  },
  {
    id: "trumpet",
    name: "Trumpet",
    program: 56,
    low: 54,
    high: 86,
    sustain: true,
    release: 0.2,
  },
  {
    id: "trombone",
    name: "Trombone",
    program: 57,
    low: 40,
    high: 77,
    sustain: true,
    release: 0.2,
  },
  {
    id: "alto-sax",
    name: "Alto sax",
    program: 65,
    low: 49,
    high: 81,
    sustain: true,
    release: 0.2,
  },
  {
    id: "clarinet",
    name: "Clarinet",
    program: 71,
    low: 50,
    high: 94,
    sustain: true,
    release: 0.2,
  },
  {
    id: "flute",
    name: "Flute",
    program: 73,
    low: 60,
    high: 96,
    sustain: true,
    release: 0.2,
  },
  {
    id: "piccolo",
    name: "Piccolo",
    program: 72,
    low: 74,
    high: 108,
    sustain: true,
    release: 0.2,
  },
  {
    id: "oboe",
    name: "Oboe",
    program: 68,
    low: 58,
    high: 91,
    sustain: true,
    release: 0.2,
  },
  {
    id: "bassoon",
    name: "Bassoon",
    program: 70,
    low: 34,
    high: 75,
    sustain: true,
    release: 0.2,
  },
  {
    id: "soprano-sax",
    name: "Soprano sax",
    program: 64,
    low: 56,
    high: 88,
    sustain: true,
    release: 0.2,
  },
  {
    id: "tenor-sax",
    name: "Tenor sax",
    program: 66,
    low: 44,
    high: 76,
    sustain: true,
    release: 0.2,
  },
  {
    id: "baritone-sax",
    name: "Baritone sax",
    program: 67,
    low: 36,
    high: 69,
    sustain: true,
    release: 0.2,
  },
  {
    id: "french-horn",
    name: "French horn",
    program: 60,
    low: 34,
    high: 77,
    sustain: true,
    release: 0.3,
  },
  {
    id: "tuba",
    name: "Tuba",
    program: 58,
    low: 26,
    high: 65,
    sustain: true,
    release: 0.3,
  },
  {
    id: "viola",
    name: "Viola",
    program: 41,
    low: 48,
    high: 88,
    sustain: true,
    release: 0.4,
  },
  {
    id: "contrabass",
    name: "Double bass (bowed)",
    program: 43,
    low: 28,
    high: 67,
    sustain: true,
    release: 0.4,
  },
  {
    id: "banjo",
    name: "Banjo",
    program: 105,
    low: 48,
    high: 84,
    sustain: false,
    release: 0.4,
  },
] as const satisfies readonly SampledInstrument[];

export type SampledInstrumentId = (typeof SAMPLED_INSTRUMENTS)[number]["id"];

/** General MIDI percussion (channel 10) notes rendered as one-shots. */
export const DRUM_KIT = {
  kick: 36,
  rim: 37,
  snare: 38,
  clap: 39,
  hat: 42,
  "pedal-hat": 44,
  openhat: 46,
  "tom-low": 45,
  "tom-mid": 47,
  "tom-high": 50,
  crash: 49,
  ride: 51,
  "ride-bell": 53,
  tambourine: 54,
  cowbell: 56,
  shaker: 70,
  claves: 75,
  "woodblock-high": 76,
  "woodblock-low": 77,
} as const;

export type SampledDrum = keyof typeof DRUM_KIT;

/** Rendered note numbers for an instrument: every SAMPLE_STEP semitones, always including the top note. */
export function sampleNotes(
  instrument: Pick<SampledInstrument, "low" | "high">,
) {
  const notes: number[] = [];
  for (let note = instrument.low; note < instrument.high; note += SAMPLE_STEP)
    notes.push(note);
  notes.push(instrument.high);
  return notes;
}

/** Where the rendered library is served from, relative to the sandbox origin. */
export const SOUND_LIBRARY_PATH = "/sounds/ms-basic/";
