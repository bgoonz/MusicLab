/**
 * Reusable musical patterns: drum grooves, comping rhythms and bass lines as hits on a step grid
 * within one bar. `lab.patterns.play(pattern, …)` runs one on the clock, so tempo, swing,
 * practice speed and the mixer apply exactly as they do to hand-written callbacks, and the same
 * pattern can serve a backing track, a call-and-response phrase or a drill. The grid and library
 * have no audio, so they are unit-tested on their own.
 */
import * as Tonal from "tonal";
import type { BeatInfo, Clock } from "./clock";
import type { Drum, Instrument, Sound } from "./sound";

export type PatternKind = "drums" | "comping" | "bass";
export type PatternStep = "4n" | "8n" | "8t" | "16n";

export interface PatternHit {
  /** Step within the bar, from 0. */
  step: number;
  /** A drum name for drums; "chord" for comping; "root", "third", "fifth" or "octave" for bass. */
  sound: string;
  /** 0–1. */
  velocity: number;
  /** How many steps it lasts (comping and bass; default 1). */
  length: number;
}

export interface Pattern {
  kind: PatternKind;
  name: string;
  /** The grid step: "8n" is eighth notes (8 steps in a bar of 4/4), "16n" sixteenths. */
  every: PatternStep;
  /** Steps in one bar. */
  steps: number;
  hits: PatternHit[];
}

export interface GridOptions {
  kind?: PatternKind;
  name?: string;
  every?: PatternStep;
  /** Loudness for a whole row (0–1, default 1): { hat: 0.3 }. */
  velocity?: Record<string, number>;
}

/** Grid letters: X accent, x normal, o ghost; "-" holds the previous hit one more step; "." or "_" is a rest. */
const LETTERS: Record<string, number> = { X: 1, x: 0.6, o: 0.3 };
const BASS_SOUNDS = new Set(["root", "third", "fifth", "octave"]);
const STEPS_PER_BEAT: Record<PatternStep, number> = { "4n": 1, "8n": 2, "8t": 3, "16n": 4 };
const MAX_STEPS = 64;

/** Quarter-note beats per step. */
export const stepBeats = (every: PatternStep) => 1 / STEPS_PER_BEAT[every];

/**
 * A pattern from rows of a step grid, one row per sound:
 * grid({ kick: "X...x...", snare: "..X...X.", hat: "xxxxxxxx" }). Spaces and "|" are ignored.
 */
export function grid(rows: Record<string, string>, options: GridOptions = {}): Pattern {
  const kind = options.kind ?? "drums";
  const every = options.every ?? "8n";
  if (!(every in STEPS_PER_BEAT)) throw new RangeError(`patterns.grid: every must be one of ${Object.keys(STEPS_PER_BEAT).join(", ")}`);
  const entries = Object.entries(rows);
  if (!entries.length) throw new RangeError("patterns.grid: give at least one row");
  const hits: PatternHit[] = [];
  let steps = -1;
  for (const [sound, row] of entries) {
    if (kind === "comping" && sound !== "chord") throw new RangeError(`patterns.grid: a comping row is named "chord", not "${sound}"`);
    if (kind === "bass" && !BASS_SOUNDS.has(sound)) throw new RangeError(`patterns.grid: a bass row is root, third, fifth or octave, not "${sound}"`);
    const cells = [...String(row).replace(/[\s|]/g, "")];
    if (steps === -1) steps = cells.length;
    if (cells.length !== steps) throw new RangeError(`patterns.grid: row "${sound}" has ${cells.length} steps; the first row has ${steps}`);
    const scale = Math.min(1, Math.max(0, options.velocity?.[sound] ?? 1));
    let last: PatternHit | null = null;
    cells.forEach((cell, step) => {
      if (cell in LETTERS) {
        last = { step, sound, velocity: Number((LETTERS[cell]! * scale).toFixed(4)), length: 1 };
        hits.push(last);
      } else if (cell === "-") {
        if (last) last.length += 1;
      } else if (cell === "." || cell === "_") {
        last = null;
      } else {
        throw new RangeError(`patterns.grid: "${cell}" in row "${sound}"; use X, x, o, -, or .`);
      }
    });
  }
  if (steps < 1 || steps > MAX_STEPS) throw new RangeError(`patterns.grid: a bar has 1–${MAX_STEPS} steps`);
  return freeze({ kind, name: options.name ?? "custom", every, steps, hits: sortHits(hits) });
}

const sortHits = (hits: PatternHit[]) => [...hits].sort((a, b) => a.step - b.step);

function freeze(pattern: Pattern): Pattern {
  return Object.freeze({ ...pattern, hits: Object.freeze(pattern.hits.map((hit) => Object.freeze({ ...hit }))) as PatternHit[] });
}

/** The hits on one step of a bar (a step past the pattern's length has none). */
export function hitsAt(pattern: Pattern, step: number): PatternHit[] {
  return pattern.hits.filter((hit) => hit.step === step);
}

