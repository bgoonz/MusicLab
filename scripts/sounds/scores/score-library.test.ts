// Every file in the score library (apps/sandbox/public/scores, built by scripts/score-library/build.mjs)
// opens with the readers the app and tools use: the passage picker's (MusicXML, Guitar Pro, text tab)
// and lab.reading's (MusicXML, MIDI, ABC). Also checks the manifest's licences and credits.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readScoreFile } from "../../../apps/web/src/excerpts/read-score";
import { readMelody } from "../../../packages/sdk/src/reading";

const DIR = join(__dirname, "../../../apps/sandbox/public/scores");
type Entry = {
  id: string;
  file: string;
  format: "musicxml" | "guitar-pro" | "text-tab" | "midi" | "abc";
  title: string;
  composer: string;
  instrument: string;
  level: string;
  license: string;
  licenseUrl: string;
  source: string;
  sourceUrl: string;
  credit: string;
  bytes: number;
  derivedFrom?: string;
};
const manifest = JSON.parse(
  readFileSync(join(DIR, "manifest.json"), "utf8")
) as { files: Entry[] };
const bytesOf = (e: Entry) => new Uint8Array(readFileSync(join(DIR, e.file)));
const asFile = (e: Entry) => {
  const bytes = bytesOf(e);
  return {
    name: e.file.split("/").pop()!,
    size: bytes.length,
    arrayBuffer: async () => bytes.slice().buffer as ArrayBuffer,
  };
};
const ALLOWED = new Set(["Public domain", "CC0 1.0", "CC BY 3.0", "CC BY 4.0"]);

describe("score library manifest", () => {
  it("lists every file once, each with a free licence, a source and a credit", () => {
    const files = manifest.files.map((e) => e.file);
    expect(new Set(files).size).toBe(files.length);
    expect(new Set(manifest.files.map((e) => e.id)).size).toBe(files.length);
    for (const e of manifest.files) {
      expect(existsSync(join(DIR, e.file)), e.file).toBe(true);
      expect(ALLOWED.has(e.license), `${e.file}: ${e.license}`).toBe(true);
      expect(e.sourceUrl).toMatch(/^https:\/\//);
      expect(e.credit.length).toBeGreaterThan(5);
      expect(e.title && e.composer && e.instrument && e.level).toBeTruthy();
      if (e.derivedFrom)
        expect(manifest.files.some((m) => m.id === e.derivedFrom)).toBe(true);
    }
    for (const dir of ["midi", "musicxml", "abc", "guitar-pro", "tab"])
      for (const f of readdirSync(join(DIR, dir)))
        expect(files).toContain(`${dir}/${f}`);
  });

  it("stays small (under 5 MB in all) and has 10 or more files of each format", () => {
    const total = manifest.files.reduce((s, e) => s + e.bytes, 0);
    expect(total).toBeLessThan(5 * 1024 * 1024);
    for (const format of ["musicxml", "guitar-pro", "text-tab", "midi", "abc"])
      expect(
        manifest.files.filter((e) => e.format === format).length,
        format
      ).toBeGreaterThanOrEqual(10);
  });
});

describe("the passage picker reads every MusicXML, Guitar Pro and text tab file", () => {
  for (const e of manifest.files.filter((f) =>
    ["musicxml", "guitar-pro", "text-tab"].includes(f.format)
  )) {
    it(e.file, async () => {
      const score = await readScoreFile(asFile(e));
      expect(score.parts.length).toBeGreaterThan(0);
      const notes = score.parts.flatMap((p) => p.notes);
      expect(notes.length).toBeGreaterThan(20);
      if (e.format !== "musicxml")
        expect(notes.every((n) => n.frets?.length)).toBe(true);
    });
  }
});

describe("lab.reading reads every MusicXML, MIDI and ABC file", () => {
  for (const e of manifest.files.filter((f) =>
    ["musicxml", "midi", "abc"].includes(f.format)
  )) {
    it(e.file, async () => {
      const melody = await readMelody({
        name: e.file.split("/").pop()!,
        bytes: bytesOf(e),
      });
      expect(melody.notes.length).toBeGreaterThan(10);
    });
  }
});

describe("a text tab and its Guitar Pro file hold the same notes", () => {
  for (const tab of manifest.files.filter((f) => f.format === "text-tab")) {
    const gp = manifest.files.find(
      (f) =>
        f.format === "guitar-pro" &&
        f.file.replace(/^guitar-pro\/(.*)\.gp$/, "$1") ===
          tab.file.replace(/^tab\/(.*)\.txt$/, "$1")
    );
    it(tab.file, async () => {
      expect(gp).toBeTruthy();
      const onsets = async (e: Entry) =>
        (await readScoreFile(asFile(e))).parts[0]!.notes.map(
          (n) =>
            `${Math.round(n.start * 1000)}:${[...n.pitches].sort().join(",")}`
        );
      const [fromTab, fromGp] = await Promise.all([onsets(tab), onsets(gp!)]);
      expect(fromTab.length).toBeGreaterThan(20);
      expect(fromTab).toEqual(fromGp);
    });
  }
});
