/**
 * What the sound review plays: one short clip for every band style, every instrument, every drone
 * sound the drone's picker offers, every metronome click and the drum kit. Pure data; page.ts plays
 * it in a browser and render.ts turns the result into files.
 */
import type { Group } from "../../apps/web/src/admin/sound-review/sound-review";
import { STYLES } from "../../packages/sdk/src/music/patterns";
import {
  DRUM_KIT,
  SAMPLED_INSTRUMENTS,
  type SampledDrum,
  type SampledInstrumentId,
} from "../../packages/sdk/src/sound/sound-catalog";

export const CLICK_SOUNDS = [
  "beep",
  "wood",
  "woodblock",
  "claves",
  "rim",
] as const;
export type ClickSound = (typeof CLICK_SOUNDS)[number];
const SYNTHS = ["keys", "synth", "bass"] as const;
export type Synth = (typeof SYNTHS)[number];
export type InstrumentName = SampledInstrumentId | Synth;

/** The drone's picker (templates/intonation-drone.html): three plain tones, then instruments. */
export const DRONE_WAVES = ["sine", "triangle", "sawtooth"] as const;
export const DRONE_PICKER = [
  "organ",
  "strings",
  "cello",
  "viola",
  "contrabass",
  "choir",
  "flute",
  "clarinet",
  "french-horn",
] as const satisfies readonly SampledInstrumentId[];

export type Event =
  | { kind: "notes"; at: number; midi: number[]; dur: number; vel: number }
  | { kind: "drum"; at: number; drum: SampledDrum; vel: number }
  | { kind: "click"; at: number; sound: ClickSound; accent: boolean };

export type Job =
  | {
      /** lab.render.wav, as a tool calls it. */
      kind: "passage";
      seconds: number;
      instrument?: InstrumentName;
      load: (InstrumentName | "drums")[];
      events: Event[];
    }
  | {
      /** lab.band on lab.clock, rendered offline. */
      kind: "band";
      seconds: number;
      style: string;
      bpm: number;
      beats: number;
      instrument: InstrumentName;
      bassInstrument: InstrumentName;
      chords: string[];
    }
  | {
      /** lab.sound.drone, rendered offline. */
      kind: "drone";
      seconds: number;
      midi: number;
      volume: number;
      instrument?: SampledInstrumentId;
      waveform?: (typeof DRONE_WAVES)[number];
    };

export interface ClipSpec {
  id: string;
  group: Group;
  name: string;
  detail: string;
  job: Job;
  /** Seconds of fade at the end of the clip. */
  fadeOut: number;
  /** Held notes to measure for a thin tone, on their own; drones are measured on the clip itself. */
  probe?: { midi: number[]; job: Job };
  checkThin: boolean;
}

// ---------- instruments ----------

type Shape = "chords" | "bass" | "line";

/** Each instrument's kind of phrase and the note it starts from (MIDI), where players use it. */
const PHRASE: Record<InstrumentName, [Shape, number]> = {
  piano: ["chords", 60],
  "electric-piano": ["chords", 60],
  organ: ["chords", 60],
  vibraphone: ["chords", 60],
  marimba: ["chords", 60],
  "nylon-guitar": ["chords", 48],
  "steel-guitar": ["chords", 48],
  "electric-guitar": ["chords", 48],
  "acoustic-bass": ["bass", 36],
  "electric-bass": ["bass", 36],
  violin: ["line", 67],
  cello: ["line", 48],
  strings: ["chords", 60],
  choir: ["chords", 60],
  trumpet: ["line", 60],
  trombone: ["line", 48],
  "alto-sax": ["line", 60],
  clarinet: ["line", 60],
  flute: ["line", 72],
  piccolo: ["line", 84],
  oboe: ["line", 67],
  bassoon: ["line", 48],
  "soprano-sax": ["line", 67],
  "tenor-sax": ["line", 55],
  "baritone-sax": ["line", 36],
  "french-horn": ["line", 53],
  tuba: ["bass", 36],
  viola: ["line", 60],
  contrabass: ["bass", 36],
  banjo: ["chords", 55],
  keys: ["chords", 60],
  synth: ["chords", 60],
  bass: ["bass", 36],
};

