import { Chord, Note } from "tonal";
import { plainSymbol } from "../chords/chord-symbol";
import { pattern, type Pattern, type PatternEvent } from "../music/patterns";
import { DRUM_KIT, SAMPLED_INSTRUMENTS } from "../sound/sound-catalog";
import { parseLength } from "./notation";

/**
 * lab.notation.toMidi: a Standard MIDI File (format 1) from notes, so a tool has something to hand
 * the musician with lab.export({ type: "midi" }). Pure: no audio, so it's unit-tested.
 */

/** Notes the way lab.notation.staff takes them: "E4", "E4:2", ["C4","E4","G4"], null or "z" (rest), "|". */
export type NotationItem = string | readonly string[] | null;

/** What one track can be made from: a pattern, pattern events ({ beat, pitch | drum | chord }) or notation items. */
export type MidiNotes =
  | Pattern
  | readonly PatternEvent[]
  | readonly NotationItem[];

export interface MidiTrack {
  notes: MidiNotes;
  /** An SDK instrument name ("piano", "electric-bass", "keys") or a General MIDI program (0–127). Default piano. */
  instrument?: string | number;
  /** The track's name in a DAW. */
  name?: string;
}

export interface MidiOptions {
  /** Tempo, default 120. */
  bpm?: number;
  /** Time signature, default "4/4". */
  meter?: string;
  /** The song's name, stored in the file. */
  title?: string;
  /** For notation items: the length of one unit, as in lab.notation.staff ("1/4" quarter, default; "1/8"). */
  length?: string;
  /** For a single track: its instrument (see MidiTrack). */
  instrument?: string | number;
  /**
   * A tempo that changes: each entry sets the tempo from its beat (quarter notes from the start) on. With
   * it the file follows a played performance bar by bar; `bpm` is the tempo before the first entry.
   */
  tempos?: readonly { beat: number; bpm: number }[];
}

/** Ticks per quarter note. */
export const MIDI_PPQ = 480;
/** At most this many notes in one file. */
export const MIDI_MAX_NOTES = 50_000;
const DRUM_CHANNEL = 9;

/** General MIDI programs for the synths (the sampled instruments carry their own). */
const SYNTH_PROGRAMS: Record<string, number> = {
  keys: 4,
  synth: 81,
  bass: 38,
  // Retired from the pickers; a saved "pad" plays the string ensemble (lab.sound), here too.
  pad: 48,
};

function program(instrument: string | number | undefined): number {
  if (instrument === undefined) return 0;
  if (typeof instrument === "number") {
    if (!Number.isInteger(instrument) || instrument < 0 || instrument > 127)
      throw new RangeError(
        `toMidi: a General MIDI program is 0–127, not ${instrument}`,
      );
    return instrument;
  }
  const sampled = SAMPLED_INSTRUMENTS.find((entry) => entry.id === instrument);
  if (sampled) return sampled.program;
  if (instrument in SYNTH_PROGRAMS) return SYNTH_PROGRAMS[instrument]!;
  throw new RangeError(`toMidi: unknown instrument "${instrument}"`);
}

function midiOf(pitch: string | number): number {
  if (typeof pitch === "number") {
    if (!Number.isFinite(pitch) || pitch < 0)
      throw new RangeError(`toMidi: invalid pitch ${pitch}`);
    // Below 128 it's a MIDI number; above, a frequency in Hz.
    const midi = pitch < 128 ? pitch : 69 + 12 * Math.log2(pitch / 440);
    return Math.max(0, Math.min(127, Math.round(midi)));
  }
  const parsed = Note.get(pitch);
  const midi = parsed.empty
    ? null
    : Note.midi(parsed.oct === undefined ? `${parsed.pc}4` : parsed.name);
  if (midi === null || midi === undefined)
    throw new RangeError(`toMidi: unknown note "${pitch}"`);
  return midi;
}

/** A chord symbol ("B♭7", "CΔ7" too) voiced upward from the root in octave 3, as lab.sound.chord plays it. */
function chordMidis(symbol: string): number[] {
  const chord = Chord.get(plainSymbol(symbol));
  if (chord.empty || chord.notes.length === 0)
    throw new RangeError(`toMidi: unknown chord "${symbol}"`);
  const voiced: number[] = [];
  let previous = -Infinity;
  for (const pc of chord.notes) {
    let midi = Note.midi(`${pc}3`) ?? 60;
    while (midi <= previous) midi += 12;
    previous = midi;
    voiced.push(midi);
  }
  return voiced;
}

