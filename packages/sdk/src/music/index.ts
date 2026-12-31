import { COMPING, GROOVES, STYLES } from "./patterns";
import { arrangeBar, initialArrangeState, type ArrangedEvent } from "./arrange";
import { bassLine } from "./bass/bass-lines";
import { FEELS, feelFor, type BassStyle, type VoicingStyle } from "./feel";
import { voiceFor, voiceProgression } from "./comping/voicing";
import { phrase } from "./phrase";

export { arrangeBar, initialArrangeState, COMP_VARIANTS } from "./arrange";
export type {
  ArrangedEvent,
  ArrangeBarInput,
  ArrangeState,
  Segment,
} from "./arrange";
export { FEELS, feelFor, swingBeat } from "./feel";
export type { BassStyle, Feel, Role, VoicingStyle } from "./feel";
export { voiceFor, voiceProgression, voicingDegrees } from "./comping/voicing";
export { bassLine } from "./bass/bass-lines";
export { phrase } from "./phrase";
export type { Phrase, PhraseNote, PhraseOptions } from "./phrase";
export { drumBar } from "./drums/drummer";

export interface ArrangeOptions {
  /** Chord symbols, one per `barsPerChord` bars; one it can't read ("" or "N.C.") is a bar with no chord. */
  chords: string[];
  /** A lab.patterns style name (default "pop"). */
  style?: string;
  barsPerChord?: number;
  /** Bars to arrange (default: once through the chords). */
  bars?: number;
  /** Beats per bar (default: the style's). */
  beats?: number;
  /** 0 = on the grid, 1 = the full human feel (default). */
  humanize?: number;
  seed?: string | number;
}

export interface ArrangedBarEvent extends ArrangedEvent {
  bar: number;
}

/**
 * A whole arrangement, bar by bar, as data: lab.music.arrange({ chords: ["Dm7", "G7", "Cmaj7"], style:
 * "medium swing" }). Each event has its bar, beat (swung), nudge (seconds), duration (beats), velocity
 * and either a drum or MIDI notes. Play it, draw it, export it as MIDI. Pure.
 */
export function arrange(options: ArrangeOptions): ArrangedBarEvent[] {
  const styleName = options.style ?? "pop";
  const style = STYLES[styleName];
  if (!style)
    throw new RangeError(
      `arrange: unknown style "${styleName}". Use one of: ${Object.keys(STYLES).join(", ")}`,
    );
  const { chords } = options;
  if (!chords.some(Boolean)) return [];
  const per = Math.max(1, Math.floor(options.barsPerChord ?? 1));
  const bars = Math.max(1, Math.floor(options.bars ?? chords.length * per));
  const beats = options.beats ?? style.beats;
  const feel = feelFor(styleName);
  const chordOf = (bar: number) =>
    chords[Math.floor(bar / per) % chords.length]!;
  // The style's own bass becomes its feel's line (bossa's two-beat becomes the bossa pattern).
  const bass: BassStyle = feel.bass;
  let state = initialArrangeState();
  const out: ArrangedBarEvent[] = [];
  for (let bar = 0; bar < bars; bar++) {
    const result = arrangeBar(
      {
        bar,
        beats,
        feel,
        segments: [{ symbol: chordOf(bar), beat: 0, beats }],
        next: chordOf(bar + 1),
        groove: GROOVES[style.groove] ?? null,
        comping: COMPING[style.comping] ?? null,
        compingName: style.comping,
        bass,
        crash: bar === 0,
        humanize: options.humanize,
        seed: options.seed,
      },
      state,
    );
    state = result.state;
    out.push(...result.events.map((event) => ({ ...event, bar })));
  }
  return out;
}

/**
 * An arrangement as three MIDI tracks (drums, bass, chords) for lab.notation.toMidi({ bpm, tracks }):
 * pattern events with beats counted from the start. Humanized timing is kept (as fractions of a beat
 * at `bpm`). Pure.
 */
export function toTracks(
  events: readonly ArrangedBarEvent[],
  options: {
    beatsPerBar?: number;
    bpm?: number;
    instrument?: string;
    bassInstrument?: string;
  } = {},
) {
  const beatsPerBar = options.beatsPerBar ?? 4;
  const perBeat = 60 / (options.bpm ?? 120);
  const at = (e: ArrangedBarEvent) =>
    Math.max(0, e.bar * beatsPerBar + e.beat + e.nudge / perBeat);
  const track = (role: string) => events.filter((e) => e.role === role);
  return [
    {
      name: "Drums",
      notes: track("drums").map((e) => ({
        beat: at(e),
        drum: e.drum!,
        velocity: e.velocity,
      })),
    },
    {
      name: "Bass",
      instrument: options.bassInstrument ?? "electric-bass",
      notes: track("bass").map((e) => ({
        beat: at(e),
        duration: e.duration,
        pitch: e.notes![0]!,
        velocity: e.velocity,
      })),
    },
    {
      name: "Chords",
      instrument: options.instrument ?? "piano",
      notes: track("comp").flatMap((e) =>
        e.notes!.map((pitch) => ({
          beat: at(e),
          duration: e.duration,
          pitch,
          velocity: e.velocity,
        })),
      ),
    },
  ];
}

/** lab.music: the shared music engine (arranging, voicing, bass lines, feels). */
export const music = Object.freeze({
  arrange,
  arrangeBar,
  toTracks,
  /** One voicing for a chord, moving smoothly from `previous`: voice("G7", { style: "rootless" }). */
  voice: (
    symbol: string,
    options: {
      style?: VoicingStyle;
      range?: [number, number];
      previous?: number[] | null;
    } = {},
  ) => voiceFor(symbol, options),
  voiceProgression,
  bassLine,
  /** A melodic exercise: a motif and its answer over chords, chord tones on strong beats, ending on the root. */
  phrase,
  feels: FEELS,
  feelFor,
});
