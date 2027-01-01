/**
 * The notation rules the printed lead sheet follows (chart.ts): spelling against a key, key signatures,
 * splitting durations into readable notes and rests for the meter, triplets, and beam groups. Pure
 * functions on ticks (12 a quarter, types.ts), so each rule has its own unit test.
 */
import type { ChordKey } from "../../recordings/chord-beats";
import type { Meter, ScoreNote } from "../types";
import { TICKS, barTicks } from "../types";

// ---------------------------------------------------------------------------------------------------
// Spelling

/** A written note: letter 0–6 (C D E F G A B), alteration in semitones (−2…2), octave (C4 is middle C). */
export interface Spelled {
  letter: number;
  alter: number;
  octave: number;
}

const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];
/** Letters in fifths order from F: F C G D A E B. */
const FIFTHS_LETTERS = [3, 0, 4, 1, 5, 2, 6];

/** The note on the line of fifths at f (C = 0, G = 1, F = −1, F# = 6, Bb = −2). */
export function fromFifths(f: number): { letter: number; alter: number } {
  const i = f + 1;
  return {
    letter: FIFTHS_LETTERS[((i % 7) + 7) % 7]!,
    alter: Math.floor(i / 7),
  };
}

/**
 * One speller for the whole chart: each pitch class gets the name nearest the key on the line of
 * fifths, so flat keys write flats and sharp keys sharps, chromatic notes take the usual names (in C:
 * C# Eb F# Ab Bb), and in a minor key the raised seventh is a sharp or natural (G# in A minor).
 * `fifths` is the key signature (−7…7); `minorTonic` the tonic's pitch class when the key is minor.
 */
export function speller(fifths: number, minorTonic: number | null = null) {
  const center = fifths + 2;
  const names: { letter: number; alter: number }[] = [];
  for (let pc = 0; pc < 12; pc++) {
    let best: { f: number; d: number; alter: number } | null = null;
    for (let f = -20; f <= 20; f++) {
      if ((((7 * f) % 12) + 12) % 12 !== pc) continue;
      const d = Math.abs(f - center);
      const alter = Math.abs(fromFifths(f).alter);
      // Ties (a tritone from the centre): the plainer name (A, not B double-flat), then the flat side in
      // major (bVI) and the sharp side in minor (#VII).
      if (
        !best ||
        d < best.d ||
        (d === best.d &&
          (alter < best.alter ||
            (alter === best.alter &&
              (minorTonic === null ? f < best.f : f > best.f))))
      )
        best = { f, d, alter };
    }
    names.push(fromFifths(best!.f));
  }
  if (minorTonic !== null) {
    // The leading tone a semitone under the tonic is always the raised seventh.
    const lead = (minorTonic + 11) % 12;
    const tonic = names[minorTonic]!;
    const letter = (tonic.letter + 6) % 7;
    names[lead] = {
      letter,
      alter: ((lead - LETTER_PC[letter]! + 18) % 12) - 6,
    };
  }
  return (midi: number): Spelled => {
    const { letter, alter } = names[((midi % 12) + 12) % 12]!;
    return { letter, alter, octave: Math.floor((midi - alter) / 12) - 1 };
  };
}

/** The key signature in fifths (−6…6): G major 1, F major −1, A minor 0; F# major 6, Eb minor −6. */
export function keyFifths(key: ChordKey | null): number {
  if (!key) return 0;
  const major = key.mode === "major" ? key.tonic : (key.tonic + 3) % 12;
  const fifths = (major * 7) % 12; // C0 G1 D2 A3 E4 B5 F#6 Db7(=−5)…
  return fifths > 6
    ? fifths - 12
    : fifths === 6 && key.mode === "minor"
      ? -6
      : fifths;
}

/** Steps above the treble staff's bottom line (E4 = 0, F4 = 1, B4 = 4 the middle line, F5 = 8). */
export function staffStep(note: Spelled, clef: "treble" | "bass" = "treble") {
  return note.octave * 7 + note.letter - (clef === "treble" ? 30 : 18);
}

const SHARP_STEPS = [8, 5, 9, 6, 3, 7, 4];
const FLAT_STEPS = [4, 7, 3, 6, 2, 5, 1];

/** The key signature's accidentals in order: staff step (treble) and +1 (sharp) or −1 (flat). */
export function keySignatureSteps(
  fifths: number,
  clef: "treble" | "bass" = "treble",
): { step: number; alter: number }[] {
  const shift = clef === "bass" ? -2 : 0;
  const count = Math.min(7, Math.abs(fifths));
  return Array.from({ length: count }, (_, i) =>
    fifths > 0
      ? { step: SHARP_STEPS[i]! + shift, alter: 1 }
      : { step: FLAT_STEPS[i]! + shift, alter: -1 },
  );
}

