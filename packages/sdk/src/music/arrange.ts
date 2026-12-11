import type { Pattern } from "../patterns";
import { mulberry32, seedNumber } from "../random";
import { bassLine, type BassNote } from "./bass-lines";
import { drumBar } from "./drummer";
import {
  shapeVelocity,
  swingBeat,
  timingOffset,
  type BassStyle,
  type Feel,
  type Role,
} from "./feel";
import {
  energyAt,
  kickBass,
  KICK_STYLES,
  pickWeighted,
  swingForTempo,
  variantWeights,
  walkingLine,
  type Form,
} from "./players";
import { recordedBar, recordedFillAt, type RecordedGroove } from "./recorded";
import { compBar, type RecordedComp } from "./recorded-comp";
import { findPhrase, type BassPhrases } from "./walking-phrases";
import { voiceFor } from "./voicing";

/**
 * The arranger: one bar of a band (drums, bass, comping) as performed events. It turns a groove, a
 * comping rhythm and the chords into what a drummer, a bassist and a pianist or guitarist would play:
 * voiced and voice-led chords, a bass line in the style, fills at phrase ends, swing, push and pull
 * against the beat and dynamics. Pure: the same bar and seed always give the same events, so it can
 * be tested, rendered offline or exported as MIDI.
 */

export interface ArrangedEvent {
  role: Role;
  /** Beats from the bar's start, swung (where the note is heard, before `nudge`). */
  beat: number;
  /** Seconds to move from the beat: the player's feel. */
  nudge: number;
  /** Length in beats. */
  duration: number;
  velocity: number;
  drum?: string;
  /** MIDI notes (one for bass, several for a chord). */
  notes?: number[];
  /** Spread the chord's notes over this many seconds, low to high (negative: high to low, an up strum). */
  strum?: number;
  muted?: boolean;
  /** The chord symbol this event plays (comping and bass). */
  chord?: string;
}

export interface ArrangeState {
  /** The last comping voicing (MIDI). */
  voicing: number[] | null;
  /** The last bass note (MIDI). */
  bass: number | undefined;
  /** The last bar pushed (anticipated) the next chord: skip this bar's downbeat chord. */
  pushed: boolean;
  /** The last bass and comping patterns chosen, newest last, so none comes round twice running. */
  recentBass?: number[];
  recentComp?: number[];
  /** The chord the last bar ended on. */
  lastChord?: string;
  /** The rest of a recorded bass phrase chosen earlier, by bar, with the chords it was chosen for. */
  walkPlan?: { bar: number; chords: string; notes: BassNote[] }[];
  /** Recorded bass bars heard lately, so a phrase doesn't come round again soon. */
  recentPhrases?: string[];
}

export const initialArrangeState = (): ArrangeState => ({
  voicing: null,
  bass: undefined,
  pushed: false,
});

export interface Segment {
  symbol: string;
  /** Beat in the bar where the chord starts. */
  beat: number;
  beats: number;
}

