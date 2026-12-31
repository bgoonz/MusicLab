import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { GROOVES } from "../patterns";
import { mulberry32 } from "../../theory/random";
import { arrangeBar } from "../arrange";
import { feelFor } from "../feel";
import {
  grooveSlug,
  parseRecordedGroove,
  recordedBar,
  recordedFillAt,
  type RecordedGroove,
} from "./recorded";
import { samplePath, type ManifestInstrument } from "../../sound/sound-sets";

const SOUNDS = fileURLToPath(
  new URL("../../../../../apps/sandbox/public/sounds/ms-basic/", import.meta.url),
);
const manifest = JSON.parse(readFileSync(`${SOUNDS}manifest.json`, "utf8")) as {
  grooves: Record<string, string>;
  instruments: Record<string, ManifestInstrument>;
};
const load = (name: string) =>
  parseRecordedGroove(
    JSON.parse(readFileSync(`${SOUNDS}${manifest.grooves[name]}`, "utf8")),
  );

const groove: RecordedGroove = {
  groove: "test",
  bpm: 100,
  swing: 0.5,
  bars: [0, 1].map((n) => [
    { beat: 0.01, drum: "kick", velocity: 0.8 },
    { beat: 0.02, drum: "hat", velocity: 0.6 },
    { beat: 1.03 + n / 100, drum: "snare", velocity: 0.85 },
    { beat: 2.5, drum: "hat", velocity: 0.3 },
  ]),
  fills: {
    short: [[{ beat: 3, drum: "snare", velocity: 0.7 }]],
    long: [[{ beat: 2, drum: "tom-high", velocity: 0.8 }]],
  },
};

describe("the shipped recorded grooves", () => {
  it("are listed for grooves the band has, in files that parse", () => {
    const names = Object.keys(manifest.grooves);
    expect(names.length).toBeGreaterThanOrEqual(10);
    for (const name of names) {
      expect(GROOVES[name], name).toBeDefined();
      expect(manifest.grooves[name]).toBe(`grooves/${grooveSlug(name)}.json`);
      const parsed = load(name);
      expect(parsed, name).not.toBeNull();
      expect([4, 8]).toContain(parsed!.bars.length);
      for (const bar of [
        ...parsed!.bars,
        ...parsed!.fills.short,
        ...parsed!.fills.long,
      ]) {
        expect(bar.length, name).toBeGreaterThan(3);
        for (const hit of bar) {
          expect(hit.beat).toBeGreaterThanOrEqual(-0.02);
          expect(hit.beat).toBeLessThan(4);
          expect(hit.velocity).toBeGreaterThan(0);
          expect(hit.velocity).toBeLessThanOrEqual(1);
        }
      }
      // A groove bar has a kick and something on the backbeat; crashes are the arranger's.
      for (const bar of parsed!.bars) {
        expect(
          bar.some((h) => h.drum === "kick"),
          name,
        ).toBe(true);
        expect(
          bar.some((h) => h.drum === "crash"),
          name,
        ).toBe(false);
      }
    }
  });

  it("keep straight grooves straight and shuffles swung", () => {
    expect(load("rock")!.swing).toBe(0);
    expect(load("shuffle")!.swing).toBeGreaterThan(0.7);
  });
});

describe("parseRecordedGroove", () => {
  it("rejects anything that isn't a groove file", () => {
    expect(parseRecordedGroove(null)).toBeNull();
    expect(
      parseRecordedGroove({ version: 2, drums: [], bars: [[]] }),
    ).toBeNull();
    expect(
      parseRecordedGroove({
        version: 1,
        drums: ["kick"],
        bars: [[[0, 3, 0.8]]],
        fills: { short: [], long: [] },
      }),
    ).toBeNull();
    expect(
      parseRecordedGroove({
        version: 1,
        drums: ["cannon"],
        bars: [[[0, 0, 0.8]]],
        fills: { short: [], long: [] },
      }),
    ).toBeNull();
  });
});