/** The alteration a key signature gives each letter (C…B). */
export function keyAlters(fifths: number): number[] {
  const alters = new Array<number>(7).fill(0);
  if (fifths > 0)
    for (let i = 0; i < Math.min(7, fifths); i++)
      alters[FIFTHS_LETTERS[i]!] = 1;
  // F C G D A E B
  else
    for (let i = 0; i < Math.min(7, -fifths); i++)
      alters[FIFTHS_LETTERS[6 - i]!] = -1; // B E A D G C F
  return alters;
}

/**
 * Which notes need an accidental: a note whose alteration differs from what the key signature, or an
 * earlier note on the same line or space in the bar, gives it. A note tied over the bar line keeps its
 * sign and shows none, and its sign is its own: a new note after it needs the sign again. Call `bar()`
 * at each bar line.
 */
export function accidentals(fifths: number) {
  const key = keyAlters(fifths);
  let inBar = new Map<number, number>();
  let tiedIn = new Map<number, number>();
  return {
    /** The accidental to print (−2…2, 0 for a natural), or null for none. */
    note(note: Spelled, tiedFromBefore = false): number | null {
      const place = note.octave * 7 + note.letter;
      if (tiedFromBefore) {
        if (!inBar.has(place)) tiedIn.set(place, note.alter);
        return null;
      }
      const current = inBar.get(place) ?? key[note.letter]!;
      // After a tied-over note of another alteration the sign is printed too, to be sure of it.
      const over = inBar.has(place) ? undefined : tiedIn.get(place);
      inBar.set(place, note.alter);
      return note.alter === current && (over ?? current) === current
        ? null
        : note.alter;
    },
    bar() {
      inBar = new Map();
      tiedIn = new Map();
    },
  };
}

// ---------------------------------------------------------------------------------------------------
// Rhythm

/** How the bar is felt: its length, beat, whether the beat is dotted, and each tick's metrical weight. */
export interface Grid {
  bar: number;
  beat: number;
  compound: boolean;
  /** 3 at the bar line, 2 at a half bar (4/4) or a dotted beat, 1 at a beat, 0 the half beat, −1 sixteenths. */
  level(t: number): number;
}

export function meterGrid(meter: Meter): Grid {
  const bar = barTicks(meter);
  const compound =
    meter.beatType === 8 && meter.beats % 3 === 0 && meter.beats > 3;
  const beat = compound ? 18 : meter.beatType === 8 ? 6 : TICKS;
  const half = !compound && meter.beatType === 4 && meter.beats === 4 ? 24 : 0;
  return {
    bar,
    beat,
    compound,
    level(t) {
      if (t % bar === 0) return 3;
      if (compound) {
        if (t % beat === 0) return 2;
        if (t % 6 === 0) return 0;
        return t % 3 === 0 ? -1 : -2;
      }
      if (half && t % half === 0) return 2;
      if (t % beat === 0) return 1;
      if (t % (beat / 2) === 0 && beat >= 12) return 0;
      return t % 3 === 0 ? -1 : -2;
    },
  };
}

/** A tuplet: `length` ticks written as `count` notes of `value` (eighths: 3 in a beat). */
export interface Tuplet {
  start: number;
  length: number;
}

/** One written note, chord or rest in a bar. Times in ticks from the bar line. */
export interface Piece {
  start: number;
  length: number;
  /** The written value without its dot: 48 whole, 24 half, 12 quarter, 6 eighth, 3 sixteenth. */
  value: number;
  dots: 0 | 1;
  /** Empty for a rest. */
  pitches: number[];
  /** Tied to the next piece (same pitches). */
  tie: boolean;
  /** Continues a tie from the piece before. */
  tied: boolean;
  tuplet?: Tuplet;
  /** A rest filling the whole bar, drawn centred. */
  wholeBar?: boolean;
}

const NOTE_VALUES = [48, 36, 24, 18, 12, 9, 6, 3];
const REST_VALUES_SIMPLE = [48, 24, 12, 6, 3];
const REST_VALUES_COMPOUND = [36, 24, 18, 12, 6, 3];

function written(nominal: number): { value: number; dots: 0 | 1 } {
  for (const v of [48, 24, 12, 6, 3]) {
    if (nominal === v) return { value: v, dots: 0 };
    if (nominal === (v * 3) / 2) return { value: v, dots: 1 };
  }
  // Not a written value (a stray tick): the nearest shorter one.
  const v = [48, 24, 12, 6, 3].find((x) => x <= nominal) ?? 3;
  return { value: v, dots: 0 };
}