/** Every hit with its position in quarter-note beats from the start of the bar. */
export function beatsOf(pattern: Pattern): (PatternHit & { beat: number; beats: number })[] {
  const per = stepBeats(pattern.every);
  return pattern.hits.map((hit) => ({ ...hit, beat: hit.step * per, beats: hit.length * per }));
}

/** Only some of the sounds: only(groove, "kick", "snare"). */
export function only(pattern: Pattern, ...sounds: string[]): Pattern {
  return freeze({ ...pattern, hits: pattern.hits.filter((hit) => sounds.includes(hit.sound)) });
}

/** Every hit louder or softer (0–2), capped at 1. */
export function scaled(pattern: Pattern, factor: number): Pattern {
  const f = Math.max(0, Math.min(2, factor));
  return freeze({ ...pattern, hits: pattern.hits.map((hit) => ({ ...hit, velocity: Number(Math.min(1, hit.velocity * f).toFixed(4)) })) });
}

// ---------- The library ----------

/** Write a pattern as steps, each a list of [sound, velocity] or [sound, velocity, length]. */
function fromSteps(kind: PatternKind, name: string, every: PatternStep, steps: [string, number, number?][][]): Pattern {
  const hits = steps.flatMap((step, index) => step.map(([sound, velocity, length]) => ({ step: index, sound, velocity, length: length ?? 1 })));
  return freeze({ kind, name, every, steps: steps.length, hits });
}

const hat = (velocity: number): [string, number] => ["hat", velocity];

export const DRUMS = {
  rock: fromSteps("drums", "rock", "8n", [[["kick", 1], hat(0.7)], [hat(0.4)], [["snare", 0.9], hat(0.6)], [hat(0.4)], [["kick", 0.9], hat(0.7)], [hat(0.4)], [["snare", 0.9], hat(0.6)], [hat(0.4)]]),
  pop: fromSteps("drums", "pop", "8n", [[["kick", 1], hat(0.6)], [hat(0.35)], [["snare", 0.85], hat(0.5)], [["kick", 0.7], hat(0.35)], [["kick", 0.85], hat(0.6)], [hat(0.35)], [["snare", 0.85], hat(0.5)], [["openhat", 0.4]]]),
  ballad: fromSteps("drums", "ballad", "8n", [[["kick", 0.8], hat(0.35)], [hat(0.25)], [["rim", 0.8], hat(0.3)], [hat(0.25)], [hat(0.35)], [["kick", 0.6], hat(0.25)], [["rim", 0.8], hat(0.3)], [hat(0.25)]]),
  // Jazz ride with the hi-hat foot on 2 and 4 and a feathered kick; set the clock's swing for the feel.
  swing: fromSteps("drums", "swing", "8n", [[["ride", 0.6], ["kick", 0.25]], [], [["ride", 0.5], ["pedal-hat", 0.5], ["kick", 0.2]], [["ride", 0.4]], [["ride", 0.6], ["kick", 0.25]], [], [["ride", 0.5], ["pedal-hat", 0.5], ["kick", 0.2]], [["ride", 0.4]]]),
  // Cross-stick on 1, the and of 2, and 4 over a shaker and the bossa kick.
  bossa: fromSteps("drums", "bossa", "8n", [[["kick", 0.8], ["rim", 0.6], ["shaker", 0.3]], [["shaker", 0.2]], [["shaker", 0.3]], [["kick", 0.6], ["rim", 0.6], ["shaker", 0.2]], [["kick", 0.8], ["shaker", 0.3]], [["shaker", 0.2]], [["rim", 0.6], ["shaker", 0.3]], [["kick", 0.6], ["shaker", 0.2]]]),
  funk: grid({ kick: "X..x..x...X..x..", snare: "....X..o.o..X...", hat: "xxxxxxxxxxxxxxx.", openhat: "...............x" }, { name: "funk", every: "16n" }),
  halftime: grid({ kick: "X.........x.....", snare: "........X.......", hat: "x.x.x.x.x.x.x.x." }, { name: "halftime", every: "16n" }),
  // A light backbeat to play over: kick on 1 and 3, snare on 2 and 4, hi-hat eighths.
  light: grid({ kick: "X...X...", snare: "..X...X.", hat: "XxXxXxXx" }, { name: "light", velocity: { kick: 0.6, snare: 0.45, hat: 0.3 } }),
} satisfies Record<string, Pattern>;

export const COMPING = {
  /** One chord a bar, held. */
  sustain: grid({ chord: "X-------" }, { kind: "comping", name: "sustain", velocity: { chord: 0.55 } }),
  /** A short chord on every beat. */
  pulse: fromSteps("comping", "pulse", "8n", [[["chord", 0.6]], [], [["chord", 0.45]], [], [["chord", 0.45]], [], [["chord", 0.45]], []]),
  /** 1 and the and of 2. */
  charleston: fromSteps("comping", "charleston", "8n", [[["chord", 0.6]], [], [], [["chord", 0.55]], [], [], [], []]),
  /** The next bar's chord pushed onto the and of 4 (pair with a chord function that looks ahead). */
  push: grid({ chord: "X-----.x" }, { kind: "comping", name: "push", velocity: { chord: 0.9 } }),
} satisfies Record<string, Pattern>;

