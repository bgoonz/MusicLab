import { expect, it, vi } from "vitest";

const audio = { now: 0 };
vi.mock("tone", async (original) => ({
  ...(await original<typeof import("tone")>()),
  now: () => audio.now,
}));

const { createParts } = await import("./parts");
const { SOUND_RENEW } = await import("../sound/sound-renew");

it("keeps parts muted on a fresh audio context, whose time starts again from 0", () => {
  const listeners: (() => () => void)[] = [];
  const played: string[] = [];
  const sound = {
    [SOUND_RENEW]: (listener: () => () => void) => listeners.push(listener),
    chord: (name: string) => played.push(name),
    drum: (name: string) => played.push(name),
  };
  const clock = { nextDownbeat: () => null };
  const parts = createParts(sound as never, clock as never);
  const chords = parts.create("chords");
  const drums = parts.create("drums");
  audio.now = 600;
  chords.mute();
  // A phone call ended the old context (sound-recovery.ts).
  const afters = listeners.map((listener) => listener());
  audio.now = 0;
  for (const after of afters) after();
  chords.chord("C", 1, 1);
  drums.drum("kick", 1);
  expect(played).toEqual(["kick"]);
  expect(chords.muted).toBe(true);
  chords.unmute();
  chords.chord("F", 1, 2);
  expect(played).toEqual(["kick", "F"]);
});
