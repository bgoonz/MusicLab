import type {
  ChordAnalysis,
  TranscribedNote,
  Transcription,
} from "@practice-lab/protocol";
import type { SongMap } from "./form";
import { keyByAccidentals, keyForNotes, keyOfNotes } from "./key";
import {
  instrumentOrder,
  scoreInstrument,
  sharedInstrument,
} from "./instruments";
import {
  findRhythm,
  moments,
  type HeardBars,
  type Rhythm,
} from "./rhythm/rhythm";
import { joinNotes, pickLine } from "./rhythm/lines";
import { pianoBeat, SURE } from "./rhythm/piano-beat";
import { reduceChords } from "./rhythm/reduce";
import { gather, oneHand, ring, topLine } from "./rhythm/ring";
import {
  barTicks,
  TICKS,
  type DrumName,
  type Meter,
  type ScoreNote,
  type ScorePart,
  type SongScore,
} from "./types";

export type { DrumName, ScoreNote, ScorePart, SongScore } from "./types";
export { SCORE_INSTRUMENTS, scoreInstrument } from "./instruments";
export { keyOfNotes } from "./key";
export { joinNotes, pickLine } from "./rhythm/lines";
export { reduceChords } from "./rhythm/reduce";
export { gather, ring, topLine } from "./rhythm/ring";

/**
 * A score from a song (Song Studio): the notes the app heard, read as rhythm (rhythm.ts) and written out as
 * parts. It needs no chords and no beats from the audio: a tune hummed on its own still gives a score.
 */

export type Layout = "auto" | "line" | "piano" | "chords" | "band";

export interface ScoreOptions {
  title?: string;
  /** Which lines to write; default both. */
  melody?: boolean;
  bass?: boolean;
  /**
   * What was recorded. "line": one voice or instrument playing single notes. "piano" and "chords": one
   * instrument playing chords, everything heard on two staves (named for a pianist's hands, or "Upper
   * staff" and "Lower staff" for a guitar or anything else). "band": a melody and a bass line picked from
   * everything. "auto" decides between a line and a band; it can't tell one chord instrument from a band
   * by its notes, so say "chords" when you know (a separated song with no drums and no voice).
   */
  layout?: Layout;
  /**
   * For "chords": true writes the chord again each time it is struck (a strumming pattern, with its
   * rests); false, the default, writes each chord once and holds it as long as it lasts.
   */
  strums?: boolean;
  /** The MIDI note that parts melody from bass, default 55 (G3): the bass line stays under it. */
  split?: number;
  /**
   * Lines the app decoded one note at a time (Transcription.lines), or each heard in its own stem of a
   * separated song (lab.media.stems), used whole instead of picking them out of `notes`.
   */
  melodyNotes?: readonly TranscribedNote[];
  bassNotes?: readonly TranscribedNote[];
  /**
   * A separated song's other instruments (guitars, keys), heard in their own stem while the melody came
   * from the voice: written as a line of their own between the melody and the bass, named "Instruments".
   * A band only. They are placed on the beat the other lines and the drums give; they don't set it.
   */
  otherNotes?: readonly TranscribedNote[];
  /**
   * Each instrument heard on its own, by its id (instruments.ts; MuScriptor's group names), as Song Studio
   * gets them when the musician names the instruments in the song: a part each, written the way that
   * instrument's part is (a guitar and a bass guitar an octave above how they sound, a keyboard on two
   * staves), top to bottom tune, guitars, keys, bass. A band; `melodyNotes`, `bassNotes` and `otherNotes`
   * are left unused. With `drums`, the drum part goes last.
   *
   * Every one given has its staff, with rests when it has no notes: the musician named it (Bryan, 31 December
   * 2026: "if I selected seven instruments, I should see seven staffs"). "drums" may be among them, for a kit
   * nothing was heard of. `with`: other instruments whose notes are in the same list, not told apart by the
   * model that heard them: one staff, named for all of them.
   */
  instruments?: readonly {
    id: string;
    with?: readonly string[];
    notes: readonly TranscribedNote[];
  }[];
  /** Transcription.lines whole: `solo` is used for one line alone, `melody` and `bass` for a band. */
  lines?: Transcription["lines"];
  /**
   * A drum kit's hits (lab.media.analyze({ stem: "drums" }).drums). They are written as a drum part, and
   * they say where the bars are: the kick on the first beat, the snare on the beats between.
   */
  drums?: readonly {
    drum: DrumName;
    time: number;
    strength?: number;
    loudness?: number;
  }[];
  /** False leaves the drum part out; the drums still set the bars. */
  drumPart?: boolean;
  /**
   * Beats that are known (a beat tracker's, or tapped), and the downbeats when they are known too: the
   * bars are theirs, and only how the beats divide is read from the notes (RhythmHints.grid).
   */
  grid?: {
    beats: readonly number[];
    downbeats?: readonly number[];
    /** Seconds each beat may move toward the notes: 0 for a click or a tracker, about 0.045 for taps. */
    loose?: number;
  };
  /**
   * With `layout: "piano"`: the notes come from a model that hears a piano's every attack, and these are the beats
   * and bar lines a tracker heard with them (empty: none). The beat is then read from the notes as a pianist plays
   * them, pushing and pulling (piano-beat.ts), a note played again is written again, each hand keeps its notes
   * across middle C, and the key is the one with the fewest accidentals. `unsure` on the score: the beat wasn't clear.
   */
  piano?: { beats: readonly number[]; downbeats: readonly number[] };
  /**
   * The beats and bar lines a beat tracker heard (Transcription.grid): where its beats are the page's own,
   * they say which one starts a bar, and when there are three to it. `grid` wins over it.
   */
  heard?: HeardBars;
  /** The musician's own corrections, over what was heard. */
  meter?: Meter;
  tempo?: number;
  /** Bar lines moved this many beats later (negative: earlier). */
  shift?: number;
}

