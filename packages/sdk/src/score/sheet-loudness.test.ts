import { describe, expect, it } from "vitest";
import { songScore } from "../song/score";
import { barTicks } from "../song/types";
import { toMidiSong, toMusicXML } from "../song/musicxml";
import { noteKey, noteLoudness } from "./sheet-loudness";

const by = (...software: string[]) =>
  `<identification><encoding>${software.map((s) => `<software>${s}</software>`).join("")}</encoding></identification>`;
const BY_US = by("Practice Lab");

const at120 = (midi: number, beat: number, loudness?: number) => ({
  midi,
  time: beat * 0.5,
  duration: 0.45,
  velocity: 0.8,
  ...(loudness === undefined ? {} : { loudness }),
});
/** Four bars: a guitar that is loud, then soft, over a steady bass. */
const band = (loud: boolean) =>
  songScore([], null, null, {
    layout: "band",
    instruments: [
      {
        id: "clean_electric_guitar",
        notes: Array.from({ length: 16 }, (_, b) =>
          at120(64, b, loud ? (b < 8 ? 1 : 0.1) : undefined),
        ),
      },
      {
        id: "electric_bass",
        notes: Array.from({ length: 16 }, (_, b) =>
          at120(40, b, loud ? 0.5 : undefined),
        ),
      },
    ],
    drums: [0, 4, 8, 12].map((b) => ({
      drum: "kick" as const,
      time: b * 0.5,
      strength: 1,
      ...(loud ? { loudness: 0.8 } : {}),
    })),
  });

describe("a score plays with the recording's balance (30 December 2026)", () => {
  it("keeps how loud each part was, at each moment, beside the others", () => {
    const [guitar, bass, drums] = band(true).parts;
    const first = guitar!.notes[0]!.loudness!;
    const last = guitar!.notes.at(-1)!.loudness!;
    const low = bass!.notes[0]!.loudness!;
    expect(first).toBeCloseTo(0.9, 2);
    expect(low).toBeLessThan(first);
    expect(last).toBeLessThan(low);
    expect(last).toBeGreaterThanOrEqual(0.1);
    expect(drums!.hits![0]!.loudness).toBeGreaterThan(low);
  });

  it("writes the same page either way: only the notes' dynamics differ", () => {
    const with_ = toMusicXML(band(true));
    const without = toMusicXML(band(false));
    expect(with_).toMatch(/<note dynamics="/);
    expect(with_.replace(/ dynamics="[\d.]+"/g, "")).toBe(without);
  });

  it("is read back from the MusicXML by part, bar, place and written pitch", () => {
    const score = band(true);
    const loud = noteLoudness(toMusicXML(score));
    const guitar = score.parts[0]!;
    const per = barTicks(score.meter);
    guitar.notes.forEach((n) => {
      const bar = Math.floor((n.start + score.pickup) / per);
      // A guitar is written an octave above how it sounds.
      const key = noteKey(0, bar, (n.start + score.pickup - bar * per) / 48, n.midi + 12);
      expect(loud.get(key)).toBeCloseTo(n.loudness!, 2);
    });
    // The kick, by where it sits: F4.
    expect(loud.get(noteKey(2, 0, 0, 65))).toBeGreaterThan(0);
  });

  it("follows voices, chords and backups, and says nothing for a score with no dynamics", () => {
    const n = (step: string, more = "", attr = "") =>
      `<note${attr}>${more}<pitch><step>${step}</step><octave>4</octave></pitch><duration>2</duration></note>`;
    const score = (attr: string) =>
      `${BY_US}<part-list></part-list><part id="P1"><measure number="1"><attributes><divisions>2</divisions></attributes>${n("C")}${n("E", "", attr)}${n("G", "<chord/>", attr)}<backup><duration>2</duration></backup>${n("A", "", attr)}</measure></part>`;
    const loud = noteLoudness(score(' dynamics="100"'));
    expect([...loud.keys()].sort()).toEqual(
      [64, 67, 69].map((m) => noteKey(0, 0, 0.25, m)).sort(),
    );
    expect(loud.get(noteKey(0, 0, 0.25, 64))).toBeCloseTo(90 / 127, 3);
    expect(noteLoudness(score("")).size).toBe(0);
  });

  it("leaves another program's score as it was, with dynamics on every note or on a few", () => {
    const note = (step: string, attr = "") =>
      `<note${attr}><pitch><step>${step}</step><octave>4</octave></pitch><duration>1</duration></note>`;
    const score = (head: string, ...attrs: string[]) =>
      `<score-partwise>${head}<part-list></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions></attributes>${attrs.map((a) => note("C", a)).join("")}</measure></part></score-partwise>`;
    const forte = ' dynamics="100"';
    const every = [forte, forte, forte, forte];
    const few = [forte, "", ' dynamics="44"', ""];
    // No program named, another's, and ours saved again by another that adds its own name.
    for (const head of ["", by("MuseScore Studio 4.4"), by("Practice Lab", "Finale 27")])
      for (const notes of [every, few])
        expect(noteLoudness(score(head, ...notes)).size).toBe(0);
    expect(noteLoudness(score(BY_US, ...every)).size).toBe(4);
    // A real one of ours, saved by another program: as an imported score.
    const ours = toMusicXML(band(true));
    expect(noteLoudness(ours).size).toBeGreaterThan(0);
    expect(
      noteLoudness(ours.replace("Practice Lab", "MuseScore Studio 4.4")).size,
    ).toBe(0);
  });

  it("the MIDI as played is as loud too", () => {
    const guitar = toMidiSong(band(true), { performance: true }).tracks[0]!
      .notes as { velocity?: number }[];
    expect(guitar[0]!.velocity!).toBeGreaterThan(guitar.at(-1)!.velocity!);
  });
});
