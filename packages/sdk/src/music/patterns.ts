import { Chord, Interval, Note } from "tonal";
import { splitSlash } from "../chords/chord-symbol";
import { keyScale, parseKey } from "../theory/note-names";
import type { Instrument } from "../sound/sound";

/**
 * Reusable patterns: rhythms, drum grooves, comping and melodies as beat-relative events.
 * Pure (no audio), so they're unit-tested; play them with `pattern.play(...)` from a clock
 * callback, or turn them into expected notes for `lab.score.match`.
 */

export interface PatternEvent {
  /** Beats from the start of the pattern. */
  beat: number;
  /** Length in beats (default: until the next event, at most 1). */
  duration?: number;
  /** 0–1, default 0.8. */
  velocity?: number;
  /** A note ("E4") or MIDI number. */
  pitch?: string | number;
  /** A drum name ("kick", "snare", …). */
  drum?: string;
  /** A chord symbol ("Cmaj7"), or true for "the current chord" in comping patterns. */
  chord?: string | true;
}

export interface TimedEvent extends Omit<PatternEvent, "duration"> {
  /** Audio time. */
  time: number;
  /** Length in seconds. */
  duration: number;
}

export interface Pattern {
  readonly events: readonly PatternEvent[];
  /** Length in beats (for repeating and joining). */
  readonly beats: number;
  /** Move pitches and chord symbols by semitones. */
  transpose(semitones: number): Pattern;
  /** Scale its timing: 2 = twice as long (half speed), 0.5 = double time. */
  stretch(factor: number): Pattern;
  /** Move every event later by `beats` (wrapping isn't done; the length grows). */
  shift(beats: number): Pattern;
  /** This pattern, then `other`. (Because of this name a pattern can't be awaited: return { pattern }.) */
  then(other: Pattern): Pattern;
  /** n times in a row. */
  repeat(n: number): Pattern;
  /** Events from `from` up to `to` beats, moved to start at 0. */
  slice(from: number, to: number): Pattern;
  /** Only events where `keep` is true. */
  filter(keep: (event: PatternEvent) => boolean): Pattern;
  /** Events with audio times, starting at `time` at `bpm`. */
  at(time: number, bpm: number): TimedEvent[];
  /**
   * Expected notes for lab.score.match: { time, pitch, bar, id } from `start` at `bpm`, with bars
   * counted from `bar` (default 0) at `beatsPerBar` (default 4). `id` is the event's index.
   */
  expected(options: {
    start: number;
    bpm: number;
    bar?: number;
    beatsPerBar?: number;
    pass?: number;
  }): {
    time: number;
    pitch?: string | number;
    bar: number;
    id: number;
    pass?: number;
  }[];
}

const EPSILON = 1e-9;

function transposePitch(
  pitch: string | number,
  semitones: number,
): string | number {
  if (typeof pitch === "number") return pitch + semitones;
  const midi = Note.midi(pitch);
  if (midi === null) {
    // A pitch class without an octave.
    const moved = Note.transpose(pitch, Interval.fromSemitones(semitones));
    return Note.simplify(moved) || moved;
  }
  // By interval, so the note keeps the spelling a musician would give it: E4 up 2 is F#4, not Gb4.
  const moved = Note.transpose(pitch, Interval.fromSemitones(semitones));
  return Note.midi(moved) === midi + semitones
    ? Note.simplify(moved) || moved
    : Note.fromMidi(midi + semitones);
}

/** How each key's tonic is usually written, from C up. */
const TONICS = {
  major: "C Db D Eb E F F# G Ab A Bb B".split(" "),
  minor: "C C# D Eb E F F# G G# A Bb B".split(" "),
};

