import { fileText } from "../saving/text";
import {
  clefFor,
  keyFromFifths,
  type MelodyInput,
  type MelodyNote,
  type Meter,
} from "./passage";

/**
 * Read the melody of a Standard MIDI File (format 0 or 1): the track (and channel) with the most
 * notes, drums left out, one note at a time (the top one where several start together), placed on
 * a sixteenth-note grid. Meter, key and tempo come from the file's first marks. Pure, so it's
 * unit-tested.
 */

export interface MidiMelody extends MelodyInput {
  dropped: string[];
}

class Reader {
  pos = 0;
  constructor(readonly bytes: Uint8Array) {}
  get done() {
    return this.pos >= this.bytes.length;
  }
  u8() {
    if (this.pos >= this.bytes.length)
      throw new Error("This MIDI file ends too early.");
    return this.bytes[this.pos++]!;
  }
  u16() {
    return (this.u8() << 8) | this.u8();
  }
  u32() {
    return (
      ((this.u8() << 24) >>> 0) +
      (this.u8() << 16) +
      (this.u8() << 8) +
      this.u8()
    );
  }
  vlq() {
    let value = 0;
    for (let k = 0; k < 4; k++) {
      const b = this.u8();
      value = (value << 7) | (b & 0x7f);
      if (!(b & 0x80)) return value;
    }
    return value;
  }
  /** A chunk's four letters. */
  id() {
    return String.fromCharCode(
      ...this.bytes.subarray(this.pos, (this.pos += 4)),
    );
  }
  /** A name, in UTF-8 or the older Windows letters. */
  text(n: number) {
    return fileText(this.bytes.subarray(this.pos, (this.pos += n)));
  }
}

interface RawNote {
  tick: number;
  end: number;
  midi: number;
  channel: number;
  track: number;
}

