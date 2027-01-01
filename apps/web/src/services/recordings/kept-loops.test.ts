import "fake-indexeddb/auto";
import { expect, it } from "vitest";
import { deviceLoopKeeper, forgetLoops, type KeptLoop } from "./kept-loops";

const loop = (...layers: [id: string, rev: number, level: number][]) =>
  ({
    frames: 4,
    bars: 1,
    bpm: 120,
    beatsPerBar: 4,
    speed: 1,
    reverse: false,
    volume: 1,
    layers: layers.map(([id, rev, level]) => ({
      id,
      rev,
      data: new Float32Array(4).fill(level),
      rate: 48_000,
      muted: false,
      volume: 1,
    })),
  }) satisfies KeptLoop;

it("gives back the loop it was given, with a layer's newest sound, and nothing once it is gone", async () => {
  const keeper = deviceLoopKeeper("ann", "looper");
  expect(await keeper.load()).toBeNull();
  await keeper.save(loop(["layer-a", 1, 0.5]));
  await keeper.save(loop(["layer-a", 2, 0.25], ["layer-b", 3, 0.5]));
  expect(await keeper.load()).toEqual(
    loop(["layer-a", 2, 0.25], ["layer-b", 3, 0.5]),
  );
  // A page that opens as the last one still writes reads what it wrote.
  void keeper.save(loop(["layer-b", 3, 0.5]));
  expect((await deviceLoopKeeper("ann", "looper").load())?.layers).toHaveLength(
    1,
  );
  await keeper.save(null);
  expect(await keeper.load()).toBeNull();
});

it("shows nobody another person's loop, and gives a visitor's to the account they sign in to", async () => {
  await deviceLoopKeeper("bo", "looper").save(loop(["layer-a", 1, 0.5]));
  expect(await deviceLoopKeeper("cy", "looper", "guest-1").load()).toBeNull();
  await deviceLoopKeeper("guest-1", "looper").save(loop(["layer-g", 1, 1]));
  expect(
    (await deviceLoopKeeper("cy", "looper", "guest-1").load())?.layers[0]?.id,
  ).toBe("layer-g");
  expect(await deviceLoopKeeper("guest-1", "looper").load()).toBeNull();
});

it("forgets a deleted account's loops only", async () => {
  await deviceLoopKeeper("dee", "looper").save(loop(["layer-a", 1, 0.5]));
  await deviceLoopKeeper("dee2", "looper").save(loop(["layer-a", 1, 0.5]));
  await forgetLoops("dee");
  expect(await deviceLoopKeeper("dee", "looper").load()).toBeNull();
  expect(await deviceLoopKeeper("dee2", "looper").load()).not.toBeNull();
});