/** Moves note names from `key` to the key `step` semitones up, each keeping its place in the key. */
function keyMover(key: string, step: number) {
  const from = parseKey(key);
  const tonic =
    TONICS[from.minor ? "minor" : "major"][
      (Note.chroma(from.tonic)! + step) % 12
    ]!;
  // From tonic to tonic, not a fixed interval: B♭ up a half step is B, so Cm7 F7 B♭ is C♯m7 F♯7 B.
  const interval = Interval.distance(from.tonic, tonic);
  const scale = keyScale({ ...from, tonic });
  return (pc: string) => {
    const moved = Note.pitchClass(Note.transpose(pc, interval));
    if (scale.includes(moved)) return moved;
    // Outside the key the plain name reads best (E, not F♭; A, not B𝄫).
    return /##|bb|^[CF]b$|^[EB]#$/.test(moved) ? Note.simplify(moved) : moved;
  };
}

/**
 * Transpose a chord symbol by semitones, keeping its quality and any slash bass: "Dm7" + 2 → "Em7". With the
 * `key` it is in now ("Bb", "Cm"), the root and bass are spelled as the key it moves to spells them.
 */
export function transposeChord(
  symbol: string,
  semitones: number,
  key?: string | null,
): string {
  const [main, bass] = splitSlash(symbol);
  const chord = Chord.get(main!);
  if (chord.empty || !chord.tonic) return symbol;
  const step = ((semitones % 12) + 12) % 12;
  if (key && !step) return symbol;
  if (key) {
    const root = keyMover(key, step)(chord.tonic);
    const name = root + main!.slice(chord.tonic.length);
    if (!bass) return name;
    // The bass keeps its place in the chord: A♭/C up a half step is A/C♯.
    const under = Note.transpose(root, Interval.distance(chord.tonic, bass));
    return `${name}/${/##|bb/.test(under) ? Note.simplify(under) : under}`;
  }
  const move = (pc: string) => {
    const moved = Note.pitchClass(
      Note.transpose(pc, Interval.fromSemitones(step)),
    );
    // Prefer the simpler spelling (no double sharps or flats).
    return Note.simplify(moved) || moved;
  };
  const root = move(chord.tonic);
  const suffix = main!.slice(chord.tonic.length);
  return bass ? `${root}${suffix}/${move(bass)}` : `${root}${suffix}`;
}

export function pattern(
  events: readonly PatternEvent[],
  options: { beats?: number } = {},
): Pattern {
  const sorted = events
    .map((event, index) => {
      if (!Number.isFinite(event.beat) || event.beat < 0)
        throw new RangeError(
          `pattern: event ${index} needs a beat of 0 or more`,
        );
      return { ...event };
    })
    .sort((a, b) => a.beat - b.beat);
  const last = sorted.at(-1);
  const beats =
    options.beats ??
    (last
      ? Math.max(1, Math.ceil(last.beat + (last.duration ?? 1) - EPSILON))
      : 1);
  const map = (fn: (event: PatternEvent) => PatternEvent, length = beats) =>
    pattern(sorted.map(fn), { beats: length });

  const self: Pattern = {
    events: Object.freeze(sorted.map((event) => Object.freeze({ ...event }))),
    beats,
    transpose(semitones) {
      return map((event) => ({
        ...event,
        ...(event.pitch !== undefined
          ? { pitch: transposePitch(event.pitch, semitones) }
          : {}),
        ...(typeof event.chord === "string"
          ? { chord: transposeChord(event.chord, semitones) }
          : {}),
      }));
    },
    stretch(factor) {
      if (!(factor > 0))
        throw new RangeError("stretch: factor must be positive");
      return map(
        (event) => ({
          ...event,
          beat: event.beat * factor,
          ...(event.duration !== undefined
            ? { duration: event.duration * factor }
            : {}),
        }),
        beats * factor,
      );
    },
    shift(by) {
      return map((event) => ({ ...event, beat: event.beat + by }), beats + by);
    },
    then(other) {
      // JavaScript calls a method named "then" on whatever an async function returns or awaits.
      if (typeof other === "function")
        throw new TypeError(
          "A pattern can't be awaited or returned from an async function: return { pattern } instead",
        );
      return pattern(
        [
          ...sorted,
          ...other.events.map((event) => ({
            ...event,
            beat: event.beat + beats,
          })),
        ],
        { beats: beats + other.beats },
      );
    },
    repeat(n) {
      let result: Pattern = pattern([], { beats: 0 });
      for (let i = 0; i < Math.max(1, Math.floor(n)); i++)
        result = i === 0 ? self : result.then(self);
      return result;
    },
    slice(from, to) {
      return pattern(
        sorted
          .filter((e) => e.beat >= from - EPSILON && e.beat < to - EPSILON)
          .map((e) => ({
            ...e,
            beat: e.beat - from,
            ...(e.duration !== undefined
              ? { duration: Math.min(e.duration, to - e.beat) }
              : {}),
          })),
        { beats: to - from },
      );
    },
    filter(keep) {
      return pattern(sorted.filter(keep), { beats });
    },
    at(time, bpm) {
      const perBeat = 60 / bpm;
      return sorted.map((event, i) => {
        const next = sorted
          .slice(i + 1)
          .find((e) => e.beat > event.beat + EPSILON);
        const length =
          event.duration ?? Math.min(1, (next?.beat ?? beats) - event.beat);
        const { duration: _duration, ...rest } = event;
        return {
          ...rest,
          time: time + event.beat * perBeat,
          duration: length * perBeat,
        };
      });
    },
    expected({ start, bpm, bar = 0, beatsPerBar = 4, pass }) {
      const perBeat = 60 / bpm;
      return sorted.map((event, id) => ({
        time: start + event.beat * perBeat,
        ...(event.pitch !== undefined ? { pitch: event.pitch } : {}),
        bar: bar + Math.floor(event.beat / beatsPerBar + EPSILON),
        id,
        ...(pass !== undefined ? { pass } : {}),
      }));
    },
  };
  return self;
}

