import { describe, expect, it } from "vitest";
import { prepareExport } from "@practice-lab/protocol";
import { createPdf } from "../../score/pdf";
import { songChart, writtenBars, chordChanges } from "./chart";
import { chordRun, missingCharacters, parseChord, textRun } from "./chart-font";
import {
  accidentals,
  barPieces,
  beamGroups,
  keyFifths,
  keySignatureSteps,
  melodyLine,
  speller,
  staffStep,
  type Piece,
} from "./chart-music";
import {
  amazingGrace,
  greensleeves,
  longTune,
  saints,
  synthetic,
} from "./chart-fixtures";
import type { Meter } from "../types";

const FOUR: Meter = { beats: 4, beatType: 4 };
const THREE: Meter = { beats: 3, beatType: 4 };
const SIX: Meter = { beats: 6, beatType: 8 };

const NAMES = ["C", "D", "E", "F", "G", "A", "B"];
const name = (s: { letter: number; alter: number }) =>
  NAMES[s.letter]! + (s.alter > 0 ? "#".repeat(s.alter) : "b".repeat(-s.alter));
/** Pieces as "start+length" with ~ for a tie on and r for a rest. */
const shape = (pieces: Piece[]) =>
  pieces
    .map(
      (p) =>
        `${p.pitches.length ? "" : "r"}${p.start}+${p.length}${p.tie ? "~" : ""}`,
    )
    .join(" ");
const note = (start: number, end: number, tied = false, tie = false) => ({
  start,
  end,
  pitches: [60],
  tied,
  tie,
});

describe("spelling", () => {
  it("names chromatic notes the usual way in C", () => {
    const s = speller(0);
    expect([61, 63, 66, 68, 70].map((m) => name(s(m)))).toEqual([
      "C#",
      "Eb",
      "F#",
      "Ab",
      "Bb",
    ]);
  });
  it("writes flats in flat keys and sharps in sharp keys, plain names before double accidentals", () => {
    const db = speller(-5);
    expect([61, 63, 66, 69, 71].map((m) => name(db(m)))).toEqual([
      "Db",
      "Eb",
      "Gb",
      "A",
      "Cb",
    ]);
    const fs = speller(6);
    expect([66, 65, 70].map((m) => name(fs(m)))).toEqual(["F#", "E#", "A#"]);
    expect(name(speller(-7)(64))).toBe("Fb");
  });
  it("raises the seventh in a minor key", () => {
    expect(name(speller(0, 9)(68))).toBe("G#");
    expect(name(speller(-3, 0)(71))).toBe("B");
  });
  it("puts octaves with the letter (C flat 5 is B4's sound)", () => {
    const n = speller(-7)(71);
    expect(name(n)).toBe("Cb");
    expect(n.octave).toBe(5);
    expect(staffStep({ letter: 0, alter: 0, octave: 4 })).toBe(-2);
    expect(staffStep({ letter: 3, alter: 0, octave: 5 })).toBe(8);
  });
  it("places key signatures in the usual order", () => {
    expect(keySignatureSteps(2).map((k) => k.step)).toEqual([8, 5]);
    expect(keySignatureSteps(-3).map((k) => k.step)).toEqual([4, 7, 3]);
    expect(keySignatureSteps(-7)).toHaveLength(7);
    expect(
      keyFifths({ tonic: 9, mode: "minor", name: "", confidence: 1 }),
    ).toBe(0);
    expect(
      keyFifths({ tonic: 1, mode: "major", name: "", confidence: 1 }),
    ).toBe(-5);
  });
});

describe("key signatures", () => {
  it("writes F# major in sharps, as the app names it, and Eb minor in flats", () => {
    const of = (tonic: number, mode: "major" | "minor") =>
      keyFifths({ tonic, mode, name: "", confidence: 1 });
    expect(of(6, "major")).toBe(6);
    expect(of(3, "minor")).toBe(-6);
    expect(of(1, "major")).toBe(-5);
    expect(of(6, "minor")).toBe(3);
  });
});

