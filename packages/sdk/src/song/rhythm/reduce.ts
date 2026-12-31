import type { TranscribedNote } from "@practice-lab/protocol";
import { moments, type Rhythm } from "./rhythm";
import { barTicks, type ScoreNote } from "../types";

/**
 * One instrument playing chords, written as a player would write it down (19 December 2026; Bryan's take
 * of one guitar came out as a scatter of single notes). A note model hears a strummed chord as dozens of
 * short pieces, some of them repeats and overtones; laid on a staff one by one they read as noise. So:
 *
 * 1. The song is cut into half bars (whole bars in a meter with an odd number of beats).
 * 2. In each, a pitch belongs to the chord when it sounds for a quarter of it, and at least a third as
 *    long as the pitch that sounds longest (a stray note or an overtone is brief). Three pitches or more
 *    are a chord; fewer are a line.
 * 3. A chord is written once, held for as long as the same pitches go on (tied over bar lines). A half bar
 *    that only has notes of the chord beside it (its bass note struck alone before the strum, or left
 *    ringing after it) is part of that chord.
 * 4. A line (a run between two chords, a tune) keeps its own notes, placed on the beat as any line is.
 *
 * That page says which chord, not how it was played: four strums of one chord are one held chord. With
 * `strums` the half bars still say which pitches are the chord (steps 1 and 2: that is what keeps the
 * model's stray notes off the page), and the chord is written again at each moment it is struck:
 *
 * 5. A moment (notes starting together, rhythm.ts) in which most of the chord's pitches start is a strum,
 *    written as the whole chord. The moments are read from the model's own notes (`raw`), not the joined
 *    ones: joining turns strings that ring through a strum into one long note. One joined note of the
 *    chord starting alone, as loud as the song's usual note, is that note alone (the bass before the
 *    strum). Known limit: a string picked while the others ring makes the model start the ringing
 *    pitches again, so a fingerpicked chord reads as strums at the picked notes' times.
 *    Fewer of the chord's pitches starting together (two strings, the next note of an arpeggio, the
 *    bass alone) are written as just those pitches, when each is a real attack: its pitch was silent
 *    just before, or the piece is about as loud as that pitch's piece before it (20 December 2026:
 *    GuitarSet, where a third of what was played was not a whole strum).
 * 6. A strum just before a half bar whose chord fits it better is that next chord, played ahead of the
 *    beat.
 * 7. Each strum lasts until the next, or until its strings stop sounding (a rest). A chord in which no
 *    strum was heard is still written held, as without `strums`.
 * 8. A sure note over a chord that is not one of the chord's own (a passing note of a tune over held
 *    strings, a bass note on its way to the next chord) is written as a line's note is (20 December
 *    2026: Bryan's take lost the A under its C minor and the C in its tune).
 */

/** A pitch is in a half bar's chord when it sounds for this share of it… */
const SOUNDS = 0.25;
/** …and for at least this much of what the longest-sounding pitch does. */
const BESIDE = 0.33;
/**
 * A line's note is written when it is not much softer than the song's usual note, and either lasts this
 * long (seconds) or is as loud as the usual one: the rest is a pick scraping or an overtone.
 */
const LINE_SECONDS = 0.12;
/** Pitches of the chord that start together for a strum. */
const STRUM = 2;
/**
 * In the model's own notes (before joining) a strum shows as most of the chord starting together: at
 * least three pitches and this share of the chord. Joined notes hide it: the strings ring through the
 * next strum, and their pieces join into one long note (the strum bench, 19 December 2026: the model's
 * notes held 99% of the strums, the joined ones 30%).
 */
const STRUM_PIECES = 3;
const STRUM_SHARE = 0.6;
/**
 * For this long (seconds) after a strum the model starts pieces of the ringing strings again; they are
 * a strum of their own only when as many start, as loud (this share of the strum before).
 */
