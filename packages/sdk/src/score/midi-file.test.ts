import { describe, expect, it } from "vitest";
import { MIDI_PPQ, toMidi } from "./midi-file";
import { GROOVES, melody } from "../music/patterns";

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

  it("reads chord symbols as musicians write them, as lab.sound.chord does", () => {
    const written = (chord: string) =>
      notesOn(
        parse(
          toMidi({ tracks: [{ notes: [{ beat: 0, chord, duration: 4 }] }] }),
        ).tracks[1]!,
      ).map((n) => n.note);
    for (const [signs, plain] of [
      ["B♭7", "Bb7"],
      ["F♯m7♭5", "F#m7b5"],
      ["CΔ7", "Cmaj7"],
      ["Am6/9", "Am69"],
    ] as const)
      expect(written(signs), signs).toEqual(written(plain));
    expect(() => written("H♭7")).toThrow(/unknown chord "H♭7"/);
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

  describe("tempos", () => {
    /** The tempo changes in the conductor track: the tick each is at and its microseconds a quarter note. */
    const tempoChanges = (bytes: Uint8Array) =>
      parse(bytes)
        .tracks[0]!.filter((e) => e.status === 0xff && e.data[0] === 0x51)
        .map((e) => ({
          tick: e.tick,
          micros: (e.data[1]! << 16) | (e.data[2]! << 8) | e.data[3]!,
        }));
    const micros = (bpm: number) => Math.round(60_000_000 / bpm);

    it("writes a change at each beat given, in time order, after bpm", () => {
      const bytes = toMidi(["C4", "D4", "E4", "F4"], {
        bpm: 100,
        tempos: [
          { beat: 3, bpm: 60 },
          { beat: 1, bpm: 150 },
        ],
      });
      expect(tempoChanges(bytes)).toEqual([
        { tick: 0, micros: micros(100) },
        { tick: MIDI_PPQ, micros: micros(150) },
        { tick: 3 * MIDI_PPQ, micros: micros(60) },
      ]);
    });

    it("keeps the last of two changes on the same tick, and rounds a beat to a tick", () => {
      const bytes = toMidi(["C4"], {
        bpm: 100,
        tempos: [
          { beat: 2, bpm: 80 },
          { beat: 2, bpm: 90 },
          { beat: 4.0004, bpm: 70 }, // 480 * 4.0004 = 1920.19 ticks: tick 1920 is 4 beats
          { beat: 4, bpm: 75 },
        ],
      });
      expect(tempoChanges(bytes)).toEqual([
        { tick: 0, micros: micros(100) },
        { tick: 2 * MIDI_PPQ, micros: micros(90) },
        { tick: 4 * MIDI_PPQ, micros: micros(75) },
      ]);
    });

    it("clamps to 10 to 400 BPM, moves a negative beat to the start and skips what is not a number", () => {
      const bytes = toMidi(["C4"], {
        bpm: 100,
        tempos: [
          { beat: 1, bpm: 5 },
          { beat: 2, bpm: 900 },
          { beat: Number.NaN, bpm: 90 },
          { beat: 3, bpm: Number.POSITIVE_INFINITY },
          { beat: -4, bpm: 50 },
        ],
      });
      expect(tempoChanges(bytes)).toEqual([
        { tick: 0, micros: micros(50) }, // beat -4 is the start
        { tick: MIDI_PPQ, micros: micros(10) },
        { tick: 2 * MIDI_PPQ, micros: micros(400) },
      ]);
    });

    it("a tempo at beat 0 replaces bpm, and none gives the one tempo as before", () => {
      expect(
        tempoChanges(
          toMidi(["C4"], { bpm: 100, tempos: [{ beat: 0, bpm: 140 }] }),
        ),
      ).toEqual([{ tick: 0, micros: micros(140) }]);
      expect(tempoChanges(toMidi(["C4"], { bpm: 100 }))).toEqual([
        { tick: 0, micros: micros(100) },
      ]);
      expect(tempoChanges(toMidi(["C4"], { bpm: 100, tempos: [] }))).toEqual([
        { tick: 0, micros: micros(100) },
      ]);
    });

    it("keeps the notes and the meter where they were", () => {
      const plain = parse(
        toMidi(["C4", "E4", "G4"], { bpm: 100, meter: "3/4" }),
      );
      const changing = parse(
        toMidi(["C4", "E4", "G4"], {
          bpm: 100,
          meter: "3/4",
          tempos: [{ beat: 1, bpm: 80 }],
        }),
      );
      expect(notesOn(changing.tracks[1]!)).toEqual(notesOn(plain.tracks[1]!));
      expect(
        changing.tracks[0]!.find((e) => e.data[0] === 0x58)!.data.slice(1, 3),
      ).toEqual([3, 2]);
    });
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
