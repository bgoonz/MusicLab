import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { previewNotes, soundChoices } from "./instrument-sound-choices";

const manifest = JSON.parse(
  readFileSync(
    new URL(
      "../../../sandbox/public/sounds/ms-basic/manifest.json",
      import.meta.url,
    ),
    "utf8",
  ),
) as unknown;

describe("Settings › Instrument sounds", () => {
  const choices = soundChoices(manifest);

  it("lists only the instruments with more than one set, the default first", () => {
    const ids = choices.map((choice) => choice.id);
    expect(ids).toContain("electric-guitar");
    expect(ids).toContain("violin");
    expect(ids).not.toContain("organ");
    const guitar = choices.find((choice) => choice.id === "electric-guitar")!;
    expect(guitar.defaultSet).toBe("recorded-soft");
    expect(guitar.sets.map((set) => set.id)).toEqual([
      "recorded-soft",
      "recorded",
      "ms-basic",
    ]);
    for (const choice of choices)
      for (const set of choice.sets) expect(set.label, choice.id).not.toBe("");
  });

  it("lists nothing from a manifest it can't read", () => {
    expect(soundChoices(null)).toEqual([]);
    expect(soundChoices({ instruments: 3 })).toEqual([]);
  });

  it("previews a short phrase from that set's own samples only", () => {
    const violin = choices.find((choice) => choice.id === "violin")!;
    const notes = previewNotes(violin, "ms-basic");
    expect(notes.length).toBe(5);
    for (const note of notes) {
      expect(note.path).toMatch(/^sets\/violin\/ms-basic\/\d+\.mp3$/);
      // Never stretched past a sample's neighbours (samples are 3 semitones apart).
      expect(note.rate).toBeGreaterThan(2 ** (-2 / 12));
      expect(note.rate).toBeLessThan(2 ** (2 / 12));
    }
    const guitar = choices.find((choice) => choice.id === "electric-guitar")!;
    for (const note of previewNotes(guitar, "recorded-soft"))
      expect(note.path).toMatch(/^electric-guitar\/soft\/\d+-1\.mp3$/);
  });
});
