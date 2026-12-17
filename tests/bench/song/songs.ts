/**
 * Eight synthetic songs with known answers, for measuring Song Studio's analysis (tempo, beats, key,
 * chords, sections) and transcription (melody, bass). A spec is only the musical plan; `arrange.ts`
 * turns it into notes and ground truth, `render.ts` into audio. Nothing here is random.
 */

export type Mode = "major" | "minor";
export type SectionLabel = "intro" | "verse" | "chorus" | "outro";
export type KeysStyle = "whole" | "quarters" | "offbeat" | "strum" | "arpeggio";
export type BassStyle = "half" | "rootfifth" | "walk";
export type DrumPattern = "rock" | "pop" | "half" | "funk" | "light";

export const KEYS_INSTRUMENTS = [
  "piano",
  "electric-piano",
  "organ",
  "electric-guitar",
  "nylon-guitar",
] as const;
export const BASS_INSTRUMENTS = ["electric-bass", "acoustic-bass"] as const;
export const MELODY_INSTRUMENTS = [
  "flute",
  "violin",
  "alto-sax",
  "trumpet",
  "vibraphone",
] as const;

export interface SongSpec {
  id: string;
  /** Beats per minute (quarter note), meter is always 4/4. */
  tempo: number;
  /** Tonic pitch class (0 = C) and its spelling ("Eb"). */
  key: { tonic: number; name: string; mode: Mode };
  /** Whole-song detune in cents (negative = flat); applied to every pitched note when rendering. */
  tuningCents: number;
  /** Seconds of silence before beat 1. */
  lead: number;
  /** Ordered sections; every section's `bars` is a multiple of 4. */
  sections: { label: SectionLabel; bars: number }[];
  /**
   * One 4-bar progression per section label, repeated for the section's length. One entry per bar;
   * "G|D/F#" puts two chords in the bar (two beats each).
   */
  progressions: Record<SectionLabel, [string, string, string, string]>;
  keys: {
    instrument: (typeof KEYS_INSTRUMENTS)[number];
    style: KeysStyle;
    chorusStyle?: KeysStyle;
  };
  bass: {
    instrument: (typeof BASS_INSTRUMENTS)[number];
    style: BassStyle;
    chorusStyle?: BassStyle;
  };
  melody: { instrument: (typeof MELODY_INSTRUMENTS)[number] };
  /** null = no drums (a ballad). */
  drums: { pattern: DrumPattern; chorusPattern?: DrumPattern } | null;
}

const LEAD = 0.5;