/**
 * Split [from, to) of one bar into written lengths. A piece may cross a weaker point than where it
 * starts but never a stronger one, so a note off the beat shows the beat (eighth, tied eighth) and the
 * middle of a 4/4 bar shows, except a half note on beat 2 or 4 (the common syncopation).
 */
export function splitSpan(
  from: number,
  to: number,
  level: (t: number) => number,
  values: number[],
  options: { syncopatedHalf?: boolean; scale?: number } = {},
): { start: number; nominal: number }[] {
  const scale = options.scale ?? 1;
  const out: { start: number; nominal: number }[] = [];
  let p = from;
  while (p < to) {
    const lp = level(p);
    let chosen = 0;
    for (const v of values) {
      const d = v / scale;
      if (!Number.isInteger(d) || p + d > to) continue;
      let ok = true;
      for (let t = p + 1; t < p + d; t++)
        if (level(t) > lp) {
          ok = false;
          break;
        }
      if (
        !ok &&
        options.syncopatedHalf &&
        v === 24 &&
        p + d === to &&
        lp >= 1 &&
        level(p + d) >= 1
      )
        ok = true;
      if (ok) {
        chosen = d;
        break;
      }
    }
    if (!chosen) {
      // No written value fits (a stray tick): run to the next point at least as strong.
      let t = p + 1;
      while (t < to && level(t) < lp) t++;
      chosen = t - p;
    }
    out.push({ start: p, nominal: chosen * scale });
    p += chosen;
  }
  return out;
}

/** A note or chord of the line: ticks from the first full bar line (negative in the pickup). */
export interface LineEvent {
  start: number;
  end: number;
  pitches: number[];
}

/**
 * The melody as one line: notes sharing a start become a chord (those as long as the first), and a note
 * still sounding when the next starts is cut there.
 */
export function melodyLine(notes: readonly ScoreNote[]): LineEvent[] {
  const sorted = [...notes].sort(
    (a, b) => a.start - b.start || b.midi - a.midi,
  );
  const out: LineEvent[] = [];
  for (const n of sorted) {
    const last = out[out.length - 1];
    if (last && last.start === n.start) {
      if (n.start + n.length === last.end && !last.pitches.includes(n.midi))
        last.pitches.push(n.midi);
      continue;
    }
    if (last && last.end > n.start) last.end = n.start;
    out.push({
      start: n.start,
      end: n.start + Math.max(1, n.length),
      pitches: [n.midi],
    });
  }
  for (const e of out) e.pitches.sort((a, b) => a - b);
  return out.filter((e) => e.end > e.start);
}

/** Where tuplets are in a bar: spans whose notes start or end off the straight grid. */
export function findTuplets(
  boundaries: number[],
  grid: Grid,
  meter: Meter,
): Tuplet[] {
  if (grid.compound || meter.beatType !== 4) return [];
  const out: Tuplet[] = [];
  const inside = (a: number, b: number) =>
    boundaries.filter((t) => t > a && t < b);
  for (let s = 0; s < grid.bar; s += 12) {
    // Quarter-note triplets across two beats (only from a strong beat).
    if (s % 24 === 0 && s + 24 <= grid.bar) {
      const ins = inside(s, s + 24).map((t) => t - s);
      if (
        ins.length &&
        ins.some((t) => t === 8 || t === 16) &&
        ins.every((t) => t % 4 === 0 && t !== 12) &&
        ins.some((t) => t % 8 === 0 && t % 3 !== 0)
      ) {
        out.push({ start: s, length: 24 });
        s += 12;
        continue;
      }
    }
    const ins = inside(s, s + 12).map((t) => t - s);
    if (ins.some((t) => t % 3 !== 0) && ins.every((t) => t % 2 === 0))
      out.push({ start: s, length: 12 });
  }
  return out;
}

/**
 * One bar of the line as written pieces: notes (split and tied for the meter), rests in the gaps, a
 * whole-bar rest when the bar is empty. `events` are in ticks from this bar's line; `from` is where
 * writing starts (the pickup bar starts part way).
 */