/** Octaves, fifths and thirds above a note that its own overtones ring at. */
const OVERTONES = new Set([12, 19, 24, 28, 31, 36]);

/** The notes without the overtones of lower ones, which a model hears as softer notes of their own. */
function fundamentals(notes: readonly TranscribedNote[]): TranscribedNote[] {
  const order = [...notes].sort((a, b) => a.time - b.time);
  return order.filter((n, i) => {
    for (let k = i - 1, seen = 0; k >= 0 && seen < 24; k--, seen++)
      if (rings(order[k]!, n)) return false;
    for (let k = i + 1; k < order.length; k++) {
      if (order[k]!.time > n.time + 0.08) break;
      if (rings(order[k]!, n)) return false;
    }
    return true;
  });
}
/** Whether `high` is only an overtone of `low`. */
const rings = (low: TranscribedNote, high: TranscribedNote) =>
  OVERTONES.has(high.midi - low.midi) &&
  high.velocity < low.velocity &&
  high.time > low.time - 0.08 &&
  high.time < low.time + low.duration &&
  high.time + high.duration < low.time + low.duration + 0.25;

/** How many notes sound at once while anything sounds. */
export function thickness(notes: readonly TranscribedNote[]): number {
  if (!notes.length) return 0;
  const edges = notes.flatMap((n) => [
    { t: n.time + 0.03, d: 1 },
    { t: n.time + Math.max(0.04, n.duration - 0.03), d: -1 },
  ]);
  edges.sort((a, b) => a.t - b.t || a.d - b.d);
  let on = 0;
  let last = 0;
  let sounding = 0;
  let sum = 0;
  for (const e of edges) {
    if (on > 0) {
      sounding += e.t - last;
      sum += on * (e.t - last);
    }
    on += e.d;
    last = e.t;
  }
  return sounding ? sum / sounding : 1;
}

/** The lowest note a guitar in drop D plays: a band's bass, and a piano's left hand, go under it. */
const LOWEST = 38;

/**
 * Chords with nothing under a guitar's range are one instrument (a guitar, a ukulele, a small keyboard
 * part): a band has a bass under it. Measured on 20 December 2026: of 25 guitar recordings none had 2 % of
 * its notes under D2 (the lowest was 0.4 % of the sound); eight band mixes and two low piano pieces all
 * had (their fiftieth lowest note was B0 to G1). It can't tell a singer with one guitar from the guitar
 * alone: both are written on two staves, the tune on top.
 */
export function oneInstrument(notes: readonly TranscribedNote[]): boolean {
  if (notes.length < 8) return false;
  const low = notes.filter((n) => n.midi < LOWEST).length;
  return low < 0.02 * notes.length;
}

const roleOf = (part: ScorePart) =>
  part.instrument ? scoreInstrument(part.instrument).role : "";
const leads = (part: ScorePart) => roleOf(part) === "lead";
const basses = (part: ScorePart) => roleOf(part) === "bass";

/** A part's clef by where most of its notes lie. */
const clefFor = (notes: readonly { midi: number }[]): "treble" | "bass" => {
  const sorted = notes.map((n) => n.midi).sort((a, b) => a - b);
  return (sorted[Math.floor(sorted.length / 2)] ?? 60) < 55 ? "bass" : "treble";
};

/**
 * Two hands: at each moment the notes are split where each hand stays within reach and near where it was, so a
 * melody that dips below middle C stays in the right hand.
 */
