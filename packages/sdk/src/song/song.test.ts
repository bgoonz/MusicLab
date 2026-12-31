import type { ChordAnalysis } from "@practice-lab/protocol";
import { describe, expect, it } from "vitest";
import { romanNumeral, songMap } from "./form";
import { MIDI_PPQ, toMidi } from "../score/midi-file";
import {
  keyFifths,
  songScore,
  toMidiSong,
  toMusicXML,
  toMidiTracks,
} from "./score";
import { swingOf } from "../score/sheet-timing";
import { joinNotes } from "./rhythm/lines";
import { pieces } from "./rhythm/notation-pieces";
import { reduceChords } from "./rhythm/reduce";
import { findRhythm } from "./rhythm/rhythm";
import {
  barTicks,
  TICKS,
  type DrumName,
  type ScorePart,
  type SongScore,
} from "./types";

const ROOTS: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

/** A beat analysis that sounds the given chords, one a bar, at 120 BPM. */
function analysisOf(
  bars: string[],
  loud: (bar: number) => number = () => 0.8,
): ChordAnalysis {
  const beats: number[] = [];
  const chroma: number[][] = [];
  const bass: number[][] = [];
  const energy: number[] = [];
  bars.forEach((name, b) => {
    const root = ROOTS[name[0]!]!;
    const minor = name.endsWith("m");
    const tones = [root, (root + (minor ? 3 : 4)) % 12, (root + 7) % 12];
    for (let i = 0; i < 4; i++) {
      beats.push(0.5 + (b * 4 + i) * 0.5);
      chroma.push(
        Array.from({ length: 12 }, (_, p) => (tones.includes(p) ? 1 : 0.05)),
      );
      bass.push(Array.from({ length: 12 }, (_, p) => (p === root ? 1 : 0)));
      energy.push(loud(b));
    }
  });
  return {
    seconds: beats.at(-1)! + 1,
    offset: 0,
    end: beats.at(-1)! + 0.5,
    tuning: 0,
    tempo: 120,
    beats,
    chroma,
    bass,
    energy,
  };
}

const verse = ["Am", "F", "C", "G"];
const chorus = ["C", "G", "F", "F"];
const song = [
  "F",
  "F",
  "G",
  "G", // intro
  ...verse,
  ...verse,
  ...chorus,
  ...chorus,
  ...verse,
  ...verse,
  ...chorus,
  ...chorus,
  "Dm",
  "G",
  "C",
  "C", // outro
];

describe("songMap", () => {
  const map = songMap(
    analysisOf(song, (b) =>
      (b >= 12 && b < 20) || (b >= 28 && b < 36) ? 0.95 : 0.6,
    ),
  );

  it("finds the sections and names them", () => {
    expect(map.sections.map((s) => s.bars)).toEqual([4, 8, 8, 8, 8, 4]);
    expect(map.form).toBe("Intro Verse Chorus Verse Chorus Outro");
  });

  it("gives each section its loop and the song its progression", () => {
    const v = map.sections[1]!;
    expect(v.loop).toEqual(["Am", "F", "C", "G"]);
    expect(v.repeats).toBe(2);
    expect(v.text).toBe("| Am | F | C | G | ×2");
    expect(v.numerals).toBe("vi | IV | I | V");
    expect(map.key?.name).toBe("C major");
    expect(map.progression?.bars).toBe(16);
  });
});

describe("romanNumeral", () => {
  it("names chords in major and minor keys", () => {
    const c = {
      tonic: 0,
      mode: "major" as const,
      name: "C major",
      confidence: 1,
    };
    const a = {
      tonic: 9,
      mode: "minor" as const,
      name: "A minor",
      confidence: 1,
    };
    expect(
      ["C", "Dm", "G7", "Bb", "Bdim", "Fmaj7"].map((s) => romanNumeral(s, c)),
    ).toEqual(["I", "ii", "V7", "bVII", "vii°", "IVmaj7"]);
    expect(["Am", "F", "G", "E7", "C"].map((s) => romanNumeral(s, a))).toEqual([
      "i",
      "VI",
      "VII",
      "V7",
      "III",
    ]);
  });

  it("keeps the whole of a major ninth's name", () => {
    const c = {
      tonic: 0,
      mode: "major" as const,
      name: "C major",
      confidence: 1,
    };
    expect(
      ["Cmaj9", "Dm9", "Cmaj7", "Am6"].map((s) => romanNumeral(s, c)),
    ).toEqual(["Imaj9", "ii9", "Imaj7", "vi6"]);
  });
});

describe("songScore", () => {
  const analysis = analysisOf(["C", "G", "Am", "F"]);
  const map = songMap(analysis);
  // A melody of quarter notes C5 D5 E5 … starting on the first beat, and a bass of half notes.
  const notes = [
    ...[72, 74, 76, 77, 79, 77, 76, 74].map((midi, i) => ({
      midi,
      time: 0.5 + i * 0.5 + 0.01,
      duration: 0.45,
      velocity: 0.8,
    })),
    ...[64, 67, 64, 67].map((midi, i) => ({
      midi,
      time: 0.5 + i * 0.5,
      duration: 0.4,
      velocity: 0.5,
    })), // keys under the melody
    ...[36, 43, 45, 41].map((midi, i) => ({
      midi,
      time: 0.5 + i * 2,
      duration: 0.95,
      velocity: 0.7,
    })),
  ];
  const score = songScore(notes, analysis, map, { title: "Test" });

  it("splits melody and bass and puts them on the grid", () => {
    const [melody, bass] = score.parts;
    // Each note also carries how it was played: its second, how long it sounded and how hard.
    expect(melody!.notes.slice(0, 3)).toEqual(
      [
        {
          start: 0,
          length: 12,
          midi: 72,
          time: 0.51,
          duration: 0.45,
          velocity: 0.8,
        },
        {
          start: 12,
          length: 12,
          midi: 74,
          time: 1.01,
          duration: 0.45,
          velocity: 0.8,
        },
        {
          start: 24,
          length: 12,
          midi: 76,
          time: 1.51,
          duration: 0.45,
          velocity: 0.8,
        },
      ].map((n) =>
        expect.objectContaining({
          ...n,
          time: expect.closeTo(n.time, 6),
          duration: expect.closeTo(n.duration, 6),
        }),
      ),
    );
    expect(bass!.notes.map((n) => [n.start, n.midi])).toEqual([
      [0, 36],
      [48, 43],
      [96, 45],
      [144, 41],
    ]);
    expect(score.chords.map((c) => c.text)).toEqual(["C", "G", "Am", "F"]);
  });

  it("writes MusicXML with chords, ties and full bars", () => {
    const xml = toMusicXML(score);
    expect(xml).toContain("<score-partwise");
    expect((xml.match(/<measure /g) ?? []).length).toBe(8);
    expect(xml).toContain('<kind text="m">minor</kind>');
    // Every bar of every part adds up to 48 ticks.
    for (const part of xml.split("<part id=").slice(1))
      for (const m of part.split("<measure ").slice(1)) {
        const total = [...m.matchAll(/<duration>(\d+)<\/duration>/g)].reduce(
          (s, x) => s + Number(x[1]),
          0,
        );
        expect(total).toBe(48);
      }
    expect(toMidiTracks(score)[0]!.notes[0]).toEqual({
      beat: 0,
      duration: 1,
      pitch: 72,
    });
  });

  it("uses a separated song's stems: a line from each, and a drum part", () => {
    const beat = analysis.beats[1]! - analysis.beats[0]!;
    const first = analysis.beats[map.bars[0]!.beat]!;
    const withStems = songScore([], analysis, map, {
      // Everything in a stem belongs to its line, whatever its register.
      melodyNotes: [{ midi: 50, time: first, duration: beat, velocity: 0.8 }],
      bassNotes: [{ midi: 45, time: first, duration: beat, velocity: 0.8 }],
      drums: [
        { drum: "kick", time: first },
        { drum: "hat", time: first + 0.01 },
        { drum: "snare", time: first + beat },
        { drum: "hat", time: first + beat * 1.5 },
      ],
    });
    expect(withStems.parts.map((p) => p.name)).toEqual([
      "Melody",
      "Bass",
      "Drums",
    ]);
    expect(withStems.parts[0]!.notes[0]).toMatchObject({ start: 0, midi: 50 });
    expect(withStems.parts[1]!.notes[0]).toMatchObject({ start: 0, midi: 45 });
    expect(withStems.parts[2]!.hits).toEqual([
      { start: 0, drums: ["kick", "hat"], time: 0.5 },
      { start: 12, drums: ["snare"], time: 1 },
      { start: 18, drums: ["hat"], time: 1.25 },
    ]); // time: when the hit was played
    const xml = toMusicXML(withStems);
    expect(xml).toContain("<sign>percussion</sign>");
    // A drum staff has no key signature.
    expect(xml.split('<part id="P3">')[1]).toContain(
      "<key><fifths>0</fifths></key>",
    );
    // Two voices, as a kit is written: the hands (hi-hat, snare) stem up, the kick stem down.
    const drumPart = xml.split('<part id="P3">')[1]!;
    const firstBar = drumPart.split("<measure")[1]!;
    expect(firstBar).toMatch(
      /<display-step>G<\/display-step>.*?<voice>1<\/voice>.*?<stem>up<\/stem>/,
    );
    expect(firstBar).toMatch(
      /<backup><duration>48<\/duration><\/backup>.*?<display-step>F<\/display-step>.*?<voice>2<\/voice>.*?<stem>down<\/stem>/,
    );
    // Every bar of each voice of the drum part is full too.
    for (const measure of drumPart.split("<measure").slice(1))
      for (const voice of measure.split("<backup>")) {
        const total = [
          ...voice.matchAll(
            /<note>(?!<chord\/>).*?<duration>(\d+)<\/duration>/g,
          ),
        ]
          .map((m) => Number(m[1]))
          .reduce((a, b) => a + b, 0);
        expect(total).toBe(48);
      }
    expect(toMidiTracks(withStems)[2]!.notes[0]).toEqual({
      beat: 0,
      drum: "kick",
    });
  });

  it("writes a separated song's other instruments as a line of their own, on the others' beat", () => {
    const beat = analysis.beats[1]! - analysis.beats[0]!;
    const first = analysis.beats[map.bars[0]!.beat]!;
    const stems = {
      melodyNotes: [{ midi: 72, time: first, duration: beat, velocity: 0.8 }],
      bassNotes: [{ midi: 40, time: first, duration: beat, velocity: 0.8 }],
      drums: [
        { drum: "kick" as const, time: first },
        { drum: "snare" as const, time: first + beat },
      ],
    };
    const without = songScore([], analysis, map, stems);
    const withOther = songScore([], analysis, map, {
      ...stems,
      otherNotes: [
        { midi: 64, time: first + beat, duration: beat, velocity: 0.7 },
        // Off the beat on purpose: it must not move the bars the other lines set.
        {
          midi: 67,
          time: first + beat * 2.4,
          duration: beat / 2,
          velocity: 0.7,
        },
      ],
    });
    expect(withOther.parts.map((p) => p.name)).toEqual([
      "Melody",
      "Instruments",
      "Bass",
      "Drums",
    ]);
    expect(withOther.parts[1]!.notes[0]).toMatchObject({ start: 12, midi: 64 });
    // The same tempo, meter, bars and lines as without it.
    expect(withOther.tempo).toBe(without.tempo);
    expect(withOther.meter).toEqual(without.meter);
    expect(withOther.bars).toBe(without.bars);
    expect(withOther.parts[0]).toEqual(without.parts[0]);
    expect(withOther.parts[2]).toEqual(without.parts[1]);
    // One instrument alone has no band around it.
    const tune = Array.from({ length: 16 }, (_, i) => ({
      midi: 72,
      time: first + i * beat,
      duration: beat * 0.9,
      velocity: 0.8,
    }));
    expect(
      songScore(tune, null, null, {
        layout: "line",
        melodyNotes: tune,
        otherNotes: tune,
      }).parts.map((p) => p.name),
    ).toEqual(["Melody"]);
    expect(toMusicXML(withOther)).toContain(
      "<part-name>Instruments</part-name>",
    );
    expect(toMidiTracks(withOther)).toHaveLength(4);
  });

  it("lets a drum kit move the bar line, with or without a drum part", () => {
    // A tune of plain quarter notes from the first beat, and a kit whose kick is one beat later all through.
    const beat = analysis.beats[1]! - analysis.beats[0]!;
    const first = analysis.beats[0]!;
    const tune = Array.from({ length: 16 }, (_, i) => ({
      midi: 72,
      time: first + i * beat,
      duration: beat * 0.9,
      velocity: 0.8,
    }));
    const drums = Array.from({ length: 16 }, (_, i) => ({
      drum: (["snare", "kick", "snare", "hat"] as const)[i % 4]!,
      time: first + i * beat,
    }));
    const plain = songScore(tune, null, null, { layout: "line" });
    expect(plain.pickup).toBe(0);
    const led = songScore(tune, null, null, {
      melodyNotes: tune,
      bass: false,
      drums,
    });
    expect(led.pickup).toBe(12);
    expect(led.parts.map((p) => p.name)).toEqual(["Melody", "Drums"]);
    const unwritten = songScore(tune, null, null, {
      melodyNotes: tune,
      bass: false,
      drums,
      drumPart: false,
    });
    expect(unwritten.pickup).toBe(12);
    expect(unwritten.parts.map((p) => p.name)).toEqual(["Melody"]);
    // Each hit is written on its own sixteenth: a kick on the last sixteenth of a beat stays there.
    const late = songScore(tune, null, null, {
      melodyNotes: tune,
      bass: false,
      drums: [...drums, { drum: "kick" as const, time: first + 4.75 * beat }],
    });
    const kit = late.parts.find((p) => p.name === "Drums")!;
    const kicks = kit
      .hits!.filter((h) => h.drums.includes("kick"))
      .map((h) => h.start);
    const snare = kit.hits!.find(
      (h) => h.drums.includes("snare") && h.start > kicks[0]!,
    )!.start;
    expect(
      kicks.some((start) => (((start - snare) % 12) + 12) % 12 === 9),
    ).toBe(true);
    // Leaving the drums out never changes how long the song is, even when the kit plays on past the tune.
    const after = [
      ...drums,
      { drum: "kick" as const, time: first + 40 * beat },
    ];
    const counted = (drumPart: boolean) =>
      songScore(tune, null, null, {
        melodyNotes: tune,
        bass: false,
        drums: after,
        drumPart,
      }).bars;
    expect(counted(false)).toBe(counted(true));
  });

  it("knows key signatures", () => {
    expect(
      keyFifths({ tonic: 7, mode: "major", name: "", confidence: 1 }),
    ).toBe(1);
    expect(
      keyFifths({ tonic: 2, mode: "minor", name: "", confidence: 1 }),
    ).toBe(-1);
    expect(
      keyFifths({ tonic: 3, mode: "major", name: "", confidence: 1 }),
    ).toBe(-3);
  });
});