const SYNTH_NAMES: Record<Synth, string> = {
  keys: "Keys (instant, synthesized)",
  synth: "Synth",
  bass: "Synth bass",
};

/** The phrase in beats at 90 bpm: [start beat, semitones above the root, length in beats]. */
const SHAPES: Record<Shape, [number, number[], number][]> = {
  chords: [
    [0, [0], 0.5],
    [0.5, [4], 0.5],
    [1, [7], 0.5],
    [1.5, [12], 0.5],
    [2, [0, 4, 7, 11], 1.8],
    [4, [9], 0.5],
    [4.5, [7], 0.5],
    [5, [4], 0.5],
    [5.5, [2], 0.5],
    [6, [0], 1],
    [7, [0, 7, 12, 16], 4],
  ],
  bass: [
    [0, [0], 1],
    [1, [4], 1],
    [2, [7], 1],
    [3, [9], 1],
    [4, [10], 1],
    [5, [9], 1],
    [6, [7], 1],
    [7, [4], 1],
    [8, [0], 4],
  ],
  line: [
    [0, [0], 0.5],
    [0.5, [2], 0.5],
    [1, [4], 0.5],
    [1.5, [5], 0.5],
    [2, [7], 0.5],
    [2.5, [9], 0.5],
    [3, [11], 0.5],
    [3.5, [12], 0.5],
    [4, [7], 0.5],
    [4.5, [4], 0.5],
    [5, [0], 1],
    [6, [7], 5],
  ],
};
const BEAT = 60 / 90;

function phrase(name: InstrumentName): { events: Event[]; seconds: number } {
  const [shape, root] = PHRASE[name];
  const events: Event[] = SHAPES[shape].map(([beat, steps, length]) => ({
    kind: "notes",
    at: beat * BEAT,
    midi: steps.map((s) => root + s),
    dur: length * BEAT,
    vel: steps.length > 1 ? 0.7 : 0.8,
  }));
  const end = Math.max(
    ...SHAPES[shape].map(([beat, , length]) => (beat + length) * BEAT),
  );
  return { events, seconds: end + 1.2 };
}

/** Held notes to measure: C3, E3, G3, A#3 where the instrument has them, else its lowest notes. */
export function probeNotes(low: number, high: number) {
  // Several notes, and the middle of them: one looped sample can be odd on its own.
  const inOctave3 = [48, 50, 52, 54, 56, 58].filter(
    (m) => m >= low && m <= high,
  );
  if (inOctave3.length) return { midi: inOctave3, octave3: true };
  return {
    midi: [low, low + 4, low + 7].filter((m) => m <= high),
    octave3: false,
  };
}

const HOLD = 3.5;
const probeJob = (instrument: InstrumentName, midi: number[]): Job => ({
  kind: "passage",
  seconds: midi.length * HOLD + 0.5,
  instrument,
  load: [instrument],
  events: midi.map((m, i) => ({
    kind: "notes",
    at: i * HOLD,
    midi: [m],
    dur: HOLD - 0.1,
    vel: 0.8,
  })),
});
/** Where note `i` of a probe job starts, so it can be measured on its own. */
export const probeStart = (i: number) => i * HOLD;

function instrumentClip(id: InstrumentName, name: string): ClipSpec {
  const { events, seconds } = phrase(id);
  const sampled = SAMPLED_INSTRUMENTS.find((i) => i.id === id);
  // Only held sounds can be thin in the way that matched Bryan's ear: a struck mallet is nearly pure
  // by nature and dies away. Synth sounds are made that way on purpose.
  const held = Boolean(sampled?.sustain);
  const probe = held ? probeNotes(sampled!.low, sampled!.high) : null;
  return {
    id: `instrument-${id}`,
    group: "instrument",
    name,
    detail: held
      ? "A short line, ending on a long note"
      : PHRASE[id][0] === "bass"
        ? "A walking line, ending on a long note"
        : "Single notes, a chord, a falling line and a wide chord",
    job: {
      kind: "passage",
      seconds,
      instrument: id,
      load: [id],
      events,
    },
    fadeOut: 0.05,
    ...(probe
      ? { probe: { midi: probe.midi, job: probeJob(id, probe.midi) } }
      : {}),
    checkThin: Boolean(probe?.octave3),
  };
}

