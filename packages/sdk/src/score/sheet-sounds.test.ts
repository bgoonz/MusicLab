import { describe, expect, it } from "vitest";
import { drumAt, instrumentFor, partSounds } from "./sheet-sounds";
import { toMusicXML } from "../song/musicxml";
import type { SongScore } from "../song/types";

describe("a score's parts played on their own instruments", () => {
  // 20 December 2026 (Bryan): Song Studio's score played every part on the piano, the drums too.
  const score: SongScore = {
    title: "Band",
    key: null,
    tempo: 100,
    meter: { beats: 4, beatType: 4 },
    pickup: 0,
    bars: 1,
    chords: [],
    sections: [],
    parts: [
      {
        name: "Electric Guitar",
        clef: "treble",
        instrument: "clean_electric_guitar",
        octave: 1,
        notes: [{ start: 0, length: 48, midi: 52 }],
      },
      {
        name: "Electric Piano",
        clef: "treble",
        instrument: "electric_piano",
        staves: 2,
        notes: [{ start: 0, length: 48, midi: 64 }],
      },
      {
        name: "Bass Guitar",
        clef: "bass",
        instrument: "electric_bass",
        octave: 1,
        notes: [{ start: 0, length: 48, midi: 40 }],
      },
      {
        name: "Melody",
        clef: "treble",
        notes: [{ start: 0, length: 48, midi: 72 }],
      },
      {
        name: "Bass",
        clef: "bass",
        notes: [{ start: 0, length: 48, midi: 36 }],
      },
      {
        name: "Drums",
        clef: "percussion",
        notes: [],
        hits: [
          { start: 0, drums: ["kick", "hat"] },
          { start: 12, drums: ["snare"] },
        ],
      },
    ],
  };

  it("reads each part's instrument from Song Studio's MusicXML", () => {
    const sounds = partSounds(toMusicXML(score));
    expect(sounds.map((s) => (s.drums ? "drums" : instrumentFor(s)))).toEqual([
      "electric-guitar",
      "electric-piano",
      "electric-bass",
      "piano",
      "electric-bass",
      "drums",
    ]);
  });

  it("finds a drum part by its channel, its sound or its clef", () => {
    const part = (head: string, clef = "G") =>
      `<score-partwise><part-list><score-part id="P1"><part-name>Kit</part-name>${head}</score-part></part-list><part id="P1"><measure number="1"><attributes><clef><sign>${clef}</sign></clef></attributes></measure></part></score-partwise>`;
    expect(
      partSounds(
        part(
          '<midi-instrument id="P1-I1"><midi-channel>10</midi-channel></midi-instrument>',
        ),
      )[0]!.drums,
    ).toBe(true);
    expect(
      partSounds(
        part(
          '<score-instrument id="P1-I1"><instrument-sound>drum.group.set</instrument-sound></score-instrument>',
        ),
      )[0]!.drums,
    ).toBe(true);
    expect(partSounds(part("", "percussion"))[0]!.drums).toBe(true);
    expect(partSounds(part(""))[0]!.drums).toBe(false);
  });

  it("plays a program the app has no sound for on the nearest it has", () => {
    expect(instrumentFor({ name: "", program: 0, drums: false })).toBe("piano");
    expect(instrumentFor({ name: "", program: 30, drums: false })).toBe(
      "electric-guitar",
    ); // distortion guitar
    expect(instrumentFor({ name: "", program: 16, drums: false })).toBe(
      "organ",
    ); // drawbar organ
    expect(instrumentFor({ name: "", program: 89, drums: false })).toBe(
      "strings",
    ); // warm pad
    expect(
      instrumentFor({
        name: "",
        sound: "wind.reed.saxophone.tenor",
        drums: false,
      }),
    ).toBe("tenor-sax");
    expect(instrumentFor({ name: "Violin I", drums: false })).toBe("piano");
  });

  it("plays each note of a drum staff as the drum the usual drum key puts there", () => {
    expect(drumAt(65)).toBe("kick"); // F4
    expect(drumAt(72)).toBe("snare"); // C5
    expect(drumAt(79)).toBe("hat"); // G5
    expect(drumAt(81)).toBe("crash"); // A5
    expect(drumAt(77)).toBe("ride"); // F5
    expect(drumAt(70)).toBe("tom-low"); // between the toms: the nearer
  });
});
