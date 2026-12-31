/**
 * The full-score bench (Bryan, 18 December): a real band score with a drum kit → audio → Song Studio →
 * a score again, compared with the one it started from. The scores are other people's finished pieces
 * (scores/README.md: CC0 MIDI files), not tunes written to suit the bench, so they have what real songs
 * have: several instruments on one line, fills, crashes, parts that come and go.
 *
 * A piece is played with the band's recorded samples (as perform.ts does) at the score's own tempo and
 * loudness, once as the whole mix and once part by part as a separation gives them: drums, bass and
 * everything else. Those three are perfect stems, so "stems" here is the best a separation could do; the
 * app's real separation (BS-RoFormer since 21 Dec 2026; Demucs before) leaks, and is measured apart.
 *
 * Song Studio is run as its template runs it (templates/song-studio.html `hearNotes` and `write`):
 * - "mix": the chord analysis and Basic Pitch on the whole song, the writer picks the melody and bass;
 * - "stems": the melody from the other instruments' stem, the bass from the bass stem, the drums from
 *   the drum stem.
 * Each is graded as heard, after the musician's Fix timing presses (the true tempo and beats in a bar,
 * and the best bar line), and on the true beats (what the writer alone loses).
 *
 * Renders and what the model heard are cached in `.cache/listening-bench/band/<piece>/`. No sound.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { TranscribedNote } from "@practice-lab/protocol";
import { drumHits } from "../../../apps/web/src/sandbox/chord-chart/drum-hits";
import { SAMPLE_RATE } from "../../../apps/web/src/sandbox/transcription/transcribe";
import { songScore, type ScoreOptions } from "../../../packages/sdk/src/song/score";
import {
  barTicks,
  TICKS,
  type DrumName,
  type Meter,
  type ScoreNote,
  type SongScore,
} from "../../../packages/sdk/src/song/types";
import { resample } from "../chords/recording-path";
import { degradeMix, degradeStem, detuneOf, isClean, levelStems, planOf, suffixOf } from "../realism";
import { realizeBand, type Realized } from "../realism/band";
import { writeWav } from "../song/render";
import { CACHE, loadNote, RATE, readWav, recordedNotes } from "../tuner/samples";
import { keyOf, type Piece, type TruthPart } from "./corpus";
import {
  barLines,
  keyRight,
  meterRight,
  notation,
  noteF,
  tempoVerdict,
  type TempoVerdict,
  type TimedNote,
} from "./metrics";
import type { Clip, Performance } from "./perform";
import { hear, withTrueBeats, type Heard } from "./pipeline";
import { fitTimeOf } from "./writer";

// ---------- The MIDI file ----------

export interface MidiNote {
  /** In the file's own ticks (`ppq` a quarter note). */
  tick: number;
  length: number;
  midi: number;
  /** 0–1. */
  velocity: number;
}
export interface MidiTrack {
  /** 1–16; 10 is the drum kit. */
  channel: number;
  name: string;
  /** General MIDI program, 0–127. */
  program: number;
  notes: MidiNote[];
}
export interface MidiFile {
  ppq: number;
  tempos: { tick: number; bpm: number }[];
  meters: { tick: number; beats: number; beatType: number }[];
  tracks: MidiTrack[];
}

/** A standard MIDI file's notes, one track per channel that plays. Only reads bytes. */
export function readMidi(bytes: Uint8Array): MidiFile {
  const b = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (b.toString("latin1", 0, 4) !== "MThd") throw new Error("Not a MIDI file.");
  const ppq = b.readUInt16BE(12);
  if (ppq & 0x8000) throw new Error("A MIDI file in film time is not read.");
  const file: MidiFile = { ppq, tempos: [], meters: [], tracks: [] };
  let p = 8 + b.readUInt32BE(4);
  const varlen = () => {
    let value = 0;
    let c: number;
    do {
      c = b[p++]!;
      value = (value << 7) | (c & 127);
    } while (c & 128);
    return value;
  };
  while (p + 8 <= b.length) {
    const id = b.toString("latin1", p, p + 4);
    const stop = p + 8 + b.readUInt32BE(p + 4);
    p += 8;
    if (id !== "MTrk") {
      p = stop;
      continue;
    }
    let tick = 0;
    let status = 0;
    let name = "";
    const channels = new Map<number, MidiTrack>();
    const sounding = new Map<number, MidiNote[]>();
    const track = (channel: number) => {
      let t = channels.get(channel);
      if (!t) channels.set(channel, (t = { channel, name: "", program: 0, notes: [] }));
      return t;
    };
    while (p < stop) {
      tick += varlen();
      let s = b[p]!;
      if (s & 128) p++;
      else s = status;
      if (s === 0xff) {
        const type = b[p++]!;
        const length = varlen();
        if (type === 3) name = b.toString("latin1", p, p + length).trim();
        else if (type === 0x51) file.tempos.push({ tick, bpm: 6e7 / b.readUIntBE(p, 3) });
        else if (type === 0x58) file.meters.push({ tick, beats: b[p]!, beatType: 2 ** b[p + 1]! });
        p += length;
        continue;
      }
      if (s === 0xf0 || s === 0xf7) {
        const length = varlen();
        p += length;
        continue;
      }
      status = s;
      const kind = s & 0xf0;
      const channel = (s & 15) + 1;
      if (kind === 0xc0 || kind === 0xd0) {
        if (kind === 0xc0) track(channel).program = b[p]!;
        p += 1;
        continue;
      }
      const a = b[p]!;
      const v = b[p + 1]!;
      p += 2;
      const key = channel * 128 + a;
      if (kind === 0x90 && v > 0) {
        const note = { tick, length: 0, midi: a, velocity: v / 127 };
        track(channel).notes.push(note);
        sounding.set(key, [...(sounding.get(key) ?? []), note]);
      } else if (kind === 0x80 || kind === 0x90) {
        const note = sounding.get(key)?.shift();
        if (note) note.length = Math.max(1, tick - note.tick);
      }
    }
    p = stop;
    for (const t of channels.values())
      if (t.notes.length) {
        for (const n of t.notes) if (!n.length) n.length = ppq / 4;
        file.tracks.push({ ...t, name });
      }
  }
  file.tempos.sort((x, y) => x.tick - y.tick);
  file.meters.sort((x, y) => x.tick - y.tick);
  return file;
}