const RINGING = 0.2;
const WEAKER = 0.8;
/** A pitch with no piece for this long (seconds) is silent: its next piece is a new attack. */
const SILENT = 0.07;
/** A strum is at least this loud beside the song's usual note. */
const STRUM_LOUD = 0.5;
/** One string after another this close (seconds) is one strum, not two. */
const STRUM_APART = 0.08;
/** A strum this far (ticks) before a half bar can belong to it. */
const AHEAD = 6;

interface Strum {
  time: number;
  end: number;
  velocity: number;
  /** The window (from the first) whose chord it is. */
  window: number;
  pitches: number[];
  /** How many of them were heard to start. */
  count?: number;
}

export function reduceChords(
  notes: readonly TranscribedNote[],
  rhythm: Rhythm,
  options: {
    strums?: boolean;
    /** The notes as the model heard them, before their pieces were joined: where the strums show. */
    raw?: readonly TranscribedNote[];
    /**
     * The notes are ones whose attacks are sure (Transcription.lines.struck): fewer pitches than a
     * strum, struck together, are then written too. With the recall-first notes that puts on the page
     * every ringing string the model starts again.
     */
    sure?: boolean;
  } = {},
): ScoreNote[] {
  if (!notes.length) return [];
  const perBar = barTicks(rhythm.meter);
  const span = rhythm.meter.beats % 2 === 0 ? perBar / 2 : perBar;
  const spans = notes.map((note) => {
    const from = rhythm.ticksAt(note.time);
    return {
      midi: note.midi,
      from,
      to: Math.max(from + 1, rhythm.ticksAt(note.time + note.duration)),
    };
  });
  const first = Math.floor(Math.min(...spans.map((s) => s.from)) / span);
  const last = Math.ceil(Math.max(...spans.map((s) => s.to)) / span);
  // What sounds in each half bar, and for how long.
  const windows: { chord: number[] | null; heard: Map<number, number> }[] = [];
  for (let w = first; w < last; w++) {
    const heard = new Map<number, number>();
    for (const s of spans) {
      const overlap =
        Math.min(s.to, (w + 1) * span) - Math.max(s.from, w * span);
      if (overlap > 0) heard.set(s.midi, (heard.get(s.midi) ?? 0) + overlap);
    }
    const longest = Math.max(0, ...heard.values());
    const chord = [...heard]
      .filter(
        ([, ticks]) => ticks >= SOUNDS * span && ticks >= BESIDE * longest,
      )
      .map(([midi]) => midi)
      .sort((a, b) => a - b);
    // A note two octaves clear of the rest of the chord is an overtone the model heard as a note.
    while (chord.length > 3 && chord.at(-1)! - chord.at(-2)! > 24) chord.pop();
    windows.push({ chord: chord.length >= 3 ? chord : null, heard });
  }
  // A half bar with only the chord's own notes beside a chord is that chord: its bass before the strum,
  // or the chord ringing on.
  const within = (heard: Map<number, number>, chord: number[]) => {
    const real = [...heard].filter(([, ticks]) => ticks >= 0.1 * span);
    return real.length > 0 && real.every(([midi]) => chord.includes(midi));
  };
  for (let i = 0; i < windows.length; i++) {
    const here = windows[i]!;
    if (here.chord) continue;
    const next = windows[i + 1]?.chord;
    const before = windows[i - 1]?.chord;
    if (next && within(here.heard, next)) here.chord = next;
    else if (before && within(here.heard, before)) here.chord = before;
  }
  const out: ScoreNote[] = [];
  const velocities = notes.map((n) => n.velocity).sort((a, b) => a - b);
  const usual = velocities[Math.floor(velocities.length / 2)] ?? 0;
  // Where each chord is struck.
  const strums: Strum[] = [];
  /** Notes written as part of a strum: not written again as a line. */
  const inStrum = new Set<TranscribedNote>();
  if (options.strums) {
    const pieces = options.raw ?? notes;
    // A single note of the chord, alone: from the joined notes, where a piece is not a note.
    const lone = options.raw ? moments(notes) : [];
    // By pitch, once: a long song has thousands of strums and of notes.
    const byPitch = new Map<number, TranscribedNote[]>();
    for (const n of notes) {
      const list = byPitch.get(n.midi);
      if (list) list.push(n);
      else byPitch.set(n.midi, [n]);
    }
    const sounding = (midi: number, time: number) => {
      let end = 0;
      for (const n of byPitch.get(midi) ?? [])
        if (n.time <= time + 0.06) end = Math.max(end, n.time + n.duration);
      return end;
    };
    // A piece is a real attack when its pitch was silent just before it, or when it is about as loud as
    // that pitch's piece before it: the model starts a ringing string again, but more softly.
    const before = new Map<number, TranscribedNote[]>();
    for (const n of [...pieces].sort((a, b) => a.time - b.time)) {
      const list = before.get(n.midi);
      if (list) list.push(n);
      else before.set(n.midi, [n]);
    }
    const struck = (n: TranscribedNote) => {
      let prev: TranscribedNote | undefined;
      for (const o of before.get(n.midi) ?? []) {
        if (o.time >= n.time - 0.01) break;
        prev = o;
      }
      return (
        !prev ||
        n.time - (prev.time + prev.duration) >= SILENT ||
        n.velocity >= WEAKER * prev.velocity
      );
    };
    for (const m of moments(pieces)) {
      const at = rhythm.ticksAt(m.time);
      const w = Math.floor(at / span) - first;
      const started = [...new Set(m.notes.map((i) => pieces[i]!.midi))];
      const fit = (chord: number[] | null | undefined) =>
        chord ? started.filter((midi) => chord.includes(midi)) : [];
      let window = w;
      let fits = fit(windows[w]?.chord);
      const ahead = fit(windows[w + 1]?.chord);
      if (ahead.length > fits.length && (first + w + 1) * span - at <= AHEAD) {
        window = w + 1;
        fits = ahead;
      }
      if (!fits.length) continue;
      const heard = m.notes
        .map((i) => pieces[i]!)
        .filter((n) => fits.includes(n.midi));
      const loudest = Math.max(...heard.map((n) => n.velocity));
      const chord = windows[window]!.chord!;
      const need = options.raw
        ? Math.min(
            chord.length,
            Math.max(STRUM_PIECES, Math.ceil(STRUM_SHARE * chord.length)),
          )
        : STRUM;
      let end = Math.max(...heard.map((n) => n.time + n.duration));
      let whole = fits.length >= need && loudest >= STRUM_LOUD * usual;
      const before = strums.at(-1);
      // Pieces the model starts again while a strum rings are fewer and softer than the strum.
      if (
        whole &&
        options.raw &&
        before &&
        before.pitches.length >= STRUM &&
        m.time - before.time < RINGING &&
        m.time - before.time >= STRUM_APART &&
        (fits.length < WEAKER * before.count! ||
          loudest < WEAKER * before.velocity)
      )
        whole = false;
      let alone = false;
      if (!whole) {
        if (options.raw) {
          // One joined note of the chord that starts here, and no strum beside it.
          const single = lone.find(
            (l) => Math.abs(l.time - m.time) < 0.03 && l.notes.length === 1,
          );
          const note = single ? notes[single.notes[0]!]! : null;
          alone =
            !!note &&
            fits.includes(note.midi) &&
            note.velocity >= usual &&
            note.duration >= LINE_SECONDS &&
            !(before && m.time - before.time < RINGING);
          if (alone) fits = [note!.midi];
        } else
          alone =
            fits.length < STRUM &&
            loudest >= usual &&
            end - m.time >= LINE_SECONDS;
      }
      // Fewer of the chord's pitches than a strum (two strings, an arpeggio's next note, the bass alone):
      // written as what was struck.
      let partial = false;
      if (!whole && !alone && options.raw && options.sure) {
        const some = [...new Set(heard.filter(struck).map((n) => n.midi))].sort(
          (a, b) => a - b,
        );
        if (some.length) {
          partial = true;
          fits = some;
        }
      }
      if (!whole && !alone && !partial) continue;
      const pitches = whole ? chord : fits;
      if (options.raw)
        end = Math.max(end, ...pitches.map((midi) => sounding(midi, m.time)));
      for (const n of notes)
        if (pitches.includes(n.midi) && Math.abs(n.time - m.time) < 0.06)
          inStrum.add(n);
      const last = strums.at(-1);
      if (last && m.time - last.time < STRUM_APART && last.window === window) {
        // The rest of one slow strum.
        last.end = Math.max(last.end, end);
        last.velocity = Math.max(last.velocity, loudest);
        last.pitches = [...new Set([...last.pitches, ...pitches])].sort(
          (a, b) => a - b,
        );
        continue;
      }
      strums.push({
        time: m.time,
        end,
        velocity: loudest,
        window,
        pitches,
        count: fits.length,
      });
    }
  }
  const struck = new Set(strums.map((s) => s.window));
  /** Where the chord of each window stops (ticks): a strum left ringing lasts until then. */
  const chordEnd = new Map<number, number>();
  const same = (a: number[], b: number[]) =>
    a.length === b.length && a.every((midi, i) => midi === b[i]);
  for (let i = 0; i < windows.length; ) {
    const chord = windows[i]!.chord;
    if (!chord) {
      i++;
      continue;
    }
    let end = i + 1;
    while (
      end < windows.length &&
      windows[end]!.chord &&
      same(windows[end]!.chord!, chord)
    )
      end++;
    // No strum heard anywhere in it: the chord once, held.
    let held = true;
    for (let w = i; w < end; w++) if (struck.has(w)) held = false;
    for (let w = i; w < end; w++) chordEnd.set(w, (first + end) * span);
    if (held)
      for (const midi of chord)
        out.push({ start: (first + i) * span, length: (end - i) * span, midi });
    i = end;
  }
  if (strums.length) {
    // The strums on the beat, as a line of their own: one note stands for each.
    const line = strums.map((s) => ({
      midi: 60,
      time: s.time,
      duration: Math.max(0.05, s.end - s.time),
      velocity: s.velocity,
    }));
    const all = rhythm.place(line);
    const starts = [...new Set(all.map((p) => p.start))].sort((a, b) => a - b);
    for (const placed of all) {
      const s = strums[placed.index]!;
      // A strum fills the space to the next one, or to where its chord stops, when its strings ring most
      // of the way there; otherwise it keeps the length it was read at, and a rest follows.
      const next = starts.find((start) => start > placed.start) ?? Infinity;
      const space =
        Math.min(next, chordEnd.get(s.window) ?? Infinity) - placed.start;
      const rings = rhythm.ticksAt(s.end) - placed.start;
      const length =
        space > 0 && space !== Infinity && rings >= 0.62 * space
          ? space
          : Math.min(placed.length, space > 0 ? space : placed.length);
      for (const midi of s.pitches)
        out.push({
          start: placed.start,
          length: Math.max(1, length),
          midi,
          time: s.time,
          duration: s.end - s.time,
          velocity: s.velocity,
        });
    }
  }
  // The lines between the chords: their own notes, on the beat, each ending by the next chord.
  for (const placed of rhythm.place(notes)) {
    const w = Math.floor(placed.start / span) - first;
    if (w < 0 || w >= windows.length) continue;
    const note = notes[placed.index]!;
    if (inStrum.has(note)) continue;
    // Over a chord: a note that is not the chord's own is a line moving over it (a tune's passing note,
    // a bass note walking to the next chord), written when its attack is sure. The chord's own notes
    // were written with its strums.
    const chord = windows[w]!.chord;
    if (
      chord &&
      (!options.sure || !options.strums || chord.includes(note.midi))
    )
      continue;
    if (
      note.velocity < 0.6 * usual ||
      (note.duration < LINE_SECONDS && note.velocity < usual)
    )
      continue;
    const room = (first + w + 1) * span - placed.start;
    out.push({
      start: placed.start,
      length: Math.max(1, Math.min(placed.length, room)),
      midi: note.midi,
      time: note.time,
      duration: note.duration,
      velocity: note.velocity,
    });
  }
  return out.sort((a, b) => a.start - b.start || a.midi - b.midi);
}