describe("MusicXML spelling and lengths", () => {
  const scoreOf = (over: Partial<SongScore>): SongScore => ({
    title: "",
    key: null,
    tempo: 100,
    meter: { beats: 4, beatType: 4 },
    pickup: 0,
    bars: 1,
    parts: [],
    chords: [],
    sections: [],
    ...over,
  });
  const SIGNS: Record<string, string> = { "1": "#", "-1": "b", "2": "x" };
  const pitches = (tonic: number, mode: "major" | "minor", midis: number[]) => {
    const xml = toMusicXML(
      scoreOf({
        key: { tonic, mode, name: "", confidence: 1 },
        parts: [
          {
            name: "Melody",
            clef: "treble",
            notes: midis.map((midi, i) => ({
              start: i * 12,
              length: 12,
              midi,
            })),
          },
        ],
      }),
    );
    return [
      ...xml.matchAll(
        /<step>(.)<\/step>(?:<alter>(-?\d)<\/alter>)?<octave>(\d)</g,
      ),
    ].map((m) => m[1]! + (SIGNS[m[2] ?? ""] ?? "") + m[3]);
  };

  it("writes the leading note as the raised seventh, and C flat in its own octave", () => {
    expect(pitches(2, "minor", [61, 62, 70])).toEqual(["C#4", "D4", "Bb4"]);
    expect(pitches(7, "minor", [66, 67, 63])).toEqual(["F#4", "G4", "Eb4"]);
    // F sharp major, as the app names it; and E flat minor, where B4's sound is C flat 5.
    expect(pitches(6, "major", [71, 70, 66])).toEqual(["B4", "A#4", "F#4"]);
    expect(pitches(3, "minor", [71, 70, 66])).toEqual(["Cb5", "Bb4", "Gb4"]);
    expect(pitches(8, "minor", [67, 68])).toEqual(["Fx4", "G#4"]);
    expect(pitches(0, "major", [60, 71])).toEqual(["C4", "B4"]);
  });

  it("ties a note that ends in a triplet as a quarter and a triplet quarter, its bracket whole", () => {
    const four = { beats: 4, beatType: 4 } as const;
    const plain = (at: number, length: number) =>
      pieces(at, length, four).map((p) => [p.length, p.type, p.triplet]);
    expect(plain(0, 20)).toEqual([
      [12, "quarter", false],
      [8, "quarter", true],
    ]);
    expect(plain(6, 10)).toEqual([
      [6, "eighth", false],
      [4, "eighth", true],
    ]);
    // Lengths off the triplets are as they were.
    expect(plain(0, 18)).toEqual([[18, "quarter", false]]);
    expect(plain(12, 9)).toEqual([[9, "eighth", false]]);
    const xml = toMusicXML(
      scoreOf({
        parts: [
          {
            name: "Melody",
            clef: "treble",
            notes: [
              { start: 0, length: 20, midi: 72 },
              { start: 20, length: 4, midi: 74 },
            ],
          },
        ],
      }),
    );
    expect(xml.match(/<tuplet type="(start|stop)"/g)).toEqual([
      '<tuplet type="start"',
      '<tuplet type="stop"',
    ]);
  });
});

describe("songScore when an instrument plays before and after the tune", () => {
  const beat = 0.6;
  // A tune of eight bars whose first bar line is at 10 s, and a guitar that starts alone, four bars before it,
  // and plays on two bars after it. The tune sets the beat: nothing was heard in the audio.
  const tune = Array.from({ length: 8 }, () => [1, 0.5, 0.5, 1, 1]).flat();
  let at = 0;
  const melody = tune.map((length, i) => {
    const note = {
      midi: [72, 74, 76, 77, 79][i % 5]!,
      time: 10 + at * beat,
      duration: length * beat * 0.9,
      velocity: i % 5 ? 0.6 : 0.9,
    };
    at += length;
    return note;
  });
  const guitar = Array.from({ length: 28 }, (_, i) =>
    [52, 55, 60].map((midi) => ({
      midi,
      time: 10 + (i * 2 - 16) * beat,
      duration: beat * 1.8,
      velocity: 0.6,
    })),
  ).flat();
  const band = (otherNotes: typeof guitar) =>
    songScore([], null, null, {
      layout: "band",
      melodyNotes: melody,
      bass: false,
      otherNotes,
      meter: { beats: 4, beatType: 4 },
      tempo: 100,
    });

  it("writes the intro and the outro, in bars of their own", () => {
    const score = band(guitar);
    const [line, other] = score.parts;
    // Every strum is there, half a bar apart, from the first bar to the last.
    expect(other!.notes).toHaveLength(guitar.length);
    expect([...new Set(other!.notes.map((n) => n.start))]).toEqual(
      Array.from({ length: 28 }, (_, i) => i * 24),
    );
    expect(score.pickup).toBe(0);
    expect(score.bars).toBe(14);
    expect(line!.notes[0]!.start).toBe(4 * 48);
    expect(line!.notes).toHaveLength(melody.length);
    expect(score.timeOf!(0)).toBeCloseTo(10 - 16 * beat, 1);
    expect(score.tempo).toBe(100);
  });

  it("follows an intro played a little slower than the tune", () => {
    // Two percent slower: at the tune's own tempo the first strum would be a third of a beat out.
    const slow = guitar.map((n) =>
      n.time < 10 ? { ...n, time: 10 - (10 - n.time) * 1.02 } : n,
    );
    const starts = band(slow).parts[1]!.notes.map((n) => n.start);
    expect([...new Set(starts)]).toEqual(
      Array.from({ length: 28 }, (_, i) => i * 24),
    );
  });

  it("writes a guitar that comes in a beat before the tune as a pickup", () => {
    const score = band(
      guitar
        .filter((n) => n.time > 9.9)
        .concat([{ midi: 52, time: 10 - beat, duration: 0.5, velocity: 0.6 }]),
    );
    expect(score.pickup).toBe(12);
    expect(score.parts[1]!.notes[0]).toMatchObject({ start: -12, midi: 52 });
    expect(score.parts[0]!.notes[0]!.start).toBe(0);
  });

  it("changes nothing for the lines that set the beat", () => {
    const alone = band([]);
    const score = band(guitar);
    expect(
      score.parts[0]!.notes.map((n) => [n.start - 4 * 48, n.length]),
    ).toEqual(alone.parts[0]!.notes.map((n) => [n.start, n.length]));
    expect(score.tempo).toBe(alone.tempo);
  });
});