describe("accidentals", () => {
  it("follow the key signature and last for the bar", () => {
    const a = accidentals(1); // G major: F#
    const s = speller(1);
    expect(a.note(s(66))).toBeNull(); // F# from the key
    expect(a.note({ letter: 3, alter: 0, octave: 4 })).toBe(0); // F natural
    expect(a.note({ letter: 3, alter: 0, octave: 4 })).toBeNull(); // still natural in the bar
    expect(a.note(s(66))).toBe(1); // back to sharp needs the sign
    a.bar();
    expect(a.note(s(66))).toBeNull();
  });
  it("show none on a note tied over the bar line, and again on a new note after it", () => {
    const a = accidentals(0);
    const sharp = { letter: 3, alter: 1, octave: 4 };
    const natural = { letter: 3, alter: 0, octave: 4 };
    expect(a.note(sharp, true)).toBeNull();
    expect(a.note(sharp)).toBe(1); // the tied-over sign was the tied note's alone
    expect(a.note(sharp)).toBeNull();
    a.bar();
    expect(a.note(sharp, true)).toBeNull();
    expect(a.note(natural)).toBe(0); // a natural after it, to be sure
    // Tied inside the bar, the sign printed before the tie holds.
    a.bar();
    expect(a.note(sharp)).toBe(1);
    expect(a.note(sharp, true)).toBeNull();
    expect(a.note(sharp)).toBeNull();
    // The key's own sharp needs none.
    const g = accidentals(1);
    expect(g.note(sharp, true)).toBeNull();
    expect(g.note(sharp)).toBeNull();
  });
});

describe("splitting durations", () => {
  it("shows the beat under a note that starts off it", () => {
    expect(shape(barPieces([note(6, 18)], FOUR))).toBe(
      "r0+6 6+6~ 12+6 r18+6 r24+24",
    );
  });
  it("shows the middle of a 4/4 bar, except a half note on beat 2", () => {
    expect(shape(barPieces([note(12, 48)], FOUR))).toBe("r0+12 12+12~ 24+24");
    expect(
      shape(barPieces([note(0, 12), note(12, 36), note(36, 48)], FOUR)),
    ).toBe("0+12 12+24 36+12");
    expect(shape(barPieces([note(12, 30)], FOUR))).toBe(
      "r0+12 12+12~ 24+6 r30+6 r36+12",
    );
  });
  it("lets a half note sit on beat 2 of 3/4 and a quarter on the second eighth of 6/8", () => {
    expect(shape(barPieces([note(0, 12), note(12, 36)], THREE))).toBe(
      "0+12 12+24",
    );
    expect(shape(barPieces([note(0, 6), note(6, 18), note(18, 36)], SIX))).toBe(
      "0+6 6+12 18+18",
    );
    expect(barPieces([note(18, 36)], SIX)[0]).toMatchObject({
      value: 12,
      dots: 1,
      pitches: [],
    });
  });
  it("writes dotted values whole and fills an empty bar with a centred rest", () => {
    const dotted = barPieces([note(0, 36), note(36, 48)], FOUR);
    expect(dotted[0]).toMatchObject({ value: 24, dots: 1 });
    expect(barPieces([], THREE)).toEqual([
      expect.objectContaining({ wholeBar: true, length: 36 }),
    ]);
  });
  it("writes triplets in a beat and across two beats", () => {
    const inBeat = barPieces([note(0, 4), note(4, 8), note(8, 12)], FOUR);
    expect(inBeat.slice(0, 3).map((p) => [p.value, p.tuplet?.length])).toEqual([
      [6, 12],
      [6, 12],
      [6, 12],
    ]);
    const across = barPieces([note(0, 8), note(8, 16), note(16, 24)], FOUR);
    expect(across.slice(0, 3).map((p) => [p.value, p.tuplet?.length])).toEqual([
      [12, 24],
      [12, 24],
      [12, 24],
    ]);
  });
  it("starts a pickup bar part way, with no rests before it", () => {
    expect(shape(barPieces([note(36, 48)], FOUR, 36))).toBe("36+12");
  });
  it("cuts overlapping notes into one line and keeps chords", () => {
    const line = melodyLine([
      { start: 0, length: 24, midi: 64 },
      { start: 0, length: 24, midi: 60 },
      { start: 12, length: 12, midi: 67 },
    ]);
    expect(line).toEqual([
      { start: 0, end: 12, pitches: [60, 64] },
      { start: 12, end: 24, pitches: [67] },
    ]);
  });
});