/**
 * A rhythm from a grid string: "x" a note, "X" an accent, "g" a ghost note (very soft), "." a rest,
 * "-" holds whatever came before it: it lengthens a note, and after a rest (or at the start) it lengthens
 * the rest. Spaces and "|" are ignored. Each character is `step` beats (default 0.25, a sixteenth).
 * rhythm("x.x.X--.") → hits on 0, 0.5 and 1 (held for 0.75); rhythm("x.--x") → hits on 0 and 1.
 */
export function rhythm(
  grid: string,
  options: {
    step?: number;
    pitch?: string | number;
    drum?: string;
    chord?: string | true;
  } = {},
): Pattern {
  const step = options.step ?? 0.25;
  const cells = [...grid.replace(/[\s|]/g, "")];
  const events: PatternEvent[] = [];
  // Whether a "-" here holds a note (true) or a rest (false: nothing sounds).
  let holding = false;
  cells.forEach((cell, i) => {
    if (cell === "x" || cell === "X" || cell === "g") {
      holding = true;
      events.push({
        beat: i * step,
        duration: step,
        velocity: cell === "X" ? 1 : cell === "g" ? 0.3 : 0.7,
        ...(options.pitch !== undefined ? { pitch: options.pitch } : {}),
        ...(options.drum ? { drum: options.drum } : {}),
        ...(options.chord !== undefined ? { chord: options.chord } : {}),
      });
    } else if (cell === "-") {
      if (holding) events[events.length - 1]!.duration! += step;
    } else if (cell === ".") {
      holding = false;
    } else {
      throw new RangeError(
        `rhythm: unknown character "${cell}" (use x X g . -)`,
      );
    }
  });
  return pattern(events, { beats: cells.length * step });
}

/** A drum groove from one grid per drum: drums({ kick: "x...x...", snare: "..x...x." }, { step: 0.5 }). */
export function drums(
  rows: Record<string, string>,
  options: { step?: number } = {},
): Pattern {
  const parts = Object.entries(rows).map(([drum, grid]) =>
    rhythm(grid, { step: options.step ?? 0.25, drum }),
  );
  const beats = Math.max(...parts.map((p) => p.beats));
  // Drum hits have no length.
  return pattern(
    parts.flatMap((p) =>
      p.events.map(({ duration: _duration, ...hit }) => hit),
    ),
    { beats },
  );
}