describe("songScore with the instruments named", () => {
  // 20 December 2026: each instrument the musician names on a part of its own, written as that instrument's
  // part is (Bryan: MuScriptor's own sheet music gave the guitar a staff; ours mixed it into "Instruments").
  const analysis = analysisOf(["C", "G", "Am", "F"]);
  const map = songMap(analysis);
  const beat = 0.5;
  const at = (b: number) => 0.5 + b * beat;
  const drums = Array.from({ length: 16 }, (_, b) => [
    { drum: (b % 2 ? "snare" : "kick") as DrumName, time: at(b) },
    { drum: "hat" as DrumName, time: at(b) + 0.005 },
    { drum: "hat" as DrumName, time: at(b + 0.5) },
  ]).flat();
  const note = (midi: number, b: number, length: number) => ({
    midi,
    time: at(b),
    duration: length * beat * 0.95,
    velocity: 0.8,
  });
  // The meter as the musician would set it: the kick on every other beat reads as 2/4 otherwise.
  const meter = { beats: 4, beatType: 4 } as const;
  const instruments = [
    // Whole-bar chords, low C under E and G above middle C.
    {
      id: "electric_piano",
      notes: [0, 4, 8, 12].flatMap((b) =>
        [48, 64, 67].map((m) => note(m, b, 4)),
      ),
    },
    {
      id: "electric_bass",
      notes: Array.from({ length: 16 }, (_, b) => note(40, b, 1)),
    },
    // Eighths, two notes at a time.
    {
      id: "clean_electric_guitar",
      notes: Array.from({ length: 32 }, (_, e) =>
        [52, 55].map((m) => note(m, e / 2, 0.5)),
      ).flat(),
    },
  ];
  const score = songScore([], analysis, map, { instruments, drums, meter });
  const xml = toMusicXML(score);
  const part = (n: number) =>
    xml.split(`<part id="P${n}">`)[1]!.split("</part>")[0]!;

  it("writes a part for each, tune, guitars, keys, bass and drums, with no melody nobody played", () => {
    expect(score.parts.map((p) => p.name)).toEqual([
      "Electric Guitar",
      "Electric Piano",
      "Bass Guitar",
      "Drums",
    ]);
    expect(score.parts.map((p) => p.instrument)).toEqual([
      "clean_electric_guitar",
      "electric_piano",
      "electric_bass",
      undefined,
    ]);
    expect(score.tempo).toBe(120);
  });

  it("names each instrument in the MusicXML, so a notation program opens it as that instrument", () => {
    expect(xml).toContain(
      '<score-instrument id="P3-I1"><instrument-name>Bass Guitar</instrument-name><instrument-sound>pluck.bass.electric</instrument-sound></score-instrument><midi-instrument id="P3-I1"><midi-channel>3</midi-channel><midi-program>34</midi-program></midi-instrument>',
    );
    expect(xml).toContain(
      "<instrument-sound>keyboard.piano.electric</instrument-sound>",
    );
    expect(xml).toContain(
      "<instrument-sound>drum.group.set</instrument-sound>",
    );
    expect(toMidiTracks(score).map((t) => t.instrument)).toEqual([
      27,
      4,
      33,
      "piano",
    ]);
  });

  it("writes a guitar and a bass guitar an octave above how they sound, and says so", () => {
    // E2 (40) sounds; E3 is written, in the bass clef.
    expect(part(3)).toContain("<octave-change>-1</octave-change>");
    expect(part(3)).toContain("<step>E</step><octave>3</octave>");
    expect(part(3)).not.toContain("<octave>2</octave>");
    expect(score.parts[2]!.notes[0]!.midi).toBe(40);
    // E3 and G3 sound; E4 and G4 are written, in the treble clef.
    expect(score.parts[0]!.clef).toBe("treble");
    expect(part(1)).toContain("<octave-change>-1</octave-change>");
    expect(part(1)).toContain("<step>E</step><octave>4</octave>");
    // The electric piano isn't.
    expect(part(2)).not.toContain("<transpose>");
  });

  it("writes a keyboard on two staves, middle C and above in the right hand", () => {
    const keys = score.parts[1]!;
    expect(keys.staves).toBe(2);
    expect(keys.notes.filter((n) => n.staff === 2).map((n) => n.midi)).toEqual([
      48, 48, 48, 48,
    ]);
    expect(part(2)).toContain("<staves>2</staves>");
    expect(part(2)).toContain(
      '<clef number="2"><sign>F</sign><line>4</line></clef>',
    );
    const bar = part(2).split("<measure")[2]!;
    expect(bar).toMatch(
      /<step>E<\/step><octave>4<\/octave>.*<voice>1<\/voice>.*<staff>1<\/staff>/,
    );
    expect(bar).toMatch(
      /<backup><duration>48<\/duration><\/backup>.*<step>C<\/step><octave>3<\/octave>.*<voice>5<\/voice>.*<staff>2<\/staff>/,
    );
  });

  it("joins eighths with beams, four to each half of a 4/4 bar", () => {
    const bar = part(1).split("<measure")[2]!;
    const beams = [...bar.matchAll(/<beam number="1">(\w+)<\/beam>/g)].map(
      (m) => m[1],
    );
    expect(beams).toEqual([
      "begin",
      "continue",
      "continue",
      "end",
      "begin",
      "continue",
      "continue",
      "end",
    ]);
    // On the first note of each chord only.
    expect(bar.match(/<beam /g)).toHaveLength(8);
    // The drums' hi-hat too, above the kick.
    expect(part(4).split("<measure")[2]!).toContain(
      '<beam number="1">begin</beam>',
    );
  });

  it("gives every instrument named its staff, named for all that share it, with rests when nothing was heard", () => {
    const line = (midi: number) =>
      Array.from({ length: 16 }, (_, b) => note(midi, b, 1));
    const seven = songScore([], analysis, map, {
      meter,
      instruments: [
        { id: "voice", notes: line(67) },
        { id: "string_ensemble", with: ["trumpet"], notes: line(60) },
        { id: "clean_electric_guitar", notes: line(52).slice(0, 2) },
        { id: "organ", notes: [] },
        { id: "electric_bass", notes: line(40) },
        { id: "drums", notes: [] },
      ],
    });
    expect(seven.parts.map((p) => p.name)).toEqual([
      "Voice",
      "Strings and Trumpet",
      "Electric Guitar",
      "Organ",
      "Bass Guitar",
      "Drums",
    ]);
    const xml = toMusicXML(seven);
    expect(xml).toContain(
      "<part-name>Strings and Trumpet</part-name><part-abbreviation>Str., Tpt.</part-abbreviation>",
    );
    const organ = xml.split('<part id="P4">')[1]!.split("</part>")[0]!;
    expect(organ).toContain("<staves>2</staves>");
    expect(organ).not.toContain("<pitch>");
    expect(organ.match(/<rest measure="yes"\/>/g)).toHaveLength(2 * seven.bars);
    const kit = xml.split('<part id="P6">')[1]!;
    expect(kit).toContain("<sign>percussion</sign>");
    expect(kit).not.toContain("<unpitched>");
    // The tune is still the voice's, and a kit left out stays out.
    expect(seven.lead).toBeUndefined();
    const none = songScore([], analysis, map, {
      meter,
      drumPart: false,
      instruments: [
        { id: "voice", notes: line(67) },
        { id: "drums", notes: [] },
      ],
    });
    expect(none.parts.map((p) => p.name)).toEqual(["Voice"]);
  });

  it("gives a dotted eighth and a sixteenth a hook, and sixteenths a second beam", () => {
    const dotted = songScore([], analysis, map, {
      drums,
      meter,
      instruments: [
        {
          id: "electric_bass",
          notes: Array.from({ length: 16 }, (_, b) => [
            note(40, b, 0.75),
            note(43, b + 0.75, 0.25),
          ]).flat(),
        },
      ],
    });
    const bass = toMusicXML(dotted)
      .split('<part id="P1">')[1]!
      .split("<measure")[2]!;
    expect(bass).toContain('<beam number="1">begin</beam>');
    expect(bass).toContain('<beam number="2">backward hook</beam>');
    const sixteenths = songScore([], analysis, map, {
      drums,
      meter,
      instruments: [
        {
          id: "electric_bass",
          notes: Array.from({ length: 64 }, (_, s) =>
            note(40 + (s % 4), s / 4, 0.25),
          ),
        },
      ],
    });
    const run = toMusicXML(sixteenths)
      .split('<part id="P1">')[1]!
      .split("<measure")[2]!;
    expect(
      [...run.matchAll(/<beam number="2">(\w+)<\/beam>/g)]
        .slice(0, 4)
        .map((m) => m[1]),
    ).toEqual(["begin", "continue", "continue", "end"]);
  });

  it("writes swung sixteenths straight and marks them, and straight ones without the mark", () => {
    // Bryan's neo soul backing track (20 December 2026): the second sixteenth of each eighth a little late.
    const line = (late: number) =>
      Array.from({ length: 16 }, (_, b) =>
        [0, 0.25 + late, 0.5, 0.75 + late].map((x, k) =>
          note(40 + k, b + x, 0.2),
        ),
      ).flat();
    const swung = songScore([], analysis, map, {
      drums,
      meter,
      instruments: [{ id: "electric_bass", notes: line(0.06) }],
    });
    expect(swung.swing16).toBe(true);
    expect(swung.swing).toBeUndefined();
    // Still sixteenths on the page: the late ones on the sixteenth, not in triplets.
    expect(swung.parts[0]!.notes.slice(0, 4).map((n) => n.start % 12)).toEqual([
      0, 3, 6, 9,
    ]);
    expect(toMusicXML(swung)).toContain("<words>Swung 16ths</words>");
    expect(swingOf(toMusicXML(swung))).toBe("16th"); // and played so by <lab-sheet>
    expect(toMusicXML(swung)).not.toContain("<time-modification>");
    const straight = songScore([], analysis, map, {
      drums,
      meter,
      instruments: [{ id: "electric_bass", notes: line(0) }],
    });
    expect(straight.swing16).toBeUndefined();
    expect(toMusicXML(straight)).not.toContain("Swung");
  });

  it("writes a guitar's line over the notes ringing under it, as two voices; a chord struck with the line in one", () => {
    // Strummed together and let go together: one voice of chords.
    expect(score.parts[0]!.notes.some((n) => n.voice === 2)).toBe(false);
    expect(part(1)).not.toContain("<backup>");
    // A low E held the whole bar under a line of quarter notes (20 December: Bryan's neo soul guitar
    // read as a run of chords when each held note was tied into every note above it).
    const held = songScore([], analysis, map, {
      drums,
      meter,
      instruments: [
        {
          id: "clean_electric_guitar",
          notes: [0, 4, 8, 12].flatMap((b) => [
            note(52, b, 4),
            ...[55, 57, 59, 60].map((m, k) => note(m, b + k, 1)),
          ]),
        },
      ],
    });
    const guitar = held.parts[0]!;
    expect(
      guitar.notes.filter((n) => n.voice === 2).map((n) => n.midi),
    ).toEqual([52, 52, 52, 52]);
    const bar = toMusicXML(held)
      .split('<part id="P1">')[1]!
      .split("<measure")[2]!;
    const [tune, under] = bar.split("<backup><duration>48</duration></backup>");
    expect(tune).toMatch(
      /<step>G<\/step><octave>4<\/octave>.*<voice>1<\/voice>.*<stem>up<\/stem>/,
    );
    expect(tune).not.toContain("<chord/>");
    expect(under).toMatch(
      /<step>E<\/step><octave>4<\/octave>.*<voice>2<\/voice><type>whole<\/type><stem>down<\/stem>/,
    );
    // A voice under a tune prints no rests: a bar it is silent in has nothing of it.
    const quiet = songScore([], analysis, map, {
      drums,
      meter,
      instruments: [
        {
          id: "clean_electric_guitar",
          notes: [
            note(52, 0, 4),
            ...[55, 57, 59, 60].map((m, k) => note(m, k, 1)),
            ...[55, 57, 59, 60].map((m, k) => note(m, 4 + k, 1)),
          ],
        },
      ],
    });
    const first = toMusicXML(quiet)
      .split('<part id="P1">')[1]!
      .split("<measure")[1]!;
    expect(first).toContain("<voice>2</voice>");
    const second = toMusicXML(quiet)
      .split('<part id="P1">')[1]!
      .split("<measure")[2]!;
    expect(second).not.toContain("<backup>");
    expect(second).not.toContain("<voice>2</voice>");
  });

  it("takes a lead sheet's tune from the guitar when no one plays one, and from the tune when someone does", () => {
    expect(score.lead?.length).toBeGreaterThan(0);
    expect(new Set(score.lead!.map((n) => n.midi))).toEqual(new Set([55]));
    const withVoice = songScore([], analysis, map, {
      drums,
      meter,
      instruments: [
        ...instruments,
        {
          id: "voice",
          notes: Array.from({ length: 16 }, (_, b) => note(72 + (b % 3), b, 1)),
        },
      ],
    });
    expect(withVoice.parts[0]!.name).toBe("Voice");
    expect(withVoice.lead).toBeUndefined();
  });

  it("writes keys alone, with no drums or bass to give the beat", () => {
    const alone = songScore([], analysis, map, {
      instruments: [instruments[0]!],
    });
    expect(alone.parts.map((p) => p.name)).toEqual(["Electric Piano"]);
    expect(alone.parts[0]!.notes.length).toBeGreaterThan(0);
  });
});

describe("a swung song's pickup", () => {
  const beat = 0.5;
  // Eighths swung two to one, in 4/4 at 120, after a pickup of `lead` written ticks.
  const swung = (lead: number[]) => {
    const second = (tick: number) => {
      const b = Math.floor(tick / 12);
      return (
        2 + (b + (tick - b * 12 === 6 ? 2 / 3 : (tick - b * 12) / 12)) * beat
      );
    };
    const ticks = [
      ...lead,
      ...Array.from({ length: 8 }, (_, bar) =>
        [0, 6, 12, 18, 24, 30, 36].map((t) => bar * 48 + t),
      ).flat(),
    ];
    return ticks.map((t, i) => ({
      midi: 60 + (i % 7),
      time: second(t),
      duration: ((second(ticks[i + 1] ?? t + 12) - second(t)) * 9) / 10,
      velocity: ((t % 48) + 48) % 48 === 0 ? 0.9 : 0.6,
    }));
  };
  const grid = {
    beats: Array.from({ length: 40 }, (_, i) => i * beat),
    downbeats: Array.from({ length: 9 }, (_, i) => 2 + i * 4 * beat),
  };

  it("is written, from the and of four and from the and of three", () => {
    for (const lead of [[-6], [-18, -12, -6]]) {
      const notes = swung(lead);
      const score = songScore(notes, null, null, { layout: "line", grid });
      expect(score.swing).toBe(true);
      expect(score.pickup).toBe(-lead[0]!);
      expect(score.parts[0]!.notes).toHaveLength(notes.length);
      expect(score.parts[0]!.notes[0]).toMatchObject({
        start: lead[0]!,
        midi: 60,
      });
    }
  });
});