export const SONGS: SongSpec[] = [
  {
    id: "pop-c-92",
    tempo: 92,
    key: { tonic: 0, name: "C", mode: "major" },
    tuningCents: 0,
    lead: LEAD,
    sections: [
      { label: "intro", bars: 4 },
      { label: "verse", bars: 8 },
      { label: "chorus", bars: 8 },
      { label: "verse", bars: 8 },
      { label: "outro", bars: 4 },
    ],
    progressions: {
      intro: ["C", "G", "Am", "F"],
      verse: ["C", "G", "Am", "F"],
      chorus: ["F", "C/E", "Dm7", "G7"],
      outro: ["F", "G", "C", "C"],
    },
    keys: { instrument: "piano", style: "quarters", chorusStyle: "whole" },
    bass: {
      instrument: "electric-bass",
      style: "half",
      chorusStyle: "rootfifth",
    },
    melody: { instrument: "flute" },
    drums: { pattern: "pop" },
  },
  {
    id: "ballad-eb-72",
    tempo: 72,
    key: { tonic: 3, name: "Eb", mode: "major" },
    tuningCents: -30,
    lead: LEAD,
    sections: [
      { label: "intro", bars: 4 },
      { label: "verse", bars: 8 },
      { label: "chorus", bars: 8 },
      { label: "outro", bars: 4 },
    ],
    progressions: {
      intro: ["Eb", "Cm", "Ab", "Bb"],
      verse: ["Eb", "Cm", "Ab", "Bb"],
      chorus: ["Ab", "Eb/G", "Fm7", "Bb"],
      outro: ["Ab", "Bb7", "Eb", "Eb"],
    },
    keys: {
      instrument: "electric-piano",
      style: "whole",
      chorusStyle: "arpeggio",
    },
    bass: { instrument: "acoustic-bass", style: "half" },
    melody: { instrument: "violin" },
    drums: null,
  },
  {
    id: "rock-em-120",
    tempo: 120,
    key: { tonic: 4, name: "E", mode: "minor" },
    tuningCents: 0,
    lead: LEAD,
    sections: [
      { label: "intro", bars: 4 },
      { label: "verse", bars: 8 },
      { label: "chorus", bars: 8 },
      { label: "verse", bars: 8 },
      { label: "chorus", bars: 8 },
      { label: "outro", bars: 4 },
    ],
    progressions: {
      intro: ["Em", "Em", "C", "D"],
      verse: ["Em", "C", "G", "D"],
      chorus: ["Am", "C", "D", "Em"],
      outro: ["C", "D", "Em", "Em"],
    },
    keys: { instrument: "electric-guitar", style: "strum" },
    bass: { instrument: "electric-bass", style: "rootfifth" },
    melody: { instrument: "alto-sax" },
    drums: { pattern: "rock" },
  },
  {
    id: "folk-g-104",
    tempo: 104,
    key: { tonic: 7, name: "G", mode: "major" },
    tuningCents: 20,
    lead: LEAD,
    sections: [
      { label: "intro", bars: 4 },
      { label: "verse", bars: 8 },
      { label: "chorus", bars: 8 },
      { label: "verse", bars: 8 },
      { label: "chorus", bars: 8 },
      { label: "outro", bars: 4 },
    ],
    progressions: {
      intro: ["G", "Em", "C", "D"],
      verse: ["G", "Em", "C", "D"],
      chorus: ["C", "G/B", "Am7", "D7"],
      outro: ["C", "D", "G", "G"],
    },
    keys: {
      instrument: "nylon-guitar",
      style: "arpeggio",
      chorusStyle: "strum",
    },
    bass: { instrument: "acoustic-bass", style: "walk" },
    melody: { instrument: "violin" },
    drums: { pattern: "light", chorusPattern: "pop" },
  },
  {
    id: "soul-fsm-88",
    tempo: 88,
    key: { tonic: 6, name: "F#", mode: "minor" },
    tuningCents: 0,
    lead: LEAD,
    sections: [
      { label: "intro", bars: 4 },
      { label: "verse", bars: 8 },
      { label: "chorus", bars: 8 },
      { label: "verse", bars: 8 },
      { label: "outro", bars: 4 },
    ],
    progressions: {
      intro: ["F#m", "D", "A", "E"],
      verse: ["F#m", "D", "A", "E"],
      chorus: ["D", "A/C#", "Bm", "C#7"],
      outro: ["D", "E", "F#m", "F#m"],
    },
    keys: { instrument: "organ", style: "whole", chorusStyle: "quarters" },
    bass: { instrument: "electric-bass", style: "walk", chorusStyle: "half" },
    melody: { instrument: "vibraphone" },
    drums: { pattern: "half", chorusPattern: "rock" },
  },
  {
    id: "jazzy-dm-132",
    tempo: 132,
    key: { tonic: 2, name: "D", mode: "minor" },
    tuningCents: 0,
    lead: LEAD,
    sections: [
      { label: "intro", bars: 4 },
      { label: "verse", bars: 8 },
      { label: "chorus", bars: 8 },
      { label: "verse", bars: 8 },
      { label: "chorus", bars: 8 },
      { label: "outro", bars: 4 },
    ],
    progressions: {
      intro: ["Dm7", "Gm7", "A7", "Dm7"],
      verse: ["Dm7", "Gm7", "A7", "Dm7"],
      chorus: ["Bbmaj7", "Gm7", "A7", "Dm"],
      outro: ["Bbmaj7", "A7", "Dm7", "Dm"],
    },
    keys: { instrument: "electric-piano", style: "offbeat" },
    bass: { instrument: "acoustic-bass", style: "walk" },
    melody: { instrument: "vibraphone" },
    drums: { pattern: "funk" },
  },
  {
    id: "drive-a-150",
    tempo: 150,
    key: { tonic: 9, name: "A", mode: "major" },
    tuningCents: 0,
    lead: LEAD,
    sections: [
      { label: "intro", bars: 4 },
      { label: "verse", bars: 8 },
      { label: "chorus", bars: 8 },
      { label: "verse", bars: 8 },
      { label: "chorus", bars: 8 },
      { label: "outro", bars: 4 },
    ],
    progressions: {
      intro: ["A", "E", "F#m", "D"],
      verse: ["A", "E", "F#m", "D"],
      chorus: ["D", "E", "A/C#", "F#m"],
      outro: ["D", "E", "A", "A"],
    },
    keys: {
      instrument: "electric-guitar",
      style: "strum",
      chorusStyle: "quarters",
    },
    bass: { instrument: "electric-bass", style: "rootfifth" },
    melody: { instrument: "trumpet" },
    drums: { pattern: "rock" },
  },
  {
    id: "slow-bbm-80",
    tempo: 80,
    key: { tonic: 10, name: "Bb", mode: "minor" },
    tuningCents: 0,
    lead: LEAD,
    sections: [
      { label: "intro", bars: 4 },
      { label: "verse", bars: 8 },
      { label: "chorus", bars: 8 },
      { label: "verse", bars: 4 },
      { label: "outro", bars: 4 },
    ],
    progressions: {
      intro: ["Bbm", "Gb", "Db", "Ab"],
      verse: ["Bbm", "Gb", "Db", "Ab"],
      chorus: ["Gb", "Ab", "Bbm7", "Bbm"],
      outro: ["Gb", "Cdim", "Db", "F7"],
    },
    keys: { instrument: "piano", style: "whole", chorusStyle: "quarters" },
    bass: { instrument: "acoustic-bass", style: "half", chorusStyle: "walk" },
    melody: { instrument: "flute" },
    drums: { pattern: "half" },
  },
];

/** A short song for tests: one verse of 4 bars at 120 BPM (8 s plus the lead). */
export function shortSpec(): SongSpec {
  return {
    ...SONGS[0]!,
    id: "short-test",
    tempo: 120,
    sections: [{ label: "verse", bars: 4 }],
  };
}