/** A melody from notes, one per `step` beats (default 1); null is a rest: melody(["C4", "E4", null, "G4"], { step: 0.5 }). */
export function melody(
  notes: readonly (string | number | null)[],
  options: { step?: number } = {},
): Pattern {
  const step = options.step ?? 1;
  return pattern(
    notes.flatMap((pitch, i) =>
      pitch === null ? [] : [{ beat: i * step, duration: step, pitch }],
    ),
    { beats: notes.length * step },
  );
}

const T = 1 / 3; // a triplet eighth

/**
 * One bar of drums by groove name: 4/4 unless noted ("waltz" and "jazz waltz" are 3/4; "shuffle",
 * "afro 6/8", "gospel" and "12/8 blues" are in triplets).
 */
export const GROOVES: Record<string, Pattern> = {
  rock: drums(
    { kick: "x...x...", snare: "..x...x.", hat: "xxxxxxxx" },
    { step: 0.5 },
  ),
  pop: drums(
    {
      kick: "x..xx...",
      snare: "..x...x.",
      hat: "xxxxxxx.",
      openhat: ".......x",
    },
    { step: 0.5 },
  ),
  ballad: drums(
    { kick: "x....x..", rim: "..x...x.", hat: "xxxxxxxx" },
    { step: 0.5 },
  ),
  swing: drums(
    { ride: "x.xxx.xx", "pedal-hat": "..x...x.", kick: "x.x.x.x." },
    { step: 0.5 },
  ),
  bossa: drums(
    { kick: "x..xx..x", rim: "x..x..x.", shaker: "xxxxxxxx" },
    { step: 0.5 },
  ),
  funk: drums(
    {
      kick: "x.....x...x.....",
      snare: "....x..x.x..x...",
      hat: "xxxxxxxxxxxxxxxx",
    },
    { step: 0.25 },
  ),
  "hip-hop": drums(
    {
      kick: "x......x.x......",
      snare: "....x.......x...",
      hat: "x.x.x.x.x.x.x.x.",
    },
    { step: 0.25 },
  ),
  shuffle: drums(
    { kick: "x.....x.....", snare: "...x.....x..", hat: "x.xx.xx.xx.x" },
    { step: T },
  ),
  "afro 6/8": drums(
    { cowbell: "x.x.xx.x.x.x", kick: "x.....x.....", shaker: "xxxxxxxxxxxx" },
    { step: T },
  ),
  waltz: drums(
    { kick: "x.....", "pedal-hat": "..x.x.", ride: "x.x.x." },
    { step: 0.5 },
  ),
  samba: drums(
    {
      kick: "x..xx..xx..xx..x",
      rim: "x.x..x.x..x.x..x",
      shaker: "xxxxxxxxxxxxxxxx",
    },
    { step: 0.25 },
  ),
  reggae: drums(
    { kick: "....x...", rim: "....x...", hat: ".x.x.x.x" },
    { step: 0.5 },
  ),
  train: drums(
    { kick: "x.......x.......", snare: "xxxxXxxxxxxxXxxx" },
    { step: 0.25 },
  ),
  /** A slow 12/8 gospel feel: triplet hats, backbeat with ghost notes, the kick pushing into beat 3. */
  gospel: drums(
    { kick: "x....xx.....", snare: "..gX.g..gX.g", hat: "xxxxxxxxxxxx" },
    { step: T },
  ),
  /** Slow blues in 12/8: ride triplets, kick on 1 and 3, snare on 2 and 4. */
  "12/8 blues": drums(
    {
      ride: "xxxxxxxxxxxx",
      kick: "x.....x.....",
      snare: "...x.....x..",
      "pedal-hat": "...x.....x..",
    },
    { step: T },
  ),
  /** Snare and tambourine on every beat, the backbeat louder. */
  motown: drums(
    {
      kick: "x..xx..x",
      snare: "x.X.x.X.",
      tambourine: "x.X.x.X.",
      hat: "xxxxxxxx",
    },
    { step: 0.5 },
  ),
  /** Four on the floor with the open hat on the off-beats. */
  disco: drums(
    {
      kick: "x.x.x.x.",
      snare: "..x...x.",
      hat: "x.x.x.x.",
      openhat: ".x.x.x.x",
    },
    { step: 0.5 },
  ),
  /** Cowbell quarters and the "cha-cha" on 4 and its off-beat. */
  "cha-cha": drums(
    {
      cowbell: "x.x.x.x.",
      kick: "x...x...",
      "tom-low": "......xx",
      shaker: "xxxxxxxx",
    },
    { step: 0.5 },
  ),
  /** 3/4 jazz: ride on 1, 2 and its off-beat, 3; hi-hat on 2. */
  "jazz waltz": drums(
    { ride: "x.xxx.", "pedal-hat": "..x...", kick: "x....." },
    { step: 0.5 },
  ),
  /** Country two-beat: kick on 1 and 3, snare on 2 and 4, a driving shaker (pair with bass "two-beat"). */
  country: drums(
    {
      kick: "x...x...",
      snare: "..X...X.",
      "pedal-hat": "..x...x.",
      shaker: "xxxxxxxx",
    },
    { step: 0.5 },
  ),
  /** Jazz fusion: sixteenth hats, syncopated kick, ghosted snare around the backbeat. */
  fusion: drums(
    {
      kick: "x..x..x...x..x..",
      snare: "....X..g.g..X..g",
      hat: "xxxxxxxxxxxxxxxx",
    },
    { step: 0.25 },
  ),
};

