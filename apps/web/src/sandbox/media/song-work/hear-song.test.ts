import type { CarryOn, Transcription } from "@practice-lab/protocol";
import { describe, expect, it, vi } from "vitest";
import { hearSong, type SongAsks } from "./hear-song";

/** A piano page whose recording they had sent, left before its notes came (31 December 2026). */
describe("hearSong for a piano alone", () => {
  const plan: CarryOn = {
    title: "Song",
    write: true,
    written: false,
    whole: true,
    layout: "piano",
    strums: true,
    instruments: ["acoustic_piano"],
  };
  const note = (midi: number) => ({ midi, time: 1, duration: 1, velocity: 1 });
  const hear = (piano: () => Promise<Partial<Transcription>>) => {
    const transcribe = vi.fn(async (range: { instruments?: unknown }) =>
      range.instruments ? piano() : { notes: [note(50)], lines: undefined },
    );
    const asks = {
      analyze: async () => Promise.reject(new Error("no beat")),
      transcribe,
    } as unknown as SongAsks;
    return { heard: hearSong(plan, true, 60, asks), transcribe };
  };

  it("takes the service's notes, and asks for nothing else", async () => {
    const { heard, transcribe } = hear(async () => ({ notes: [note(60)] }));
    expect((await heard).notes).toEqual([note(60)]);
    expect((await heard).parted).toBeUndefined();
    expect(transcribe.mock.calls).toEqual([
      [{ from: 0, to: 60, instruments: ["acoustic_piano"] }],
    ]);
  });

  it("keeps the beats the service heard, which the page's bars come from", async () => {
    const grid = { beats: [0.5, 1], downbeats: [0.5] };
    const { heard } = hear(async () => ({
      notes: [note(60)],
      grid: { ...grid, meter: null },
    }));
    expect((await heard).piano).toMatchObject(grid);
  });

  it("writes it on the device when the service can't, and says why", async () => {
    const { heard } = hear(() => Promise.reject(new Error("Used up.")));
    expect(await heard).toMatchObject({
      notes: [note(50)],
      trouble: "Used up.",
    });
  });
});