export function barPieces(
  events: {
    start: number;
    end: number;
    pitches: number[];
    tied: boolean;
    tie: boolean;
  }[],
  meter: Meter,
  from = 0,
): Piece[] {
  const grid = meterGrid(meter);
  const bar = grid.bar;
  if (!events.length && from === 0)
    return [
      {
        start: 0,
        length: bar,
        value: 48,
        dots: 0,
        pitches: [],
        tie: false,
        tied: false,
        wholeBar: true,
      },
    ];
  const slots: {
    start: number;
    end: number;
    pitches: number[];
    tied: boolean;
    tie: boolean;
  }[] = [];
  let at = from;
  for (const e of events) {
    if (e.start > at)
      slots.push({
        start: at,
        end: e.start,
        pitches: [],
        tied: false,
        tie: false,
      });
    slots.push(e);
    at = e.end;
  }
  if (at < bar)
    slots.push({ start: at, end: bar, pitches: [], tied: false, tie: false });
  const boundaries = [...new Set(slots.flatMap((s) => [s.start, s.end]))];
  const tuplets = findTuplets(boundaries, grid, meter);
  const tupletAt = (t: number) =>
    tuplets.find((u) => t >= u.start && t < u.start + u.length);
  const out: Piece[] = [];
  for (const slot of slots) {
    const rest = slot.pitches.length === 0;
    // Cut the slot where tuplets begin and end, then write each part.
    const cuts = [slot.start];
    for (const u of tuplets)
      for (const t of [u.start, u.start + u.length])
        if (t > slot.start && t < slot.end) cuts.push(t);
    cuts.push(slot.end);
    cuts.sort((a, b) => a - b);
    const parts: Piece[] = [];
    for (let i = 0; i + 1 < cuts.length; i++) {
      const a = cuts[i]!;
      const b = cuts[i + 1]!;
      const tuplet = tupletAt(a);
      let spans: { start: number; nominal: number }[];
      if (tuplet) {
        const base = tuplet.start;
        // Inside the tuplet, written time runs 3/2 as fast: one 4-tick note is an eighth.
        const level = (t: number) => {
          const n = ((t - base) * 3) / 2;
          if (t === base) return 3;
          if (tuplet.length === 24) return n % 12 === 0 ? 0 : -1;
          return n % 6 === 0 ? 0 : -1;
        };
        spans = splitSpan(
          a,
          b,
          level,
          rest ? [24, 12, 6, 3] : [24, 18, 12, 9, 6, 3],
          { scale: 1.5 },
        );
      } else
        spans = splitSpan(
          a,
          b,
          grid.level,
          rest
            ? grid.compound
              ? REST_VALUES_COMPOUND
              : REST_VALUES_SIMPLE
            : NOTE_VALUES,
          { syncopatedHalf: !rest && !grid.compound },
        );
      spans.forEach((s, j) => {
        const next = spans[j + 1]?.start ?? b;
        const w = written(s.nominal);
        parts.push({
          start: s.start,
          length: next - s.start,
          value: w.value,
          dots: w.dots,
          pitches: slot.pitches,
          tie: false,
          tied: false,
          tuplet,
        });
      });
    }
    if (!rest) {
      parts.forEach((p, j) => {
        p.tie = j < parts.length - 1 || slot.tie;
        p.tied = j > 0 || slot.tied;
      });
    }
    out.push(...parts);
  }
  return out;
}

/**
 * Beam groups: runs of eighths and shorter (no rests between) inside one beat, a dotted beat in 6/8, or
 * one tuplet. In 4/4 two beats of plain eighths join into one group of four. Returns index lists.
 */
export function beamGroups(pieces: Piece[], meter: Meter): number[][] {
  const grid = meterGrid(meter);
  const span = (p: Piece) => {
    if (p.tuplet) return `t${p.tuplet.start}`;
    return `b${Math.floor(p.start / grid.beat)}`;
  };
  const beamable = (p: Piece) => p.pitches.length > 0 && p.value <= 6;
  const groups: number[][] = [];
  let current: number[] = [];
  let key = "";
  const flush = () => {
    if (current.length > 1) groups.push(current);
    current = [];
  };
  pieces.forEach((p, i) => {
    const k = span(p);
    if (!beamable(p)) {
      flush();
      key = "";
      return;
    }
    if (k !== key) flush();
    key = k;
    current.push(i);
  });
  flush();
  // 4/4: two neighbouring beats of four plain eighths in all (1–2 or 3–4) become one group.
  if (!grid.compound && meter.beats === 4 && meter.beatType === 4) {
    const merged: number[][] = [];
    for (let i = 0; i < groups.length; i++) {
      const a = groups[i]!;
      const b = groups[i + 1];
      const plain = (g: number[]) =>
        g.length === 2 &&
        g.every(
          (j) =>
            pieces[j]!.value === 6 && !pieces[j]!.dots && !pieces[j]!.tuplet,
        );
      if (
        b &&
        plain(a) &&
        plain(b) &&
        pieces[a[0]!]!.start % 24 === 0 &&
        pieces[b[0]!]!.start === pieces[a[0]!]!.start + 12 &&
        b[0] === a[a.length - 1]! + 1
      ) {
        merged.push([...a, ...b]);
        i++;
      } else merged.push(a);
    }
    return merged;
  }
  return groups;
}