export const BASS = {
  /** The root on 1 and 3. */
  root: fromSteps("bass", "root", "8n", [[["root", 0.8, 2]], [], [], [], [["root", 0.6, 2]], [], [], []]),
  /** Root on 1, fifth on 3. */
  "root-fifth": fromSteps("bass", "root-fifth", "8n", [[["root", 0.8, 2]], [], [], [], [["fifth", 0.6, 2]], [], [], []]),
  /** Eighth-note octaves, the disco and rock pump. */
  octaves: grid({ root: "x.x.x.x.", octave: ".x.x.x.x" }, { kind: "bass", name: "octaves", velocity: { root: 1, octave: 0.9 } }),
} satisfies Record<string, Pattern>;

export const LIBRARY = { drums: DRUMS, comping: COMPING, bass: BASS };

// ---------- Playing on the clock ----------


export interface PlayOptions {
  /** The backing part it plays in ("drums", "chords", "bass"…), for <lab-mixer>. */
  part?: string;
  /** For comping and bass. */
  instrument?: Instrument;
  /** Comping and bass: the chord, or a function giving each bar's chord (null for a rest). */
  chord?: string | ((bar: number, info: BeatInfo) => string | null | undefined);
  /** Octave of the root: default 3 for comping, 2 for bass. */
  octave?: number;
  /** Louder or softer, 0–2 (default 1). */
  velocity?: number;
  /** Play only when this says so, e.g. (bar) => bar % 4 < 2 for two bars on, two off. */
  when?: (bar: number, info: BeatInfo) => boolean;
}

/** The pitch of a bass hit ("root", "third", "fifth", "octave") for a chord, e.g. ("fifth", "Am7", 2) → "E2". */
export function bassNote(sound: string, symbol: string, octave = 2): string | null {
  const [main = "", slash] = symbol.split("/");
  const chord = Tonal.Chord.get(main);
  if (chord.empty) return null;
  const root = `${slash && sound === "root" ? Tonal.Note.get(slash).pc || chord.tonic : chord.tonic}${octave}`;
  const tone = (...intervals: string[]) => chord.intervals.find((i) => intervals.includes(i));
  if (sound === "third") return Tonal.Note.transpose(root, tone("3M", "3m", "4P", "2M") ?? "1P");
  if (sound === "fifth") return Tonal.Note.transpose(root, tone("5P", "5d", "5A") ?? "5P");
  if (sound === "octave") return Tonal.Note.transpose(root, "8P");
  return root;
}

export function createPatterns(clock: Clock, sound: Sound) {
  return {
    ...LIBRARY,
    grid,
    hitsAt,
    beatsOf,
    only,
    scaled,
    bassNote,

    /**
     * Run a pattern on the clock until the returned function is called: drums play as they are;
     * comping plays `chord` and bass plays the chord's root, third, fifth or octave.
     * play(lab.patterns.drums.rock, { part: "drums" }).
     */
    play(pattern: Pattern, options: PlayOptions = {}): () => void {
      if (!pattern || !(pattern.every in STEPS_PER_BEAT) || !Array.isArray(pattern.hits)) throw new TypeError("patterns.play: give a pattern from lab.patterns or lab.patterns.grid");
      if (pattern.kind !== "drums" && !options.chord) throw new TypeError(`patterns.play: a ${pattern.kind} pattern needs a chord`);
      const factor = Math.max(0, Math.min(2, options.velocity ?? 1));
      const per = stepBeats(pattern.every);
      return clock.every(pattern.every, (info) => {
        const hits = hitsAt(pattern, info.step);
        if (!hits.length || (options.when && !options.when(info.bar, info))) return;
        const symbol = typeof options.chord === "function" ? options.chord(info.bar, info) : options.chord;
        const secondsPerBeat = 60 / (info.bpm * info.speed);
        for (const hit of hits) {
          const velocity = Math.min(1, hit.velocity * factor);
          const duration = hit.length * per * secondsPerBeat;
          if (pattern.kind === "drums") {
            sound.drum(hit.sound as Drum, info.time, { velocity, part: options.part });
          } else if (!symbol) {
            continue;
          } else if (pattern.kind === "comping") {
            sound.chord(symbol, duration, info.time, { velocity, part: options.part, instrument: options.instrument, octave: options.octave ?? 3 });
          } else {
            const note = bassNote(hit.sound, symbol, options.octave ?? 2);
            if (note) sound.note(note, duration, info.time, { velocity, part: options.part, instrument: options.instrument ?? "bass" });
          }
        }
      });
    },
  };
}

export type Patterns = ReturnType<typeof createPatterns>;