describe("songScore with the musician's corrections", () => {
  const beat = 0.6;
  const lengths = [1, 1, 0.5, 0.5, 1, 1, 1, 2, 1, 1, 0.5, 0.5, 1, 1, 1, 2];
  let at = 0;
  const notes = lengths.map((l, i) => {
    const n = {
      midi: 60 + (i % 5),
      time: at * beat,
      duration: l * beat * 0.9,
      velocity: 0.6,
    };
    at += l;
    return n;
  });

  it("needs no chords, and writes at the tempo and meter chosen", () => {
    const heard = songScore(notes);
    expect(heard.parts[0]!.notes.length).toBe(notes.length);
    const doubled = songScore(notes, null, null, { tempo: heard.tempo * 2 });
    expect(doubled.tempo).toBe(heard.tempo * 2);
    expect(
      songScore(notes, null, null, { meter: { beats: 3, beatType: 4 } }).meter
        .beats,
    ).toBe(3);
  });

  it("moves the bar line by whole beats, and four beats in 4/4 is none", () => {
    const meter = { beats: 4, beatType: 4 } as const;
    const first = (shift: number) => {
      const s = songScore(notes, null, null, { meter, shift });
      return ((s.parts[0]!.notes[0]!.start % 48) + 48) % 48;
    };
    expect(first(1)).toBe((first(0) + 36) % 48);
    expect(first(4)).toBe(first(0));
    expect(first(-1)).toBe(first(3));
  });

  it("uses the line decoded for one instrument alone", () => {
    const solo = notes.slice(0, 12);
    const s = songScore(notes, null, null, {
      layout: "line",
      lines: { solo, melody: [], bass: [] },
    });
    expect(s.parts).toHaveLength(1);
    expect(s.parts[0]!.notes).toHaveLength(12);
  });

  it("writes the chords alone when no notes were heard", () => {
    const bar = (i: number, text: string) => ({
      time: i * 2,
      beat: i * 4,
      chords: [{ text, alternative: null }],
    });
    const map = {
      key: null,
      tempo: 120,
      beatsPerBar: 4,
      sections: [],
      bars: [bar(0, "C"), bar(1, "C"), bar(2, "G7")],
    } as unknown as Parameters<typeof songScore>[2];
    const s = songScore([], null, map);
    expect(s.bars).toBe(3);
    expect(s.chords).toEqual([
      { start: 0, text: "C" },
      { start: 96, text: "G7" },
    ]);
    expect(s.timeOf!(96)).toBe(4);
  });

  it("does not count the last chord ringing on as a bar", () => {
    // Eight bars, then the last chord dying away for a ninth.
    const bars = ["C", "G", "Am", "F", "C", "G", "Am", "F", "F"];
    const ringing = analysisOf(bars, (b) => (b === 8 ? 0.12 : 0.8));
    const map = songMap(ringing);
    expect(map.bars.length).toBe(9);
    // The chords alone.
    expect(songScore([], ringing, map).bars).toBe(8);
    // And with notes: the last one starts in bar 8 and rings far into bar 9.
    const tune = bars.slice(0, 8).flatMap((_, b) =>
      [72, 74, 76, 77].map((midi, i) => ({
        midi,
        time: 0.5 + (b * 4 + i) * 0.5,
        duration: b === 7 && i === 3 ? 2.2 : 0.45,
        velocity: 0.8,
      })),
    );
    const written = songScore(tune, ringing, map, { layout: "line" });
    expect(written.bars).toBe(8);
    expect(written.parts[0]!.notes.at(-1)).toMatchObject({
      start: 372,
      length: 12,
      midi: 77,
    });
    // A loud last bar with the same chord is a bar of the song.
    const played = analysisOf(bars);
    expect(songScore([], played, songMap(played)).bars).toBe(9);
  });

  it("keeps an intro's chords and section when the tune comes in bars later", () => {
    const analysis = analysisOf(song);
    const map = songMap(analysis);
    const tune = (offset: number) =>
      Array.from({ length: (song.length - 4) * 4 }, (_, i) => ({
        midi: [60, 64, 67, 65][i % 4]! + (Math.floor(i / 4) % 3),
        time: 8.5 + i * 0.5 + offset,
        duration: 0.45,
        velocity: i % 4 ? 0.5 : 0.9,
      }));
    const s = songScore(tune(0), analysis, map, {
      layout: "band",
      bass: false,
      melodyNotes: tune(0),
      meter: { beats: 4, beatType: 4 },
      tempo: 120,
    });
    expect(s.bars).toBe(song.length);
    expect(s.chords[0]).toEqual({ start: 0, text: "F" });
    expect(s.chords[1]).toEqual({ start: 96, text: "G" });
    expect(s.parts[0]!.notes[0]!.start).toBe(4 * 48);
    expect(s.sections[0]).toEqual({ bar: 0, label: map.sections[0]!.label });
    expect(s.sections[1]).toEqual({ bar: 4, label: map.sections[1]!.label });
    expect(s.timeOf!(4 * 48)).toBeCloseTo(8.5, 1);
  });

  it("writes one instrument playing chords as held chords with the runs between, not as stray notes", () => {
    // A guitar as a note model hears it: Gm6 (G2 E3 Bb3 D4) for two bars, its bass struck alone first and
    // the chord in short broken pieces; a run of single notes; then Cm (C3 Eb3 G3) for two bars. 120 BPM.
    const pieces = (midi: number, from: number, to: number, velocity = 0.6) =>
      Array.from({ length: Math.round((to - from) / 0.25) }, (_, i) => ({
        midi,
        time: from + i * 0.25,
        duration: 0.2,
        velocity,
      }));
    const notes = [
      { midi: 43, time: 1, duration: 3.9, velocity: 0.8 },
      ...[52, 58, 62].flatMap((midi) => pieces(midi, 1.5, 5)),
      // An overtone and a scrape: brief and soft.
      { midi: 91, time: 2, duration: 0.08, velocity: 0.2 },
      { midi: 44, time: 3, duration: 0.07, velocity: 0.25 },
      // The run, a note every half beat, then the next chord.
      ...[63, 62, 60, 58].map((midi, i) => ({
        midi,
        time: 5 + i * 0.25,
        duration: 0.24,
        velocity: 0.7,
      })),
      ...[48, 51, 55].flatMap((midi) => pieces(midi, 6, 10)),
    ].sort((a, b) => a.time - b.time);
    const options = { meter: { beats: 4, beatType: 4 as const }, tempo: 120 };
    const whole = songScore(notes, null, null, {
      ...options,
      layout: "chords",
    });
    expect(whole.parts.map((p) => p.name)).toEqual([
      "Upper staff",
      "Lower staff",
    ]);
    const [upper, lower] = whole.parts as [
      (typeof whole.parts)[0],
      (typeof whole.parts)[0],
    ];
    const at = (part: typeof upper, start: number) =>
      part.notes.filter((n) => n.start === start).map((n) => n.midi);
    // Gm6 once, held for its two bars: three notes below middle C and the D above it.
    const first = lower.notes[0]!.start;
    expect(at(lower, first)).toEqual([43, 52, 58]);
    expect(
      lower.notes.filter((n) => n.start === first).every((n) => n.length >= 72),
    ).toBe(true);
    expect(upper.notes.some((n) => n.midi === 62 && n.length >= 48)).toBe(true);
    // The run keeps its own notes, in order.
    const run = [...upper.notes, ...lower.notes]
      .filter((n) => n.length <= 12)
      .sort((a, b) => a.start - b.start)
      .map((n) => n.midi);
    expect(run).toEqual([63, 62, 60, 58]);
    // Then Cm, held; and the overtone and the scrape are nowhere.
    expect(lower.notes.some((n) => n.midi === 48 && n.length >= 48)).toBe(true);
    const written = new Set(
      [...upper.notes, ...lower.notes].map((n) => n.midi),
    );
    expect(written.has(91)).toBe(false);
    expect(written.has(44)).toBe(false);
    // Far fewer signs on the page than pieces heard.
    expect(upper.notes.length + lower.notes.length).toBeLessThan(
      notes.length / 3,
    );
    // As a band it is a top line and a bottom line, and a pianist's own names stay for the piano layout.
    const band = songScore(notes, null, null, { ...options, layout: "band" });
    expect(band.parts.map((p) => p.name)).toEqual(["Melody", "Bass"]);
    expect(
      songScore(notes, null, null, { ...options, layout: "piano" }).parts.map(
        (p) => p.name,
      ),
    ).toEqual(["Right hand", "Left hand"]);
  });
});

/**
 * Phase 0 of docs/plans/songs-and-scores/song-studio-transcription.md: two controlled information-loss cases at the score
 * boundary. No microphone, separator or pitch model is involved. What the page and toMidiTracks do by
 * default is unchanged and stays recorded here (the "default" assertions); what the plan fixes is in the
 * blocks after this one (strums, played times, performance MIDI). Assertions marked BASELINE are the
 * default behaviour that a later phase still has to change.
 */
