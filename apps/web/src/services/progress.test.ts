import { afterEach, describe, expect, it, vi } from "vitest";
import { LocalProgressRepository } from "./progress";

afterEach(() => vi.unstubAllGlobals());

describe("progress on this device", () => {
  it("lists the rest when one entry can't be read, so export and moving still work", async () => {
    const kept = new Map([
      ["practice-lab:progress:metronome", '{"bpm":90}'],
      ["practice-lab:progress:broken", '{"bpm":'],
      ["practice-lab:progress:looper", "3"],
      ["something-else", "x"],
    ]);
    vi.stubGlobal("localStorage", {
      length: kept.size,
      key: (i: number) => [...kept.keys()][i] ?? null,
      getItem: (key: string) => kept.get(key) ?? null,
    });
    expect(await new LocalProgressRepository().list()).toEqual([
      { toolId: "metronome", data: { bpm: 90 } },
      { toolId: "looper", data: 3 },
    ]);
  });
});