/** Ticks → seconds through the file's tempo changes. */
function secondsOf(file: MidiFile) {
  const marks = [{ tick: 0, at: 0, bpm: 120 }];
  for (const t of file.tempos) {
    const last = marks.at(-1)!;
    if (t.tick === last.tick) last.bpm = t.bpm;
    else marks.push({ tick: t.tick, at: last.at + ((t.tick - last.tick) / file.ppq) * (60 / last.bpm), bpm: t.bpm });
  }
  return (tick: number) => {
    let m = marks[0]!;
    for (const mark of marks) if (mark.tick <= tick) m = mark;
    return m.at + ((tick - m.tick) / file.ppq) * (60 / m.bpm);
  };
}

// ---------- The pieces ----------

export interface BandPiece {
  id: string;
  title: string;
  /** In scores/. */
  file: string;
  /** Where it comes from, with the licence. */
  source: string;
  /** The key a musician would name, as corpus.ts `keyOf` reads it ("Em"); null when it has none to name. */
  key: string | null;
  /** The channels that carry the tune, the one that leads first: the melody is the first of them sounding. */
  lead: number[];
  /** The bass's channel. */
  bass: number;
  /** Full bars kept, from the first bar that sounds (the whole piece when left out). */
  bars?: number;
  /** A channel's sampled instrument, where the file's own choice has no recording here. */
  instruments?: Record<number, string>;
}

const HERE = fileURLToPath(new URL(".", import.meta.url));
const SCORES = join(HERE, "scores");
const CC0 = "github.com/m-malandro/CC0-midis (CC0 1.0, public domain dedication)";

export const BAND_PIECES: BandPiece[] = [
  {
    id: "maybe",
    title: "Maybe",
    file: "maybe.mid",
    source: CC0,
    key: "Am",
    lead: [1],
    bass: 3,
  },
  {
    id: "movin-on",
    title: "Movin' On",
    file: "movin-on.mid",
    source: CC0,
    key: "G",
    lead: [1, 2],
    bass: 4,
  },
  {
    id: "lighthearted-battle-theme",
    title: "Lighthearted Battle Theme",
    file: "lighthearted-battle-theme.mid",
    source: CC0,
    // Rocks between G and C with no clear home: the key is not graded.
    key: null,
    lead: [1],
    bass: 5,
  },
  {
    id: "overture-2021",
    title: "Overture 2021",
    file: "overture-2021.mid",
    source: CC0,
    key: "Em",
    lead: [6, 1, 5, 3],
    bass: 9,
    bars: 48,
  },
];

/** A General MIDI program's nearest recorded instrument (apps/sandbox/public/sounds/ms-basic). */
export function instrumentOf(program: number): string {
  if (program < 4) return "piano";
  if (program < 6) return "electric-piano";
  if (program < 8) return "piano";
  if (program === 11) return "vibraphone";
  if (program < 16) return "marimba";
  if (program < 24) return "organ";
  if (program === 24) return "nylon-guitar";
  if (program === 25) return "steel-guitar";
  if (program < 32) return "electric-guitar";
  if (program === 32) return "acoustic-bass";
  if (program < 40) return "electric-bass";
  if (program === 40) return "violin";
  if (program === 41) return "viola";
  if (program === 42) return "cello";
  if (program === 43) return "contrabass";
  if (program === 47) return "contrabass"; // timpani: no recording; the nearest low thump
  if (program < 52) return "strings";
  if (program < 56) return "choir";
  if (program === 57) return "trombone";
  if (program === 58) return "tuba";
  if (program === 60) return "french-horn";
  if (program < 64) return "trumpet";
  if (program === 64) return "soprano-sax";
  if (program === 65) return "alto-sax";
  if (program === 66) return "tenor-sax";
  if (program === 67) return "baritone-sax";
  if (program < 70) return "oboe";
  if (program === 70) return "bassoon";
  if (program === 71) return "clarinet";
  if (program === 72) return "piccolo";
  if (program < 80) return "flute";
  if (program < 88) return "organ"; // synth leads: a held, bright tone
  if (program < 96) return "strings"; // pads
  return "piano";
}