describe("transcription plan baseline", () => {
  /** Four notes struck together (MIDI 43, 52, 58, 62, a Gm6 voicing) for 180 ms at each of the given times. */
  const strums = (times: number[]) =>
    times.flatMap((time) =>
      [43, 52, 58, 62].map((midi) => ({
        midi,
        time,
        duration: 0.18,
        velocity: 0.7,
      })),
    );
  /** How many distinct moments something is struck in the written parts. */
  const attacks = (score: ReturnType<typeof songScore>) =>
    new Set(score.parts.flatMap((p) => p.notes.map((n) => n.start))).size;
  const names = (score: ReturnType<typeof songScore>) =>
    score.parts.map((p) => p.name);

  /** A tiny independent Standard MIDI File reader: header, time signature, tempo and note-on ticks per track. */
  function readMidi(bytes: Uint8Array) {
    const u32 = (at: number) =>
      ((bytes[at]! << 24) |
        (bytes[at + 1]! << 16) |
        (bytes[at + 2]! << 8) |
        bytes[at + 3]!) >>>
      0;
    const u16 = (at: number) => (bytes[at]! << 8) | bytes[at + 1]!;
    expect(String.fromCharCode(...bytes.slice(0, 4))).toBe("MThd");
    const ppq = u16(12);
    const tracks: {
      ons: { tick: number; pitch: number }[];
      timeSignatures: string[];
      tempos: number[];
    }[] = [];
    let at = 8 + u32(4);
    while (at < bytes.length) {
      expect(String.fromCharCode(...bytes.slice(at, at + 4))).toBe("MTrk");
      const end = at + 8 + u32(at + 4);
      at += 8;
      const track = {
        ons: [] as { tick: number; pitch: number }[],
        timeSignatures: [] as string[],
        tempos: [] as number[],
      };
      let tick = 0;
      let status = 0;
      const varint = () => {
        let v = 0;
        for (;;) {
          const b = bytes[at++]!;
          v = (v << 7) | (b & 0x7f);
          if (!(b & 0x80)) return v;
        }
      };
      while (at < end) {
        tick += varint();
        if (bytes[at]! === 0xff) {
          const type = bytes[at + 1]!;
          at += 2;
          const len = varint();
          if (type === 0x58)
            track.timeSignatures.push(`${bytes[at]}/${2 ** bytes[at + 1]!}`);
          if (type === 0x51)
            track.tempos.push(
              (bytes[at]! << 16) | (bytes[at + 1]! << 8) | bytes[at + 2]!,
            );
          at += len;
          continue;
        }
        if (bytes[at]! & 0x80) status = bytes[at++]!;
        const kind = status & 0xf0;
        if (kind === 0x90 && bytes[at + 1]! > 0)
          track.ons.push({ tick, pitch: bytes[at]! });
        at += kind === 0xc0 || kind === 0xd0 ? 1 : 2;
      }
      tracks.push(track);
      at = end;
    }
    return { ppq, tracks };
  }

  describe("strummed chords collapse", () => {
    const even = strums([0, 0.5, 1, 1.5]);
    const syncopated = strums([0, 0.75, 1.25, 1.5]);

    it("by default one instrument playing chords keeps one attack of four (strums: true gives four, below)", () => {
      expect(attacks(songScore(even, null, null, { layout: "chords" }))).toBe(
        1,
      ); // default: one held chord
      expect(
        attacks(songScore(syncopated, null, null, { layout: "chords" })),
      ).toBe(1); // default: one held chord
      const parts = songScore(even, null, null, { layout: "chords" }).parts;
      expect(parts.map((p) => p.notes.length)).toEqual([1, 3]); // the Gm6 held once: D above middle C, three notes below
    });

    it("the piano layout keeps all four attacks, and so does the syncopated pattern", () => {
      const piano = songScore(even, null, null, { layout: "piano" });
      expect(attacks(piano)).toBe(4);
      expect(piano.tempo).toBe(120);
      expect(piano.meter).toEqual({ beats: 4, beatType: 4 });
      const syncopatedPiano = songScore(syncopated, null, null, {
        layout: "piano",
      });
      expect(attacks(syncopatedPiano)).toBe(4);
      // The pulse found is 80 BPM (a beat of 0.75 s), not 120: the pattern lands on ticks 0, 12, 18 and 24.
      expect(syncopatedPiano.tempo).toBe(80);
      expect([
        ...new Set(syncopatedPiano.parts[0]!.notes.map((n) => n.start)),
      ]).toEqual([0, 12, 18, 24]);
    });

    it("Auto writes one chord instrument (Upper and Lower staff), with each strum written", () => {
      const auto = songScore(even, null, null, { layout: "auto" });
      expect(names(auto)).toEqual(["Upper staff", "Lower staff"]);
      expect(auto.layout).toBe("chords");
      expect(attacks(auto)).toBe(4); // four strums of one chord: four attacks
      expect(
        names(songScore(syncopated, null, null, { layout: "auto" })),
      ).toEqual(["Upper staff", "Lower staff"]);
    });

    it("Auto still writes a band (Melody and Bass) when there is a real bass under D2", () => {
      // Strummed chords with a bass line around G1 to C2 on every beat: 4 of 20 notes under MIDI 38.
      const bass = [0, 0.5, 1, 1.5].map((time, i) => ({
        midi: [31, 33, 35, 36][i]!,
        time,
        duration: 0.4,
        velocity: 0.7,
      }));
      const band = songScore([...even, ...bass], null, null, {
        layout: "auto",
      });
      expect(names(band)).toEqual(["Melody", "Bass"]);
      expect(band.layout).toBe("band");
    });
  });

  describe("swing is lost in MIDI", () => {
    // 16 beats at 120 BPM: a note on every beat and another 333 ms after it (a triplet-swung eighth).
    const swung = Array.from({ length: 16 }, (_, i) =>
      [0, 0.333].map((offset) => ({
        midi: 60 + (i % 5),
        time: i * 0.5 + offset,
        duration: 0.12,
        velocity: 0.7,
      })),
    ).flat();
    const score = songScore(swung, null, null, { layout: "line" });

    it("the score detects swing and writes straight eighths", () => {
      expect(score.swing).toBe(true);
      expect(score.tempo).toBe(120);
      expect(score.parts[0]!.notes.slice(0, 4).map((n) => n.start)).toEqual([
        0, 6, 12, 18,
      ]); // twelve ticks a beat
      // Odd but recorded: the meter found for this unbarred line is 2/4, not 4/4.
      expect(score.meter).toEqual({ beats: 2, beatType: 4 });
    });

    it("toMusicXML writes the Swing words and the standard swing direction, only for a swung score", () => {
      const xml = toMusicXML(score);
      expect(xml).toContain("<words>Swing</words>");
      expect(xml).toContain(
        "<sound><swing><first>2</first><second>1</second><swing-type>eighth</swing-type></swing></sound>",
      );
      expect(swingOf(xml)).toBe("eighth");
      const straight = toMusicXML({ ...score, swing: false });
      expect(straight).not.toContain("<swing>");
      expect(straight).not.toContain("Swing");
    });

    it("toMidiTracks (unchanged) places the second attack 250 ms after the beat; toMidiSong's performance mode keeps 333 ms, below", () => {
      const notes = toMidiTracks(score)[0]!.notes as { beat: number }[];
      const beatSeconds = 60 / score.tempo;
      expect(notes[0]!.beat).toBe(0);
      expect(notes[1]!.beat * beatSeconds).toBeCloseTo(0.25, 6); // default, unchanged: the performance export gives 0.333
    });

    it("the real MIDI writer keeps that tick position and declares 4/4 whatever the score's meter", () => {
      const midi = readMidi(
        toMidi({ tracks: toMidiTracks(score) as never, bpm: score.tempo }),
      );
      expect(midi.ppq).toBe(MIDI_PPQ);
      const ons = midi.tracks[1]!.ons;
      expect(ons.slice(0, 4).map((o) => o.tick)).toEqual([0, 240, 480, 720]);
      expect((ons[1]!.tick / MIDI_PPQ) * 0.5).toBeCloseTo(0.25, 6); // default, unchanged: 240 ticks; the performance export gives 320 (333 ms)
      expect(midi.tracks[0]!.tempos).toEqual([500_000]);
      expect(midi.tracks[0]!.timeSignatures).toEqual(["4/4"]); // BASELINE: the score says 2/4; toMidiTracks does not carry the meter (toMidiSong does)
    });

    it("a 3/4 score is written as 4/4 when its meter is not passed", () => {
      const waltz = songScore(swung, null, null, {
        layout: "line",
        meter: { beats: 3, beatType: 4 },
      });
      expect(waltz.meter).toEqual({ beats: 3, beatType: 4 });
      const tracks = toMidiTracks(waltz) as never;
      expect(
        readMidi(toMidi({ tracks, bpm: waltz.tempo })).tracks[0]!
          .timeSignatures,
      ).toEqual(["4/4"]); // BASELINE: toMidiTracks does not carry the meter (toMidiSong does)
      expect(
        readMidi(toMidi({ tracks, bpm: waltz.tempo, meter: "3/4" })).tracks[0]!
          .timeSignatures,
      ).toEqual(["3/4"]);
    });
  });
});

type Heard = { midi: number; time: number; duration: number; velocity: number };

describe("strummed chords (strums: true)", () => {
  const GM6 = [43, 52, 58, 62];
  const C = [48, 55, 60, 64];
  const AM = [57, 60, 64, 69];
  /** The chord struck at each time; `spread` seconds between its strings, as a slow strum. */
  const strum = (
    times: number[],
    chord = GM6,
    duration = 0.18,
    spread = 0,
    velocity = 0.7,
  ): Heard[] =>
    times.flatMap((time) =>
      chord.map((midi, i) => ({
        midi,
        time: time + i * spread,
        duration,
        velocity,
      })),
    );
  /** `count` moments, `step` seconds apart. */
  const every = (count: number, step: number, from = 0) =>
    Array.from({ length: count }, (_, i) => from + i * step);
  const options = {
    layout: "chords" as const,
    strums: true,
    meter: { beats: 4, beatType: 4 as const },
    tempo: 120,
  };
  const parts = (score: SongScore) => score.parts as [ScorePart, ScorePart];
  const ticks = (part: ScorePart) => [
    ...new Set(part.notes.map((n) => n.start)),
  ];
  const at = (part: ScorePart, start: number) =>
    part.notes.filter((n) => n.start === start).map((n) => n.midi);

  it("writes four on-beat strums as four attacks on both staves, with every pitch of the chord at each", () => {
    // Four bars, so the beat and the bars are clear from the notes alone.
    const score = songScore(strum(every(16, 0.5)), null, null, options);
    expect(score.tempo).toBe(120);
    const [upper, lower] = parts(score);
    expect(ticks(upper).slice(0, 4)).toEqual([0, 12, 24, 36]);
    expect(ticks(lower).slice(0, 4)).toEqual([0, 12, 24, 36]);
    expect(ticks(upper)).toHaveLength(16);
    for (const tick of ticks(lower)) {
      expect(at(upper, tick)).toEqual([62]);
      expect(at(lower, tick)).toEqual([43, 52, 58]);
    }
    // One strum written is as long as it sounded (180 ms: a sixteenth, rounded up to the grid's 6 ticks).
    expect(lower.notes.every((n) => n.length === 6)).toBe(true);
  });

  it("writes eight strums over two bars as eight attacks a bar", () => {
    // 120 ms strums every eighth: a gap of 130 ms, which joinNotes (below 70 ms) leaves apart. (180 ms
    // strums at this spacing leave a gap of exactly 70 ms and are joined into one held note: see the
    // report; it is the note joiner, not this reduction.)
    const score = songScore(
      strum(every(16, 0.25), GM6, 0.12),
      null,
      null,
      options,
    );
    const [upper, lower] = parts(score);
    expect(score.bars).toBe(2);
    expect(ticks(lower)).toEqual(every(16, 6));
    expect(ticks(upper)).toEqual(every(16, 6));
    expect(at(lower, 42)).toEqual([43, 52, 58]);
    expect(at(upper, 90)).toEqual([62]);
  });

  it("keeps a rest between strums: the strum is as long as it sounded, not held to the next", () => {
    // Every bar has strums on beats 1, 2 and 4 and a rest on beat 3.
    const times = every(8, 2).flatMap((bar) => [bar, bar + 0.5, bar + 1.5]);
    const score = songScore(strum(times), null, null, options);
    const [, lower] = parts(score);
    expect(ticks(lower).slice(0, 3)).toEqual([0, 12, 36]);
    // The second strum is followed by a beat of rest: 6 ticks, not the 24 up to the next strum.
    expect(
      lower.notes.filter((n) => n.start === 12).every((n) => n.length === 6),
    ).toBe(true);
    expect(
      lower.notes.filter((n) => n.start === 0).every((n) => n.length === 6),
    ).toBe(true);
  });

  it("still writes a chord once when it was only struck once and let ring", () => {
    // Four bars of Gm6 strummed on the beat, then Am struck once and left ringing for four bars.
    const notes = [...strum(every(16, 0.5)), ...strum([8], AM, 7.8)];
    const score = songScore(notes, null, null, options);
    const [upper, lower] = parts(score);
    expect(ticks(lower).filter((t) => t >= 192)).toEqual([192]);
    expect(at(lower, 192)).toEqual([57]);
    expect(at(upper, 192)).toEqual([60, 64, 69]);
    // The strum lasts until its chord stops: four bars, 192 ticks.
    expect(lower.notes.find((n) => n.start === 192)!.length).toBe(192);
  });

  it("writes the next chord's strum, played an eighth early, with that chord's pitches", () => {
    // Four bars of C, then four of Am; the first Am strum is 0.2 s before the bar line at 8 s.
    const notes = [
      ...strum(every(16, 0.5), C),
      ...strum([7.8, ...every(15, 0.5, 8.5)], AM),
    ];
    const score = songScore(notes, null, null, options);
    const [upper, lower] = parts(score);
    const early = ticks(lower).filter((t) => t > 180 && t < 192);
    expect(early).toHaveLength(1);
    expect(at(lower, early[0]!)).toEqual([57]);
    expect(at(upper, early[0]!)).toEqual([60, 64, 69]);
    // The early strum keeps the time it was played.
    expect(lower.notes.find((n) => n.start === early[0]!)!.time).toBeCloseTo(
      7.8,
      6,
    );
    // Nothing of C is written from there on.
    expect(
      lower.notes.filter((n) => n.start >= early[0]! && n.midi === 48),
    ).toEqual([]);
  });

  it("keeps a short length and a rest when the strings stop after a strum", () => {
    // Strums on beat 1 and 4 of each bar: each sounds 150 ms, then two beats of silence (to beat 3, and to the bar).
    const times = every(8, 2).flatMap((bar) => [bar, bar + 1.5]);
    const score = songScore(strum(times, GM6, 0.15), null, null, options);
    const [, lower] = parts(score);
    expect(ticks(lower).slice(0, 4)).toEqual([0, 36, 48, 84]);
    expect(
      lower.notes.filter((n) => n.start === 0).every((n) => n.length <= 6),
    ).toBe(true);
    expect(
      lower.notes.filter((n) => n.start === 36).every((n) => n.length <= 6),
    ).toBe(true);
  });

  it("a stray pitch starting with a strum ahead of the beat", () => {
    // Bars of C then Am; the first Am strum comes 0.2 s early and a stray F#3 (54, not in either chord)
    // starts with it.
    const notes = [
      ...strum(every(16, 0.5), C),
      ...strum([7.8, ...every(15, 0.5, 8.5)], AM),
      { midi: 54, time: 7.8, duration: 0.18, velocity: 0.7 },
    ];
    const score = songScore(notes, null, null, options);
    const [upper, lower] = parts(score);
    const early = ticks(lower).filter((t) => t > 180 && t < 192)[0]!;
    // The strum is written with the Am pitches only; the stray pitch is written nowhere.
    expect(at(lower, early)).toEqual([57]);
    expect(at(upper, early)).toEqual([60, 64, 69]);
    expect([...upper.notes, ...lower.notes].some((n) => n.midi === 54)).toBe(
      false,
    );
  });

  it("writes a bass note alone on beat 1, then chords on beats 2, 3 and 4", () => {
    const bar = (b: number): Heard[] => [
      { midi: 43, time: b * 2, duration: 0.4, velocity: 0.8 },
      ...strum([b * 2 + 0.5, b * 2 + 1, b * 2 + 1.5]),
    ];
    const score = songScore(every(4, 1).flatMap(bar), null, null, options);
    const [upper, lower] = parts(score);
    expect(at(lower, 0)).toEqual([43]);
    expect(at(upper, 0)).toEqual([]);
    expect(at(lower, 12)).toEqual([43, 52, 58]);
    expect(at(upper, 12)).toEqual([62]);
    expect(ticks(lower).slice(0, 4)).toEqual([0, 12, 24, 36]);
    expect(at(lower, 36)).toEqual([43, 52, 58]);
  });

  it("writes a slow strum, its strings 15 ms apart, as one attack", () => {
    const score = songScore(
      strum(every(8, 0.5), GM6, 0.18, 0.015),
      null,
      null,
      options,
    );
    const [upper, lower] = parts(score);
    expect(ticks(lower)).toEqual(every(8, 12));
    expect(at(lower, 12)).toEqual([43, 52, 58]);
    expect(at(upper, 12)).toEqual([62]);
    // Its time is the middle of its strings (rhythm.ts moments), 0.5 to 0.545 s.
    const time = lower.notes.find((n) => n.start === 12)!.time!;
    expect(time).toBeGreaterThanOrEqual(0.5);
    expect(time).toBeLessThanOrEqual(0.545);
  });

  it("carries the time, length and loudness of each strum", () => {
    const score = songScore(strum(every(8, 0.5)), null, null, options);
    const note = parts(score)[1].notes.find((n) => n.start === 24)!;
    expect(note.time).toBeCloseTo(1, 6);
    expect(note.duration).toBeCloseTo(0.18, 6);
    expect(note.velocity).toBeCloseTo(0.7, 6);
  });

  it("does not change what it is without strums", () => {
    const notes = strum(every(16, 0.5));
    const held = songScore(notes, null, null, { ...options, strums: false });
    expect(ticks(parts(held)[1])).toEqual([0]);
    expect(
      songScore(notes, null, null, {
        layout: "chords",
        meter: options.meter,
        tempo: 120,
      }).parts,
    ).toEqual(held.parts);
  });

  describe("the syncopated pattern (0, 0.75, 1.25, 1.5 s a bar, repeated)", () => {
    const times = [0, 0.75, 1.25, 1.5].flatMap((t) =>
      [0, 2, 4, 6].map((bar) => t + bar),
    );
    // At 180 ms the 250 ms pairs (1.25 and 1.5 s) leave a gap of 70 ms, the note joiner's own limit, and
    // some are joined into one note; at 120 ms they stay apart.
    const pattern = strum(times, GM6, 0.12);
    const long = strum(times, GM6, 0.18);

    it("writes every strum once", () => {
      const score = songScore(pattern, null, null, options);
      const [upper, lower] = parts(score);
      expect(score.pickup).toBe(0);
      expect(ticks(lower).slice(0, 4)).toEqual([0, 18, 30, 36]);
      expect(ticks(lower)).toHaveLength(16);
      for (const tick of ticks(lower)) {
        expect(at(lower, tick)).toEqual([43, 52, 58]);
        expect(at(upper, tick)).toEqual([62]);
      }
    });

    it("writes the first strum once out of reduceChords too, one tick before the first bar", () => {
      // The score reads a pickup of 6 ticks here. The first strum (time 0) lies in the half bar before the
      // first bar and is written as the next half bar's chord (struck ahead of the beat). Its notes are not
      // written again by the lines pass: each pitch is there once.
      const joined = joinNotes(long);
      const rhythm = findRhythm(joined, {
        beats: [],
        bars: [],
        changes: [],
        meter: options.meter,
        tempo: 120,
      })!;
      expect(rhythm.pickup).toBe(6);
      const reduced = reduceChords(joined, rhythm, { strums: true });
      expect(reduced.filter((n) => n.start === -6).map((n) => n.midi)).toEqual([
        43, 52, 58, 62,
      ]);
      const seen = new Set<string>();
      for (const n of reduced) {
        const key = `${n.start}:${n.midi}`;
        expect(seen.has(key)).toBe(false);
        seen.add(key);
      }
    });
  });
});