/** One bar of 4/4 comping rhythms for "the current chord". */
export const COMPING: Record<string, Pattern> = {
  sustain: pattern([{ beat: 0, duration: 4, chord: true, velocity: 0.55 }], {
    beats: 4,
  }),
  pulse: rhythm("Xxxx", { step: 1, chord: true }),
  charleston: rhythm("X--x....", { step: 0.5, chord: true }),
  "half notes": rhythm("X-x-", { step: 1, chord: true }),
  anticipation: rhythm("X-......x-.x.x--", { step: 0.25, chord: true }),
  /** Off-beat stabs on 2 and 4 (reggae). */
  skank: rhythm(".x.x", { step: 1, chord: true }),
  bossa: rhythm("x..x..x...x..x..", { step: 0.25, chord: true }),
  /** Triplet shuffle: on each beat and its last triplet. */
  shuffle: rhythm("X-xx-xx-xx-x", { step: T, chord: true }),
  /** 3/4: the band's bass takes beat 1, chords on 2 and 3 ("oom-pah-pah"). */
  waltz: rhythm(".xx", { step: 1, chord: true }),
  /** 12/8 gospel piano: triplet chords with the backbeat leaning in. */
  gospel: rhythm("X.xX.xx.xX.x", { step: T, chord: true }),
  /** Slow blues: soft chords on every triplet, beats 2 and 4 louder. */
  "12/8 blues": rhythm("xxxXxxxxxXxx", { step: T, chord: true }),
  /** Every off-beat eighth (disco, ska). */
  offbeats: rhythm(".x.x.x.x", { step: 0.5, chord: true }),
  /** Cha-cha piano: 1, 2, 3, 4 and the off-beat of 4. */
  "cha-cha": rhythm("x.x.x.xx", { step: 0.5, chord: true }),
  /** 3/4 jazz: beat 1, then the off-beat of 2. */
  "jazz waltz": rhythm("X--x..", { step: 0.5, chord: true }),
  /** Country "boom-chick": chords on 2 and 4 with a push into the next bar. */
  country: rhythm("..x...xx", { step: 0.5, chord: true }),
  /** Funk: short sixteenth stabs off the beat. */
  funk: rhythm("..x...x.x.x...x.", { step: 0.25, chord: true }),
  /** Fusion: held chords pushed off the beat. */
  fusion: rhythm("x--x---x--x.x---", { step: 0.25, chord: true }),
  /**
   * Hip-hop keys: a one-bar loop, the same every bar as a sampled loop is: a held chord, a soft re-hit
   * on the last sixteenth of 2, a chord pushed onto the and of 3.
   */
  "hip-hop": pattern(
    [
      { beat: 0, duration: 1.5, chord: true, velocity: 0.55 },
      { beat: 1.75, duration: 0.5, chord: true, velocity: 0.4 },
      { beat: 2.5, duration: 1.2, chord: true, velocity: 0.5 },
      { beat: 3.75, duration: 0.25, chord: true, velocity: 0.36 },
    ],
    { beats: 4 },
  ),
  /** Ballad: held chords, a little more present than "sustain". */
  ballad: pattern([{ beat: 0, duration: 4, chord: true, velocity: 0.68 }], {
    beats: 4,
  }),
};

