import type { Pattern } from "../patterns";
import { mulberry32, seedNumber } from "../random";
import { bassLine } from "./bass-lines";
import { drumBar } from "./drummer";
import {
  shapeVelocity,
  swingBeat,
  timingOffset,
  type BassStyle,
  type Feel,
  type Role,
} from "./feel";
import { recordedBar, type RecordedGroove } from "./recorded";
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
  /** Spread the chord's notes over this many seconds, low to high. */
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
  const swing = (input.swing ?? recorded?.swing ?? feel.swing) * amount;
  const random = mulberry32(seedNumber(`${input.seed ?? ""}:${bar}`));
  const events: ArrangedEvent[] = [];
  const place = (beat: number) => swingBeat(beat, swing, feel.swingStep);
  const nudge = (role: Role) =>
    amount > 0 ? timingOffset(feel, role, random, amount) : 0;
  const velocity = (v: number, beat: number) =>
    amount > 0 ? shapeVelocity(v, beat, beats, feel, random, amount) : v;
  const next = { ...state };

  // Drums: the recorded drummer as played (their own time and dynamics), else the pattern with a feel.
  if (recorded) {
    for (const hit of recordedBar(recorded, {
      bar,
      next: random,
      crash: input.crash,
    })) {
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

  // Bass, segment by segment.
  if (input.bass) {
    segments.forEach((segment, i) => {
      if (!segment.symbol) return;
      const after = segments[i + 1]?.symbol || input.next || segment.symbol;
      const line = bassLine(input.bass as BassStyle, segment.symbol, after, {
        beats: segment.beats,
        bar,
        previous: next.bass,
      });
      for (const note of line) {
        const beat = segment.beat + note.beat;
        events.push({
          role: "bass",
          beat: place(beat),
          nudge: nudge("bass"),
          duration: note.duration,
          velocity: velocity(note.velocity, beat),
          notes: [note.midi],
          chord: segment.symbol,
          ...(note.muted ? { muted: true } : {}),
        });
      }
      if (line.length) next.bass = line.at(-1)!.midi;
    });
  }

  // Comping: a rhythm (varied bar to bar when the feel asks), voiced and voice-led.
  if (input.comping) {
    const variants =
      feel.varyComping && beats === 4 && input.compingName
        ? COMP_VARIANTS[input.compingName]
        : undefined;
    let cells: CompCell[];
    if (variants && amount > 0) {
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
        velocity: Math.min(0.85, velocity(v, beat)),
        notes: voicing,
        chord: symbol,
        strum: (feel.strum * amount) / 1000,
      });
    }
    next.pushed = pushedOut;
  }
  return { events: events.sort((a, b) => a.beat - b.beat), state: next };
}