const isPattern = (notes: unknown): notes is Pattern =>
  typeof notes === "object" &&
  notes !== null &&
  !Array.isArray(notes) &&
  Array.isArray((notes as Pattern).events) &&
  typeof (notes as Pattern).at === "function";

/** Notation items as pattern events, one unit of `length` per item unless it says ":2" etc. */
function itemsToEvents(
  items: readonly NotationItem[],
  length: string | undefined,
): PatternEvent[] {
  const unit = (parseLength(length ?? "1/4") ?? 0.25) * 4;
  const events: PatternEvent[] = [];
  let beat = 0;
  const split = (item: string): [string, number] => {
    const at = item.indexOf(":");
    if (at < 0) return [item, 1];
    const value = parseLength(item.slice(at + 1));
    if (value === null)
      throw new RangeError(`toMidi: unknown length in "${item}"`);
    return [item.slice(0, at), value];
  };
  for (const item of items) {
    if (item === "|") continue;
    if (item === null) {
      beat += unit;
      continue;
    }
    if (Array.isArray(item)) {
      const [last, units] = split(item.at(-1) ?? "");
      const duration = units * unit;
      for (const note of [...item.slice(0, -1), last])
        events.push({ beat, duration, pitch: note });
      beat += duration;
      continue;
    }
    const [note, units] = split(item as string);
    const duration = units * unit;
    if (note !== "z") events.push({ beat, duration, pitch: note });
    beat += duration;
  }
  return events;
}

interface Hit {
  tick: number;
  on: boolean;
  channel: number;
  note: number;
  velocity: number;
}

function hits(
  notes: MidiNotes,
  channel: number,
  length: string | undefined,
): Hit[] {
  const source = isPattern(notes)
    ? notes
    : notes.length &&
        notes.every(
          (item) =>
            item === null || typeof item === "string" || Array.isArray(item),
        )
      ? pattern(itemsToEvents(notes as readonly NotationItem[], length))
      : pattern(notes as readonly PatternEvent[]);
  // At 60 BPM a second is a beat, so `at` gives every event its length in beats.
  const result: Hit[] = [];
  for (const event of source.at(0, 60)) {
    const velocity = Math.max(
      1,
      Math.min(127, Math.round((event.velocity ?? 0.8) * 127)),
    );
    const start = Math.round(event.time * MIDI_PPQ);
    const end = Math.max(
      start + 1,
      Math.round((event.time + event.duration) * MIDI_PPQ),
    );
    const add = (note: number, on: number, off: number, ch = channel) => {
      result.push(
        { tick: on, on: true, channel: ch, note, velocity },
        { tick: off, on: false, channel: ch, note, velocity: 0 },
      );
    };
    if (event.drum !== undefined) {
      const note = (DRUM_KIT as Record<string, number>)[event.drum];
      if (note === undefined)
        throw new RangeError(`toMidi: unknown drum "${event.drum}"`);
      // Drum hits have no length: a sixteenth is enough for any player.
      add(note, start, start + MIDI_PPQ / 4, DRUM_CHANNEL);
    }
    if (event.pitch !== undefined) add(midiOf(event.pitch), start, end);
    if (typeof event.chord === "string")
      for (const note of chordMidis(event.chord)) add(note, start, end);
  }
  return result;
}

/** A variable-length quantity, as MIDI writes delta times and lengths. */
function vlq(value: number): number[] {
  const bytes = [value & 0x7f];
  let rest = value >> 7;
  while (rest > 0) {
    bytes.unshift((rest & 0x7f) | 0x80);
    rest >>= 7;
  }
  return bytes;
}

const text = (type: number, value: string) => {
  const bytes = [...new TextEncoder().encode(value.slice(0, 100))];
  return [0, 0xff, type, ...vlq(bytes.length), ...bytes];
};

function chunk(id: string, data: number[]): number[] {
  const length = data.length;
  return [
    ...[...id].map((c) => c.charCodeAt(0)),
    (length >>> 24) & 0xff,
    (length >>> 16) & 0xff,
    (length >>> 8) & 0xff,
    length & 0xff,
    ...data,
  ];
}