export function splitHands(
  notes: readonly TranscribedNote[],
): [right: number[], left: number[]] {
  const right: number[] = [];
  const left: number[] = [];
  let r = 67;
  let l = 48;
  for (const m of moments(notes)) {
    const ids = [...m.notes].sort((a, b) => notes[a]!.midi - notes[b]!.midi);
    let best = { cost: Infinity, cut: 0 };
    for (let cut = 0; cut <= ids.length; cut++) {
      const low = ids.slice(0, cut).map((i) => notes[i]!.midi);
      const high = ids.slice(cut).map((i) => notes[i]!.midi);
      let cost = 0;
      for (const [hand, centre] of [
        [low, l],
        [high, r],
      ] as const) {
        if (!hand.length) continue;
        const span = hand.at(-1)! - hand[0]!;
        const mean = hand.reduce((a, b) => a + b, 0) / hand.length;
        cost +=
          Math.max(0, span - 12) * 3 +
          Math.max(0, hand.length - 5) * 10 +
          0.1 * Math.abs(mean - centre) * Math.sqrt(hand.length);
      }
      // Notes far on the wrong side of middle C.
      for (const n of low) cost += Math.max(0, n - 62) * 0.15;
      for (const n of high) cost += Math.max(0, 56 - n) * 0.15;
      if (cost < best.cost) best = { cost, cut };
    }
    const low = ids.slice(0, best.cut);
    const high = ids.slice(best.cut);
    left.push(...low);
    right.push(...high);
    const mean = (list: number[]) =>
      list.reduce((a, i) => a + notes[i]!.midi, 0) / list.length;
    if (low.length) l = 0.7 * l + 0.3 * mean(low);
    if (high.length) r = 0.7 * r + 0.3 * mean(high);
  }
  return [right, left];
}

/**
 * A staff's tune on top and what rings under it in a second voice (20 December 2026: Bryan's neo soul guitar,
 * written as one voice, tied each held note into every note of the line above it, so the line read as a run
 * of chords; MuseScore writes the held notes apart, and the line stands out). The tune is the top of what is
 * struck (ring.ts `topLine`), one note at a time; everything else is voice 2. Nothing under the tune: one voice.
 */
export function overUnder(notes: readonly ScoreNote[]): ScoreNote[] {
  const line = topLine(notes);
  const onTop = new Set(line.map((n) => `${n.start}:${n.midi}`));
  const tops = new Map(line.map((n) => [n.start, n]));
  const rest = notes
    .filter((n) => !onTop.has(`${n.start}:${n.midi}`))
    .map((n) => {
      // Struck and let go with the tune's note: a chord of the tune's voice. Held under the tune: below it.
      const top = tops.get(n.start);
      return top && top.length === n.length
        ? { ...n }
        : { ...n, voice: 2 as const };
    });
  return [...line, ...rest].sort(
    (a, b) => a.start - b.start || a.midi - b.midi,
  );
}

/** Notes of one staff that start together share a stem, so they get one length; none runs into the next. */
function oneVoice(notes: ScoreNote[]): ScoreNote[] {
  const sorted = [...notes].sort(
    (a, b) => a.start - b.start || a.midi - b.midi,
  );
  const starts = [...new Set(sorted.map((n) => n.start))];
  const out: ScoreNote[] = [];
  starts.forEach((start, i) => {
    const group = sorted.filter((n) => n.start === start);
    const space = (starts[i + 1] ?? Infinity) - start;
    const length = Math.min(space, Math.max(...group.map((n) => n.length)));
    const seen = new Set<number>();
    for (const n of group) {
      if (seen.has(n.midi)) continue;
      seen.add(n.midi);
      out.push({ ...n, start, length });
    }
  });
  return out;
}

const loudnessOf = ({ loudness }: { loudness?: number }) =>
  loudness === undefined ? {} : { loudness };

/** The song's loud notes (this share of them are quieter) play this hard, as loud as every note did before. */
const LOUD_SHARE = 0.9;
const LOUD = 0.9;
/** The recording's differences, a little gentler: 20 dB apart is played 14 apart, and nothing is lost. */
const GENTLE = 0.7;
const SOFTEST = 0.1;

/**
 * How loud each note plays, from how loud it was in the recording (`loudness` as heard: any scale, the same for
 * every part). The loud ones play as loud as the score always has, and the rest keep their distance from them, in
 * their own part and between the parts. A score whose notes say nothing is left alone.
 */
function balance(parts: readonly ScorePart[]) {
  const all = parts.flatMap((p): { loudness?: number }[] => [
    ...p.notes,
    ...(p.hits ?? []),
  ]);
  const heard = all
    .flatMap((n) => (n.loudness ? [n.loudness] : []))
    .sort((a, b) => a - b);
  const loud = heard[Math.floor(heard.length * LOUD_SHARE)];
  for (const n of all) {
    if (n.loudness === undefined) continue;
    if (!loud) delete n.loudness;
    else
      n.loudness =
        Math.round(
          Math.min(1, Math.max(SOFTEST, LOUD * (n.loudness / loud) ** GENTLE)) *
            1000,
        ) / 1000;
  }
}

