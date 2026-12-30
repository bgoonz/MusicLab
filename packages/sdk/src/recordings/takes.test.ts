import { describe, expect, it } from "vitest";
import type { InputEvent } from "@practice-lab/protocol";
import { createTakes } from "./takes";
import { countInBeats } from "../timing/count-in";

function setup(
  allowed = true,
  answer: (params: { action: string }) => unknown = () => null,
) {
  const requests: [string, unknown][] = [];
  const clicks: [number, boolean][] = [];
  let listener: (event: InputEvent) => void = () => {};
  const takes = createTakes(
    allowed,
    async (method, params) => {
      requests.push([method, params]);
      return answer(params as { action: string });
    },
    (l) => {
      listener = l;
    },
    {
      now: () => 10,
      // Audio time t is heard at wall-clock 1_000_000 + t * 1000 ms.
      toWall: (time) => 1_000_000 + time * 1000,
      fromWall: (ms) => (ms - 1_000_000) / 1000,
      bpm: () => 120,
      click: (time, accent) => clicks.push([time, accent]),
    },
  );
  return {
    takes,
    requests,
    clicks,
    emit: (event: InputEvent) => listener(event),
  };
}

describe("lab.takes count-in follows what's played (bug hunt K)", () => {
  it("clicks at the played tempo in the meter's beats, and keeps the written tempo with the take", async () => {
    const requests: unknown[] = [];
    const clicks: number[] = [];
    const takes = createTakes(
      true,
      async (_method, params) => {
        requests.push(params);
        return { id: "take-abcd1234", startAt: 0 };
      },
      () => {},
      {
        now: () => 10,
        toWall: (time) => time * 1000,
        fromWall: (ms) => ms / 1000,
        bpm: () => 100,
        // Practice speed 0.75 in 6/8: 100 × 0.75 × 8/4 = 150 eighths a minute, 0.4 s apart.
        countInBpm: () => 100 * 0.75 * 2,
        click: (time) => clicks.push(time),
      },
    );
    await takes.record({ countIn: 2 });
    expect(clicks[1]! - clicks[0]!).toBeCloseTo(0.4);
    expect(requests[0]).toMatchObject({ bpm: 100 });
  });
});

describe("countInBeats (bug hunt L)", () => {
  it("treats a value that isn't a number as no count-in", () => {
    expect(countInBeats(Number.NaN)).toBe(0);
    expect(countInBeats(Number.POSITIVE_INFINITY)).toBe(0);
    expect(countInBeats(4.7)).toBe(4);
    expect(countInBeats(20)).toBe(8);
  });
});

describe("lab.takes", () => {
  it("needs the record permission", async () => {
    const { takes } = setup(false);
    await expect(takes.record()).rejects.toThrow(/"record"/);
    expect(() => takes.onChange(() => {})).toThrow(/"record"/);
  });

  it("counts in on the clock's tempo and asks the app to begin the take after it", async () => {
    const { takes, requests, clicks } = setup(true, () => ({
      id: "take-abcd1234",
      startAt: 1_012_100,
    }));
    const started = await takes.record({ countIn: 4, startBar: 0 });
    expect(clicks.map(([, accent]) => accent)).toEqual([
      true,
      false,
      false,
      false,
    ]);
    expect(clicks[0]![0]).toBeCloseTo(10.1);
    expect(clicks[3]![0]).toBeCloseTo(11.6);
    expect(started.id).toBe("take-abcd1234");
    expect(started.at).toBeCloseTo(12.1);
    expect(requests[0]![0]).toBe("takes");
    expect(requests[0]![1]).toMatchObject({
      action: "record",
      startBar: 0,
      bpm: 120,
    });
    expect((requests[0]![1] as { startAt: number }).startAt).toBeCloseTo(
      1_012_100,
    );
  });

  it("starts at a clock time without clicks, and gives back the app's start when none is given", async () => {
    const { takes, requests, clicks } = setup(true, () => ({
      id: "take-abcd1234",
      startAt: 1_020_000,
    }));
    await takes.record({ at: 15 });
    expect(clicks).toEqual([]);
    expect(requests[0]![1]).toEqual({ action: "record", startAt: 1_015_000 });
    expect((await takes.record()).at).toBeCloseTo(20);
  });

  it("plays a take lined up with a clock time and checks options", async () => {
    const { takes, requests } = setup();
    await takes.play(
      { id: "take-abcd1234" },
      { from: 1.5, at: 12, withReference: true, volume: 0.5 },
    );
    expect(requests[0]![1]).toEqual({
      action: "play",
      id: "take-abcd1234",
      from: 1.5,
      startAt: 1_012_000,
      withReference: true,
      volume: 0.5,
    });
    await expect(takes.play("take-abcd1234", { volume: 2 })).rejects.toThrow(
      RangeError,
    );
    await expect(takes.rename("take-abcd1234", "")).rejects.toThrow(/1 to 60/);
    await expect(
      takes.setData("take-abcd1234", { big: "x".repeat(60_000) }),
    ).rejects.toThrow(/50 KB/);
    await expect(takes.play(42 as unknown as string)).rejects.toThrow(
      TypeError,
    );
  });

  it("keeps the recorder's state and tells listeners", () => {
    const { takes, emit } = setup();
    const seen: string[] = [];
    takes.onChange((state) => seen.push(state.status));
    emit({
      kind: "takes",
      state: { status: "recording", take: "take-abcd1234", time: 1, count: 0 },
    });
    emit({
      kind: "media",
      state: {
        loaded: false,
        duration: 0,
        time: 0,
        playing: false,
        rate: 1,
        start: 0,
        end: 0,
        loop: false,
        kind: "none",
        transpose: 0,
        focus: "full",
        gap: 0,
        trainer: null,
        mirror: false,
        passes: 0,
        markers: [],
      },
    });
    emit({
      kind: "takes",
      state: { status: "idle", take: null, time: 0, count: 1 },
    });
    expect(seen).toEqual(["recording", "idle"]);
    expect(takes.state.count).toBe(1);
    expect(Object.isFrozen(takes.state)).toBe(true);
  });
});