describe("beams", () => {
  const eighths = (n: number) =>
    barPieces(
      Array.from({ length: n }, (_, i) => note(i * 6, i * 6 + 6)),
      FOUR,
    );
  it("join four plain eighths in each half of a 4/4 bar", () => {
    expect(beamGroups(eighths(8), FOUR)).toEqual([
      [0, 1, 2, 3],
      [4, 5, 6, 7],
    ]);
  });
  it("group by beat in 3/4 and by dotted quarter in 6/8", () => {
    const three = barPieces(
      Array.from({ length: 6 }, (_, i) => note(i * 6, i * 6 + 6)),
      THREE,
    );
    expect(beamGroups(three, THREE)).toEqual([
      [0, 1],
      [2, 3],
      [4, 5],
    ]);
    const six = barPieces(
      Array.from({ length: 6 }, (_, i) => note(i * 6, i * 6 + 6)),
      SIX,
    );
    expect(beamGroups(six, SIX)).toEqual([
      [0, 1, 2],
      [3, 4, 5],
    ]);
  });
  it("break at rests and leave sixteenths with eighths in their beat", () => {
    const pieces = barPieces([note(0, 9), note(9, 12), note(18, 24)], FOUR);
    expect(beamGroups(pieces, FOUR)).toEqual([[0, 1]]);
  });
});

describe("repeats", () => {
  it("fold a repeated strain into first and second endings", () => {
    const bars = writtenBars(greensleeves(), "lead", melodyOf(greensleeves()));
    expect(bars[0]).toMatchObject({ bar: -1 });
    expect(bars[1]).toMatchObject({ bar: 0, repeatStart: true });
    expect(bars.find((b) => b.bar === 7)).toMatchObject({
      repeatEnd: true,
      ending: { label: "1." },
    });
    expect(bars.find((b) => b.bar === 15)).toMatchObject({
      ending: { label: "2.", open: true },
    });
    expect(bars.some((b) => b.bar >= 8 && b.bar < 15)).toBe(false);
    expect(bars[bars.length - 1]!.end).toBe("final");
  });
  it("never fold two sections with different names, though their chords are the same", () => {
    const score = synthetic();
    const label = (first: string, second: string) => ({
      ...score,
      sections: score.sections.map((s, i) =>
        i < 2 ? { ...s, label: [first, second][i]! } : s,
      ),
    });
    const apart = writtenBars(label("Verse", "Chorus"), "chart");
    expect(apart.map((b) => b.bar)).toEqual(
      Array.from({ length: score.bars }, (_, i) => i),
    );
    expect(apart.find((b) => b.bar === 8)!.section).toMatchObject({
      name: "Chorus",
    });
    const same = writtenBars(label("Verse 1", "Verse 2"), "chart");
    expect(same[0]!.repeatStart).toBe(true);
    expect(same.length).toBeLessThan(score.bars);
  });
  it("fold chord charts by their chords and write different strains out", () => {
    const chart = writtenBars(synthetic(), "chart");
    expect(chart.filter((b) => b.ending).map((b) => b.ending!.label)).toEqual([
      "1.",
      "2.",
    ]);
    const saintsBars = writtenBars(saints(), "lead", melodyOf(saints()));
    expect(saintsBars.some((b) => b.repeatStart)).toBe(false);
    expect(saintsBars.find((b) => b.bar === 7)!.end).toBe("double");
  });
  it("drop a chord symbol that repeats the one sounding", () => {
    expect(
      chordChanges({
        ...saints(),
        chords: [
          { start: 0, text: "F" },
          { start: 48, text: "F" },
          { start: 96, text: "C" },
        ],
      }),
    ).toEqual([
      { start: 0, text: "F" },
      { start: 96, text: "C" },
    ]);
  });
});