/** The score of a song from its notes. `analysis` and `map` (lab.theory.songMap) add beats, chords and form. */
export function songScore(
  notes: readonly TranscribedNote[],
  analysis: ChordAnalysis | null = null,
  map: SongMap | null = null,
  options: ScoreOptions = {},
): SongScore {
  const split = options.split ?? 55;
  const alone = options.layout === "piano" ? options.piano : undefined;
  const joined = alone ? [...notes] : joinNotes(notes);
  const asked = options.instruments ?? [];
  // With nothing heard of any of them there is no band to write.
  const named = (asked.some((i) => i.notes.length) ? asked : [])
    .filter((i) => i.id !== "drums")
    .sort((a, b) => instrumentOrder(a.id) - instrumentOrder(b.id));
  const separate = Boolean(
    options.bassNotes || options.drums?.length || named.length,
  );
  const layout: Layout = named.length
    ? "band"
    : options.layout && options.layout !== "auto"
      ? options.layout
      : separate
        ? "band"
        : thickness(fundamentals(joined)) < 1.3
          ? "line"
          : oneInstrument(joined)
            ? "chords"
            : "band";
  // An instrument worked out, not chosen, is written as it was played unless the caller says held.
  const strums =
    options.strums ?? (layout === "chords" && options.layout !== "chords");
  // Each strum written: from the notes whose attacks are sure (lines.struck), when the host sends them.
  // Every struck note is then written, so a note the model only thinks it heard would be on the page.
  const struck =
    layout === "chords" && strums && options.lines?.struck
      ? options.lines.struck
      : null;
  const lines: {
    name: string;
    clef?: "treble" | "bass";
    notes: readonly TranscribedNote[];
    /** False: placed on the pulse the other lines give, without a say in it. */
    pulse?: boolean;
    /** The instrument named for it (instruments.ts), and those that share its staff. */
    id?: string;
    with?: readonly string[];
  }[] = [];
  if (named.length) {
    // The tunes and bass lines set the pulse with the drums, as a band's melody and bass do; chords held
    // over the beat say little about it. With neither, everything does.
    const steady = named.some((i) => {
      if (!i.notes.length) return false;
      const role = scoreInstrument(i.id).role;
      return role === "lead" || role === "bass";
    });
    for (const i of named) {
      const role = scoreInstrument(i.id).role;
      lines.push({
        name: sharedInstrument([i.id, ...(i.with ?? [])]).name,
        id: i.id,
        ...(i.with?.length ? { with: i.with } : {}),
        notes: i.notes,
        pulse:
          role === "lead" ||
          role === "bass" ||
          (!steady && !options.drums?.length),
      });
    }
  } else if (layout === "line") {
    if (options.melody !== false || options.bass !== false)
      lines.push({
        name: "Melody",
        notes:
          options.melodyNotes ??
          options.lines?.solo ??
          pickLine(notes, "top", 0),
      });
  } else if (layout === "piano" || layout === "chords") {
    const heard = struck ? joinNotes(struck) : joined;
    const [right, left] = splitHands(heard);
    if (options.melody !== false)
      lines.push({
        name: layout === "piano" ? "Right hand" : "Upper staff",
        clef: "treble",
        notes: right.map((i) => heard[i]!),
      });
    if (options.bass !== false)
      lines.push({
        name: layout === "piano" ? "Left hand" : "Lower staff",
        clef: "bass",
        notes: left.map((i) => heard[i]!),
      });
  } else {
    if (options.melody !== false)
      lines.push({
        name: "Melody",
        notes:
          options.melodyNotes ??
          options.lines?.melody ??
          pickLine(notes, "top", split),
      });
    if (options.otherNotes?.length)
      lines.push({
        name: "Instruments",
        notes: options.otherNotes,
        pulse: false,
      });
    if (options.bass !== false)
      lines.push({
        name: "Bass",
        clef: "bass",
        notes:
          options.bassNotes ??
          options.lines?.bass ??
          pickLine(notes, "bottom", split),
      });
  }
  const read = alone && !options.grid ? pianoBeat(notes, alone, options) : null;
  const grid = read ?? options.grid;
  // The pulse is read from everything that is written, with drums as the steadiest of it.
  const forPulse = lines.flatMap((l) =>
    l.pulse === false ? [] : [...l.notes],
  );
  for (const h of options.drums ?? [])
    forPulse.push({
      midi: h.drum === "kick" ? 36 : 60,
      time: h.time,
      duration: 0.1,
      velocity: h.strength ?? 0.6,
    });
  const beats = analysis?.beats ?? [];
  const changes =
    map?.bars.flatMap((b, i) =>
      i && b.chords[0]?.text !== map.bars[i - 1]!.chords.at(-1)?.text
        ? [b.time]
        : [],
    ) ?? [];
  const rhythm = findRhythm(
    [...forPulse].sort((a, b) => a.time - b.time),
    {
      beats,
      // One line alone has no chords to go by.
      ...(layout === "line"
        ? {}
        : { bars: map?.bars.map((b) => b.beat) ?? [], changes }),
      ...(options.drums?.length ? { drums: options.drums } : {}),
      ...(options.meter ? { meter: options.meter } : {}),
      ...(options.tempo && !read ? { tempo: options.tempo } : {}),
      ...(options.shift ? { shift: options.shift } : {}),
      ...(grid ? { grid } : {}),
      ...(options.heard ? { heard: options.heard } : {}),
      also: lines.flatMap((l) => (l.pulse === false ? l.notes : [])),
    },
  );
  const title = options.title ?? "Song";
  if (!rhythm) return chordsAlone(title, map, options.meter, analysis);
  const perBar = barTicks(rhythm.meter);
  let pickup = rhythm.pickup;
  // One instrument playing chords: each chord once, held as long as it lasts, and the runs between them
  // (reduce.ts). The upper staff takes middle C and above.
  const reduced =
    layout === "chords"
      ? reduceChords(struck ? joinNotes(struck) : joined, rhythm, {
          strums,
          raw: struck ?? notes,
          sure: !!struck,
        })
      : null;
  // One instrument's staves (a guitar, a piano): its notes as long as they rang, the held ones tied under
  // the ones that move (ring.ts). A line of a band is one voice.
  const rung = layout === "chords" || layout === "piano";
  const beatTicks = rhythm.meter.beatType === 8 ? 18 : TICKS;
  const whole = rung
    ? gather(
        reduced ??
          lines.flatMap((line) =>
            rhythm.place(line.notes).map((r) => {
              const note = line.notes[r.index]!;
              return {
                start: r.start,
                length: r.length,
                midi: note.midi,
                time: note.time,
                duration: note.duration,
                velocity: note.velocity,
                ...loudnessOf(note),
              };
            }),
          ),
        rhythm,
      )
    : null;
  const placedNotes = (line: (typeof lines)[number]): ScoreNote[] =>
    rhythm.place(line.notes).map((r) => {
      const note = line.notes[r.index]!;
      return {
        start: r.start,
        length: r.length,
        midi: note.midi,
        time: note.time,
        duration: note.duration,
        velocity: note.velocity,
        ...loudnessOf(note),
      };
    });
  const hand = (played: readonly TranscribedNote[]) =>
    new Set(played.map((n) => `${n.midi}:${n.time}`));
  const parts: ScorePart[] = lines.map((line) => {
    if (line.id) return namedPart(line.id, line.with ?? [], line.notes);
    if (whole) {
      const played = hand(alone ? line.notes : []);
      // Middle C and above on the upper staff; a pianist's hands keep their own notes across it.
      const own = whole.filter(
        alone
          ? (n) => played.has(`${n.midi}:${n.time}`)
          : (n) => (line.clef === "treble") === n.midi >= 60,
      );
      return {
        name: line.name,
        clef: line.clef ?? clefFor(line.notes),
        notes: alone
          ? oneHand(ring(own, joined, rhythm, beatTicks))
          : ring(own, joined, rhythm, beatTicks),
      };
    }
    const placed = rhythm.place(line.notes).map((r) => {
      const note = line.notes[r.index]!;
      return {
        start: r.start,
        length: r.length,
        midi: note.midi,
        time: note.time,
        duration: note.duration,
        velocity: note.velocity,
        ...loudnessOf(note),
      };
    });
    return {
      name: line.name,
      clef: line.clef ?? clefFor(line.notes),
      notes: oneVoice(placed),
    };
  });
  /** A named instrument's part, written the way that instrument's part is. */
  function namedPart(
    id: string,
    others: readonly string[],
    heard: readonly TranscribedNote[],
  ): ScorePart {
    const instrument = sharedInstrument([id, ...others]);
    const { name, short } = instrument;
    const octave = instrument.octave ?? 0;
    const written = (list: readonly ScoreNote[]) =>
      list.map((n) => ({ midi: n.midi + 12 * octave }));
    const own = {
      ...(short ? { short } : {}),
      instrument: id,
      ...(others.length ? { with: [...others] } : {}),
      ...(octave ? { octave } : {}),
    };
    if (instrument.role === "lead" || instrument.role === "bass") {
      const line = oneVoice(placedNotes({ name, notes: heard }));
      return {
        name,
        clef: instrument.role === "bass" ? "bass" : clefFor(written(line)),
        notes: line,
        ...own,
      };
    }
    // Chords: struck together written together, and each note held as long as it rang (ring.ts). A named
    // instrument's notes are each struck (MuScriptor writes attacks), so none are joined: a chord struck
    // again an eighth later is two chords.
    const together = heard;
    const struck = gather(placedNotes({ name, notes: together }), rhythm!);
    if (instrument.role === "chords") {
      const rang = ring(struck, together, rhythm!, beatTicks);
      return {
        name,
        clef: clefFor(written(rang)),
        notes: overUnder(rang),
        ...own,
      };
    }
    // A keyboard: middle C and above for the right hand, the rest for the left, each on its staff.
    const upper = ring(
      struck.filter((n) => n.midi >= 60),
      together,
      rhythm!,
      beatTicks,
    );
    const lower = ring(
      struck.filter((n) => n.midi < 60),
      together,
      rhythm!,
      beatTicks,
    ).map((n) => ({ ...n, staff: 2 as const }));
    return {
      name,
      clef: "treble",
      staves: 2,
      notes: [...upper, ...lower].sort((a, b) => a.start - b.start),
      ...own,
    };
  }
  // The kit counts towards the song's length whether or not its part is written, so leaving the drums
  // out never changes the number of bars.
  const kit = options.drums?.length ? drumPart(options.drums, rhythm) : null;
  if (options.drumPart !== false) {
    if (kit) parts.push(kit);
    else if (named.length && asked.some((i) => i.id === "drums"))
      parts.push({ name: "Drums", clef: "percussion", notes: [], hits: [] });
  }
  const swing16 =
    !rhythm.swing &&
    rhythm.meter.beatType === 4 &&
    swungSixteenths(
      kit && !parts.includes(kit) ? [...parts, kit] : parts,
      rhythm,
    );
  // The song ends with the bar its last sound starts in: a last note or chord ringing on past the bar
  // line is not another bar (18 December: 11 of 12 test songs were written a bar too long).
  const sounding = soundingBars(map, analysis);
  const lastBar = sounding ? map!.bars[sounding - 1]! : null;
  const songEnd =
    lastBar && analysis
      ? rhythm.ticksAt(
          lastBar.time +
            (sounding > 1
              ? lastBar.time - map!.bars[sounding - 2]!.time
              : (analysis.end ?? lastBar.time) - lastBar.time),
        )
      : 0;
  // A held chord is written once at its start, so it counts to its end: the song is not over where its
  // last chord begins.
  const lastStart = Math.max(
    0,
    ...parts.flatMap((p) =>
      p.notes.map((n) => (reduced ? n.start + n.length - 1 : n.start)),
    ),
    ...(kit?.hits ?? []).map((h) => h.start),
  );
  let bars = Math.max(
    1,
    Math.floor(lastStart / perBar) + 1,
    Math.round(songEnd / perBar),
  );
  // An instrument placed on the others' beat may start before them (a guitar's intro): so does the page.
  for (const p of [...parts, ...(kit ? [kit] : [])])
    for (const n of [...p.notes, ...(p.hits ?? [])])
      pickup = Math.max(pickup, -n.start);
  const { chords, sections } = harmony(map, analysis, rhythm, perBar, bars);
  // Chords before the first written note (an intro) get bars of their own; a pickup longer than half a
  // bar is a first bar with a rest.
  const added = Math.max(
    pickup > perBar / 2 ? Math.ceil(pickup / perBar) : 0,
    Math.ceil(-Math.min(0, ...chords.map((c) => c.start)) / perBar),
  );
  const shift = added * perBar;
  if (added) {
    for (const p of parts) {
      for (const n of p.notes) n.start += shift;
      for (const h of p.hits ?? []) h.start += shift;
    }
    for (const c of chords) c.start += shift;
    bars += added;
    pickup = 0;
  }
  const form: SongScore["sections"] = [];
  sections.forEach((s, i) => {
    // The first section takes in a pickup bar before it.
    const bar = !i && s.bar <= 0 ? 0 : Math.max(0, s.bar + added);
    // Sections that went by before anything was written: the one playing at the first bar counts.
    if (form.at(-1)?.bar === bar) form.pop();
    form.push({ bar, label: s.label });
  });
  for (const p of parts) {
    p.notes = p.notes
      .filter((n) => n.start >= -pickup && n.start < bars * perBar)
      .map((n) => ({
        ...n,
        length: Math.min(n.length, bars * perBar - n.start),
      }));
    if (p.hits)
      p.hits = p.hits.filter(
        (h) => h.start >= -pickup && h.start < bars * perBar,
      );
  }
  balance(parts);
  const all = parts.flatMap((p) => p.notes).sort((a, b) => a.start - b.start);
  // The tune for a lead sheet: the top of what one instrument plays. Instruments named with no tune among
  // them: the top of the first that plays chords (its upper staff).
  const chordal = named.length
    ? (parts.find((p) => p.with && leads(p) && p.notes.length) ??
      parts.find(
        (p) => p.instrument && !leads(p) && !basses(p) && p.notes.length,
      ))
    : undefined;
  const tuned = parts.some((p) => leads(p) && !p.with && p.notes.length);
  const lead = rung
    ? topLine(all)
    : chordal && !tuned
      ? topLine(chordal.notes.filter((n) => n.staff !== 2))
      : [];
  const heardKey =
    map?.key && map.bars.length > 3 && layout !== "line"
      ? map.key
      : (keyOfNotes(all) ?? map?.key ?? null);
  // Each instrument written on its own is close enough to what was played to check the key by.
  const key = named.length ? keyForNotes(all, heardKey) : heardKey;
  return {
    title,
    key: alone ? (keyByAccidentals(all) ?? map?.key ?? keyOfNotes(all)) : key,
    tempo: rhythm.tempo,
    meter: rhythm.meter,
    pickup,
    bars,
    parts,
    chords,
    sections: form,
    layout,
    ...(read && read.sure < SURE ? { unsure: true } : {}),
    ...(lead.length ? { lead } : {}),
    ...(rhythm.swing ? { swing: true } : {}),
    ...(swing16 ? { swing16: true } : {}),
    timeOf: (tick) => rhythm.timeOf(tick - shift),
    tickAt: (time) => rhythm.ticksAt(time) + shift,
  };
}