/** A General MIDI drum key: the recorded hit that plays it, and the line Song Studio writes it on. */
const KIT: Record<number, { sound: string; line?: DrumName; optional?: DrumName }> = {
  35: { sound: "kick", line: "kick" },
  36: { sound: "kick", line: "kick" },
  37: { sound: "rim", optional: "snare" },
  38: { sound: "snare", line: "snare" },
  39: { sound: "clap", optional: "snare" },
  40: { sound: "snare", line: "snare" },
  41: { sound: "tom-low" },
  42: { sound: "hat", line: "hat" },
  43: { sound: "tom-low" },
  44: { sound: "pedal-hat", optional: "hat" },
  45: { sound: "tom-mid" },
  46: { sound: "openhat", line: "hat" },
  47: { sound: "tom-mid" },
  48: { sound: "tom-high" },
  49: { sound: "crash", optional: "hat" },
  50: { sound: "tom-high" },
  51: { sound: "ride", optional: "hat" },
  52: { sound: "crash", optional: "hat" },
  53: { sound: "ride-bell", optional: "hat" },
  54: { sound: "tambourine", optional: "hat" },
  55: { sound: "crash", optional: "hat" },
  56: { sound: "cowbell" },
  57: { sound: "crash", optional: "hat" },
  59: { sound: "ride", optional: "hat" },
  69: { sound: "shaker", optional: "hat" },
  70: { sound: "shaker", optional: "hat" },
  75: { sound: "claves" },
  76: { sound: "woodblock-high" },
  77: { sound: "woodblock-low" },
};
const LAYERED = new Set(["kick", "snare", "hat", "openhat", "crash", "ride", "ride-bell", "tom-high", "tom-mid", "tom-low"]);

export interface DrumTruth {
  drum: DrumName;
  /** Seconds in the rendered file. */
  time: number;
  /** In score ticks from bar 1. */
  tick: number;
  /** A ride, a crash, a rim click: Song Studio may write it on this line, and need not. */
  optional: boolean;
}

export interface BandTruth {
  piece: BandPiece;
  /** The score Song Studio is asked for: the tune, the bass and the drums; every other part is kept beside them. */
  score: SongScore & { parts: TruthPart[] };
  /** The tune and the bass as played, in seconds. */
  melody: TimedNote[];
  bass: TimedNote[];
  drums: DrumTruth[];
  performance: Performance;
  /** Every part as it sounds: what to render. */
  sounds: {
    name: string;
    stem: "drums" | "bass" | "other";
    role: "lead" | "bass" | "comp" | "drums";
    instrument: string;
    notes: { midi: number; time: number; duration: number; velocity: number; sound?: string }[];
  }[];
  /** How much of the score Song Studio has a staff for. */
  staves: { all: number; written: number };
  noteCount: { all: number; onWrittenStaves: number };
}

const LEAD = 0.6;
const TAIL = 1.5;

/** One line from a part that may play chords: of notes starting together, the top one (or the bottom). */
function line(notes: MidiNote[], pick: "top" | "bottom", near: number) {
  const out: MidiNote[] = [];
  for (const n of [...notes].sort((a, b) => a.tick - b.tick || (pick === "top" ? b.midi - a.midi : a.midi - b.midi))) {
    const last = out.at(-1);
    if (last && n.tick - last.tick < near) continue;
    out.push(n);
  }
  return out;
}

/** The piece as written and as it will sound; `realism` (tests/bench/realism: room, phone) makes it a messier take. */
export function bandTruth(piece: BandPiece, realism = "clean"): BandTruth {
  const truth = cleanTruth(piece);
  if (isClean(realism)) return truth;
  const { cents, ratio } = detuneOf(planOf(realism), `${piece.id}:${realism}`);
  return realizeBand(truth, realism, ratio, cents);
}