/** The per-bar melody signature writtenBars compares, as songChart builds it. */
function melodyOf(score: ReturnType<typeof saints>) {
  const out = new Map<number, string>();
  const bt = (score.meter.beats * 48) / score.meter.beatType;
  for (const n of score.parts[0]!.notes) {
    const b = Math.floor(n.start / bt);
    out.set(b, `${out.get(b) ?? ""}${n.start - b * bt}:${n.length}:${n.midi},`);
  }
  return out;
}

describe("chord symbols", () => {
  it("read the usual spellings", () => {
    expect(parseChord("Bbm7b5")).toMatchObject({
      root: "B",
      accidental: "b",
      quality: "hdim",
      number: "7",
    });
    expect(parseChord("C#maj9/G#")).toMatchObject({
      quality: "maj",
      number: "9",
      bass: { root: "G", accidental: "#" },
    });
    expect(parseChord("F7(#9,b13)")).toMatchObject({
      number: "7",
      alterations: ["#9", "b13"],
    });
    expect(parseChord("Ebsus4")).toMatchObject({ alterations: ["sus"] });
    expect(parseChord("Bbm(maj7)")).toMatchObject({
      quality: "-",
      majorSeventh: true,
      number: "7",
    });
    expect(parseChord("C6/9")).toMatchObject({ number: "6/9" });
    expect(parseChord("N.C.")).toMatchObject({ literal: "N.C." });
    expect(parseChord("Ddim7")).toMatchObject({ quality: "dim", number: "7" });
  });
  it("draw jazz and plain styles, wider with more to say", () => {
    const plain = chordRun("C");
    const minor = chordRun("C-7");
    expect(minor.width).toBeGreaterThan(plain.width);
    expect(chordRun("Cmaj7", "text").width).toBeGreaterThan(
      chordRun("Cmaj7", "jazz").width,
    );
    expect(chordRun("G7(b9#11)/Db").glyphs.length).toBeGreaterThan(8);
  });
});

describe("text", () => {
  it("draws accented capitals and falls back for letters the script lacks", () => {
    expect(missingCharacters("ÉLAN ZOË ŁÓDŹ Ő")).toEqual([]);
    expect(missingCharacters("日本")).toEqual(["日", "本"]);
    expect(textRun("AV").width).toBeLessThan(
      textRun("A").width + textRun("V").width,
    );
  });
});