/**
 * How many of the map's bars the song sounds in: all of them, less a last one that is only the final chord
 * ringing on (much quieter than the song's bars, and no new chord).
 */
function soundingBars(
  map: SongMap | null,
  analysis: ChordAnalysis | null,
): number {
  const bars = map?.bars ?? [];
  if (bars.length < 3 || !analysis?.energy.length) return bars.length;
  const per = Math.max(1, bars[1]!.beat - bars[0]!.beat);
  const loud = (b: number) => {
    const e = analysis.energy.slice(bars[b]!.beat, bars[b]!.beat + per);
    return e.length ? e.reduce((sum, v) => sum + v, 0) / e.length : 0;
  };
  const all = bars.map((_, b) => loud(b)).sort((x, y) => x - y);
  const usual = all[Math.floor(all.length / 2)]!;
  const before = bars.at(-2)!.chords.at(-1)?.text;
  const carried = bars
    .at(-1)!
    .chords.every(
      (c) => c.text === before || c.text === "N.C." || c.text === "-",
    );
  return carried && loud(bars.length - 1) < 0.3 * usual
    ? bars.length - 1
    : bars.length;
}

/**
 * Add a chord where the harmony changes. A stretch with no chord ("N.C.": a drum break) ends the one before
 * it, so the chart doesn't say it goes on; there is none before the first chord.
 */