function trackData(events: Hit[], prefix: number[]): number[] {
  // Note-offs before note-ons at the same tick, so a repeated note isn't cut short.
  events.sort((a, b) => a.tick - b.tick || Number(a.on) - Number(b.on));
  const data = [...prefix];
  let last = 0;
  for (const event of events) {
    data.push(
      ...vlq(event.tick - last),
      (event.on ? 0x90 : 0x80) | event.channel,
      event.note,
      event.on ? event.velocity : 0x40,
    );
    last = event.tick;
  }
  data.push(0, 0xff, 0x2f, 0);
  return data;
}

/**
 * A Standard MIDI File from notes: toMidi(notes, { bpm, meter, instrument, title }) for one track, or
 * toMidi({ tracks: [{ notes, instrument, name }, …], bpm, meter, title }) for several. Drum events go
 * to channel 10 with General MIDI drum notes. Returns the file's bytes for lab.export.
 */
export function toMidi(
  notes: MidiNotes | (MidiOptions & { tracks: readonly MidiTrack[] }),
  options: MidiOptions = {},
): Uint8Array {
  const multi =
    typeof notes === "object" &&
    notes !== null &&
    !Array.isArray(notes) &&
    !isPattern(notes) &&
    Array.isArray((notes as { tracks?: unknown }).tracks);
  const settings: MidiOptions = multi ? (notes as MidiOptions) : options;
  const tracks: readonly MidiTrack[] = multi
    ? (notes as { tracks: readonly MidiTrack[] }).tracks
    : [
        {
          notes: notes as MidiNotes,
          ...(options.instrument !== undefined
            ? { instrument: options.instrument }
            : {}),
        },
      ];
  if (tracks.length === 0) throw new RangeError("toMidi: no tracks");
  if (tracks.length > 15) throw new RangeError("toMidi: at most 15 tracks");

  const bpm = settings.bpm ?? 120;
  if (!(bpm >= 10 && bpm <= 400))
    throw new RangeError("toMidi: bpm must be 10–400");
  const meter = /^(\d{1,2})\/(1|2|4|8|16|32)$/.exec(settings.meter ?? "4/4");
  if (!meter)
    throw new RangeError(
      `toMidi: unknown meter "${settings.meter}" (use e.g. "4/4" or "6/8")`,
    );

  const setTempo = (delta: number, value: number) => {
    const tempo = Math.round(60_000_000 / Math.max(10, Math.min(400, value)));
    return [
      ...vlq(delta),
      0xff,
      0x51,
      3,
      (tempo >> 16) & 0xff,
      (tempo >> 8) & 0xff,
      tempo & 0xff,
    ];
  };
  // Tempo changes after the start, in order, one at a tick (the last given wins).
  const changes = new Map<number, number>();
  for (const change of settings.tempos ?? []) {
    if (!Number.isFinite(change.beat) || !Number.isFinite(change.bpm)) continue;
    changes.set(Math.max(0, Math.round(change.beat * MIDI_PPQ)), change.bpm);
  }
  const later = [...changes].sort((a, b) => a[0] - b[0]);
  const first = later[0]?.[0] === 0 ? later.shift()![1] : bpm;
  const conductorData = [
    ...(settings.title ? text(0x03, settings.title) : []),
    ...setTempo(0, first),
    0,
    0xff,
    0x58,
    4,
    Number(meter[1]),
    Math.log2(Number(meter[2])),
    24,
    8,
  ];
  let at = 0;
  for (const [tick, value] of later) {
    conductorData.push(...setTempo(tick - at, value));
    at = tick;
  }
  const conductor = trackData([], conductorData);

  let total = 0;
  const chunks = tracks.map((track, index) => {
    // Channels 1–16 in order, skipping 10 (drums).
    const channel = index >= DRUM_CHANNEL ? index + 1 : index;
    const events = hits(track.notes, channel, settings.length);
    total += events.length / 2;
    if (total > MIDI_MAX_NOTES)
      throw new RangeError(`toMidi: at most ${MIDI_MAX_NOTES} notes`);
    const melodic = events.some((event) => event.channel === channel);
    return chunk(
      "MTrk",
      trackData(events, [
        ...(track.name ? text(0x03, track.name) : []),
        ...(melodic ? [0, 0xc0 | channel, program(track.instrument)] : []),
      ]),
    );
  });

  const header = chunk("MThd", [
    0,
    1,
    0,
    tracks.length + 1,
    (MIDI_PPQ >> 8) & 0xff,
    MIDI_PPQ & 0xff,
  ]);
  return new Uint8Array([
    ...header,
    ...chunk("MTrk", conductor),
    ...chunks.flat(),
  ]);
}