describe("strums as a note model hears them (raw notes)", () => {
  const GM6 = [43, 52, 58, 62];
  const C = [48, 55, 60, 64];
  const AM = [57, 60, 64, 69];
  /**
   * One strum as a model hears it: each string in two pieces back to back (the attack, then a re-attack
   * 130 ms later while it rings), the strings a few ms apart. `rings` is how long it sounds in all.
   */
  const heard = (
    time: number,
    chord: number[],
    { velocity = 0.8, rings = 0.41, spread = 0.006 } = {},
  ): Heard[] =>
    chord.flatMap((midi, i) => {
      const at = time + i * spread;
      if (rings <= 0.13) return [{ midi, time: at, duration: rings, velocity }];
      return [
        { midi, time: at, duration: 0.12, velocity },
        {
          midi,
          time: at + 0.13,
          duration: rings - 0.13,
          velocity: velocity * 0.7,
        },
      ];
    });
  const every = (count: number, step: number, from = 0) =>
    Array.from({ length: count }, (_, i) => from + i * step);
  const options = {
    layout: "chords" as const,
    strums: true,
    meter: { beats: 4, beatType: 4 as const },
    tempo: 120,
  };
  const lower = (notes: Heard[], extra = {}) =>
    songScore(notes, null, null, { ...options, ...extra }).parts[1]!;
  const upper = (notes: Heard[], extra = {}) =>
    songScore(notes, null, null, { ...options, ...extra }).parts[0]!;
  const starts = (part: ScorePart) => [
    ...new Set(part.notes.map((n) => n.start)),
  ];
  const at = (part: ScorePart, start: number) =>
    part.notes.filter((n) => n.start === start).map((n) => n.midi);
  const four = every(16, 0.5).flatMap((t) => heard(t, GM6));

  it("rule 5: a moment in which most of the chord's pitches start is a strum, written as the whole chord", () => {
    const score = songScore(four, null, null, options);
    const [high, low] = score.parts as [ScorePart, ScorePart];
    expect(starts(low)).toEqual(every(16, 12));
    for (const tick of starts(low)) {
      expect(at(low, tick)).toEqual([43, 52, 58]);
      expect(at(high, tick)).toEqual([62]);
    }
  });

  it("rule 5: one note of the chord starting alone, as loud as usual, is that note alone (the bass before the strum)", () => {
    const bar = (b: number): Heard[] => [
      { midi: 43, time: b * 2, duration: 0.4, velocity: 0.8 },
      ...heard(b * 2 + 0.5, GM6),
      ...heard(b * 2 + 1, GM6),
      ...heard(b * 2 + 1.5, GM6),
    ];
    const notes = every(4, 1).flatMap(bar);
    expect(at(lower(notes), 0)).toEqual([43]);
    expect(at(upper(notes), 0)).toEqual([]);
    expect(at(lower(notes), 12)).toEqual([43, 52, 58]);
  });

  it("rule 6: a strum two sixteenths before a chord change is written with the next chord", () => {
    // Four bars of C, then Am; the first Am strum is 0.25 s (two sixteenths) before the bar line at 8 s.
    const notes = [
      ...every(16, 0.5).flatMap((t) => heard(t, C)),
      ...heard(7.75, AM),
      ...every(15, 0.5, 8.5).flatMap((t) => heard(t, AM)),
    ];
    const low = lower(notes);
    const early = starts(low).filter((t) => t > 180 && t < 192);
    expect(early).toHaveLength(1);
    expect(at(low, early[0]!)).toEqual([57]);
    expect(at(upper(notes), early[0]!)).toEqual([60, 64, 69]);
    expect(low.notes.some((n) => n.start >= early[0]! && n.midi === 48)).toBe(
      false,
    );
  });

  it("rule 7: each strum lasts until the next when its strings ring that long", () => {
    // 0.5 s apart, ringing 0.38 s: most of the way, so each fills the space to the next.
    const notes = every(16, 0.5).flatMap((t) => heard(t, GM6));
    const low = lower(notes);
    expect(low.notes.every((n) => n.length === 12)).toBe(true);
  });

  it("rule 7: a rest is written when the strings stop", () => {
    // A strum on beats 1 and 4, ringing 0.12 s: a rest to beat 4, and one to the bar.
    const times = every(8, 2).flatMap((b) => [b, b + 1.5]);
    const notes = times.flatMap((t) => heard(t, GM6, { rings: 0.12 }));
    const low = lower(notes);
    expect(starts(low).slice(0, 4)).toEqual([0, 36, 48, 84]);
    expect(
      low.notes.filter((n) => n.start === 0).every((n) => n.length <= 12),
    ).toBe(true);
    expect(
      low.notes.filter((n) => n.start === 36).every((n) => n.length <= 12),
    ).toBe(true);
  });

  it("a chord rolled slowly, string by string, is written as each string comes in when the attacks are sure, and held when they are not", () => {
    // Four bars of strummed Gm6, then Am whose strings come in one by one, 100 ms apart and softly, and ring on.
    const slow = AM.map((midi, i) => ({
      midi,
      time: 8 + i * 0.1,
      duration: 8,
      velocity: 0.3,
    }));
    const notes = [...four.filter((n) => n.time < 8), ...slow];
    // Without the sure attacks (an older host): the chord once, held, as before.
    const low = lower(notes);
    expect(starts(low).filter((t) => t >= 192)).toEqual([192]);
    expect(at(low, 192)).toEqual([57]);
    expect(low.notes.find((n) => n.start === 192)!.length).toBe(192);
    const score = songScore(notes, null, null, {
      ...options,
      lines: { solo: [], melody: [], bass: [], struck: notes },
    });
    const all = score.parts.flatMap((p) => p.notes);
    const rolled = all.filter((n) => (n.time ?? 0) >= 8);
    expect(rolled.map((n) => n.midi).sort((a, b) => a - b)).toEqual(
      [...AM].sort((a, b) => a - b),
    );
    // Each where it was played: within a sixteenth of its own time, and in order.
    for (const n of rolled)
      expect(Math.abs(score.timeOf!(n.start) - n.time!)).toBeLessThan(0.13);
    const inOrder = [...rolled].sort((a, b) => a.time! - b.time!);
    for (let i = 1; i < inOrder.length; i++)
      expect(inOrder[i]!.start).toBeGreaterThanOrEqual(inOrder[i - 1]!.start);
  });

  it("four strums of one chord in a bar are written as four chords, not one held", () => {
    const low = lower(four);
    expect(starts(low).filter((t) => t < 48)).toEqual([0, 12, 24, 36]);
    expect(starts(low)).not.toEqual([0]);
  });

  it("pieces restarted within 0.2 s of a strum, fewer and softer, are not a second strum", () => {
    const notes = every(8, 1).flatMap((t) => [
      ...heard(t, GM6, { rings: 0.12 }),
      // The model starts three of the ringing strings again 130 ms later, softer.
      ...GM6.slice(0, 3).map((midi) => ({
        midi,
        time: t + 0.13,
        duration: 0.4,
        velocity: 0.4,
      })),
    ]);
    const low = lower(notes);
    expect(starts(low).filter((t) => t < 96)).toEqual([0, 24, 48, 72]);
  });

  it("known limit: a string picked over ringing strings reads as strums at the picked notes' times", () => {
    // C struck once and left ringing; then a fingerpicked pattern. Each picked note makes the model start
    // the ringing pitches again, so they look like strums. (Current behaviour, not the wanted one.)
    const picked = [0.5, 1, 1.5].flatMap((t, i) => [
      ...C.slice(0, 3).map((midi) => ({
        midi,
        time: t,
        duration: 0.4,
        velocity: 0.8,
      })),
      { midi: 64, time: t + 0.005 * i, duration: 0.4, velocity: 0.8 },
    ]);
    const notes = [...heard(0, C, { rings: 0.4 }), ...picked];
    const low = lower(notes);
    expect(starts(low)).toEqual(expect.arrayContaining([0, 12, 24, 36]));
  });
});