function addChord(chords: SongScore["chords"], start: number, heard: string) {
  const text = heard === "-" ? "N.C." : heard;
  const last = chords.at(-1);
  if (last ? last.text === text : text === "N.C.") return;
  if (last && start <= last.start) {
    // Rounded onto the start of a stretch without one: the chord is what is there.
    if (last.text !== "N.C.") return;
    if (chords.at(-2)?.text === text) chords.pop();
    else last.text = text;
    return;
  }
  chords.push({ start, text });
}

/** No notes to write (none heard, or not listened for yet): the song map's own bars, with their chords. */
function chordsAlone(
  title: string,
  map: SongMap | null,
  chosen?: Meter,
  analysis: ChordAnalysis | null = null,
): SongScore {
  const bars = (map?.bars ?? []).slice(0, soundingBars(map, analysis));
  const meter: Meter = chosen ?? { beats: map?.beatsPerBar || 4, beatType: 4 };
  const perBar = barTicks(meter);
  const chords: SongScore["chords"] = [];
  bars.forEach((bar, b) =>
    bar.chords.forEach((c, half) => {
      const late = half
        ? Math.ceil(meter.beats / 2) * (perBar / meter.beats)
        : 0;
      addChord(chords, b * perBar + late, c.text);
    }),
  );
  return {
    title,
    key: map?.key ?? null,
    tempo: map?.tempo || 100,
    meter,
    pickup: 0,
    bars: bars.length,
    parts: [],
    chords,
    sections: (map?.sections ?? []).map((s) => ({
      bar: s.bar,
      label: s.label,
    })),
    ...(bars.length
      ? {
          timeOf: (tick: number) => {
            const at = tick / perBar;
            const b = Math.max(0, Math.min(bars.length - 1, Math.floor(at)));
            const from = bars[b]!.time;
            const to =
              bars[b + 1]?.time ??
              from + (meter.beats * 60) / (map?.tempo || 100);
            return from + (at - b) * (to - from);
          },
          tickAt: (time: number) => {
            let b = 0;
            while (b + 1 < bars.length && bars[b + 1]!.time <= time) b++;
            const from = bars[b]!.time;
            const to =
              bars[b + 1]?.time ??
              from + (meter.beats * 60) / (map?.tempo || 100);
            return (b + (time - from) / (to - from)) * perBar;
          },
        }
      : {}),
  };
}