const OWN_PATTERNS = new Set<Pattern>([
  ...Object.values(GROOVES),
  ...Object.values(COMPING),
]);

/**
 * One bar of a groove or comping rhythm, cut to a shorter bar. Those above are written for three or four
 * beats: in a bar of more than four (5/4, 6/8, 7/8) they begin again to fill it. A tool's own pattern is
 * played as it was written, silence and all.
 */
export function fitBar(bar: Pattern, beats: number): Pattern {
  const whole =
    beats > 4 && beats > bar.beats && OWN_PATTERNS.has(bar)
      ? bar.repeat(Math.ceil(beats / bar.beats))
      : bar;
  return whole.slice(0, beats);
}

/** A named band style: a groove, comping and bass that go together (lab.band({ style })). */
export interface Style {
  groove: string;
  comping: string;
  /** "two-beat" plays the root on 1 and the fifth below on 3. */
  bass: "roots" | "walking" | "two-beat";
  /** Beats in the bar the style is written for (set lab.clock.setMeter to match). */
  beats: number;
  /**
   * The chord instrument the style is played on when the tool names none (lab.band's default is the
   * piano): guitar for reggae, country and blues (sound review round 1, December 2026).
   */
  instrument?: Instrument;
}

/** Styles for lab.band({ style }), each a groove, comping and bass from the lists above. */
export const STYLES: Record<string, Style> = {
  "medium swing": {
    groove: "swing",
    comping: "charleston",
    bass: "walking",
    beats: 4,
  },
  "jazz waltz": {
    groove: "jazz waltz",
    comping: "jazz waltz",
    bass: "walking",
    beats: 3,
  },
  bossa: { groove: "bossa", comping: "bossa", bass: "two-beat", beats: 4 },
  samba: { groove: "samba", comping: "anticipation", bass: "roots", beats: 4 },
  "cha-cha": { groove: "cha-cha", comping: "cha-cha", bass: "roots", beats: 4 },
  "afro 6/8": {
    groove: "afro 6/8",
    comping: "sustain",
    bass: "roots",
    beats: 4,
  },
  gospel: { groove: "gospel", comping: "gospel", bass: "roots", beats: 4 },
  "slow blues": {
    groove: "12/8 blues",
    comping: "12/8 blues",
    bass: "roots",
    beats: 4,
  },
  shuffle: { groove: "shuffle", comping: "shuffle", bass: "walking", beats: 4 },
  rock: { groove: "rock", comping: "pulse", bass: "roots", beats: 4 },
  pop: { groove: "pop", comping: "anticipation", bass: "roots", beats: 4 },
  ballad: { groove: "ballad", comping: "ballad", bass: "roots", beats: 4 },
  funk: { groove: "funk", comping: "funk", bass: "roots", beats: 4 },
  "hip-hop": {
    groove: "hip-hop",
    comping: "hip-hop",
    bass: "roots",
    beats: 4,
  },
  motown: { groove: "motown", comping: "pulse", bass: "roots", beats: 4 },
  disco: { groove: "disco", comping: "offbeats", bass: "roots", beats: 4 },
  reggae: {
    groove: "reggae",
    comping: "skank",
    bass: "roots",
    beats: 4,
    instrument: "electric-guitar",
  },
  country: {
    groove: "country",
    comping: "country",
    bass: "two-beat",
    beats: 4,
    instrument: "steel-guitar",
  },
  train: { groove: "train", comping: "half notes", bass: "two-beat", beats: 4 },
  waltz: { groove: "waltz", comping: "waltz", bass: "roots", beats: 3 },
  /** Jazz fusion: sixteenth groove, fourths voicings, a syncopated electric bass. */
  fusion: { groove: "fusion", comping: "fusion", bass: "roots", beats: 4 },
  /** A blues shuffle with a boogie bass line (R 3 5 6 b7 6 5 3) and shell voicings. */
  blues: {
    groove: "shuffle",
    comping: "shuffle",
    bass: "roots",
    beats: 4,
    instrument: "electric-guitar",
  },
};