/** A tiny independent Standard MIDI File reader: tempo changes and note-ons, and ticks as seconds over the tempo map. */
function readSmf(bytes: Uint8Array) {
  const u32 = (at: number) =>
    ((bytes[at]! << 24) |
      (bytes[at + 1]! << 16) |
      (bytes[at + 2]! << 8) |
      bytes[at + 3]!) >>>
    0;
  expect(String.fromCharCode(...bytes.slice(0, 4))).toBe("MThd");
  const ppq = (bytes[12]! << 8) | bytes[13]!;
  const tempos: { tick: number; micros: number }[] = [];
  const signatures: string[] = [];
  const ons: {
    tick: number;
    pitch: number;
    velocity: number;
    channel: number;
  }[] = [];
  let at = 8 + u32(4);
  while (at < bytes.length) {
    const end = at + 8 + u32(at + 4);
    at += 8;
    let tick = 0;
    let status = 0;
    const vlq = () => {
      let value = 0;
      for (;;) {
        const byte = bytes[at++]!;
        value = (value << 7) | (byte & 0x7f);
        if (!(byte & 0x80)) return value;
      }
    };
    while (at < end) {
      tick += vlq();
      if (bytes[at] === 0xff) {
        const type = bytes[at + 1]!;
        at += 2;
        const length = vlq();
        if (type === 0x51)
          tempos.push({
            tick,
            micros: (bytes[at]! << 16) | (bytes[at + 1]! << 8) | bytes[at + 2]!,
          });
        if (type === 0x58)
          signatures.push(`${bytes[at]}/${2 ** bytes[at + 1]!}`);
        at += length;
        continue;
      }
      if (bytes[at]! & 0x80) status = bytes[at++]!;
      const kind = status & 0xf0;
      if (kind === 0x90 && bytes[at + 1]! > 0)
        ons.push({
          tick,
          pitch: bytes[at]!,
          velocity: bytes[at + 1]!,
          channel: status & 0x0f,
        });
      at += kind === 0xc0 || kind === 0xd0 ? 1 : 2;
    }
    at = end;
  }
  tempos.sort((a, b) => a.tick - b.tick);
  /** Seconds from the start of the file to a tick: each stretch of ticks at the tempo in force. */
  const seconds = (tick: number) => {
    let total = 0;
    let from = 0;
    let micros = 500_000;
    for (const t of tempos) {
      if (t.tick > tick) break;
      total += ((t.tick - from) / ppq) * (micros / 1e6);
      from = t.tick;
      micros = t.micros;
    }
    return total + ((tick - from) / ppq) * (micros / 1e6);
  };
  return { ppq, tempos, signatures, ons, seconds };
}

/** A beat analysis that is only the beats given (the pulse a player kept), no chords. */
function beatsOnly(beats: number[]): ChordAnalysis {
  return {
    seconds: beats.at(-1)! + 1,
    offset: 0,
    end: beats.at(-1)!,
    tuning: 0,
    tempo: 120,
    beats,
    chroma: beats.map(() => Array(12).fill(0.1)),
    bass: beats.map(() => Array(12).fill(0)),
    energy: beats.map(() => 0.5),
  };
}
/** `count` beats from `first`, each as long as `period(i)` seconds. */
const pulse = (count: number, first: number, period: (i: number) => number) => {
  const beats = [first];
  for (let i = 0; i < count; i++) beats.push(beats.at(-1)! + period(i));
  return beats;
};

describe("toMidiSong", () => {
  const FOUR = { beats: 4, beatType: 4 } as const;
  const THREE = { beats: 3, beatType: 4 } as const;
  const SIX_EIGHT = { beats: 6, beatType: 8 } as const;
  const swung = Array.from({ length: 16 }, (_, i) =>
    [0, 0.333].map((offset) => ({
      midi: 60 + (i % 5),
      time: i * 0.5 + offset,
      duration: 0.12,
      velocity: 0.7,
    })),
  ).flat();

  /**
   * A tune in `meter` with a one-beat pickup and a long loud note on each bar's first beat, over a pulse
   * that slows by `slow` (a share) from the first beat to the last. Returns what was played and the beats.
   * With `extras`, two more soft notes in each beat (a 6/8 beat is three eighths).
   */
  function tune(
    meter: { beats: number; beatType: number },
    bars: number,
    slow: number,
    extras = false,
  ) {
    const perBar = meter.beatType === 8 ? 2 : meter.beats;
    const count = 1 + bars * perBar;
    const beats = pulse(count + 1, 0.5, (i) => 0.5 * (1 + (slow * i) / count));
    const played: Heard[] = [];
    for (let i = 0; i < count; i++) {
      const down = i > 0 && (i - 1) % perBar === 0;
      const length = beats[i + 1]! - beats[i]!;
      played.push({
        midi: down ? 48 + (i % 7) : 62 + (i % 5),
        time: beats[i]!,
        duration: down ? length * 0.9 : 0.1,
        velocity: down ? 0.95 : 0.5,
      });
      if (extras)
        for (const part of [1 / 3, 2 / 3])
          played.push({
            midi: 70 + (i % 3),
            time: beats[i]! + length * part,
            duration: 0.08,
            velocity: 0.4,
          });
    }
    return { played, beats };
  }

  /**
   * Writes the score as performance MIDI, reads the bytes back with readSmf and compares each note-on's
   * second with the second it was played. The file starts `lead` ticks before the score's first bar (a
   * whole bar when there is a pickup), so every second in the file is the recording's second less one
   * constant, which is taken from the first note: `offset`. The residuals are the file's seconds plus that
   * offset, less the input second; no note may be off by more than 3 ms, nor drift between the first and last.
   */
  function perform(played: Heard[], score: SongScore) {
    const song = performance(score);
    const midi = readSmf(toMidi(song as never));
    const lead = score.pickup > 0 ? barTicks(score.meter) : 0;
    const ons = midi.ons.map((o) => ({ ...o, seconds: midi.seconds(o.tick) }));
    const offset =
      Math.min(...played.map((n) => n.time)) -
      Math.min(...ons.map((o) => o.seconds));
    const residuals = ons
      .map((o) => {
        const input = played
          .filter((n) => n.midi === o.pitch)
          .sort(
            (a, b) =>
              Math.abs(a.time - (o.seconds + offset)) -
              Math.abs(b.time - (o.seconds + offset)),
          )[0]!;
        return {
          time: input.time,
          error: (o.seconds + offset - input.time) * 1000,
        };
      })
      .sort((a, b) => a.time - b.time);
    return { song, midi, ons, offset, lead, residuals };
  }
  const withinThreeMs = (r: ReturnType<typeof perform>) => {
    expect(r.residuals.length).toBeGreaterThan(8);
    for (const x of r.residuals) expect(Math.abs(x.error)).toBeLessThan(3);
    // No cumulative drift: the end of the file is as close as the start.
    expect(
      Math.abs(r.residuals.at(-1)!.error - r.residuals[0]!.error),
    ).toBeLessThan(3);
    expect(r.midi.ppq).toBe(MIDI_PPQ);
  };

  /** Performance mode always has a tempo map. */
  const performance = (score: SongScore) =>
    toMidiSong(score, { performance: true }) as ReturnType<
      typeof toMidiSong
    > & { tempos: { beat: number; bpm: number }[] };

  describe("written", () => {
    it("is the score's ticks over twelve a beat, at its tempo, with the meter as a string", () => {
      const { played, beats } = tune(THREE, 4, 0.1);
      const score = songScore(played, beatsOnly(beats), null, {
        layout: "line",
        meter: THREE,
      });
      expect(score.pickup).toBeGreaterThan(0);
      const lead = barTicks(score.meter);
      const song = toMidiSong(score);
      expect(song.meter).toBe("3/4");
      expect(song.bpm).toBe(Math.max(10, Math.min(400, score.tempo)));
      expect("tempos" in song).toBe(false);
      const notes = song.tracks[0]!.notes as {
        beat: number;
        duration: number;
        pitch: number;
      }[];
      const written = score.parts[0]!.notes;
      expect(notes).toHaveLength(written.length);
      written.forEach((n, i) => {
        expect(notes[i]!.beat).toBeCloseTo((n.start + lead) / TICKS, 9);
        expect(notes[i]!.duration).toBeCloseTo(n.length / TICKS, 9);
        expect(notes[i]!.pitch).toBe(n.midi);
        expect(notes[i]).not.toHaveProperty("velocity");
      });
      // The pickup has a whole bar of lead before it, so the first bar of the page is the file's second bar.
      expect(notes[0]!.beat).toBeCloseTo(
        (barTicks(THREE) - score.pickup) / TICKS,
        9,
      );
      expect(song.title).toBe(score.title);
    });

    it("has no lead without a pickup, and writes 4/4 and 6/8 as such", () => {
      const four = songScore(
        swung.map((n) => ({ ...n })),
        null,
        null,
        { layout: "line", meter: FOUR },
      );
      expect(four.pickup).toBe(0);
      const first = toMidiSong(four);
      expect(first.meter).toBe("4/4");
      expect((first.tracks[0]!.notes as { beat: number }[])[0]!.beat).toBe(0);
      const compound = tune(SIX_EIGHT, 4, 0.05, true);
      const six = songScore(compound.played, beatsOnly(compound.beats), null, {
        layout: "line",
        meter: SIX_EIGHT,
      });
      expect(toMidiSong(six).meter).toBe("6/8");
      expect(readSmf(toMidi(toMidiSong(six) as never)).signatures).toEqual([
        "6/8",
      ]);
    });

    it("gives a drum part its hits at their ticks", () => {
      const hits = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].map((time, i) => ({
        drum: (i % 2 ? "snare" : "kick") as "snare" | "kick",
        time: 0.5 + time,
        strength: 0.8,
      }));
      const melody = Array.from({ length: 8 }, (_, i) => ({
        midi: 60 + i,
        time: 0.5 + i * 0.5,
        duration: 0.4,
        velocity: 0.7,
      }));
      const score = songScore(melody, null, null, {
        layout: "line",
        drums: hits,
        meter: FOUR,
        tempo: 120,
      });
      const kit = score.parts.find((p) => p.name === "Drums")!;
      const lead = score.pickup > 0 ? barTicks(score.meter) : 0;
      const written = toMidiSong(score).tracks.find((t) => t.name === "Drums")!
        .notes as { beat: number }[];
      expect(written.map((h) => h.beat)).toEqual(
        kit.hits!.flatMap((h) => h.drums.map(() => (h.start + lead) / TICKS)),
      );
      const played = toMidiSong(score, { performance: true }).tracks.find(
        (t) => t.name === "Drums",
      )!.notes as { beat: number }[];
      kit
        .hits!.flatMap((h) => h.drums.map(() => h))
        .forEach((h, i) => {
          expect(played[i]!.beat).toBeCloseTo(
            Math.max(0, (score.tickAt!(h.time!) + lead) / TICKS),
            9,
          );
        });
    });
  });

  describe("performance", () => {
    it("without a time map is the written song", () => {
      const score = songScore(swung, null, null, { layout: "line" });
      const { tickAt, ...bare } = score;
      expect(tickAt).toBeTypeOf("function");
      expect(toMidiSong(bare, { performance: true })).toEqual(toMidiSong(bare));
    });

    it("puts the swung eighth at two thirds of the beat, with the velocity it was played at", () => {
      const score = songScore(swung, null, null, { layout: "line" });
      expect(score.swing).toBe(true);
      const song = performance(score);
      const notes = song.tracks[0]!.notes as {
        beat: number;
        duration: number;
        velocity: number;
        pitch: number;
      }[];
      expect(notes).toHaveLength(32);
      // 120 BPM and a beat of 0.5 s: 0.333 s is 0.666 of a beat; the file's beats are the page's quarter notes.
      expect(notes[0]!.beat).toBeCloseTo(0, 2);
      expect(notes[1]!.beat).toBeCloseTo(0.666, 2);
      expect(notes[2]!.beat).toBeCloseTo(1, 2);
      expect(notes[3]!.beat).toBeCloseTo(1.666, 2);
      expect(notes.every((n) => n.velocity === 0.7)).toBe(true);
      expect(notes[0]!.duration).toBeCloseTo(0.12 / 0.5, 2);
      expect(song.tempos.length).toBeGreaterThan(0);
      for (const t of song.tempos) expect(t.bpm).toBeGreaterThan(90);
      withinThreeMs(perform(swung, score));
    });

    it("writes bytes whose notes sound within 3 ms of the recording: a steady swing", () => {
      const score = songScore(swung, null, null, { layout: "line" });
      const r = perform(swung, score);
      expect(r.ons).toHaveLength(32);
      expect(r.lead).toBe(0);
      expect(r.offset).toBeCloseTo(score.timeOf!(0), 3);
      expect(r.midi.signatures).toEqual(["2/4"]);
      withinThreeMs(r);
    });

    it("follows a tempo that eases from 120 to 100 BPM over 16 bars, with beat hints", () => {
      // The beat period grows 20% from 0.5 s to 0.6 s over the 64 beats; a note on each beat and one halfway.
      const beats = pulse(65, 0.5, (i) => 0.5 + (0.1 * i) / 64);
      const played: Heard[] = [];
      for (let i = 0; i < 64; i++) {
        const down = i % 4 === 0;
        played.push({
          midi: 60 + (i % 7),
          time: beats[i]!,
          duration: 0.12,
          velocity: down ? 0.9 : 0.5,
        });
        played.push({
          midi: 60 + ((i + 3) % 7),
          time: (beats[i]! + beats[i + 1]!) / 2,
          duration: 0.1,
          velocity: 0.5,
        });
      }
      const score = songScore(played, beatsOnly(beats), null, {
        layout: "line",
        meter: FOUR,
      });
      expect(score.bars).toBe(16);
      const r = perform(played, score);
      expect(r.ons).toHaveLength(128);
      expect(r.offset).toBeCloseTo(0.5, 2); // the file begins at the first beat
      // The map really slows: the first and the last beat's tempo are about 120 and 100.
      expect(r.song.tempos[0]!.bpm).toBeGreaterThan(116);
      expect(r.song.tempos.at(-1)!.bpm).toBeLessThan(104);
      expect(r.residuals.at(-1)!.time).toBeGreaterThan(35);
      withinThreeMs(r);
      // One tempo for the whole piece would be a whole beat out by the end.
      const flat = readSmf(
        toMidi({ ...(r.song as object), tempos: undefined } as never),
      );
      const drift = Math.max(
        ...flat.ons.map((o, i) =>
          Math.abs(
            flat.seconds(o.tick) + r.offset - r.ons[i]!.seconds - r.offset,
          ),
        ),
      );
      expect(drift).toBeGreaterThan(0.5);
    });

    it("keeps its seconds with a pickup in 3/4, the file beginning a bar before the first bar", () => {
      const { played, beats } = tune(THREE, 8, 0.12);
      const score = songScore(played, beatsOnly(beats), null, {
        layout: "line",
        meter: THREE,
      });
      expect(score.pickup).toBe(12);
      const r = perform(played, score);
      expect(r.lead).toBe(36);
      expect(r.midi.signatures).toEqual(["3/4"]);
      // The pickup is the third beat of the file's first bar; the page's first bar is the second.
      expect(r.ons[0]!.tick).toBe(2 * MIDI_PPQ);
      expect(r.offset).toBeCloseTo(score.timeOf!(-r.lead), 2);
      withinThreeMs(r);
    });

    it("keeps its seconds with a pickup in 6/8, a beat being a dotted quarter", () => {
      const { played, beats } = tune(SIX_EIGHT, 8, 0.08, true);
      const score = songScore(played, beatsOnly(beats), null, {
        layout: "line",
        meter: SIX_EIGHT,
      });
      expect(score.pickup).toBeGreaterThan(0);
      const r = perform(played, score);
      expect(r.midi.signatures).toEqual(["6/8"]);
      expect(r.offset).toBeCloseTo(score.timeOf!(-r.lead), 2);
      withinThreeMs(r);
    });

    it("keeps its seconds in 3/4 without a pickup, and in 6/8", () => {
      for (const [meter, compound] of [
        [THREE, false],
        [SIX_EIGHT, true],
      ] as const) {
        const { played, beats } = tune(meter, 8, 0.1, compound);
        const score = songScore(
          played.slice(compound ? 3 : 1),
          beatsOnly(beats),
          null,
          { layout: "line", meter },
        );
        const r = perform(played.slice(compound ? 3 : 1), score);
        expect(r.midi.signatures).toEqual([`${meter.beats}/${meter.beatType}`]);
        withinThreeMs(r);
      }
    });

    it("keeps each strum at the second it was struck, off the grid", () => {
      // Strums 10 and 70 ms after the beat in turn (the first the later), all four strings together.
      const chord = [43, 52, 58, 62];
      const played = Array.from(
        { length: 16 },
        (_, i) => 0.5 + i * 0.5 + (i % 2 || !i ? 0.07 : 0.01),
      ).flatMap((time) =>
        chord.map((midi) => ({ midi, time, duration: 0.18, velocity: 0.7 })),
      );
      const score = songScore(played, null, null, {
        layout: "chords",
        strums: true,
        meter: FOUR,
        tempo: 120,
      });
      const r = perform(played, score);
      expect(r.ons).toHaveLength(64);
      withinThreeMs(r);
      // Not rounded to the page's grid (a sixteenth is 120 ticks in the file).
      expect(r.ons.some((o) => o.tick % 120 !== 0)).toBe(true);
    });

    it("gives a bar of lead when a strum is struck before the page's first beat, and keeps its time", () => {
      // The first strum is 17 ms before the fitted first beat (tick -0.38) with no pickup: the file starts
      // a bar earlier so it is not clamped to beat 0.
      const chord = [43, 52, 58, 62];
      const played = Array.from(
        { length: 16 },
        (_, i) => 0.5 + i * 0.5 + (i % 2 ? 0.07 : 0.01),
      ).flatMap((time) =>
        chord.map((midi) => ({ midi, time, duration: 0.18, velocity: 0.7 })),
      );
      const score = songScore(played, null, null, {
        layout: "chords",
        strums: true,
        meter: FOUR,
        tempo: 120,
      });
      expect(score.pickup).toBe(0);
      expect(score.tickAt!(0.51)).toBeLessThan(0);
      const r = perform(played, score);
      expect(r.ons).toHaveLength(64);
      withinThreeMs(r);
      // The first strum is a hair before the file's fourth beat; bar lines are still the score's.
      expect(r.ons[0]!.tick).toBeLessThan(4 * MIDI_PPQ);
      expect(r.ons[0]!.tick).toBeGreaterThan(4 * MIDI_PPQ - 40);
      for (let bar = 0; bar < 4; bar++)
        expect(r.midi.seconds((4 + bar * 4) * MIDI_PPQ) + r.offset).toBeCloseTo(
          score.timeOf!(bar * 48),
          2,
        );
    });
  });
});

