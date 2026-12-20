import type { ChordAnalysis } from "@practice-lab/protocol";
import { describe, expect, it } from "vitest";
import { romanNumeral, songMap } from "./form";
import { MIDI_PPQ, toMidi } from "../midi-file";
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
        { midi: 67, time: first + beat * 2.4, duration: beat / 2, velocity: 0.7 },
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
    expect(toMusicXML(withOther)).toContain("<part-name>Instruments</part-name>");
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
    const kicks = kit.hits!.filter((h) => h.drums.includes("kick")).map((h) => h.start);
    const snare = kit.hits!.find((h) => h.drums.includes("snare") && h.start > kicks[0]!)!.start;
    expect(kicks.some((start) => (((start - snare) % 12) + 12) % 12 === 9)).toBe(true);
    // Leaving the drums out never changes how long the song is, even when the kit plays on past the tune.
    const after = [...drums, { drum: "kick" as const, time: first + 40 * beat }];
    const counted = (drumPart: boolean) =>
      songScore(tune, null, null, { melodyNotes: tune, bass: false, drums: after, drumPart }).bars;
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
    expect(written.parts[0]!.notes.at(-1)).toEqual({ start: 372, length: 12, midi: 77 });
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
      ...[63, 62, 60, 58].map((midi, i) => ({ midi, time: 5 + i * 0.25, duration: 0.24, velocity: 0.7 })),
      ...[48, 51, 55].flatMap((midi) => pieces(midi, 6, 10)),
    ].sort((a, b) => a.time - b.time);
    const options = { meter: { beats: 4, beatType: 4 as const }, tempo: 120 };
    const whole = songScore(notes, null, null, { ...options, layout: "chords" });
    expect(whole.parts.map((p) => p.name)).toEqual(["Upper staff", "Lower staff"]);
    const [upper, lower] = whole.parts as [(typeof whole.parts)[0], (typeof whole.parts)[0]];
    const at = (part: typeof upper, start: number) =>
      part.notes.filter((n) => n.start === start).map((n) => n.midi);
    // Gm6 once, held for its two bars: three notes below middle C and the D above it.
    const first = lower.notes[0]!.start;
    expect(at(lower, first)).toEqual([43, 52, 58]);
    expect(lower.notes.filter((n) => n.start === first).every((n) => n.length >= 72)).toBe(true);
    expect(upper.notes.some((n) => n.midi === 62 && n.length >= 48)).toBe(true);
    // The run keeps its own notes, in order.
    const run = [...upper.notes, ...lower.notes]
      .filter((n) => n.length <= 12)
      .sort((a, b) => a.start - b.start)
      .map((n) => n.midi);
    expect(run).toEqual([63, 62, 60, 58]);
    // Then Cm, held; and the overtone and the scrape are nowhere.
    expect(lower.notes.some((n) => n.midi === 48 && n.length >= 48)).toBe(true);
    const written = new Set([...upper.notes, ...lower.notes].map((n) => n.midi));
    expect(written.has(91)).toBe(false);
    expect(written.has(44)).toBe(false);
    // Far fewer signs on the page than pieces heard.
    expect(upper.notes.length + lower.notes.length).toBeLessThan(notes.length / 3);
    // As a band it is a top line and a bottom line, and a pianist's own names stay for the piano layout.
    const band = songScore(notes, null, null, { ...options, layout: "band" });
    expect(band.parts.map((p) => p.name)).toEqual(["Melody", "Bass"]);
    expect(songScore(notes, null, null, { ...options, layout: "piano" }).parts.map((p) => p.name)).toEqual([
      "Right hand",
      "Left hand",
    ]);
  });
});

/**
 * Phase 0 of docs/plans/song-studio-transcription.md: two controlled information-loss cases at the score
 * boundary, recorded as they behave TODAY. No microphone, separator or pitch model is involved. Each
 * BASELINE assertion is wrong on purpose; the comment beside it names the value phase 1/2 should flip it to.
 */
