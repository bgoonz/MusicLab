import { readFileSync } from "node:fs";
import { ExcerptSchema } from "@practice-lab/protocol";
import { describe, expect, it } from "vitest";
import {
  hasGuitarProHeader,
  parseGuitarPro as readGuitarPro,
} from "./guitar-pro";
import { excerptFrom, type ParsedPart, type ParsedScore } from "./musicxml";
import { readScoreFile, scoreFormatOf } from "./read-score";

/** A read tab with its notes as they sound, which is how these tests spell them (they are written an octave up). */
const asHeard = (score: ParsedScore): ParsedScore => ({
  ...score,
  parts: score.parts.map(({ transpose, ...part }) => ({
    ...part,
    notes: part.notes.map((note) => ({
      ...note,
      pitches: note.pitches.map((pitch) => pitch + (transpose ?? 0)),
    })),
  })),
});
const parseGuitarPro = async (...args: Parameters<typeof readGuitarPro>) =>
  asHeard(await readGuitarPro(...args));

// Fixtures: riff.gp3/.gp4/.gp5 are written by make-gp-fixtures.py (pyguitarpro), drop-d.gp by
// make-gp7-fixture.mjs (alphaTab's own Guitar Pro 7 writer). See those files for the music.
const fixture = (name: string) =>
  new Uint8Array(readFileSync(new URL(`./fixtures/${name}`, import.meta.url)));
const asFile = (name: string, bytes: Uint8Array) => ({
  name,
  size: bytes.length,
  arrayBuffer: async () => bytes.slice().buffer as ArrayBuffer,
});
const summary = (part: ParsedPart) =>
  part.notes.map((n) => [n.start, n.length, n.pitches, n.frets]);

describe("Guitar Pro 3, 4 and 5", () => {
  for (const format of ["gp3", "gp4", "gp5"] as const) {
    it(`reads riff.${format}: bars, meter, tempo, tracks, tuning and capo`, async () => {
      const score = await parseGuitarPro(fixture(`riff.${format}`));
      expect(score.title).toBe("GP Riff");
      // The drum track is left out.
      expect(score.parts.map((p) => p.name)).toEqual(["Lead Guitar", "Bass"]);
      const [guitar, bass] = score.parts;
      expect(
        guitar!.measures.map((m) => [
          m.number,
          m.start,
          m.length,
          `${m.meter.beats}/${m.meter.unit}`,
          m.clef,
        ]),
      ).toEqual([
        ["1", 0, 4, "4/4", "treble"],
        ["2", 4, 3, "3/4", "treble"],
        ["3", 7, 3, "3/4", "treble"],
        ["4", 10, 3, "3/4", "treble"],
      ]);
      if (format !== "gp3")
        expect(guitar!.measures.map((m) => m.key)).toEqual([
          "G",
          "G",
          "G",
          "G",
        ]); // GP3 keeps the key elsewhere
      expect(guitar!.tempoMarks).toEqual([
        { start: 0, bpm: 100 },
        { start: 4, bpm: 140 },
      ]);
      expect(guitar).toMatchObject({
        tuning: [40, 45, 50, 55, 59, 64],
        capo: 2,
      });
      expect(bass).toMatchObject({ tuning: [28, 33, 38, 43] });
      expect(bass!.capo).toBeUndefined();
      expect(summary(bass!).slice(0, 3)).toEqual([
        [0, 4, [31], [{ string: 4, fret: 3 }]],
        [4, 2, [31], [{ string: 4, fret: 3 }]],
        [6, 1, [35], [{ string: 3, fret: 2 }]],
      ]);

      expect(summary(guitar!)).toEqual([
        // A chord: pitches low to high, frets alongside (the capo is on 2, frets count from it).
        [
          0,
          1,
          [45, 49, 69],
          [
            { string: 6, fret: 3 },
            { string: 5, fret: 2 },
            { string: 1, fret: 3 },
          ],
        ],
        [1, 1, [64], [{ string: 3, fret: 7, bend: 2 }]], // a full bend is a whole step
        [2, 0.5, [66], [{ string: 2, fret: 5, hammer: true }]], // to a higher fret: hammer-on
        [2.5, 0.5, [68], [{ string: 2, fret: 7, pull: true }]], // to a lower fret: pull-off
        [3, 0.5, [66], [{ string: 2, fret: 5 }]],
        [3.5, 0.5, [71], [{ string: 1, fret: 5, slide: true }]],
        [4, 1, [73], [{ string: 1, fret: 7 }]],
        // Tied over the bar line into one note; the vibrato on its tied end is kept.
        [5, 3, [57], [{ string: 4, fret: 5, vibrato: true }]],
        [8, 1, [47], [{ string: 5, fret: 0, mute: true }]],
        [
          9,
          1,
          [45],
          [
            {
              string: 6,
              fret: 3,
              ...(format === "gp3" ? {} : { palmMute: true }),
            },
          ],
        ], // GP3 has no palm mute
        [10, 1, [78], [{ string: 1, fret: 12, harmonic: true }]], // sounding pitch of the harmonic
        // A triplet; its grace note takes no time and is left out.
        [11, 0.333333, [59], [{ string: 3, fret: 2 }]],
        [11.333333, 0.333333, [61], [{ string: 3, fret: 4 }]],
        [11.666667, 0.333333, [62], [{ string: 3, fret: 5 }]],
      ]);
      expect(guitar!.notes[0]!.fingers).toEqual(
        format === "gp3" ? undefined : [2, 1, 3],
      );
      expect(guitar!.notes.map((n) => n.measure)).toEqual([
        0, 0, 0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 3, 3,
      ]);
    });
  }

  it("makes excerpts in the same shape as MusicXML", async () => {
    const score = await parseGuitarPro(fixture("riff.gp5"));
    const excerpt = ExcerptSchema.parse(
      excerptFrom(score.parts[0]!, "GP Riff, bars 2–3", 1, 2),
    );
    expect(excerpt).toMatchObject({
      part: "Lead Guitar",
      clef: "treble",
      tempo: 140,
      tempoMarks: [],
      tuning: [40, 45, 50, 55, 59, 64],
      capo: 2,
    });
    expect(excerpt.measures.map((m) => [m.number, m.start, m.length])).toEqual([
      ["2", 0, 3],
      ["3", 3, 3],
    ]);
    expect(excerpt.notes.map((n) => [n.start, n.length, n.frets])).toEqual([
      [0, 1, [{ string: 1, fret: 7 }]],
      [1, 3, [{ string: 4, fret: 5, vibrato: true }]],
      [4, 1, [{ string: 5, fret: 0, mute: true }]],
      [5, 1, [{ string: 6, fret: 3, palmMute: true }]],
    ]);
  });
});

