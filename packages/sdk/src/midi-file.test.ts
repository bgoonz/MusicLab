import { describe, expect, it } from "vitest";
import { MIDI_PPQ, toMidi } from "./midi-file";
import { GROOVES, melody } from "./patterns";

/** Read a MIDI file back: format, division and each track's events with absolute ticks. */
function parse(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const id = (at: number) => String.fromCharCode(...bytes.slice(at, at + 4));
  expect(id(0)).toBe("MThd");
  const format = view.getUint16(8);
  const count = view.getUint16(10);
  const division = view.getUint16(12);
  let at = 14;
  const tracks: { tick: number; status: number; data: number[] }[][] = [];
  for (let t = 0; t < count; t++) {
    expect(id(at)).toBe("MTrk");
    const end = at + 8 + view.getUint32(at + 4);
    at += 8;
    const events: { tick: number; status: number; data: number[] }[] = [];
    let tick = 0;
    const readVlq = () => {
      let value = 0;
      let byte: number;
      do {
        byte = bytes[at++]!;
        value = (value << 7) | (byte & 0x7f);
      } while (byte & 0x80);
      return value;
    };
    while (at < end) {
      tick += readVlq();
      const status = bytes[at++]!;
      if (status === 0xff) {
        const type = bytes[at++]!;
        const length = readVlq();
        events.push({
          tick,
          status,
          data: [type, ...bytes.slice(at, at + length)],
        });
        at += length;
      } else {
        const size = (status & 0xf0) === 0xc0 ? 1 : 2;
        events.push({ tick, status, data: [...bytes.slice(at, at + size)] });
        at += size;
      }
    }
    tracks.push(events);
  }
  return { format, division, tracks };
}

const notesOn = (events: { tick: number; status: number; data: number[] }[]) =>
  events
    .filter((e) => (e.status & 0xf0) === 0x90)
    .map((e) => ({ tick: e.tick, channel: e.status & 0x0f, note: e.data[0] }));

describe("toMidi", () => {
  it("writes a format 1 file with tempo, meter and the notes of a melody", () => {
    const file = parse(
      toMidi(melody(["C4", "E4", null, "G4"]), {
        bpm: 100,
        meter: "3/4",
        title: "Arpeggio",
        instrument: "electric-piano",
      }),
    );
    expect(file.format).toBe(1);
    expect(file.division).toBe(MIDI_PPQ);
    expect(file.tracks).toHaveLength(2);
    const [conductor, track] = file.tracks;
    const tempo = conductor!.find((e) => e.data[0] === 0x51)!.data;
    expect((tempo[1]! << 16) | (tempo[2]! << 8) | tempo[3]!).toBe(600_000);
    expect(
      conductor!.find((e) => e.data[0] === 0x58)!.data.slice(1, 3),
    ).toEqual([3, 2]);
    expect(conductor!.find((e) => e.data[0] === 0x03)!.data.slice(1)).toEqual(
      [..."Arpeggio"].map((c) => c.charCodeAt(0)),
    );
    expect(track!.find((e) => (e.status & 0xf0) === 0xc0)!.data).toEqual([4]);
    expect(notesOn(track!)).toEqual([
      { tick: 0, channel: 0, note: 60 },
      { tick: MIDI_PPQ, channel: 0, note: 64 },
      { tick: 3 * MIDI_PPQ, channel: 0, note: 67 },
    ]);
    expect(track!.at(-1)!.data).toEqual([0x2f]);
  });

  it("takes notation items with lengths, chords and rests", () => {
    const track = parse(
      toMidi(["E4:2", "z:1/2", ["C4", "E4", "G4:3/2"], "|", "D4"]),
    ).tracks[1]!;
    expect(notesOn(track).map((n) => [n.tick, n.note])).toEqual([
      [0, 64],
      [1200, 60],
      [1200, 64],
      [1200, 67],
      [1920, 62],
    ]);
    const offs = track
      .filter((e) => (e.status & 0xf0) === 0x80)
      .map((e) => e.tick);
    expect(offs).toEqual([960, 1920, 1920, 1920, 2400]);
  });

  it("puts drums on channel 10 with General MIDI notes", () => {
    const track = parse(toMidi(GROOVES.rock!)).tracks[1]!;
    const on = notesOn(track);
    expect(on.every((n) => n.channel === 9)).toBe(true);
    expect(
      on
        .filter((n) => n.tick === 0)
        .map((n) => n.note)
        .sort(),
    ).toEqual([36, 42]);
    // No program change on a drums-only track.
    expect(track.some((e) => (e.status & 0xf0) === 0xc0)).toBe(false);
  });

  it("writes several tracks on their own channels, chords voiced from the root", () => {
    const file = parse(
      toMidi({
        bpm: 90,
        tracks: [
          {
            notes: [{ beat: 0, chord: "Cmaj7", duration: 4 }],
            instrument: "piano",
            name: "Keys",
          },
          {
            notes: [
              { beat: 0, pitch: "C2", duration: 2 },
              { beat: 2, pitch: 43 },
            ],
            instrument: "electric-bass",
          },
        ],
      }),
    );
    expect(file.tracks).toHaveLength(3);
    expect(notesOn(file.tracks[1]!).map((n) => n.note)).toEqual([
      48, 52, 55, 59,
    ]);
    expect(notesOn(file.tracks[2]!)).toEqual([
      { tick: 0, channel: 1, note: 36 },
      { tick: 960, channel: 1, note: 43 },
    ]);
    expect(
      file.tracks[2]!.find((e) => (e.status & 0xf0) === 0xc0)!.data,
    ).toEqual([33]);
  });

  it("refuses what it can't write", () => {
    expect(() => toMidi(["H4"])).toThrow(/unknown note/);
    expect(() => toMidi([{ beat: 0, drum: "gong" }])).toThrow(/unknown drum/);
    expect(() => toMidi(["C4"], { meter: "4/5" })).toThrow(/meter/);
    expect(() => toMidi(["C4"], { bpm: 0 })).toThrow(/bpm/);
    expect(() => toMidi(["C4"], { instrument: "kazoo" })).toThrow(/instrument/);
    expect(() => toMidi({ tracks: [] })).toThrow(/no tracks/);
  });
});
