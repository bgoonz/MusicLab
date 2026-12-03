import { Chord, Interval, Note } from "tonal";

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
  /** This pattern, then `other`. */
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
  expected(options: { start: number; bpm: number; bar?: number; beatsPerBar?: number; pass?: number }): { time: number; pitch?: string | number; bar: number; id: number; pass?: number }[];
}

const EPSILON = 1e-9;

function transposePitch(pitch: string | number, semitones: number): string | number {
  if (typeof pitch === "number") return pitch + semitones;
  const midi = Note.midi(pitch);
  if (midi === null) {
    // A pitch class without an octave.
    const moved = Note.transpose(pitch, Interval.fromSemitones(semitones));
    return Note.simplify(moved) || moved;
  }
  return Note.fromMidi(midi + semitones);
}

/** Transpose a chord symbol by semitones, keeping its quality and any slash bass: "Dm7" + 2 → "Em7". */
export function transposeChord(symbol: string, semitones: number): string {
  const [main, bass] = symbol.split("/");
  const chord = Chord.get(main!);
  if (chord.empty || !chord.tonic) return symbol;
  const step = ((semitones % 12) + 12) % 12;
  const move = (pc: string) => {
    const moved = Note.pitchClass(Note.transpose(pc, Interval.fromSemitones(step)));
    // Prefer the simpler spelling (no double sharps or flats).
    return Note.simplify(moved) || moved;
  };
  const root = move(chord.tonic);
  const suffix = main!.slice(chord.tonic.length);
  return bass ? `${root}${suffix}/${move(bass)}` : `${root}${suffix}`;
}