// ---------- drones ----------

const DRONE_SECONDS = 10;
function droneClip(
  sound: (typeof DRONE_WAVES)[number] | (typeof DRONE_PICKER)[number],
  name: string,
): ClipSpec {
  const wave = (DRONE_WAVES as readonly string[]).includes(sound);
  return {
    id: `drone-${sound}`,
    group: "drone",
    name,
    detail: wave
      ? "The drone on C3, as Intonation Drone plays it (a plain tone, pure on purpose)"
      : "The drone on C3, as Intonation Drone plays it: the sample looped",
    job: {
      kind: "drone",
      seconds: DRONE_SECONDS,
      midi: 48,
      volume: 0.5,
      ...(wave
        ? { waveform: sound as (typeof DRONE_WAVES)[number] }
        : { instrument: sound as SampledInstrumentId }),
    },
    fadeOut: 0.5,
    // Measured on the clip itself; a plain wave is meant to be plain.
    checkThin: !wave,
  };
}

// ---------- band styles ----------

const BLUES = ["C7", "F7", "C7", "C7", "F7", "F7", "C7", "G7"];
const JAZZ = ["Dm7", "G7", "Cmaj7", "A7", "Dm7", "G7", "Cmaj7", "A7"];
const BOSSA = ["Dm7", "G7", "Cmaj7", "Cmaj7", "Dm7", "G7", "Em7", "A7"];
const POP = ["C", "G", "Am", "F", "C", "G", "Am", "F"];
const ROCK = ["A", "D", "E", "D", "A", "D", "E", "D"];
const FUNK = ["Cm7", "Cm7", "F7", "F7", "Cm7", "Cm7", "F7", "G7"];
const LATIN = ["Am7", "D7", "Am7", "D7", "Dm7", "G7", "Cmaj7", "E7"];
const REGGAE = ["Am", "G", "F", "G", "Am", "G", "F", "G"];
const GOSPEL = ["C", "C7/E", "F", "F#dim7", "C/G", "A7", "Dm7", "G7"];
const BALLAD = ["C", "Am", "F", "G", "C", "Em", "F", "G"];
/** The verse changes of "Slow Dancing in a Burning Room" (Bryan, round 1): the progression only. */
const SLOW_DANCING = ["C#m7", "Aadd9", "E", "E", "C#m7", "Aadd9", "E", "E"];
const HIP_HOP = [
  "Cm9",
  "Cm9",
  "Abmaj7",
  "Abmaj7",
  "Fm9",
  "Fm9",
  "G7#9",
  "G7#9",
];
const FUSION = [
  "Dm9",
  "Dm9",
  "Ebmaj7#11",
  "Ebmaj7#11",
  "Dm9",
  "Dm9",
  "Bbmaj7",
  "C7sus4",
];

/** Tempo, chords and the two instruments each style is heard with. */
const BAND: Record<string, [number, string[], InstrumentName, InstrumentName]> =
  {
    "medium swing": [140, JAZZ, "piano", "acoustic-bass"],
    "jazz waltz": [130, JAZZ, "piano", "acoustic-bass"],
    bossa: [130, BOSSA, "nylon-guitar", "acoustic-bass"],
    samba: [100, LATIN, "nylon-guitar", "electric-bass"],
    "cha-cha": [116, LATIN, "piano", "electric-bass"],
    "afro 6/8": [100, LATIN, "electric-piano", "acoustic-bass"],
    gospel: [70, GOSPEL, "piano", "electric-bass"],
    "slow blues": [60, BLUES, "electric-piano", "electric-bass"],
    shuffle: [110, BLUES, "electric-guitar", "electric-bass"],
    rock: [116, ROCK, "electric-guitar", "electric-bass"],
    pop: [104, POP, "piano", "electric-bass"],
    ballad: [66, SLOW_DANCING, "piano", "electric-bass"],
    funk: [96, FUNK, "electric-piano", "electric-bass"],
    "hip-hop": [88, HIP_HOP, "electric-piano", "electric-bass"],
    motown: [116, POP, "electric-guitar", "electric-bass"],
    disco: [118, FUNK, "electric-piano", "electric-bass"],
    reggae: [80, REGGAE, "electric-guitar", "electric-bass"],
    country: [112, POP, "steel-guitar", "electric-bass"],
    train: [110, POP, "steel-guitar", "electric-bass"],
    waltz: [120, BALLAD, "piano", "electric-bass"],
    fusion: [100, FUSION, "electric-piano", "electric-bass"],
    blues: [104, BLUES, "electric-guitar", "electric-bass"],
  };