/**
 * Whether the sixteenths between the eighths are played late, as swung sixteenths are (neo soul, hip hop): the
 * second sixteenth of each eighth heard about a third of the way through the beat, not a quarter, and the
 * fourth at five sixths, not three quarters. They are written straight (a sixteenth is easier to read than a
 * triplet), so the page says how they are played. Measured against the eighths, so a player a little behind
 * the beat all along is not swinging.
 */
function swungSixteenths(parts: readonly ScorePart[], rhythm: Rhythm): boolean {
  const off: number[] = [];
  const on: number[] = [];
  const add = (start: number, time: number | undefined) => {
    if (time === undefined) return;
    const at = ((start % 6) + 6) % 6;
    const late = rhythm.ticksAt(time) - start;
    if (at === 3) off.push(late);
    else if (at === 0) on.push(late);
  };
  for (const p of parts) {
    for (const n of p.notes) add(n.start, n.time);
    for (const h of p.hits ?? []) add(h.start, h.time);
  }
  if (off.length < 16 || on.length < 16) return false;
  const median = (list: number[]) =>
    [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)]!;
  // Swung, the late sixteenth is a tick behind (4 ticks into its eighth, not 3); straight, none.
  return median(off) - median(on) > 0.5;
}

function drumPart(
  drums: NonNullable<ScoreOptions["drums"]>,
  rhythm: Rhythm,
): ScorePart {
  const order: DrumName[] = ["kick", "snare", "hat"];
  // A kit is struck on the grid: each hit goes to the nearest sixteenth (or third of a swung beat, its
  // late eighth written straight). A melody's loose notes are read a beat at a time and pulled to the
  // simplest pattern (rhythm.place), which moved one kick in three off the last sixteenth of its beat.
  const tickOf = (time: number) => {
    const at = rhythm.ticksAt(time);
    if (!rhythm.swing) return Math.round(at / 3) * 3;
    const beat = Math.floor(at / TICKS);
    const third = Math.round((at - beat * TICKS) / 4);
    return beat * TICKS + (third === 2 ? 6 : third === 3 ? TICKS : third * 4);
  };
  const at = new Map<number, Set<DrumName>>();
  const played = new Map<number, number>();
  const loud = new Map<number, number>();
  for (const hit of drums) {
    const start = tickOf(hit.time);
    if (!at.has(start)) at.set(start, new Set());
    at.get(start)!.add(hit.drum);
    played.set(start, Math.min(played.get(start) ?? Infinity, hit.time));
    if (hit.loudness !== undefined)
      loud.set(start, Math.max(loud.get(start) ?? 0, hit.loudness));
  }
  return {
    name: "Drums",
    clef: "percussion",
    notes: [],
    hits: [...at.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([start, d]) => ({
        start,
        drums: order.filter((x) => d.has(x)),
        time: played.get(start)!,
        ...loudnessOf({ loudness: loud.get(start) }),
      })),
  };
}