function cleanTruth(piece: BandPiece): BandTruth {
  const file = readMidi(readFileSync(join(SCORES, piece.file)));
  const signed = file.meters[0] ?? { beats: 4, beatType: 4 };
  if (signed.beatType !== 4 && signed.beatType !== 8) throw new Error(`${piece.id}: a bar of ${signed.beats}/${signed.beatType} is not read.`);
  const meter: Meter = { beats: signed.beats, beatType: signed.beatType };
  const bar = (file.ppq * 4 * meter.beats) / meter.beatType;
  const beat = meter.beatType === 8 && meter.beats % 3 === 0 ? (file.ppq * 3) / 2 : file.ppq;
  const first = Math.min(...file.tracks.flatMap((t) => t.notes.map((n) => n.tick)));
  const last = Math.max(...file.tracks.flatMap((t) => t.notes.map((n) => n.tick + n.length)));
  // A first bar that only sounds in its second half is a pickup into the next.
  const firstBar = Math.floor(first / bar);
  const into = first - firstBar * bar;
  const pickupBeats = into >= bar / 2 ? Math.ceil((bar - into) / beat - 1e-6) : 0;
  const origin = (firstBar + (pickupBeats ? 1 : 0)) * bar;
  const from = origin - pickupBeats * beat;
  const bars = Math.min(piece.bars ?? Infinity, Math.ceil((last - origin) / bar));
  const end = origin + bars * bar;
  const changed = [...file.tempos.filter((t) => t.tick > from && t.tick < end), ...file.meters.filter((m) => m.tick > from && m.tick < end)];
  if (changed.length) throw new Error(`${piece.id}: the tempo or the meter changes inside the bars kept; the bench needs a steady one.`);
  const seconds = secondsOf(file);
  const timeOf = (tick: number) => LEAD + seconds(tick) - seconds(from);
  const tempo = Math.round(([...file.tempos].reverse().find((t) => t.tick <= from)?.bpm ?? 120) * 10) / 10;
  const kept = (notes: MidiNote[]) =>
    notes
      .filter((n) => n.tick >= from && n.tick < end)
      .map((n) => ({ ...n, length: Math.min(n.length, end - n.tick) }));
  const toTick = (tick: number) => Math.round(((tick - origin) * TICKS) / file.ppq);
  const written = (notes: MidiNote[]): ScoreNote[] =>
    notes.map((n) => ({ start: toTick(n.tick), length: Math.max(1, toTick(n.tick + n.length) - toTick(n.tick)), midi: n.midi }));
  const timed = (notes: MidiNote[]): TimedNote[] =>
    notes.map((n) => ({ midi: n.midi, time: timeOf(n.tick), duration: timeOf(n.tick + n.length) - timeOf(n.tick) }));

  const near = file.ppq / 8;
  const pitched = file.tracks.filter((t) => t.channel !== 10).map((t) => ({ ...t, notes: kept(t.notes) }));
  const kit = file.tracks.filter((t) => t.channel === 10).flatMap((t) => kept(t.notes));
  // The tune: the first lead channel that is sounding, its top note.
  const leads = piece.lead.map((channel) => line(pitched.filter((t) => t.channel === channel).flatMap((t) => t.notes), "top", near));
  const tune: MidiNote[] = [];
  leads.forEach((notes, rank) => {
    for (const n of notes) {
      const covered = leads.slice(0, rank).some((above) => above.some((a) => a.tick <= n.tick + near && a.tick + a.length > n.tick));
      if (!covered) tune.push(n);
    }
  });
  tune.sort((a, b) => a.tick - b.tick);
  const bassLine = line(pitched.filter((t) => t.channel === piece.bass).flatMap((t) => t.notes), "bottom", near);
  if (!tune.length || !bassLine.length) throw new Error(`${piece.id}: no notes on the lead or the bass channel.`);

  const drums: DrumTruth[] = [];
  const hits = new Map<number, Set<DrumName>>();
  for (const n of kit) {
    const key = KIT[n.midi];
    const drum = key?.line ?? key?.optional;
    if (!key || !drum) continue;
    drums.push({ drum, time: timeOf(n.tick), tick: toTick(n.tick), optional: !key.line });
    if (key.line) hits.set(toTick(n.tick), (hits.get(toTick(n.tick)) ?? new Set()).add(key.line));
  }
  drums.sort((a, b) => a.time - b.time);

  const others = pitched.filter((t) => !piece.lead.includes(t.channel) && t.channel !== piece.bass && t.notes.length);
  const parts: TruthPart[] = [
    { name: "Lead", clef: "treble", notes: written(tune), role: "melody", instrument: "" },
    { name: "Bass", clef: "bass", notes: written(bassLine), role: "bass", instrument: "" },
    ...others.map((t, i) => ({
      name: `${t.name && !/^\d+$/.test(t.name) ? t.name : instrumentOf(t.program)} (${i + 1})`,
      clef: (t.notes.reduce((s, n) => s + n.midi, 0) / t.notes.length < 55 ? "bass" : "treble") as "bass" | "treble",
      notes: written(t.notes),
      role: "comp" as const,
      instrument: piece.instruments?.[t.channel] ?? instrumentOf(t.program),
    })),
    ...(kit.length
      ? [
          {
            name: "Drums",
            clef: "percussion" as const,
            notes: [],
            hits: [...hits.entries()].sort((a, b) => a[0] - b[0]).map(([start, d]) => ({ start, drums: (["kick", "snare", "hat"] as DrumName[]).filter((x) => d.has(x)) })),
            role: "drums" as const,
            instrument: "drums",
          },
        ]
      : []),
  ];

  const sounds: BandTruth["sounds"] = pitched
    .filter((t) => t.notes.length)
    .map((t) => ({
      name: `${t.channel}`,
      stem: t.channel === piece.bass ? ("bass" as const) : ("other" as const),
      role: t.channel === piece.bass ? ("bass" as const) : piece.lead.includes(t.channel) ? ("lead" as const) : ("comp" as const),
      instrument: piece.instruments?.[t.channel] ?? instrumentOf(t.program),
      notes: t.notes.map((n) => ({ midi: n.midi, time: timeOf(n.tick), duration: timeOf(n.tick + n.length) - timeOf(n.tick), velocity: n.velocity })),
    }));
  if (kit.length)
    sounds.push({
      name: "10",
      stem: "drums",
      role: "drums",
      instrument: "drums",
      notes: kit.flatMap((n) => (KIT[n.midi] ? [{ midi: n.midi, time: timeOf(n.tick), duration: 0, velocity: n.velocity, sound: KIT[n.midi]!.sound }] : [])),
    });

  const beats: number[] = [];
  for (let k = -pickupBeats; origin + k * beat <= end; k++) beats.push(timeOf(origin + k * beat));
  const downbeats: number[] = [];
  for (let b = 0; b <= bars; b++) downbeats.push(timeOf(origin + b * bar));
  const melody = timed(tune);
  const bass = timed(bassLine);
  const performance: Performance = {
    id: piece.id,
    version: "exact",
    notes: [...melody, ...bass].map((n) => ({ ...n, velocity: 0.75 })).sort((a, b) => a.time - b.time),
    beats,
    pickupBeats,
    downbeats,
    seconds: timeOf(end) + TAIL,
  };
  const all = pitched.reduce((s, t) => s + t.notes.length, 0) + kit.length;
  return {
    piece,
    score: {
      title: piece.title,
      key: keyOf(piece.key),
      tempo,
      meter,
      pickup: pickupBeats * (beat === file.ppq ? TICKS : 18),
      bars,
      parts,
      chords: [],
      sections: [],
    },
    melody,
    bass,
    drums,
    performance,
    sounds,
    staves: { all: pitched.filter((t) => t.notes.length).length + (kit.length ? 1 : 0), written: kit.length ? 3 : 2 },
    noteCount: { all, onWrittenStaves: tune.length + bassLine.length + drums.filter((d) => !d.optional).length },
  };
}