export interface ArrangeBarInput {
  bar: number;
  beats: number;
  /** The bar's chords. */
  segments: Segment[];
  /** The first chord of the next bar ("" if none). */
  next: string;
  feel: Feel;
  /** Swing to use instead of the feel's (lab.clock's, when a tool sets it). */
  swing?: number;
  groove: Pattern | null;
  /**
   * A real drummer's bars for this groove (see recorded.ts): played instead of `groove` in 4/4 when
   * the feel is on (humanize ≥ 0.5) and no swing is forced; the bass and chords take the drummer's swing.
   */
  recorded?: RecordedGroove | null;
  comping: Pattern | null;
  /**
   * A real guitarist's strumming for this style (see recorded-comp.ts): played instead of `comping`
   * in 4/4 when the players are live. The notes are still the band's voicing of each chord.
   */
  recordedComp?: RecordedComp | null;
  /** The comping instrument is a guitar: strums go down and up, and may take only some strings. */
  compGuitar?: boolean;
  /** The comping rhythm's name, so the arranger can vary it (see COMP_VARIANTS). */
  compingName?: string;
  /** The bass style, or false for none. */
  bass: BassStyle | false;
  /** Crash on the downbeat. */
  crash?: boolean;
  /** 0 = played exactly on the grid with the pattern's velocities; 1 = the full feel (default). */
  humanize?: number;
  /** Seed for the bar's variations (default: the bar number). */
  seed?: string | number;
  /**
   * Real walking-bass phrases (see walking-phrases.ts): a walking bass plays them, matched to the
   * chart, when the players are live in 4/4. Missing or no fit: the bass walks by rule.
   */
  bassPhrases?: { walking?: BassPhrases | null; twoFeel?: BassPhrases | null };
  /** The next bars' chords (up to three), so a recorded phrase can span several bars. */
  upcoming?: Segment[][];
  /** The tempo, for timing that depends on it (swing evens out as it rises). */
  bpm?: number;
  /** Where the bar sits in the chart, so the band can build over a pass and from pass to pass. */
  form?: Form;
  /**
   * false = the written parts only: one pattern by bar number, no bass on the kick (as before
   * December 2026). Default: the players choose (see players.ts), when the feel is on (humanize ≥ 0.5).
   */
  players?: boolean;
}

type CompCell = [beat: number, duration: number, velocity: number];

/** Comping rhythms a player varies between, by comping name (4/4). A cell at 3.5 anticipates the next chord. */
export const COMP_VARIANTS: Record<string, CompCell[][]> = {
  charleston: [
    [
      [0, 1.2, 0.68],
      [1.5, 0.4, 0.55],
    ],
    [
      [0.5, 0.4, 0.55],
      [2, 1.2, 0.62],
    ],
    [
      [1, 0.4, 0.55],
      [2.5, 0.9, 0.6],
    ],
    [
      [0, 0.4, 0.62],
      [2.5, 0.4, 0.55],
      [3.5, 0.5, 0.6],
    ],
    [
      [1.5, 0.4, 0.55],
      [3, 0.8, 0.6],
    ],
    [
      [1, 1.2, 0.58],
      [3.5, 0.5, 0.6],
    ],
  ],
  anticipation: [
    [
      [0, 1.4, 0.7],
      [1.5, 0.9, 0.55],
      [2.5, 0.4, 0.5],
      [3, 0.9, 0.6],
    ],
    [
      [0, 2.4, 0.7],
      [2.5, 0.4, 0.5],
      [3, 0.4, 0.55],
      [3.5, 0.5, 0.6],
    ],
    [
      [0, 0.9, 0.7],
      [1, 0.9, 0.55],
      [2, 0.9, 0.62],
      [3, 0.4, 0.55],
      [3.5, 0.5, 0.6],
    ],
    [
      [0, 0.5, 0.7],
      [2, 0.5, 0.6],
      [2.75, 0.4, 0.5],
      [3.25, 0.7, 0.55],
    ],
  ],
  pulse: [
    [
      [0, 0.45, 0.8],
      [0.5, 0.45, 0.5],
      [1, 0.45, 0.65],
      [1.5, 0.45, 0.5],
      [2, 0.45, 0.72],
      [2.5, 0.45, 0.5],
      [3, 0.45, 0.65],
      [3.5, 0.45, 0.5],
    ],
    [
      [0, 0.95, 0.8],
      [1, 0.45, 0.6],
      [1.5, 0.95, 0.6],
      [2.5, 0.45, 0.55],
      [3, 0.45, 0.62],
      [3.5, 0.5, 0.62],
    ],
  ],
  funk: [
    [
      [0.5, 0.2, 0.7],
      [1.5, 0.2, 0.6],
      [2, 0.2, 0.55],
      [2.5, 0.2, 0.7],
      [3.5, 0.2, 0.65],
    ],
    [
      [0.5, 0.2, 0.7],
      [1.25, 0.2, 0.55],
      [1.75, 0.2, 0.6],
      [2.5, 0.2, 0.7],
      [3.25, 0.2, 0.55],
      [3.75, 0.2, 0.6],
    ],
    [
      [0, 0.2, 0.7],
      [0.75, 0.2, 0.55],
      [1.5, 0.2, 0.65],
      [2.25, 0.2, 0.55],
      [3, 0.2, 0.6],
      [3.5, 0.2, 0.6],
    ],
  ],
  sustain: [
    [[0, 3.9, 0.58]],
    [
      [0, 2.4, 0.58],
      [2.5, 1.4, 0.48],
    ],
    [
      [0, 1.9, 0.58],
      [2, 1.9, 0.5],
    ],
  ],
  bossa: [
    [
      [0, 0.7, 0.6],
      [0.75, 0.4, 0.5],
      [1.5, 0.9, 0.55],
      [2.5, 0.4, 0.5],
      [3.25, 0.7, 0.55],
    ],
    [
      [0, 1.4, 0.6],
      [1.5, 0.4, 0.5],
      [2.25, 0.7, 0.55],
      [3.5, 0.5, 0.55],
    ],
  ],
  "half notes": [
    [
      [0, 1.9, 0.65],
      [2, 1.9, 0.55],
    ],
    [
      [0, 1.4, 0.65],
      [1.5, 0.4, 0.5],
      [2, 1.9, 0.55],
    ],
  ],
};