/** The chart's chords and sections on the score's own bars; those before its first note are negative. */
function harmony(
  map: SongMap | null,
  analysis: ChordAnalysis | null,
  rhythm: Rhythm,
  perBar: number,
  bars: number,
) {
  const chords: SongScore["chords"] = [];
  const sections: SongScore["sections"] = [];
  if (!map || !analysis) return { chords, sections };
  const beat = rhythm.meter.beatType === 8 ? 18 : 12;
  map.bars.forEach((bar, b) => {
    const end = map.bars[b + 1]?.time ?? analysis.end ?? bar.time + 2;
    bar.chords.forEach((c, half) => {
      const time =
        bar.chords.length === 2 && half === 1 ? (bar.time + end) / 2 : bar.time;
      let start = Math.round(rhythm.ticksAt(time) / beat) * beat;
      // A chord heard a beat away from a bar line belongs on it.
      const line = Math.round(start / perBar) * perBar;
      if (half === 0 && Math.abs(start - line) <= beat) start = line;
      if (start >= bars * perBar) return;
      addChord(chords, start, c.text);
    });
  });
  // Less than a bar before the first one: the same chord from the start.
  if (
    chords[0] &&
    chords[0].start < 0 &&
    chords[0].start > -perBar &&
    (!chords[1] || chords[1].start > 0)
  )
    chords[0].start = 0;
  for (const s of map.sections) {
    const bar = Math.round(rhythm.ticksAt(s.start) / perBar);
    if (bar < bars && (!sections.length || bar > sections.at(-1)!.bar))
      sections.push({ bar, label: s.label });
  }
  return { chords, sections };
}
export { keyFifths, toMidiSong, toMidiTracks, toMusicXML } from "./musicxml";