describe("recordedBar", () => {
  it("fills at the end of four and eight bars, and crashes after", () => {
    expect(recordedFillAt(groove, 0)).toBeNull();
    expect(recordedFillAt(groove, 3)).toBe("short");
    expect(recordedFillAt(groove, 7)).toBe("long");
    expect(recordedFillAt(groove, 11)).toBeNull();
    expect(recordedFillAt(groove, 15)).toBe("long");
    const next = mulberry32(1);
    expect(recordedBar(groove, { bar: 7, next }).map((h) => h.drum)).toEqual([
      "tom-high",
    ]);
    const after = recordedBar(groove, { bar: 8, next });
    expect(after.some((h) => h.drum === "crash" && h.beat === 0)).toBe(true);
    // The crash takes the place of the hi-hat on the downbeat.
    expect(after.some((h) => h.drum === "hat" && h.beat < 0.1)).toBe(false);
    expect(
      recordedBar(groove, { bar: 7, next, noFill: true }).length,
    ).toBeGreaterThan(1);
  });

  it("plays the bars in order, round and round, without changing them", () => {
    const next = mulberry32(1);
    expect(recordedBar(groove, { bar: 1, next })).toEqual(groove.bars[1]);
    expect(recordedBar(groove, { bar: 2, next })).toEqual(groove.bars[0]);
  });
});

describe("arrangeBar with a recorded groove", () => {
  const base = {
    bar: 1,
    beats: 4,
    segments: [{ symbol: "C7", beat: 0, beats: 4 }],
    next: "F7",
    feel: feelFor("rock"),
    groove: GROOVES.rock!,
    comping: null,
    bass: false as const,
  };
  const drums = (input: Parameters<typeof arrangeBar>[0]) =>
    arrangeBar(input).events.filter((e) => e.role === "drums");

  it("plays the drummer's own timing, untouched by the band's feel", () => {
    const events = drums({ ...base, recorded: groove });
    expect(events.map((e) => [e.beat, e.drum, e.nudge])).toEqual(
      groove.bars[1]!.map((h) => [h.beat, h.drum, 0]),
    );
    for (const [i, event] of events.entries())
      expect(
        Math.abs(event.velocity - groove.bars[1]![i]!.velocity),
      ).toBeLessThanOrEqual(0.03);
  });

  it("is the same every time for the same bar", () => {
    expect(drums({ ...base, recorded: groove })).toEqual(
      drums({ ...base, recorded: groove }),
    );
  });

  it("keeps the written pattern when swing is forced, off 4/4, or with little feel", () => {
    const written = drums(base).length;
    expect(written).toBeGreaterThan(groove.bars[1]!.length);
    expect(drums({ ...base, recorded: groove, swing: 0.5 }).length).toBe(
      drums({ ...base, swing: 0.5 }).length,
    );
    expect(
      drums({ ...base, recorded: groove, humanize: 0 }).every(
        (e) =>
          e.nudge === 0 && Math.abs(e.beat * 2 - Math.round(e.beat * 2)) < 1e-9,
      ),
    ).toBe(true);
    expect(
      drums({ ...base, beats: 3, recorded: groove }).some(
        (e) => e.beat === 0.01,
      ),
    ).toBe(false);
  });

  it("gives the bass the drummer's swing", () => {
    const bass = (recorded?: RecordedGroove) =>
      arrangeBar({
        ...base,
        feel: {
          ...feelFor("rock"),
          swing: 0,
          loose: { drums: 0, bass: 0, comp: 0 },
        },
        bass: "rock",
        recorded,
      }).events.filter(
        (e) => e.role === "bass" && Math.abs((e.beat % 1) - 0.5) < 0.2,
      );
    const straight = bass();
    const swung = bass(groove);
    expect(straight.length).toBeGreaterThan(0);
    expect(swung[0]!.beat).toBeGreaterThan(straight[0]!.beat);
  });
});