describe("Guitar Pro 7 (.gp)", () => {
  it("reads drop D tuning, the key, a second voice, ties, bends and a shift slide", async () => {
    const score = await parseGuitarPro(fixture("drop-d.gp"));
    expect(score.title).toBe("Drop D Riff");
    const [guitar] = score.parts;
    expect(guitar).toMatchObject({
      name: "Rhythm Guitar",
      tuning: [38, 45, 50, 55, 59, 64],
      tempoMarks: [{ start: 0, bpm: 90 }],
    });
    expect(guitar!.capo).toBeUndefined();
    expect(
      guitar!.measures.map((m) => [m.number, m.start, m.length, m.key]),
    ).toEqual([
      ["1", 0, 4, "Em"],
      ["2", 4, 4, "Em"],
    ]);
    expect(summary(guitar!)).toEqual([
      [0, 0.5, [38], [{ string: 6, fret: 0 }]],
      [0.5, 0.5, [53], [{ string: 4, fret: 3, hammer: true }]],
      [1, 0.5, [55], [{ string: 4, fret: 5, pull: true }]],
      [1.5, 0.5, [53], [{ string: 4, fret: 3 }]],
      [
        2,
        1,
        [38, 45, 50],
        [
          { string: 6, fret: 0 },
          { string: 5, fret: 0 },
          { string: 4, fret: 0 },
        ],
      ],
      [3, 0.5, [62], [{ string: 3, fret: 7, bend: 1 }]], // a half-step bend
      [3.5, 1.5, [64], [{ string: 2, fret: 5, vibrato: true }]], // tied into bar 2
      [4, 2, [38], [{ string: 6, fret: 0 }]], // the second voice
      [5, 1, [71], [{ string: 1, fret: 7, slide: true }]],
      [6, 2, [73], [{ string: 1, fret: 9 }]],
    ]);
  });
});