// ---------- The audio ----------

interface Takes {
  soft: string[];
  loud: string[];
}
let library: Map<string, Map<number, Takes>> | undefined;
function takesOf(instrument: string) {
  library ??= recordedNotes().reduce((all, note) => {
    const byNote = all.get(note.instrument) ?? new Map<number, Takes>();
    const takes = byNote.get(note.named) ?? { soft: [], loud: [] };
    if (note.layer !== "loud") takes.soft.push(note.file);
    if (note.layer !== "soft") takes.loud.push(note.file);
    byNote.set(note.named, takes);
    return all.set(note.instrument, byNote);
  }, new Map<string, Map<number, Takes>>());
  const found = library.get(instrument);
  if (!found) throw new Error(`No recorded notes for ${instrument}`);
  return found;
}
const decoded = new Map<string, { data: Float32Array; attack: number }>();
/** A recorded note from where it starts to sound, and how long its attack takes (as perform.ts measures both). */
function sample(file: string) {
  let found = decoded.get(file);
  if (!found) {
    const raw = loadNote(file);
    let peak = 0;
    for (const v of raw) peak = Math.max(peak, Math.abs(v));
    let start = 0;
    while (start < raw.length && Math.abs(raw[start]!) < peak * 0.01) start++;
    const data = raw.subarray(Math.max(0, start - Math.round(0.002 * RATE)));
    const block = Math.round(0.01 * RATE);
    const env: number[] = [];
    for (let i = 0; i + block <= Math.min(data.length, RATE / 2); i += block) {
      let q = 0;
      for (let j = i; j < i + block; j++) q += data[j]! * data[j]!;
      env.push(Math.sqrt(q / block));
    }
    const top = Math.max(0, ...env);
    decoded.set(file, (found = { data, attack: Math.min(0.08, Math.max(0, env.findIndex((e) => e >= 0.3 * top)) * 0.01) }));
  }
  return found;
}
const FADE = 0.06;

export function renderPitched(out: Float32Array, notes: BandTruth["sounds"][number]["notes"], instrument: string) {
  const byNote = takesOf(instrument);
  const named = [...byNote.keys()];
  notes.forEach((note, index) => {
    const nearest = named.reduce((best, n) => (Math.abs(n - note.midi) < Math.abs(best - note.midi) ? n : best));
    const takes = byNote.get(nearest)!;
    const loud = note.velocity > 0.7;
    const list = (loud ? takes.loud : takes.soft).length ? (loud ? takes.loud : takes.soft) : takes.loud.length ? takes.loud : takes.soft;
    const src = sample(list[index % list.length]!);
    const ratio = 2 ** ((note.midi - nearest) / 12);
    const start = Math.max(0, Math.round((note.time - src.attack / ratio) * RATE));
    const fade = Math.round(FADE * RATE);
    const n = Math.min(Math.round((Math.max(0.05, note.duration) + FADE) * RATE), Math.floor((src.data.length - 1) / ratio), out.length - start);
    const gain = 0.4 + 0.6 * note.velocity;
    for (let i = 0; i < n; i++) {
      const at = i * ratio;
      const k = Math.floor(at);
      const v = src.data[k]! + (src.data[k + 1]! - src.data[k]!) * (at - k);
      out[start + i]! += v * gain * (n - i < fade ? (n - i) / fade : 1);
    }
  });
}

export function renderKit(out: Float32Array, notes: BandTruth["sounds"][number]["notes"]) {
  for (const hit of notes) {
    const layer = hit.velocity < 0.55 ? 40 : hit.velocity < 0.8 ? 80 : 120;
    const src = loadDrum(LAYERED.has(hit.sound!) ? `drums/${hit.sound}-v${layer}.mp3` : `drums/${hit.sound}.mp3`);
    const start = Math.round(hit.time * RATE);
    const gain = 0.6 + 0.4 * hit.velocity;
    const n = Math.min(src.length, out.length - start);
    for (let i = 0; i < n; i++) out[start + i]! += src[i]! * gain;
  }
}
const drumCache = new Map<string, Float32Array>();
/** A drum hit from its first sound (the mp3s open with silence). */
export function loadDrum(file: string) {
  let data = drumCache.get(file);
  if (!data) {
    const raw = loadNote(file);
    let peak = 0;
    for (const v of raw) peak = Math.max(peak, Math.abs(v));
    let start = 0;
    while (start < raw.length && Math.abs(raw[start]!) < peak * 0.02) start++;
    drumCache.set(file, (data = raw.subarray(Math.max(0, start - Math.round(0.001 * RATE)))));
  }
  return data;
}

export function activeRms(data: Float32Array) {
  let sum = 0;
  let count = 0;
  for (const v of data)
    if (Math.abs(v) > 1e-4) {
      sum += v * v;
      count++;
    }
  return count ? Math.sqrt(sum / count) : 0;
}

export const STEMS = ["drums", "bass", "other"] as const;
export type StemName = (typeof STEMS)[number];
export interface RenderedBand {
  /** What the audio went through, when it is not the clean render. */
  realism?: { spec: string; codec: string; cents: number; ratio: number };
  truth: BandTruth;
  mix: Float32Array;
  stems: Record<StemName, Float32Array>;
  dir: string;
  cached: boolean;
}