const BARS = 8;
const TAIL = 1.5;
const title = (text: string) => text[0]!.toUpperCase() + text.slice(1);

function styleClip(style: string): ClipSpec {
  const settings = BAND[style];
  if (!settings)
    throw new Error(`Add "${style}" to BAND in scripts/sound-review/clips.ts.`);
  const [bpm, chords, instrument, bassInstrument] = settings;
  const beats = STYLES[style]!.beats;
  const nameOf = (id: InstrumentName) =>
    SAMPLED_INSTRUMENTS.find((i) => i.id === id)?.name ?? id;
  return {
    id: `style-${style.replace(/[^a-z0-9]+/g, "-")}`,
    group: "style",
    name: title(style),
    detail: `${nameOf(instrument)}, ${nameOf(bassInstrument).toLowerCase()} · ${bpm} bpm · ${chords.join(" ")}`,
    job: {
      kind: "band",
      seconds: (BARS * beats * 60) / bpm + TAIL,
      style,
      bpm,
      beats,
      instrument,
      bassInstrument,
      chords,
    },
    fadeOut: 1,
    checkThin: false,
  };
}

// ---------- clicks and drums ----------

function clickClip(sound: ClickSound, name: string): ClipSpec {
  const beat = 60 / 100;
  return {
    id: `click-${sound}`,
    group: "click",
    name,
    detail: "Two bars of four at 100 bpm, beat one accented",
    job: {
      kind: "passage",
      seconds: 8 * beat + 0.5,
      load: ["drums"],
      events: Array.from({ length: 8 }, (_, i) => ({
        kind: "click",
        at: i * beat,
        sound,
        accent: i % 4 === 0,
      })),
    },
    fadeOut: 0.05,
    checkThin: false,
  };
}

function kitClip(): ClipSpec {
  const drums = Object.keys(DRUM_KIT) as SampledDrum[];
  const step = 0.4;
  return {
    id: "instrument-drum-kit",
    group: "instrument",
    name: "Drum kit",
    detail: `Each drum once: ${drums.join(", ")}`,
    job: {
      kind: "passage",
      seconds: drums.length * step + 1.2,
      load: ["drums"],
      events: drums.map((drum, i) => ({
        kind: "drum",
        at: i * step,
        drum,
        vel: 0.9,
      })),
    },
    fadeOut: 0.1,
    checkThin: false,
  };
}

const WAVE_NAMES = {
  sine: "Pure tone (sine)",
  triangle: "Soft tone (triangle)",
  sawtooth: "Bright tone (sawtooth)",
} as const;

export function clipSpecs(): ClipSpec[] {
  const instrumentName = (id: InstrumentName) =>
    SAMPLED_INSTRUMENTS.find((i) => i.id === id)?.name ??
    SYNTH_NAMES[id as Synth];
  return [
    ...Object.keys(STYLES).map(styleClip),
    ...[...SAMPLED_INSTRUMENTS.map((i) => i.id), ...SYNTHS].map((id) =>
      instrumentClip(id, instrumentName(id)),
    ),
    ...DRONE_WAVES.map((wave) => droneClip(wave, WAVE_NAMES[wave])),
    ...DRONE_PICKER.map((id) => droneClip(id, instrumentName(id))),
    ...CLICK_SOUNDS.map((s) =>
      clickClip(s, s === "rim" ? "Rim click" : `${title(s)} click`),
    ),
    kitClip(),
  ];
}
