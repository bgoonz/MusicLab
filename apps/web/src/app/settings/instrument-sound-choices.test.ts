import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";

const fetched = vi.hoisted(() => ({
  answer: async (_url: string): Promise<unknown> => null,
}));
vi.mock("@practice-lab/protocol", async (original) => ({
  ...(await original<typeof import("@practice-lab/protocol")>()),
  apiFetch: (_kind: string, url: string) => fetched.answer(url),
}));

import {
  createSoundPreview,
  previewNotes,
  soundChoices,
} from "./instrument-sound-choices";

const manifest = JSON.parse(
  readFileSync(
    new URL(
      "../../../../sandbox/public/sounds/ms-basic/manifest.json",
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
    expect(ids).toContain("organ");
    expect(ids).toContain("electric-piano");
    // Choir has only MS Basic, so it isn't listed.
    expect(ids).not.toContain("choir");
    const guitar = choices.find((choice) => choice.id === "electric-guitar")!;
    expect(guitar.defaultSet).toBe("recorded-soft");
    expect(guitar.sets.map((set) => set.id)).toEqual([
      "recorded-soft",
      "recorded",
      "ms-basic",
      "fsbs-jazz",
      "emilyguitar",
      "shinyguitar",
    ]);
    // An instrument that had only MS Basic lists it first, as its default.
    const keys = choices.find((choice) => choice.id === "electric-piano")!;
    expect(keys.sets.map((set) => set.id)).toEqual([
      "ms-basic",
      "jrhodes3d",
      "wurlitzer-ep200",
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

describe("hearing a sound", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("a second sound pressed while the first still loads plays alone", async () => {
    const started: unknown[] = [];
    const node = () => ({
      gain: {
        cancelScheduledValues() {},
        setValueAtTime() {},
        linearRampToValueAtTime() {},
      },
      playbackRate: { setValueAtTime() {} },
      connect: (next: unknown) => next,
      disconnect() {},
    });
    vi.stubGlobal("window", globalThis);
    vi.stubGlobal(
      "AudioContext",
      class {
        state = "running";
        currentTime = 0;
        resume = async () => {};
        close = async () => {};
        createGain = node;
        createBufferSource = () => {
          const source = {
            ...node(),
            buffer: null as unknown,
            start: () => started.push(source.buffer),
            stop() {},
          };
          return source;
        };
        decodeAudioData = async (bytes: unknown) => bytes;
      },
    );
    let arrive = () => {};
    const waiting = new Promise<void>((done) => (arrive = done));
    fetched.answer = async (url) => {
      if (url.includes("violin")) await waiting;
      return { ok: true, arrayBuffer: async () => url };
    };
    const [violin, organ] = ["violin", "organ"].map(
      (id) => soundChoices(manifest).find((choice) => choice.id === id)!,
    );
    const preview = createSoundPreview();
    const first = preview.play(violin!, violin!.defaultSet);
    await preview.play(organ!, organ!.defaultSet);
    arrive();
    await first;
    expect(started).toHaveLength(5);
    expect(started.every((url) => String(url).includes("organ"))).toBe(true);
    preview.close();
  });
});