export function pattern(events: readonly PatternEvent[], options: { beats?: number } = {}): Pattern {
  const sorted = events.map((event, index) => {
    if (!Number.isFinite(event.beat) || event.beat < 0) throw new RangeError(`pattern: event ${index} needs a beat of 0 or more`);
    return { ...event };
  }).sort((a, b) => a.beat - b.beat);
  const last = sorted.at(-1);
  const beats = options.beats ?? (last ? Math.max(1, Math.ceil(last.beat + (last.duration ?? 1) - EPSILON)) : 1);
  const map = (fn: (event: PatternEvent) => PatternEvent, length = beats) => pattern(sorted.map(fn), { beats: length });

  const self: Pattern = {
    events: Object.freeze(sorted.map((event) => Object.freeze({ ...event }))),
    beats,
    transpose(semitones) {
      return map((event) => ({
        ...event,
        ...(event.pitch !== undefined ? { pitch: transposePitch(event.pitch, semitones) } : {}),
        ...(typeof event.chord === "string" ? { chord: transposeChord(event.chord, semitones) } : {}),
      }));
    },
    stretch(factor) {
      if (!(factor > 0)) throw new RangeError("stretch: factor must be positive");
      return map((event) => ({ ...event, beat: event.beat * factor, ...(event.duration !== undefined ? { duration: event.duration * factor } : {}) }), beats * factor);
    },
    shift(by) {
      return map((event) => ({ ...event, beat: event.beat + by }), beats + by);
    },
    then(other) {
      return pattern([...sorted, ...other.events.map((event) => ({ ...event, beat: event.beat + beats }))], { beats: beats + other.beats });
    },
    repeat(n) {
      let result: Pattern = pattern([], { beats: 0 });
      for (let i = 0; i < Math.max(1, Math.floor(n)); i++) result = i === 0 ? self : result.then(self);
      return result;
    },
    slice(from, to) {
      return pattern(sorted.filter((e) => e.beat >= from - EPSILON && e.beat < to - EPSILON).map((e) => ({ ...e, beat: e.beat - from })), { beats: to - from });
    },
    filter(keep) {
      return pattern(sorted.filter(keep), { beats });
    },
    at(time, bpm) {
      const perBeat = 60 / bpm;
      return sorted.map((event, i) => {
        const next = sorted.slice(i + 1).find((e) => e.beat > event.beat + EPSILON);
        const length = event.duration ?? Math.min(1, (next?.beat ?? beats) - event.beat);
        const { duration: _duration, ...rest } = event;
        return { ...rest, time: time + event.beat * perBeat, duration: length * perBeat };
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
 * A rhythm from a grid string: "x" a note, "X" an accent, "." a rest, "-" holds the previous
 * note; spaces and "|" are ignored. Each character is `step` beats (default 0.25, a sixteenth).
 * rhythm("x.x.X--.") → hits on 0, 0.5 and 1 (held for 0.75).
 */
export function rhythm(grid: string, options: { step?: number; pitch?: string | number; drum?: string; chord?: string | true } = {}): Pattern {
  const step = options.step ?? 0.25;
  const cells = [...grid.replace(/[\s|]/g, "")];
  const events: PatternEvent[] = [];
  cells.forEach((cell, i) => {
    if (cell === "x" || cell === "X") {
      events.push({
        beat: i * step, duration: step, velocity: cell === "X" ? 1 : 0.7,
        ...(options.pitch !== undefined ? { pitch: options.pitch } : {}),
        ...(options.drum ? { drum: options.drum } : {}),
        ...(options.chord !== undefined ? { chord: options.chord } : {}),
      });
    } else if (cell === "-" && events.length) {
      events[events.length - 1]!.duration! += step;
    } else if (cell !== "." && cell !== "-") {
      throw new RangeError(`rhythm: unknown character "${cell}" (use x X . -)`);
    }
  });
  return pattern(events, { beats: cells.length * step });
}

/** A drum groove from one grid per drum: drums({ kick: "x...x...", snare: "..x...x." }, { step: 0.5 }). */
export function drums(rows: Record<string, string>, options: { step?: number } = {}): Pattern {
  const parts = Object.entries(rows).map(([drum, grid]) => rhythm(grid, { step: options.step ?? 0.25, drum }));
  const beats = Math.max(...parts.map((p) => p.beats));
  // Drum hits have no length.
  return pattern(parts.flatMap((p) => p.events.map(({ duration: _duration, ...hit }) => hit)), { beats });
}

/** A melody from notes, one per `step` beats (default 1); null is a rest: melody(["C4", "E4", null, "G4"], { step: 0.5 }). */
export function melody(notes: readonly (string | number | null)[], options: { step?: number } = {}): Pattern {
  const step = options.step ?? 1;
  return pattern(
    notes.flatMap((pitch, i) => (pitch === null ? [] : [{ beat: i * step, duration: step, pitch }])),
    { beats: notes.length * step },
  );
}

const T = 1 / 3; // a triplet eighth

/** One bar of drums by groove name: 4/4 unless noted ("waltz" is 3/4; "shuffle" and "afro 6/8" are in triplets). */
export const GROOVES: Record<string, Pattern> = {
  rock: drums({ kick: "x...x...", snare: "..x...x.", hat: "xxxxxxxx" }, { step: 0.5 }),
  pop: drums({ kick: "x..xx...", snare: "..x...x.", hat: "xxxxxxx.", openhat: ".......x" }, { step: 0.5 }),
  ballad: drums({ kick: "x....x..", rim: "..x...x.", hat: "xxxxxxxx" }, { step: 0.5 }),
  swing: drums({ ride: "x.xxx.xx", "pedal-hat": "..x...x.", kick: "x.x.x.x." }, { step: 0.5 }),
  bossa: drums({ kick: "x..xx..x", rim: "x..x..x.", shaker: "xxxxxxxx" }, { step: 0.5 }),
  funk: drums({ kick: "x.....x...x.....", snare: "....x..x.x..x...", hat: "xxxxxxxxxxxxxxxx" }, { step: 0.25 }),
  "hip-hop": drums({ kick: "x......x.x......", snare: "....x.......x...", hat: "x.x.x.x.x.x.x.x." }, { step: 0.25 }),
  shuffle: drums({ kick: "x.....x.....", snare: "...x.....x..", hat: "x.xx.xx.xx.x" }, { step: T }),
  "afro 6/8": drums({ cowbell: "x.x.xx.x.x.x", kick: "x.....x.....", shaker: "xxxxxxxxxxxx" }, { step: T }),
  waltz: drums({ kick: "x.....", "pedal-hat": "..x.x.", ride: "x.x.x." }, { step: 0.5 }),
  samba: drums({ kick: "x..xx..xx..xx..x", rim: "x.x..x.x..x.x..x", shaker: "xxxxxxxxxxxxxxxx" }, { step: 0.25 }),
  reggae: drums({ kick: "....x...", rim: "....x...", hat: ".x.x.x.x" }, { step: 0.5 }),
  train: drums({ kick: "x.......x.......", snare: "xxxxXxxxxxxxXxxx" }, { step: 0.25 }),
};

/** One bar of 4/4 comping rhythms for "the current chord". */
export const COMPING: Record<string, Pattern> = {
  sustain: pattern([{ beat: 0, duration: 4, chord: true, velocity: 0.55 }], { beats: 4 }),
  pulse: rhythm("Xxxx", { step: 1, chord: true }),
  charleston: rhythm("X--x....", { step: 0.5, chord: true }),
  "half notes": rhythm("X-x-", { step: 1, chord: true }),
  "anticipation": rhythm("X-......x-.x.x--", { step: 0.25, chord: true }),
  /** Off-beat stabs on 2 and 4 (reggae). */
  skank: rhythm(".x.x", { step: 1, chord: true }),
  bossa: rhythm("x..x..x...x..x..", { step: 0.25, chord: true }),
  /** Triplet shuffle: on each beat and its last triplet. */
  shuffle: rhythm("X-xx-xx-xx-x", { step: T, chord: true }),
  /** 3/4: the band's bass takes beat 1, chords on 2 and 3 ("oom-pah-pah"). */
  waltz: rhythm(".xx", { step: 1, chord: true }),
};

/** Rhythm cells for reading drills, one bar of 4/4 each. */
export const RHYTHMS: Record<string, Pattern> = {
  quarters: rhythm("xxxx", { step: 1 }),
  eighths: rhythm("xxxxxxxx", { step: 0.5 }),
  "tresillo": rhythm("x..x..x.", { step: 0.5 }),
  "son clave": rhythm("x..x..x...x.x...", { step: 0.25 }),
  "rumba clave": rhythm("x..x...x..x.x...", { step: 0.25 }),
  backbeat: rhythm(".x.x", { step: 1 }),
  offbeats: rhythm(".x.x.x.x", { step: 0.5 }),
};