const RENDER_VERSION = 1;
export const BAND = join(CACHE, "band");

/**
 * The piece's audio: the mix and its three perfect stems, from the cache when the piece hasn't changed.
 * `realism` (room, phone) is a grade of tests/bench/realism: it has its own folder, and the stems go through
 * the linear effects only (what a perfect separation would hand back).
 */
export function renderBand(piece: BandPiece, options: { fresh?: boolean; realism?: string } = {}): RenderedBand {
  const spec = options.realism ?? "clean";
  const truth = bandTruth(piece, spec);
  const realistic = !isClean(spec);
  const ratio = realistic ? (truth as Realized).realism.ratio : 1;
  const dir = join(BAND, piece.id + suffixOf(spec));
  const hash = createHash("sha1")
    .update(JSON.stringify([RENDER_VERSION, piece]))
    .update(readFileSync(join(SCORES, piece.file)))
    .update(realistic ? spec : "");
  if (realistic) for (const file of ["index.ts", "codec.ts", "band.ts"]) hash.update(readFileSync(join(HERE, "../realism", file)));
  const hashText = hash.digest("hex");
  const hashFile = join(dir, "render.hash");
  const paths = { mix: join(dir, "mix.wav"), ...Object.fromEntries(STEMS.map((s) => [s, join(dir, `${s}.wav`)])) } as Record<StemName | "mix", string>;
  const codecFile = join(dir, "codec.txt");
  const note = (codec: string) => (realistic ? { realism: { spec, codec, cents: (truth as Realized).realism.cents, ratio } } : {});
  if (!options.fresh && existsSync(hashFile) && readFileSync(hashFile, "utf8") === hashText && Object.values(paths).every(existsSync))
    return {
      truth,
      mix: readWav(paths.mix),
      stems: Object.fromEntries(STEMS.map((s) => [s, readWav(paths[s])])) as Record<StemName, Float32Array>,
      dir,
      cached: true,
      ...note(existsSync(codecFile) ? readFileSync(codecFile, "utf8") : "none"),
    };
  const length = Math.ceil(truth.performance.seconds * ratio * RATE);
  const stems = Object.fromEntries(STEMS.map((s) => [s, new Float32Array(length)])) as Record<StemName, Float32Array>;
  const comps = truth.sounds.filter((s) => s.role === "comp").length;
  // The tune in front, the bass and the kit under it, the rest sharing what a rhythm section takes.
  const level = { lead: 0.11, bass: 0.1, drums: 0.08, comp: comps > 2 ? 0.085 / Math.sqrt(comps) : 0.05 };
  for (const part of truth.sounds) {
    const buffer = new Float32Array(length);
    if (part.role === "drums") renderKit(buffer, part.notes);
    else renderPitched(buffer, part.notes, part.instrument);
    const rms = activeRms(buffer);
    const scale = rms ? level[part.role] / rms : 0;
    const into = stems[part.stem];
    for (let i = 0; i < length; i++) into[i]! += buffer[i]! * scale;
  }
  let mix: Float32Array = new Float32Array(length);
  for (const s of STEMS) for (let i = 0; i < length; i++) mix[i]! += stems[s][i]!;
  let peak = 0;
  for (const v of mix) peak = Math.max(peak, Math.abs(v));
  const norm = peak ? 0.9 / peak : 1;
  for (let i = 0; i < length; i++) mix[i]! *= norm;
  for (const s of STEMS) for (let i = 0; i < length; i++) stems[s][i]! *= norm;
  let codec = "none";
  if (realistic) {
    const plan = planOf(spec);
    const seed = `${piece.id}:${spec}`;
    const degraded = degradeMix(mix, RATE, plan, seed);
    mix = degraded.audio;
    codec = degraded.codec;
    const leveled = levelStems(STEMS.map((s) => degradeStem(stems[s], RATE, plan, seed)));
    STEMS.forEach((s, i) => (stems[s] = leveled[i]!));
  }
  mkdirSync(dir, { recursive: true });
  writeWav(paths.mix, mix);
  for (const s of STEMS) writeWav(paths[s], stems[s]);
  writeFileSync(hashFile, hashText);
  writeFileSync(codecFile, codec);
  // What the model heard in the old audio no longer applies.
  for (const s of ["mix", ...STEMS]) rmSync(join(dir, s), { recursive: true, force: true });
  return {
    truth,
    mix: readWav(paths.mix),
    stems: Object.fromEntries(STEMS.map((s) => [s, readWav(paths[s])])) as Record<StemName, Float32Array>,
    dir,
    cached: false,
    ...note(codec),
  };
}

// ---------- Song Studio ----------

export type Source = "mix" | "stems";
export type Timing = "heard" | "fixed" | "true beats";
export const TIMINGS: Timing[] = ["heard", "fixed", "true beats"];

export interface BandHeard {
  rendered: RenderedBand;
  mix: Heard;
  other: Heard;
  bassStem: Heard;
  /** The drum stem's hits, as lab.media.analyze({ stem: "drums" }) gives them. */
  drums: ReturnType<typeof drumHits>;
  modelRan: boolean;
}

