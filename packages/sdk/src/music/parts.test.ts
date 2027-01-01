import { describe, expect, it } from "vitest";
import type { Clock } from "../timing/clock";
import { createBand, createParts } from "./parts";
import type { Sound } from "../sound/sound";

describe("lab.parts mute and solo", () => {
  it("keeps a mute made long ago in force until a later change lands (bug hunt 15 December)", () => {
    let downbeat = 10;
    const clock = { nextDownbeat: () => downbeat } as unknown as Clock;
    const parts = createParts({} as Sound, clock);
    const lead = parts.create("lead");
    lead.mute(); // lands at 10
    downbeat = 100;
    lead.solo(); // asked for well over half a minute later; lands at 100
    // Between now and that downbeat, the part is still muted.
    expect(lead.stateAt(99)).toEqual({ muted: true, soloed: false });
    expect(lead.stateAt(100)).toEqual({ muted: true, soloed: true });
  });
});

it("a part unmuted on a downbeat plays that downbeat, though its player is a little early", () => {
  let handle: (info: never) => void = () => {};
  let downbeat = 0;
  const clock = {
    meter: { beats: 4, unit: 4 },
    nextDownbeat: () => downbeat,
    onBeat: (fn: typeof handle) => ((handle = fn), () => {}),
  } as unknown as Clock;
  const played: number[] = [];
  const play = (_pitch: unknown, _seconds: number, at: number) =>
    void played.push(at);
  const sound = new Proxy(
    { note: play, notes: play, load: async () => {} },
    {
      get: (own, key) =>
        typeof key === "symbol"
          ? undefined
          : (own[key as "note"] ?? (() => ({}))),
    },
  ) as unknown as Sound;
  const parts = createParts(sound, clock);
  createBand(clock, parts, sound)({ chords: ["C"], style: "pop" });
  parts.create("bass").mute(true, { now: true });
  let early = 0;
  for (let bar = 0; bar < 64; bar++) {
    const time = 10 + bar * 4;
    // Muted for every other bar.
    downbeat = time;
    parts.create("chords").mute(bar % 2 === 1);
    played.length = 0;
    for (let beat = 0; beat < 4; beat++)
      handle({
        time: time + beat,
        bar,
        beat,
        isDownbeat: beat === 0,
        bpm: 60,
      } as never);
    if (bar % 2) expect(played, `bar ${bar}`).toEqual([]);
    else {
      expect(Math.min(...played), `bar ${bar}`).toBeLessThan(time + 0.1);
      if (Math.min(...played) < time) early++;
    }
  }
  expect(early).toBeGreaterThan(0);
});