describe("songChart", () => {
  it("puts a short tune on one page, four bars a line, with the pickup first", () => {
    const chart = songChart(saints(), {
      view: "lead",
      composer: "Traditional",
    });
    expect(chart.pages).toBe(1);
    expect(chart.width).toBe(612);
    expect(chart.lines[0]!.bars).toEqual([-1, 0, 1, 2, 3]);
    expect(
      chart.lines.every((l) => l.bars.filter((b) => b >= 0).length <= 4),
    ).toBe(true);
  });
  it("starts sections on a new line and uses A4 when asked", () => {
    const chart = songChart(synthetic(), { view: "chart", size: "a4" });
    expect(chart.width).toBeCloseTo(595.28);
    const starts = chart.lines.map((l) => l.bars[0]);
    expect(starts).toEqual(expect.arrayContaining([16, 24]));
  });
  it("flows a long chart onto more pages", () => {
    const chart = songChart(longTune(100), { view: "lead" });
    expect(chart.pages).toBeGreaterThan(1);
    expect(chart.lines[chart.lines.length - 1]!.page).toBe(chart.pages - 1);
    expect(() => chart.svg(chart.pages)).toThrow(RangeError);
  });
  it("escapes the title in the SVG", () => {
    const chart = songChart(
      { ...amazingGrace(), title: `Tom & "Jerry" <b>` },
      { view: "chart" },
    );
    const svg = chart.svg(0);
    expect(svg).toContain(
      "<title>Tom &amp; &quot;Jerry&quot; &lt;b&gt;</title>",
    );
    expect(svg).not.toContain("<b>");
    expect(svg.startsWith("<svg")).toBe(true);
  });
  it("makes a PDF that lab.export accepts, under 1 MB, with each glyph stored once", () => {
    for (const view of ["chart", "lead"] as const) {
      const bytes = songChart(longTune(100), { view, composer: "Me" }).pdf();
      expect(bytes.length).toBeLessThan(1_000_000);
      const result = prepareExport({ name: "Chart", type: "pdf", data: bytes });
      expect(result.ok).toBe(true);
    }
    const text = String.fromCharCode(
      ...songChart(saints(), { view: "lead" }).pdf(),
    );
    const forms = text.match(/\/Subtype \/Form/g)!.length;
    const uses = text.match(/ Do\n/g)!.length;
    expect(uses).toBeGreaterThan(forms * 2);
  });
  it("draws the same marks in the SVG and the PDF", () => {
    const chart = songChart(greensleeves(), { view: "lead" });
    const uses = (chart.svg(0).match(/<use /g) ?? []).length;
    const text = String.fromCharCode(...chart.pdf());
    expect((text.match(/ Do\n/g) ?? []).length).toBe(uses);
  });
  it("engraves a 100-bar lead sheet well under 200 ms", () => {
    songChart(longTune(100), { view: "lead" });
    const t0 = performance.now();
    const chart = songChart(longTune(100), { view: "lead" });
    for (let p = 0; p < chart.pages; p++) chart.svg(p);
    chart.pdf();
    expect(performance.now() - t0).toBeLessThan(200);
  });
  it("keeps every mark on the page", () => {
    for (const make of [
      saints,
      greensleeves,
      amazingGrace,
      () => synthetic(-2),
      () => longTune(100),
    ])
      for (const view of ["chart", "lead"] as const) {
        const chart = songChart(
          { ...make(), title: "A Very Long Title ".repeat(8) },
          { view, keyFifths: make === saints ? undefined : undefined },
        );
        for (let p = 0; p < chart.pages; p++) {
          const svg = chart.svg(p);
          for (const m of svg.matchAll(/matrix\(([^)]*)\)/g)) {
            const [, , , , x, y] = m[1]!.split(" ").map(Number);
            expect(x).toBeGreaterThanOrEqual(20);
            expect(x).toBeLessThanOrEqual(chart.width - 20);
            expect(y).toBeGreaterThanOrEqual(20);
            expect(y).toBeLessThanOrEqual(chart.height - 15);
          }
        }
      }
  });
  it("writes a lead sheet with no melody as a chord chart, and a bass melody in the bass clef", () => {
    const none = songChart({ ...saints(), parts: [] }, { view: "lead" });
    expect(none.svg(0)).toContain("<use");
    const low = saints();
    low.parts = [
      {
        ...low.parts[0]!,
        clef: "bass",
        notes: low.parts[0]!.notes.map((n) => ({ ...n, midi: n.midi - 24 })),
      },
    ];
    expect(songChart(low, { view: "lead" }).pages).toBe(1);
  });
  it("takes the tune from its own part when that is in the bass clef", () => {
    const song = saints();
    const tune = {
      ...song.parts[0]!,
      clef: "bass" as const,
      notes: song.parts[0]!.notes.map((n) => ({ ...n, midi: n.midi - 24 })),
    };
    const others = {
      name: "Instruments",
      clef: "treble" as const,
      notes: [{ start: 0, length: 48, midi: 72 }],
    };
    const page = (parts: typeof song.parts) =>
      songChart({ ...song, parts }, { view: "lead" }).svg(0);
    const alone = page([tune]);
    expect(page([tune, others])).toBe(alone);
    // A part named by its instrument: a voice sings the tune.
    const guitar = { ...others, name: "Guitar", instrument: "acoustic_guitar" };
    const voice = { ...tune, name: "Voice", instrument: "voice" };
    expect(page([guitar, voice])).toBe(alone);
  });
  it("says at the top when the sixteenths are swung", () => {
    const top = (score: ReturnType<typeof saints>, style?: string) =>
      songChart(
        { ...saints(), swing: false, ...score },
        { view: "lead", ...(style === undefined ? {} : { style }) },
      ).svg(0);
    const song = { ...saints(), swing: false };
    expect(top({ ...song, swing16: true })).toBe(top(song, "Swung 16ths"));
    expect(top({ ...song, swing16: true })).not.toBe(top(song));
  });
});