const clipOf = (r: RenderedBand, name: "mix" | StemName, audio: Float32Array): Clip => ({
  id: r.truth.piece.id,
  version: "exact",
  // pipeline.ts reads the true score's meter, tempo and key (withTrueBeats) and nothing else of the piece.
  truth: { piece: { kind: "band" } as Piece, score: r.truth.score, scored: ["Lead", "Bass"] },
  performance: r.truth.performance,
  audio,
  rate: RATE,
  dir: join(r.dir, name),
  cached: r.cached,
});

/** Listen as the app does: the whole song, then each stem on its own. */
export async function hearBand(piece: BandPiece, options: { fresh?: boolean; realism?: string } = {}): Promise<BandHeard> {
  const rendered = renderBand(piece, options);
  const mix = await hear(clipOf(rendered, "mix", rendered.mix), options);
  const other = await hear(clipOf(rendered, "other", rendered.stems.other), options);
  const bassStem = await hear(clipOf(rendered, "bass", rendered.stems.bass), options);
  const drums = drumHits(resample(rendered.stems.drums, RATE, SAMPLE_RATE), SAMPLE_RATE);
  return { rendered, mix, other, bassStem, drums, modelRan: mix.modelRan || other.modelRan || bassStem.modelRan };
}

export interface WrittenBand {
  score: SongScore;
  timeOf: (tick: number) => number;
}

/** The score Song Studio writes, as its template asks for it (templates/song-studio.html `write`). */
export function writeBand(heard: BandHeard, source: Source, timing: Timing, shift = 0): WrittenBand {
  const truth = heard.rendered.truth.score;
  const base = timing === "true beats" ? withTrueBeats(heard.mix) : heard.mix;
  const hints: ScoreOptions =
    timing === "fixed" ? { tempo: truth.tempo, meter: truth.meter, ...(shift ? { shift } : {}) } : {};
  let notes: readonly TranscribedNote[];
  let options: ScoreOptions;
  if (source === "mix") {
    notes = heard.mix.notes;
    options = { lines: heard.mix.lines };
  } else {
    // Nobody sings in these pieces: the tune comes from the other instruments' stem.
    const melody = heard.other.lines.solo;
    const bass = heard.bassStem.lines.solo;
    notes = [...melody, ...bass];
    options = { melodyNotes: melody, bassNotes: bass, drums: heard.drums };
  }
  const score = songScore(notes, base.analysis, base.map, { title: truth.title, layout: "auto", melody: true, bass: true, ...options, ...hints }) as SongScore & {
    timeOf?: (tick: number) => number;
  };
  return { score, timeOf: typeof score.timeOf === "function" ? score.timeOf : fitTimeOf(score, [...notes]) };
}

// ---------- The grade ----------

export interface LineGrade {
  truth: number;
  written: number;
  /** Shares of the true notes: the right pitch, the right place in the bar, and both with the right length. */
  pitch: number;
  position: number;
  all: number;
  /** "The same score": F over notes right in pitch, place and length. */
  same: number;
}
export interface DrumGrade {
  truth: number;
  written: number;
  /** F over hits on the right line at the right place (and within a sixteenth of it). */
  exact: number;
  near: number;
  byLine: Record<DrumName, number>;
}
export interface Grade {
  tempo: { found: number; truth: number; verdict: TempoVerdict };
  meter: { found: string; right: boolean };
  bars: { found: number; truth: number };
  barLines: number;
  key: { found: string | null; right: boolean | null };
  melody: LineGrade;
  bass: LineGrade;
  drums: DrumGrade | null;
  /** One number for "is this the score": the mean of the three lines' `same` (two when no drums were written). */
  overall: number;
}

const f1 = (matched: number, est: number, ref: number) => (est + ref ? (2 * matched) / (est + ref) : 1);

function gradeLine(truth: BandTruth, written: SongScore, part: "Lead" | "Bass"): LineGrade {
  // By name, not by clef: a tune that lies low (a guitar's) is written in the bass clef and is still the tune.
  const wanted = part === "Lead" ? ["Melody", "Right hand"] : ["Bass", "Left hand"];
  const names = written.parts.filter((p) => wanted.includes(p.name)).map((p) => p.name);
  const n = notation(truth.score, written, { truthParts: [part], writtenParts: names.length ? names : ["(none)"] });
  return { truth: n.truthNotes, written: n.writtenNotes, pitch: n.pitch, position: n.position, all: n.all, same: n.same.f };
}

function gradeDrums(truth: BandTruth, written: SongScore): DrumGrade | null {
  const part = written.parts.find((p) => p.clef === "percussion");
  const need = truth.drums.filter((d) => !d.optional);
  if (!need.length) return null;
  if (!part?.hits?.length) return { truth: need.length, written: 0, exact: 0, near: 0, byLine: { kick: 0, snare: 0, hat: 0 } };
  const bar = barTicks(written.meter);
  const lines: DrumName[] = ["kick", "snare", "hat"];
  const count = (shift: number, window: number) => {
    const byLine = { kick: 0, snare: 0, hat: 0 } as Record<DrumName, number>;
    let matched = 0;
    let est = 0;
    for (const drum of lines) {
      const ref = need.filter((d) => d.drum === drum).map((d) => d.tick);
      const free = truth.drums.filter((d) => d.optional && d.drum === drum).map((d) => d.tick);
      const used = new Set<number>();
      let hit = 0;
      let extra = 0;
      for (const h of part.hits!) {
        if (!h.drums.includes(drum)) continue;
        const at = h.start + shift * bar;
        const j = ref.findIndex((t, k) => !used.has(k) && Math.abs(t - at) <= window);
        if (j >= 0) {
          used.add(j);
          hit++;
        } else if (!free.some((t) => Math.abs(t - at) <= Math.max(window, 1))) extra++;
      }
      byLine[drum] = f1(hit, hit + extra, ref.length);
      matched += hit;
      est += hit + extra;
    }
    return { f: f1(matched, est, need.length), byLine, est };
  };
  // The whole-bar shift that lines the drums up best (within a sixteenth first, so a part a sixteenth
  // out is not lined up a bar away by chance), as the tune and bass are graded (metrics.ts `notation`).
  // Bar lines are graded on their own. 18 December: with no shift allowed, every number but the mix on
  // the true beats (25 to 22) is the same.
  let best = { shift: 0, f: -1 };
  for (let shift = -2; shift <= 2; shift++) {
    const f = count(shift, 3).f + count(shift, 0).f / 1000;
    if (f > best.f) best = { shift, f };
  }
  const exact = count(best.shift, 0);
  return { truth: need.length, written: exact.est, exact: exact.f, near: count(best.shift, 3).f, byLine: exact.byLine };
}