/** A style written in a chart section ("[B: bossa, comping=pulse]"): a style name and/or changes. */
export interface SectionStyle {
  style?: string;
  groove?: string;
  comping?: string;
  bass?: boolean | "roots" | "walking" | "two-beat";
}

const BASS_WORDS: Record<string, SectionStyle["bass"]> = {
  roots: "roots",
  walking: "walking",
  "two-beat": "two-beat",
  off: false,
  none: false,
};

/**
 * Read a style as text: "bossa" (a lab.patterns.styles name), "medium swing, comping=pulse" (a style,
 * then changes) or "groove=funk, bass=walking". Bass is roots, walking, two-beat or off. Throws a
 * RangeError naming anything unknown. Pure.
 */
export function readStyle(text: string): SectionStyle {
  const result: SectionStyle = {};
  for (const item of text
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)) {
    const eq = item.indexOf("=");
    const left = (eq < 0 ? "" : item.slice(0, eq)).trim().toLowerCase();
    const rawValue = eq < 0 ? "" : item.slice(eq + 1).trim();
    const key =
      rawValue && (left === "groove" || left === "comping" || left === "bass")
        ? left
        : "";
    if (!key) {
      const name = Object.keys(STYLES).find(
        (styleName) => styleName.toLowerCase() === item.toLowerCase(),
      );
      if (!name)
        throw new RangeError(
          `unknown style "${item}". Use one of: ${Object.keys(STYLES).join(", ")}; or groove=…, comping=…, bass=…`,
        );
      result.style = name;
      continue;
    }
    const value = rawValue;
    if (key === "groove") {
      if (value !== "off" && !GROOVES[value])
        throw new RangeError(
          `unknown groove "${value}". Use one of: ${Object.keys(GROOVES).join(", ")}`,
        );
      result.groove = value;
    } else if (key === "comping") {
      if (value !== "off" && !COMPING[value])
        throw new RangeError(
          `unknown comping "${value}". Use one of: ${Object.keys(COMPING).join(", ")}`,
        );
      result.comping = value;
    } else {
      if (!(value.toLowerCase() in BASS_WORDS))
        throw new RangeError(
          `unknown bass "${value}". Use roots, walking, two-beat or off`,
        );
      result.bass = BASS_WORDS[value.toLowerCase()];
    }
  }
  return result;
}

/** Rhythm cells for reading drills, one bar of 4/4 each. */
export const RHYTHMS: Record<string, Pattern> = {
  quarters: rhythm("xxxx", { step: 1 }),
  eighths: rhythm("xxxxxxxx", { step: 0.5 }),
  tresillo: rhythm("x..x..x.", { step: 0.5 }),
  "son clave": rhythm("x..x..x...x.x...", { step: 0.25 }),
  "rumba clave": rhythm("x..x...x..x.x...", { step: 0.25 }),
  backbeat: rhythm(".x.x", { step: 1 }),
  offbeats: rhythm(".x.x.x.x", { step: 0.5 }),
};