describe("transcription plan baseline", () => {
  /** Four notes struck together (MIDI 43, 52, 58, 62, a Gm6 voicing) for 180 ms at each of the given times. */
  const strums = (times: number[]) =>
    times.flatMap((time) =>
      [43, 52, 58, 62].map((midi) => ({ midi, time, duration: 0.18, velocity: 0.7 })),
    );
  /** How many distinct moments something is struck in the written parts. */
  const attacks = (score: ReturnType<typeof songScore>) =>
    new Set(score.parts.flatMap((p) => p.notes.map((n) => n.start))).size;
  const names = (score: ReturnType<typeof songScore>) => score.parts.map((p) => p.name);

  /** A tiny independent Standard MIDI File reader: header, time signature, tempo and note-on ticks per track. */
  function readMidi(bytes: Uint8Array) {
    const u32 = (at: number) =>
      ((bytes[at]! << 24) | (bytes[at + 1]! << 16) | (bytes[at + 2]! << 8) | bytes[at + 3]!) >>> 0;
    const u16 = (at: number) => (bytes[at]! << 8) | bytes[at + 1]!;
    expect(String.fromCharCode(...bytes.slice(0, 4))).toBe("MThd");
    const ppq = u16(12);
    const tracks: { ons: { tick: number; pitch: number }[]; timeSignatures: string[]; tempos: number[] }[] = [];
    let at = 8 + u32(4);
    while (at < bytes.length) {
      expect(String.fromCharCode(...bytes.slice(at, at + 4))).toBe("MTrk");
      const end = at + 8 + u32(at + 4);
      at += 8;
      const track = { ons: [] as { tick: number; pitch: number }[], timeSignatures: [] as string[], tempos: [] as number[] };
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
          if (type === 0x58) track.timeSignatures.push(`${bytes[at]}/${2 ** bytes[at + 1]!}`);
          if (type === 0x51) track.tempos.push((bytes[at]! << 16) | (bytes[at + 1]! << 8) | bytes[at + 2]!);
          at += len;
          continue;
        }
        if (bytes[at]! & 0x80) status = bytes[at++]!;
        const kind = status & 0xf0;
        if (kind === 0x90 && bytes[at + 1]! > 0) track.ons.push({ tick, pitch: bytes[at]! });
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

    it("one instrument playing chords keeps one attack of four", () => {
      expect(attacks(songScore(even, null, null, { layout: "chords" }))).toBe(1); // BASELINE: wrong today, phase 1/2 flips this to 4
      expect(attacks(songScore(syncopated, null, null, { layout: "chords" }))).toBe(1); // BASELINE: wrong today, phase 1/2 flips this to 4
      const parts = songScore(even, null, null, { layout: "chords" }).parts;
      expect(parts.map((p) => p.notes.length)).toEqual([1, 3]); // the Gm6 held once: D above middle C, three notes below
    });

    it("the piano layout keeps all four attacks, and so does the syncopated pattern", () => {
      const piano = songScore(even, null, null, { layout: "piano" });
      expect(attacks(piano)).toBe(4);
      expect(piano.tempo).toBe(120);
      expect(piano.meter).toEqual({ beats: 4, beatType: 4 });
      const syncopatedPiano = songScore(syncopated, null, null, { layout: "piano" });
      expect(attacks(syncopatedPiano)).toBe(4);
      // The pulse found is 80 BPM (a beat of 0.75 s), not 120: the pattern lands on ticks 0, 12, 18 and 24.
      expect(syncopatedPiano.tempo).toBe(80);
      expect([...new Set(syncopatedPiano.parts[0]!.notes.map((n) => n.start))]).toEqual([0, 12, 18, 24]);
    });

    it("Auto writes a Melody and a Bass, not one instrument", () => {
      const auto = songScore(even, null, null, { layout: "auto" });
      expect(names(auto)).toEqual(["Melody", "Bass"]); // BASELINE: wrong today (an extra bassist), phase 1 flips this to one chord instrument
      expect(attacks(auto)).toBe(4);
      expect(names(songScore(syncopated, null, null, { layout: "auto" }))).toEqual(["Melody", "Bass"]); // BASELINE: same, phase 1
    });
  });

  describe("swing is lost in MIDI", () => {
    // 16 beats at 120 BPM: a note on every beat and another 333 ms after it (a triplet-swung eighth).
    const swung = Array.from({ length: 16 }, (_, i) =>
      [0, 0.333].map((offset) => ({ midi: 60 + (i % 5), time: i * 0.5 + offset, duration: 0.12, velocity: 0.7 })),
    ).flat();
    const score = songScore(swung, null, null, { layout: "line" });

    it("the score detects swing and writes straight eighths", () => {
      expect(score.swing).toBe(true);
      expect(score.tempo).toBe(120);
      expect(score.parts[0]!.notes.slice(0, 4).map((n) => n.start)).toEqual([0, 6, 12, 18]); // twelve ticks a beat
      // Odd but recorded: the meter found for this unbarred line is 2/4, not 4/4.
      expect(score.meter).toEqual({ beats: 2, beatType: 4 });
    });

    it("toMidiTracks places the second attack 250 ms after the beat", () => {
      const notes = toMidiTracks(score)[0]!.notes as { beat: number }[];
      const beatSeconds = 60 / score.tempo;
      expect(notes[0]!.beat).toBe(0);
      expect(notes[1]!.beat * beatSeconds).toBeCloseTo(0.25, 6); // BASELINE: wrong today, a performance export should give 0.333
    });

    it("the real MIDI writer keeps that tick position and declares 4/4 whatever the score's meter", () => {
      const midi = readMidi(toMidi({ tracks: toMidiTracks(score) as never, bpm: score.tempo }));
      expect(midi.ppq).toBe(MIDI_PPQ);
      const ons = midi.tracks[1]!.ons;
      expect(ons.slice(0, 4).map((o) => o.tick)).toEqual([0, 240, 480, 720]);
      expect(ons[1]!.tick / MIDI_PPQ * 0.5).toBeCloseTo(0.25, 6); // BASELINE: 240 ticks today; a performance export wants 320 (333 ms)
      expect(midi.tracks[0]!.tempos).toEqual([500_000]);
      expect(midi.tracks[0]!.timeSignatures).toEqual(["4/4"]); // BASELINE: the score says 2/4; the writer is not given its meter, phase 2 passes it
    });

    it("a 3/4 score is written as 4/4 when its meter is not passed", () => {
      const waltz = songScore(swung, null, null, { layout: "line", meter: { beats: 3, beatType: 4 } });
      expect(waltz.meter).toEqual({ beats: 3, beatType: 4 });
      const tracks = toMidiTracks(waltz) as never;
      expect(readMidi(toMidi({ tracks, bpm: waltz.tempo })).tracks[0]!.timeSignatures).toEqual(["4/4"]); // BASELINE: wrong today, desired 3/4
      expect(readMidi(toMidi({ tracks, bpm: waltz.tempo, meter: "3/4" })).tracks[0]!.timeSignatures).toEqual(["3/4"]);
    });
  });
});