describe("choosing the reader", () => {
  it("says what it leaves out: repeats, grace notes, let ring, tapping, artificial harmonics, whammy bar", async () => {
    const part = (await parseGuitarPro(fixture("extras.gp"))).parts[0]!;
    expect(part.skipped).toEqual([
      "repeats (bars play once, in order)",
      "1 grace note",
      "1 let-ring note",
      "1 tapped note",
      "1 artificial or tapped harmonic",
      "1 whammy-bar dip",
    ]);
    expect(
      (await parseGuitarPro(fixture("riff.gp5"))).parts[0]!.skipped,
    ).toEqual(["1 grace note"]);
    expect(
      (await parseGuitarPro(fixture("drop-d.gp"))).parts[0]!.skipped,
    ).toBeUndefined();
  });

  it("knows Guitar Pro by its header, and a .gp zip from an .mxl zip by what's inside", async () => {
    expect(hasGuitarProHeader(fixture("riff.gp5"))).toBe(true);
    expect(hasGuitarProHeader(fixture("riff.gp3"))).toBe(true);
    expect(
      hasGuitarProHeader(new TextEncoder().encode("BCFZ\u0000\u0000")),
    ).toBe(true);
    expect(hasGuitarProHeader(new TextEncoder().encode("<?xml version"))).toBe(
      false,
    );
    // Named wrongly, each is still read by what it is.
    expect(await scoreFormatOf("song.txt", fixture("riff.gp5"))).toBe(
      "guitar-pro",
    );
    expect(await scoreFormatOf("song.mxl", fixture("drop-d.gp"))).toBe(
      "guitar-pro",
    );
    expect(await scoreFormatOf("song.gp", fixture("melody.mxl"))).toBe(
      "musicxml",
    );
    expect(
      await scoreFormatOf(
        "song.gp",
        new TextEncoder().encode("PK\u0003\u0004 cut short"),
      ),
    ).toBe("guitar-pro"); // its reader explains
    expect(await scoreFormatOf("song.mxl", fixture("melody.mxl"))).toBe(
      "musicxml",
    );
    expect(await scoreFormatOf("song.zip", fixture("melody.mxl"))).toBe(
      "musicxml",
    );
    expect(await scoreFormatOf("song.txt", fixture("melody.musicxml"))).toBe(
      "musicxml",
    );
    expect(await scoreFormatOf("song.gpx", new Uint8Array([1, 2, 3]))).toBe(
      "guitar-pro",
    );
    expect(
      await scoreFormatOf("riff.txt", new TextEncoder().encode("e|--0--|")),
    ).toBe("text-tab");
    expect(
      await scoreFormatOf("riff", new TextEncoder().encode("e|--0--|")),
    ).toBe("text-tab");
  });

  it("reads each kind through readScoreFile", async () => {
    const gp = await readScoreFile(asFile("riff.gp5", fixture("riff.gp5")));
    expect(gp.parts[0]!.notes).toHaveLength(14);
    const gp7 = await readScoreFile(asFile("drop-d.gp", fixture("drop-d.gp")));
    expect(gp7.title).toBe("Drop D Riff");
    const xml = await readScoreFile(
      asFile("melody.musicxml", fixture("melody.musicxml")),
    );
    expect(xml.title).toBe("Little Tune & Friends");
    const tab = await readScoreFile(
      asFile(
        "Smoke Riff.txt",
        new TextEncoder().encode(
          "e|-----|\nB|-----|\nG|-----|\nD|-0-3-|\nA|-----|\nE|-----|\n",
        ),
      ),
    );
    expect(tab).toMatchObject({
      title: "Smoke Riff",
      parts: [{ name: "Text tab" }],
    });
  });

  it("explains files it can't read", async () => {
    const damaged = new Uint8Array([
      24,
      ...new TextEncoder().encode("FICHIER GUITAR PRO v5.00"),
      0,
      0,
      0,
    ]);
    await expect(readScoreFile(asFile("broken.gp5", damaged))).rejects.toThrow(
      /doesn't look like a Guitar Pro file, or it's damaged/,
    );
    await expect(
      readScoreFile(asFile("notes.gp", new Uint8Array([7, 7, 7, 7, 7, 7]))),
    ).rejects.toThrow(/doesn't look like a Guitar Pro file/);
    await expect(
      readScoreFile(
        asFile("photo.jpg", new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2])),
      ),
    ).rejects.toThrow(/isn't a file Practice Lab can read/);
    await expect(
      readScoreFile(
        asFile("notes.txt", new TextEncoder().encode("Just some words")),
      ),
    ).rejects.toThrow(/No tab found/);
    await expect(
      readScoreFile({
        name: "huge.gp5",
        size: 21 * 1024 * 1024,
        arrayBuffer: async () => new ArrayBuffer(0),
      }),
    ).rejects.toThrow(/too large/);
  });
});