/**
 * `drumsExpected`: the drum part is attempted (a separated song with drums), so a missing one counts as
 * 0 rather than leaving the drums out of the score.
 */
export function gradeBand(truth: BandTruth, written: WrittenBand, options: { drumsExpected?: boolean } = {}): Grade {
  const { score } = written;
  const melody = gradeLine(truth, score, "Lead");
  const bass = gradeLine(truth, score, "Bass");
  const drums = gradeDrums(truth, score);
  const wrote = score.parts.some((p) => p.clef === "percussion");
  return {
    tempo: { found: score.tempo, truth: truth.score.tempo, verdict: tempoVerdict(score.tempo, truth.score.tempo) },
    meter: { found: `${score.meter.beats}/${score.meter.beatType}`, right: meterRight(score.meter, truth.score.meter) },
    bars: { found: score.bars, truth: truth.score.bars },
    barLines: barLines(score, written.timeOf, truth.performance.downbeats).f,
    key: { found: score.key?.name ?? null, right: truth.score.key ? keyRight(score.key, truth.score.key) : null },
    melody,
    bass,
    drums,
    overall:
      drums && (wrote || options.drumsExpected)
        ? (melody.same + bass.same + drums.exact) / 3
        : (melody.same + bass.same) / 2,
  };
}

/** Fix timing as a musician would: the true tempo and beats in a bar, then the bar line that fits best. */
export function writeFixed(heard: BandHeard, source: Source): WrittenBand {
  const truth = heard.rendered.truth;
  let best: { written: WrittenBand; f: number } | null = null;
  for (let shift = 0; shift < truth.score.meter.beats; shift++) {
    const written = writeBand(heard, source, "fixed", shift);
    const f = barLines(written.score, written.timeOf, truth.performance.downbeats).f;
    if (!best || f > best.f + 1e-9) best = { written, f };
  }
  return best!.written;
}

// ---------- What was heard, before anything is written ----------

export interface HeardGrade {
  /** Note F (the pitch, the start within 50 ms) of the line the writer is given. */
  melody: number;
  /** The same with any octave counted right. */
  melodyAnyOctave: number;
  bass: number;
  bassAnyOctave: number;
  /** Drum-hit F within 50 ms, each line; null on the mix (no drums are heard there). */
  drums: Record<DrumName, number> | null;
}

/** The best F over a small constant shift (the model hears every note a little late or early). */
function shifted(est: readonly TimedNote[], ref: readonly TimedNote[], octaves: boolean) {
  let best = 0;
  for (let d = -0.06; d <= 0.061; d += 0.01)
    best = Math.max(best, noteF(est.map((n) => ({ ...n, time: n.time + d })), ref, { octaves }).f);
  return best;
}

export function gradeHeard(heard: BandHeard, source: Source): HeardGrade {
  const truth = heard.rendered.truth;
  const melody = source === "mix" ? heard.mix.lines.melody : heard.other.lines.solo;
  const bass = source === "mix" ? heard.mix.lines.bass : heard.bassStem.lines.solo;
  let drums: HeardGrade["drums"] = null;
  if (source === "stems") {
    drums = { kick: 0, snare: 0, hat: 0 };
    for (const drum of ["kick", "snare", "hat"] as DrumName[]) {
      const ref = truth.drums.filter((d) => d.drum === drum && !d.optional).map((d) => d.time);
      const free = truth.drums.filter((d) => d.drum === drum && d.optional).map((d) => d.time);
      const est = heard.drums.filter((h) => h.drum === drum).map((h) => h.time);
      let best = 0;
      for (let d = -0.04; d <= 0.041; d += 0.01) {
        const used = new Set<number>();
        let hit = 0;
        let extra = 0;
        for (const t of est) {
          const j = ref.findIndex((r, k) => !used.has(k) && Math.abs(r - (t + d)) <= 0.05);
          if (j >= 0) {
            used.add(j);
            hit++;
          } else if (!free.some((r) => Math.abs(r - (t + d)) <= 0.05)) extra++;
        }
        best = Math.max(best, f1(hit, hit + extra, ref.length));
      }
      drums[drum] = best;
    }
  }
  return {
    melody: shifted(melody, truth.melody, false),
    melodyAnyOctave: shifted(melody, truth.melody, true),
    bass: shifted(bass, truth.bass, false),
    bassAnyOctave: shifted(bass, truth.bass, true),
    drums,
  };
}