const EPS = 1e-6;

/** The chord sounding at a beat of the bar. */
const chordAt = (segments: Segment[], beat: number) =>
  segments.findLast((s) => s.beat <= beat + EPS)?.symbol ?? "";

export function arrangeBar(
  input: ArrangeBarInput,
  state: ArrangeState = initialArrangeState(),
): { events: ArrangedEvent[]; state: ArrangeState } {
  const { bar, beats, feel, segments } = input;
  const amount = Math.min(1, Math.max(0, input.humanize ?? 1));
  const recorded =
    input.recorded &&
    input.groove &&
    beats === 4 &&
    amount >= 0.5 &&
    input.swing === undefined
      ? input.recorded
      : null;
  const lively = amount >= 0.5 && input.players !== false;
  const energy = lively ? energyAt(input.form) : 0.6;
  const swing =
    (input.swing ??
      recorded?.swing ??
      (lively ? swingForTempo(feel.swing, input.bpm) : feel.swing)) * amount;
  const random = mulberry32(seedNumber(`${input.seed ?? ""}:${bar}`));
  const events: ArrangedEvent[] = [];
  const place = (beat: number) => swingBeat(beat, swing, feel.swingStep);
  const nudge = (role: Role) =>
    amount > 0 ? timingOffset(feel, role, random, amount) : 0;
  const velocity = (v: number, beat: number) =>
    amount > 0 ? shapeVelocity(v, beat, beats, feel, random, amount) : v;
  const next = { ...state };
  // Louder as the band opens up; a small range, so a tool's own volumes still decide the mix.
  const lift = lively ? 0.93 + 0.12 * energy : 1;
  const remember = (list: number[] | undefined, value: number) => [
    ...(list ?? []).slice(-2),
    value,
  ];
  let drumHits: ReturnType<typeof recordedBar> | null = null;

  // Drums: the recorded drummer as played (their own time and dynamics), else the pattern with a feel.
  if (recorded) {
    drumHits = recordedBar(recorded, {
      bar,
      next: random,
      crash: input.crash,
    });
    for (const hit of drumHits) {
      // A touch of spread so a bar never comes round exactly the same.
      const spread = (random() * 2 - 1) * (hit.velocity <= 0.35 ? 0.015 : 0.03);
      events.push({
        role: "drums",
        // Nothing sounds before the band's first downbeat.
        beat: bar === 0 ? Math.max(0, hit.beat) : hit.beat,
        nudge: 0,
        duration: 0.25,
        velocity: Math.min(1, Math.max(0.05, hit.velocity + spread)),
        drum: hit.drum,
      });
    }
  } else if (input.groove) {
    for (const hit of drumBar(input.groove, {
      beats,
      bar,
      feel,
      next: random,
      crash: input.crash,
    })) {
      // A drummer's hands are steadier than the rest of the band, and the kick sits right on the beat.
      // On the downbeat the drummer is the anchor: never early.
      const offset =
        hit.drum === "kick" ? nudge("drums") * 0.5 : nudge("drums");
      events.push({
        role: "drums",
        beat: place(hit.beat),
        nudge: hit.beat < 1e-6 ? Math.max(0, offset) : offset,
        duration: 0.25,
        velocity: velocity(hit.velocity, hit.beat),
        drum: hit.drum,
      });
    }
  }

  // Bass: on the drummer's kick where the style does that, else a line in the style, chord by chord.
  if (input.bass) {
    const style = input.bass as BassStyle;
    // A written line still leans on the notes the drummer's kick lands with.
    const withKick = (beat: number) =>
      lively && drumHits
        ? drumHits.some(
            (hit) =>
              hit.drum === "kick" &&
              hit.velocity >= 0.4 &&
              Math.abs(hit.beat - beat) < 0.13,
          )
          ? 0.07
          : -0.02
        : 0;
    const pushBass = (
      note: BassNote,
      beat: number,
      chord: string,
      played: boolean,
    ) => {
      events.push({
        role: "bass",
        beat: played ? (bar === 0 ? Math.max(0, beat) : beat) : place(beat),
        // With the kick: only a hair of spread, the drummer's time is already in the beat.
        nudge: played
          ? (random() * 2 - 1) * 0.003
          : nudge("bass") -
            (lively && style === "walking" && (input.bpm ?? 0) > 160
              ? Math.min(0.008, (input.bpm! - 160) / 15000)
              : 0),
        duration: note.duration,
        velocity: Math.min(
          1,
          velocity(note.velocity, beat) * lift + (played ? 0 : withKick(beat)),
        ),
        notes: [note.midi],
        chord,
        ...(note.muted ? { muted: true } : {}),
      });
    };
    const named = segments
      .map((segment, i) => ({
        ...segment,
        next: segments[i + 1]?.symbol || input.next || segment.symbol,
      }))
      .filter((segment) => segment.symbol);
    const locked =
      lively && drumHits && beats === 4 && KICK_STYLES.has(style)
        ? kickBass(drumHits, named, {
            style,
            previous: next.bass,
            energy,
            fill: Boolean(recorded && recordedFillAt(recorded, bar)),
            next: random,
          })
        : [];
    // A walking bass in 4/4: a real player's phrase that fits the chart, when there is one.
    let phrased: BassNote[] | null = null;
    if (
      lively &&
      style === "walking" &&
      beats === 4 &&
      !locked.length &&
      input.bassPhrases
    ) {
      const form = input.form;
      const twoFeel = Boolean(
        feel.fills === "jazz" &&
        form &&
        form.pass === 0 &&
        form.length >= 8 &&
        form.index < form.length - 2,
      );
      const library = twoFeel
        ? input.bassPhrases.twoFeel
        : input.bassPhrases.walking;
      const key = (list: { symbol: string; beat: number }[]) =>
        list.map((s) => `${s.beat}:${s.symbol}`).join(" ");
      const planned = state.walkPlan?.find((p) => p.bar === bar);
      if (planned && planned.chords === key(named)) {
        phrased = planned.notes;
        next.walkPlan = state.walkPlan!.filter((p) => p.bar > bar);
      } else if (library) {
        next.walkPlan = undefined;
        // The chart's next bars, as far as they are plain 4/4 bars with chords.
        const bars: { symbol: string; beat: number }[][] = [named];
        for (const upcoming of input.upcoming ?? []) {
          const known = upcoming.filter((s) => s.symbol);
          if (!known.length || known[0]!.beat > EPS || bars.length >= 4) break;
          // A two-feel phrase stops where the band starts walking.
          if (twoFeel && form && form.index + bars.length >= form.length - 2)
            break;
          bars.push(known);
        }
        const chords = bars.flatMap((list, i) =>
          list.map((s) => ({ beat: i * 4 + s.beat, symbol: s.symbol })),
        );
        // One entry per chord change: a chord held over a bar line is one chord.
        const changes = chords.filter(
          (c, i) => i === 0 || c.symbol !== chords[i - 1]!.symbol,
        );
        const choice = findPhrase(library, {
          chords: changes,
          bars: bars.length,
          // The chord the phrase leads into: the first one of the bar after it.
          after: (length) =>
            input.upcoming?.[length - 1]?.find((s) => s.symbol)?.symbol ??
            input.next ??
            "",
          previous: next.bass,
          recent: state.recentPhrases,
          bpm: input.bpm,
          next: random,
        });
        if (choice) {
          next.recentPhrases = [
            ...(state.recentPhrases ?? []),
            ...choice.bars,
          ].slice(-32);
          phrased = choice.notes.filter((n) => n.beat < 3.8);
          next.walkPlan = Array.from({ length: choice.length - 1 }, (_, i) => ({
            bar: bar + i + 1,
            chords: key(bars[i + 1]!),
            notes: choice.notes
              .filter(
                (n) =>
                  n.beat >= (i + 1) * 4 - 0.2 && n.beat < (i + 2) * 4 - 0.2,
              )
              .map((n) => ({ ...n, beat: n.beat - (i + 1) * 4 })),
          }));
        }
      }
    }
    if (locked.length) {
      for (const note of locked)
        pushBass(note, note.beat, note.chord, Boolean(note.played));
      next.bass = locked.findLast((note) => !note.muted)?.midi ?? next.bass;
    } else {
      for (const segment of named) {
        let line: BassNote[];
        const form = input.form;
        // A swing band's first time round is in two, walking from the last two bars on.
        const twoFeel = Boolean(
          feel.fills === "jazz" &&
          form &&
          form.pass === 0 &&
          form.length >= 8 &&
          form.index < form.length - 2,
        );
        if (phrased) {
          // A recorded phrase covers the whole bar: played as the bassist played it.
          for (const note of phrased)
            pushBass(note, note.beat, segment.symbol, true);
          next.bass = phrased.at(-1)?.midi ?? next.bass;
          break;
        }
        if (lively && style === "walking") {
          line = walkingLine(segment.symbol, segment.next, {
            beats: segment.beats,
            previous: next.bass,
            held: segment.beat < EPS && state.lastChord === segment.symbol,
            energy,
            twoFeel,
            bpm: input.bpm,
            next: random,
          });
        } else {
          line = bassLine(style, segment.symbol, segment.next, {
            beats: segment.beats,
            bar,
            previous: next.bass,
            ...(lively
              ? {
                  choose: (cells) => {
                    const chosen = pickWeighted(
                      variantWeights(
                        cells.map((cell) => ({
                          notes: cell.length,
                          leads: cell.some(([, degree]) => degree === "A"),
                        })),
                        { bar, energy, recent: next.recentBass ?? [] },
                      ),
                      random,
                    );
                    next.recentBass = remember(next.recentBass, chosen);
                    return chosen;
                  },
                }
              : {}),
          });
        }
        for (const note of line)
          pushBass(note, segment.beat + note.beat, segment.symbol, false);
        const last = line.findLast((note) => !note.muted);
        if (last) next.bass = last.midi;
      }
    }
  }

  // Comping: a rhythm (varied bar to bar when the feel asks), voiced and voice-led.
  const strums =
    lively && input.comping && input.recordedComp && beats === 4
      ? compBar(input.recordedComp, bar)
      : null;
  if (strums?.length) {
    // A real player's bar: their rhythm, strum and time, on our voicing of the chart's chords.
    const guitar = input.compGuitar === true;
    let pushedOut = false;
    for (const strum of strums) {
      // A thumbed bass note or a low chug belongs to a guitar; keys leave it to the bass player.
      if (!guitar && (strum.part === "low" || strum.part === "low-pair"))
        continue;
      if (Math.abs(strum.beat) < 0.13 && state.pushed) continue;
      const at = Math.max(0, strum.beat);
      const anticipates = Boolean(
        strum.beat >= beats - 0.6 &&
        strum.duration > 0.6 &&
        input.next &&
        input.next !== chordAt(segments, at),
      );
      const symbol = anticipates ? input.next : chordAt(segments, at);
      if (!symbol) continue;
      const voicing = voiceFor(symbol, {
        style: feel.voicing,
        range: feel.compRange,
        previous: next.voicing,
      });
      if (!voicing.length) continue;
      next.voicing = voicing;
      if (anticipates) pushedOut = true;
      const notes =
        strum.part === "low"
          ? voicing.slice(0, 1)
          : strum.part === "low-pair"
            ? voicing.slice(0, 2)
            : strum.part === "high"
              ? voicing.slice(-3)
              : voicing;
      events.push({
        role: "comp",
        beat: bar === 0 ? at : strum.beat,
        nudge: (random() * 2 - 1) * 0.004,
        duration: anticipates ? Math.max(strum.duration, 1) : strum.duration,
        velocity: Math.min(
          0.85,
          Math.max(
            0.2,
            strum.weight * (strum.spread < 0 ? 0.9 : 1) * lift +
              (random() * 2 - 1) * 0.04,
          ),
        ),
        notes,
        chord: symbol,
        strum: guitar ? strum.spread || 0.008 : (feel.strum * amount) / 1000,
      });
    }
    next.pushed = pushedOut;
  } else if (input.comping) {
    const variants =
      feel.varyComping && beats === 4 && input.compingName
        ? COMP_VARIANTS[input.compingName]
        : undefined;
    let cells: CompCell[];
    if (variants && lively) {
      // Chosen as a style engine does: the written rhythm leads each phrase, busier ones as the band
      // opens up, never the same twice running.
      const chosen = pickWeighted(
        variantWeights(
          variants.map((cell) => ({
            notes: cell.length,
            leads: cell.some(([beat]) => beat >= beats - 0.5 - EPS),
          })),
          { bar, energy, recent: next.recentComp ?? [] },
        ),
        random,
      );
      next.recentComp = remember(next.recentComp, chosen);
      cells = variants[chosen]!;
    } else if (variants && amount > 0) {
      // Play the written rhythm two bars in three, so the style stays recognisable.
      const pick = random();
      cells =
        pick < 0.34
          ? variants[0]!
          : variants[Math.floor(random() * variants.length)]!;
    } else {
      cells = input.comping
        .slice(0, beats)
        .events.filter((e) => e.chord !== undefined)
        .map((e, i, all) => {
          const end =
            e.duration ?? Math.min(1, (all[i + 1]?.beat ?? beats) - e.beat);
          return [e.beat, end, e.velocity ?? 0.7] as CompCell;
        });
    }
    let pushedOut = false;
    for (const [beat, duration, v] of cells) {
      if (beat < EPS && state.pushed) continue; // the chord came early, at the end of last bar
      const anticipates =
        beat >= beats - 0.5 - EPS &&
        duration <= 0.6 &&
        input.next &&
        input.next !== chordAt(segments, beat) &&
        amount > 0;
      const symbol = anticipates ? input.next : chordAt(segments, beat);
      if (!symbol) continue;
      const voicing = voiceFor(symbol, {
        style: feel.voicing,
        range: feel.compRange,
        previous: next.voicing,
      });
      if (!voicing.length) continue;
      next.voicing = voicing;
      if (anticipates) pushedOut = true;
      events.push({
        role: "comp",
        beat: place(beat),
        nudge: nudge("comp"),
        duration: anticipates ? Math.max(duration, 1) : duration,
        velocity: Math.min(0.85, velocity(v, beat) * lift),
        notes: voicing,
        chord: symbol,
        strum: (feel.strum * amount) / 1000,
      });
    }
    next.pushed = pushedOut;
  }
  next.lastChord =
    segments.findLast((s) => s.symbol)?.symbol ?? state.lastChord;
  return { events: events.sort((a, b) => a.beat - b.beat), state: next };
}