export function parseMidi(bytes: Uint8Array, name = "Untitled"): MidiMelody {
  const r = new Reader(bytes);
  if (bytes.length < 14 || r.id() !== "MThd")
    throw new Error("This isn't a MIDI file (.mid).");
  const headerLength = r.u32();
  const format = r.u16();
  const trackCount = r.u16();
  const division = r.u16();
  r.pos = 8 + headerLength;
  if (division & 0x8000)
    throw new Error(
      "This MIDI file counts time in SMPTE frames, which can't be read as a score.",
    );
  if (format > 1)
    throw new Error(
      "This MIDI file holds separate songs (format 2); export it as format 0 or 1.",
    );

  const notes: RawNote[] = [];
  let meter: Meter | null = null;
  const changes = new Set<string>();
  let fifths: number | null = null;
  let minor = false;
  let tempo: number | null = null;
  let title = "";
  const trackNames: string[] = [];

  for (let t = 0; t < trackCount && !r.done; t++) {
    let id = r.id();
    let length = r.u32();
    // A program's own chunk between the tracks is skipped, as the MIDI standard asks.
    while (/^[ -~]{4}$/.test(id) && id !== "MTrk") {
      r.pos += length;
      if (r.pos >= bytes.length) break;
      id = r.id();
      length = r.u32();
    }
    if (r.done) break;
    if (id !== "MTrk") throw new Error("This MIDI file is damaged.");
    const end = r.pos + length;
    let tick = 0;
    let status = 0;
    const open = new Map<number, { tick: number }[]>();
    while (r.pos < end) {
      tick += r.vlq();
      let byte = r.u8();
      if (byte === 0xff) {
        const type = r.u8();
        const len = r.vlq();
        const start = r.pos;
        if (type === 0x51 && len === 3) {
          const us = (r.u8() << 16) | (r.u8() << 8) | r.u8();
          const bpm = Math.round(60_000_000 / us);
          tempo ??= bpm;
          if (bpm !== tempo)
            changes.add("tempo changes (the first tempo is kept)");
        } else if (type === 0x58 && len >= 2) {
          const beats = r.u8();
          const unit = 2 ** r.u8();
          if (
            beats >= 1 &&
            beats <= 32 &&
            [1, 2, 4, 8, 16, 32].includes(unit)
          ) {
            meter ??= { beats, unit: unit as Meter["unit"] };
            if (meter.beats !== beats || meter.unit !== unit)
              changes.add("meter changes (the first meter is kept)");
          }
        } else if (type === 0x59 && len === 2) {
          const sf = r.u8();
          const sharps = sf > 127 ? sf - 256 : sf;
          const isMinor = r.u8() === 1;
          if (fifths === null) {
            fifths = sharps;
            minor = isMinor;
          } else if (sharps !== fifths)
            changes.add("key changes (the first key is kept)");
        } else if (type === 0x03) {
          const text = r.text(len).trim();
          if (t === 0 && !title) title = text;
          trackNames[t] = text;
        }
        r.pos = start + len;
        continue;
      }
      if (byte === 0xf0 || byte === 0xf7) {
        const length = r.vlq();
        r.pos += length;
        continue;
      }
      if (byte & 0x80) status = byte;
      else r.pos--; // running status
      byte = status;
      const kind = byte & 0xf0;
      const channel = byte & 0x0f;
      if (kind === 0xc0 || kind === 0xd0) {
        r.u8();
        continue;
      }
      const a = r.u8();
      const b = r.u8();
      const key = channel * 128 + a;
      if (kind === 0x90 && b > 0) {
        const list = open.get(key) ?? [];
        list.push({ tick });
        open.set(key, list);
      } else if (kind === 0x80 || (kind === 0x90 && b === 0)) {
        const started = open.get(key)?.shift();
        if (started)
          notes.push({
            tick: started.tick,
            end: tick,
            midi: a,
            channel,
            track: t,
          });
      }
    }
    r.pos = end;
  }

  // The melody: the track and channel with the most notes, drums (channel 10) left out.
  const counts = new Map<string, number>();
  for (const n of notes) {
    if (n.channel === 9) continue;
    const id = `${n.track}:${n.channel}`;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const best = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
  if (!best) throw new Error("This MIDI file has no notes to play.");
  const dropped: string[] = [...changes];
  if (counts.size > 1)
    dropped.push("other tracks (only the busiest one is read)");
  const chosen = notes.filter((n) => `${n.track}:${n.channel}` === best);
  const sixteenth = division / 4;
  const snap = (tick: number) => Math.round(tick / sixteenth) / 4;
  const melody: MelodyNote[] = [];
  let chords = false;
  // Played by hand, a note is never exactly on the grid: only what moves by a 64th or more is told.
  let rounded = false;
  for (const n of chosen.sort((a, b) => a.tick - b.tick || b.midi - a.midi)) {
    const start = snap(n.tick);
    if (Math.abs(n.tick / division - start) > 1 / 16 - 1e-6) rounded = true;
    const length = Math.max(0.25, snap(n.end) - start);
    const last = melody.at(-1);
    if (last && last.start === start) {
      chords = true;
      // A hand rarely strikes a chord at once: the top note may come after the others.
      if (n.midi > last.midi) {
        last.midi = n.midi;
        last.length = length;
      }
      continue;
    }
    melody.push({ start, length, midi: n.midi });
  }
  if (chords) dropped.push("chords (the top note is kept)");
  if (rounded) dropped.push("rhythms finer than a sixteenth note (rounded)");
  const trackName = trackNames[Number(best.split(":")[0])];
  // A melody that starts after silence keeps it as rests, unless it's a whole bar or more.
  const m = meter ?? { beats: 4, unit: 4 };
  const bar = (m.beats * 4) / m.unit;
  const shift = Math.floor(melody[0]!.start / bar) * bar;
  for (const n of melody) n.start -= shift;
  return {
    title: title || name.replace(/\.[^.]+$/, "") || "Untitled",
    part: trackName || "Melody",
    clef: clefFor(melody.map((n) => n.midi)),
    meter: m,
    key: fifths === null ? null : keyFromFifths(fifths, minor),
    tempo,
    notes: melody,
    dropped,
  };
}