describe("lab.pdf shapes", () => {
  it("store an outline once and draw it through a matrix", () => {
    const pdf = createPdf();
    const id = pdf.defineShape("M0 0h10v10h-10z");
    pdf
      .useShape(id, [2, 0, 0, -2, 50, 60])
      .useShape(id, [1, 0, 0, 1, 0, 0], { fill: "#f00" });
    const text = String.fromCharCode(...pdf.bytes());
    expect(text).toContain("/XObject << /S0 ");
    expect(text).toContain("2 0 0 -2 50 60 cm\n/S0 Do");
    expect(text).toContain("1 0 0 rg");
    expect(text.match(/\/Subtype \/Form/g)).toHaveLength(1);
    expect(
      prepareExport({ name: "x", type: "pdf", data: pdf.bytes() }).ok,
    ).toBe(true);
    expect(() => pdf.useShape(5, [1, 0, 0, 1, 0, 0])).toThrow(RangeError);
  });
});

describe("songChart with a lead", () => {
  it("draws score.lead, not the first treble part, when the score has one", () => {
    const base = saints();
    const tune = base.parts.find((p) => p.clef === "treble")!;
    // A different tune: the same rhythm, every note a third higher.
    const lead = tune.notes.map((n) => ({ ...n, midi: n.midi + 4 }));
    const withLead = songChart(
      { ...base, lead },
      { view: "lead", size: "letter" },
    ).svg(0);
    const own = songChart(base, { view: "lead", size: "letter" }).svg(0);
    const asPart = songChart(
      { ...base, parts: [{ ...tune, notes: lead }] },
      { view: "lead", size: "letter" },
    ).svg(0);
    expect(withLead).not.toBe(own);
    expect(withLead).toBe(asPart);
  });
});

it("a lead sheet's bar with no melody spreads its chords over the bar", () => {
  const base = saints();
  const last = base.bars;
  const places = (tick: number) => {
    const svg = songChart(
      {
        ...base,
        bars: last + 1,
        sections: [],
        chords: [
          { start: last * 48, text: "Dm7" },
          { start: last * 48 + tick, text: "G7" },
        ],
      },
      { view: "lead" },
    ).svg(0);
    return [...svg.matchAll(/matrix\(([^)]*)\)/g)].map((m) =>
      Number(m[1]!.split(" ")[4]!),
    );
  };
  // Placed by its beat: G7 is further right on beat 4 than on beat 3.
  const three = places(24);
  const moved = places(36)
    .map((x, i) => x - three[i]!)
    .filter((d) => Math.abs(d) > 1);
  expect(moved.length).toBeGreaterThan(0);
  expect(Math.min(...moved)).toBeGreaterThan(5);
});