describe("SongScore.tickAt", () => {
  const roundTrip = (score: SongScore, from: number, to: number) => {
    expect(score.tickAt).toBeTypeOf("function");
    for (let tick = from; tick <= to; tick += 2.5)
      expect(score.tickAt!(score.timeOf!(tick))).toBeCloseTo(tick, 6);
  };

  it("undoes timeOf across a score read from notes", () => {
    const analysis = analysisOf(["C", "G", "Am", "F"]);
    const map = songMap(analysis);
    const notes = [72, 74, 76, 77, 79, 77, 76, 74].map((midi, i) => ({
      midi,
      time: 0.5 + i * 0.5 + 0.01,
      duration: 0.45,
      velocity: 0.8,
    }));
    const score = songScore(notes, analysis, map);
    roundTrip(score, 0, score.bars * 48);
  });

  it("undoes timeOf across a pickup and an intro shift", () => {
    const analysis = analysisOf(song);
    const map = songMap(analysis);
    const tune = Array.from({ length: (song.length - 4) * 4 }, (_, i) => ({
      midi: [60, 64, 67, 65][i % 4]!,
      time: 8.5 + i * 0.5,
      duration: 0.45,
      velocity: i % 4 ? 0.5 : 0.9,
    }));
    const score = songScore(tune, analysis, map, {
      layout: "band",
      bass: false,
      melodyNotes: tune,
      meter: { beats: 4, beatType: 4 },
      tempo: 120,
    });
    expect(score.parts[0]!.notes[0]!.start).toBe(4 * 48); // the tune comes in four bars after the page's start
    roundTrip(score, -score.pickup, score.bars * 48);
    expect(score.tickAt!(8.5)).toBeCloseTo(4 * 48, 1);
    // A note's own second is its tick, before the page rounds it.
    expect(score.tickAt!(score.parts[0]!.notes[1]!.time!)).toBeCloseTo(
      score.parts[0]!.notes[1]!.start,
      0,
    );
  });

  it("undoes timeOf for the chords alone, bar by bar, even where the bars are not even", () => {
    const analysis = analysisOf(["C", "C", "G7", "G7", "Am", "F"]);
    const map = songMap(analysis);
    const score = songScore([], analysis, map);
    expect(score.parts).toEqual([]);
    roundTrip(score, 0, score.bars * 48);
    expect(score.tickAt!(score.timeOf!(96))).toBeCloseTo(96, 6);
    // Bars a player let slow down: each bar longer than the last.
    const bar = (i: number, time: number) => ({
      time,
      beat: i * 4,
      chords: [{ text: "C", alternative: null }],
    });
    const slowing = {
      key: null,
      tempo: 120,
      beatsPerBar: 4,
      sections: [],
      bars: [bar(0, 0), bar(1, 2), bar(2, 4.2), bar(3, 6.6), bar(4, 9.4)],
    } as unknown as Parameters<typeof songScore>[2];
    const uneven = songScore([], null, slowing);
    roundTrip(uneven, 0, uneven.bars * 48);
    expect(uneven.tickAt!(4.2)).toBeCloseTo(96, 6);
  });

  it("undoes timeOf for a swung line", () => {
    const swung = Array.from({ length: 16 }, (_, i) =>
      [0, 0.333].map((offset) => ({
        midi: 60 + (i % 5),
        time: i * 0.5 + offset,
        duration: 0.12,
        velocity: 0.7,
      })),
    ).flat();
    const score = songScore(swung, null, null, { layout: "line" });
    roundTrip(score, 0, score.bars * 24);
    expect(score.tickAt!(0.333) / TICKS).toBeCloseTo(0.666, 2);
  });

  it("undoes timeOf across known beats that slow down, and keeps the notes' own seconds", () => {
    // Forty beats, each 0.4% longer than the one before: the tempo drifts about 15% over the song.
    const beats = pulse(40, 0.5, (i) => 0.5 * 1.004 ** i);
    const notes = beats.slice(0, 40).map((time, i) => ({
      midi: 60 + (i % 5),
      time: time + 0.01,
      duration: 0.3,
      velocity: 0.4 + (i % 4) * 0.1,
    }));
    const score = songScore(notes, null, null, {
      layout: "line",
      grid: { beats },
    });
    roundTrip(score, -score.pickup, score.bars * 48);
    // The seconds are the recording's, not a fixed tempo's: the last bar starts later than 120 BPM would say.
    expect(score.timeOf!(score.bars * 48) - score.timeOf!(0)).toBeGreaterThan(
      score.bars * 2 * 1.05,
    );
    const written = score.parts[0]!.notes;
    expect(written.length).toBe(notes.length);
    for (const n of written) {
      const input = notes.find((x) => Math.abs(x.time - n.time!) < 1e-9)!;
      expect(input).toBeDefined();
      expect(n.duration).toBeCloseTo(input.duration, 9);
      expect(n.velocity).toBeCloseTo(input.velocity, 9);
      expect(score.tickAt!(n.time!)).toBeCloseTo(n.start, 0);
    }
  });
});

describe("a stretch with no chord (a drum break)", () => {
  const analysis = analysisOf(["C", "C", "C", "C", "C", "G"]);
  const heard = songMap(analysis)!;
  const silent = (from: number, to: number) => ({
    ...heard,
    bars: heard.bars.map((bar, b) =>
      b >= from && b < to
        ? { ...bar, chords: [{ text: "N.C.", alternative: null }] }
        : bar,
    ),
  });
  const map = silent(2, 4);
  const drums = Array.from({ length: 24 }, (_, i) => ({
    drum: "kick" as DrumName,
    time: 0.5 + i * 0.5,
  }));
  const written = [
    { start: 0, text: "C" },
    { start: 96, text: "N.C." },
    { start: 192, text: "C" },
    { start: 240, text: "G" },
  ];

  it("ends the chord before it, and the same chord comes back after it", () => {
    expect(songScore([], analysis, map).chords).toEqual(written);
    expect(songScore([], analysis, map, { drums }).chords).toEqual(written);
  });

  it("isn't written before the first chord", () => {
    expect(songScore([], analysis, silent(0, 2)).chords[0]).toEqual({
      start: 96,
      text: "C",
    });
  });

  it("is a harmony of its own in MusicXML, with no root to read", () => {
    const xml = toMusicXML(songScore([], analysis, map, { drums }));
    expect(xml.match(/<harmony>/g)).toHaveLength(4);
    expect(xml).toContain(
      '<harmony><root><root-step text="">C</root-step></root><kind text="N.C.">none</kind></harmony>',
    );
  });
});
