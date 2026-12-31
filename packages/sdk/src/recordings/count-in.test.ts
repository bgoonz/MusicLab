import { describe, expect, it } from "vitest";
import {
  LOOPER_EMPTY,
  TAKES_IDLE,
  type InputEvent,
} from "@practice-lab/protocol";
import { createLooper } from "./looper";
import { createTakes } from "./takes";

/** lab.takes and lab.looper with an audio clock moved by hand, and the clicks it has played. */
function setup(answer: (params: { action: string }) => unknown = () => null) {
  let now = 10;
  const waiting = new Map<number, { at: number; run: () => void }>();
  let ids = 0;
  const clicks: number[] = [];
  const listeners: ((event: InputEvent) => void)[] = [];
  const clockStop: (() => void)[] = [];
  const deps = {
    now: () => now,
    toWall: (time: number) => 1_000_000 + time * 1000,
    fromWall: (ms: number) => (ms - 1_000_000) / 1000,
    wallNow: () => 1_000_000 + now * 1000,
    bpm: () => 120,
    beatsPerBar: () => 4,
    nextDownbeat: () => null,
    click: (time: number) => void clicks.push(time),
    timers: {
      now: () => now,
      setTimeout: (run: () => void, seconds: number) => {
        waiting.set(++ids, { at: now + seconds, run });
        return ids;
      },
      clearTimeout: (id: number) => void waiting.delete(id),
    },
    onClockStop: (cancel: () => void) => void clockStop.push(cancel),
  };
  const request = async (_method: string, params?: unknown) =>
    answer(params as { action: string });
  const onInput = (listener: (event: InputEvent) => void) =>
    void listeners.push(listener);
  return {
    clicks,
    takes: createTakes(true, request, onInput, deps),
    looper: createLooper(true, request, onInput, deps),
    emit: (event: InputEvent) => listeners.forEach((l) => l(event)),
    stopClock: () => clockStop.forEach((cancel) => cancel()),
    advance(seconds: number) {
      now += seconds;
      for (const [id, { at, run }] of [...waiting])
        if (at <= now && waiting.delete(id)) run();
    },
  };
}
const started = (startAt: number) => () => ({ id: "take-abcd1234", startAt });

describe("a count-in before recording", () => {
  it("clicks every beat when nothing stops it", async () => {
    const { takes, clicks, advance } = setup(started(1_012_100));
    expect((await takes.record({ countIn: 4 })).at).toBeCloseTo(12.1);
    advance(3);
    expect(clicks.map((at) => Math.round(at * 10) / 10)).toEqual([
      10.1, 10.6, 11.1, 11.6,
    ]);
  });

  it("stops clicking with the recording it was for", async () => {
    const ends: ((of: ReturnType<typeof setup>) => unknown)[] = [
      (of) => of.takes.stop(),
      (of) => of.looper.undo(),
      (of) => of.looper.stop(),
      (of) => of.stopClock(),
    ];
    for (const end of ends) {
      const of = setup(started(1_014_100));
      await of.takes.record({ countIn: 8 });
      await of.looper.record({ countIn: 8 });
      of.clicks.length = 0;
      of.advance(0.6);
      expect(of.clicks).toHaveLength(2);
      await end(of);
      of.advance(5);
      // Only the other one's clicks go on.
      expect(of.clicks.length).toBe(end === ends[3] ? 2 : 2 + 6);
    }
  });

  it("stops clicking when it is ended in the app", async () => {
    const { takes, looper, clicks, emit, advance } = setup(started(1_014_100));
    await takes.record({ countIn: 8 });
    await looper.record({ countIn: 8 });
    emit({ kind: "takes", state: { ...TAKES_IDLE, status: "waiting" } });
    emit({ kind: "looper", state: { ...LOOPER_EMPTY, status: "waiting" } });
    emit({ kind: "takes", state: TAKES_IDLE });
    emit({ kind: "looper", state: LOOPER_EMPTY });
    advance(6);
    expect(clicks).toHaveLength(2); // the first of each, handed over at once
  });

  it("stops clicking when the app turns the recording away, and never begins for a bad name", async () => {
    const { takes, looper, clicks, advance } = setup(() => {
      throw new Error("The microphone was refused.");
    });
    await expect(takes.record({ countIn: 4, name: "" })).rejects.toThrow(
      /1 to 60/,
    );
    expect(clicks).toHaveLength(0);
    await expect(takes.record({ countIn: 4 })).rejects.toThrow(/refused/);
    await expect(looper.record({ countIn: 4 })).rejects.toThrow(/refused/);
    advance(6);
    expect(clicks).toHaveLength(2);
  });

  it("gives the time recording really began when the microphone opened late", async () => {
    const { takes, looper } = setup(started(1_015_000));
    expect((await takes.record({ countIn: 4 })).at).toBeCloseTo(15);
    expect((await looper.record({ countIn: 4 })).at).toBeCloseTo(15);
    expect((await takes.record({ at: 14 })).at).toBeCloseTo(15);
    expect((await takes.record({ at: 14.99 })).at).toBe(14.99); // rounding
  });
});
