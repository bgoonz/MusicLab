import type { ChordAnalysis } from "@practice-lab/protocol";
import { describe, expect, it } from "vitest";
import { romanNumeral, songMap } from "./form";
import { keyFifths, songScore, toMusicXML, toMidiTracks } from "./score";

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
    expect(melody!.notes.slice(0, 3)).toEqual([
      { start: 0, length: 12, midi: 72 },
      { start: 12, length: 12, midi: 74 },
      { start: 24, length: 12, midi: 76 },
    ]);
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
      { start: 0, drums: ["kick", "hat"] },
      { start: 12, drums: ["snare"] },
      { start: 18, drums: ["hat"] },
    ]);
    const xml = toMusicXML(withStems);
    expect(xml).toContain("<sign>percussion</sign>");
    expect(xml).toContain("<chord/><unpitched><display-step>G</display-step>");
    // Every bar of the drum part is full too.
    const drumPart = xml.split('<part id="P3">')[1]!;
    for (const measure of drumPart.split("<measure").slice(1)) {
      const total = [
        ...measure.matchAll(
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