describe("the layered instruments", () => {
  it("list files that exist, with the loud first take as the plain sample", () => {
    const layered = Object.entries(manifest.instruments).filter(
      ([, entry]) => entry.layers,
    );
    expect(layered.map(([id]) => id).sort()).toEqual([
      "acoustic-bass",
      "bassoon",
      "electric-bass",
      "electric-guitar",
      "flute",
      "french-horn",
      "oboe",
      "strings",
      "trombone",
      "tuba",
      "viola",
      "violin",
    ]);
  });

  // Every set a musician can choose (Settings › Instrument sounds), the defaults included.
  const sets = Object.entries(manifest.instruments).flatMap(([id, entry]) => [
    [id, entry.set ?? "default", entry] as const,
    ...Object.entries(entry.sets ?? {}).map(
      ([set, value]) => [id, set, value] as const,
    ),
  ]);

  it.each(sets)("%s, %s: every file is there", (id, _set, entry) => {
    for (const note of entry.notes)
      expect(
        existsSync(`${SOUNDS}${samplePath(id, entry, note)}`),
        `${note}`,
      ).toBe(true);
    for (const layer of entry.layers ?? []) {
      for (const note of Object.keys(layer.files))
        expect(entry.notes, note).toContain(Number(note));
      for (const paths of Object.values(layer.files))
        for (const path of paths)
          expect(existsSync(`${SOUNDS}${path}`), path).toBe(true);
    }
    // A note the loud layer lacks (an MS Basic note past the recorded range, a note recorded only
    // softly) plays its plain sample, as the layered sampler does when a take hasn't the note.
    const loud = entry.layers?.at(-1);
    if (loud)
      for (const note of entry.notes)
        if (loud.files[note])
          expect(loud.files[note]![0]).toBe(samplePath(id, entry, note));
  });

  it("offer the recorded guitar's soft takes by default, and the rest as choices", () => {
    const guitar = manifest.instruments["electric-guitar"]!;
    expect(guitar.set).toBe("recorded-soft");
    expect(guitar.layers!.map((layer) => layer.velocity)).toEqual([0.6]);
    expect(Object.keys(guitar.sets!).sort()).toEqual([
      "emilyguitar",
      "fsbs-jazz",
      "ms-basic",
      "recorded",
      "shinyguitar",
    ]);
    expect(guitar.sets!.recorded!.layers!.length).toBe(2);
    // The ten orchestral instruments play VSCO 2 by default, with MS Basic to choose.
    for (const id of [
      "violin",
      "viola",
      "strings",
      "french-horn",
      "trombone",
      "tuba",
      "bassoon",
      "flute",
      "oboe",
      "piccolo",
    ]) {
      expect(manifest.instruments[id]!.set, id).toBe("vsco");
      expect(Object.keys(manifest.instruments[id]!.sets!), id).toEqual([
        "ms-basic",
      ]);
    }
    // Every other set lives under sets/, which the apps leave out of their offline copy.
    for (const [, set, entry] of sets)
      if (entry.dir) expect(entry.dir, set).toMatch(/^sets\//);
  });

  it("offer the free sets of 21 December, labelled, beside the defaults kept as they were", () => {
    const added: Record<string, string[]> = {
      "electric-piano": ["jrhodes3d", "wurlitzer-ep200"],
      "alto-sax": ["weresax"],
      "baritone-sax": ["bear-sax"],
      "tenor-sax": ["vcsl-tenor"],
      "soprano-sax": ["vcsl-saxello"],
      "electric-guitar": ["fsbs-jazz", "emilyguitar", "shinyguitar"],
      organ: [
        "freepats-drawbar",
        "freepats-percussive",
        "freepats-rock",
        "vcsl-pipe-organ",
      ],
      vibraphone: ["vcsl-vibraphone"],
      marimba: ["vcsl-marimba"],
      banjo: ["ganjo"],
    };
    for (const [id, ids] of Object.entries(added)) {
      const entry = manifest.instruments[id]!;
      for (const set of ids) {
        const value = entry.sets?.[set];
        expect(value, `${id}/${set}`).toBeDefined();
        expect(value!.label, `${id}/${set}`).toMatch(/\S/);
        expect(value!.dir, `${id}/${set}`).toBe(`sets/${id}/${set}`);
      }
      // The instruments that had only MS Basic keep it as their default, now named so Settings lists it.
      if (id !== "electric-guitar") {
        expect(entry.set, id).toBe("ms-basic");
        expect(entry.label, id).toBe("MuseScore Basic");
        expect(entry.dir, id).toBeUndefined();
        expect(Object.keys(entry.sets!), id).toEqual(ids);
      }
    }
    expect(
      manifest.instruments["electric-piano"]!.sets!.jrhodes3d!.label,
    ).toMatch(/Rhodes/);
    // The Kay 5-string banjo is GPL (no App Store): never shipped.
    expect(Object.keys(manifest.instruments.banjo!.sets!)).not.toContain(
      "kay-5-string",
    );
    // Every set a musician can choose has a label to show.
    for (const entry of Object.values(manifest.instruments))
      for (const [set, value] of Object.entries(entry.sets ?? {}))
        expect(value.label, set).toMatch(/\S/);
  });
});
