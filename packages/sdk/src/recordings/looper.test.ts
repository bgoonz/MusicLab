import { describe, expect, it } from "vitest";
import {
  LOOPER_EMPTY,
  type InputEvent,
  type LooperState,
} from "@practice-lab/protocol";
import { createLooper } from "./looper";

function setup(
  options: {
    allowed?: boolean;
    downbeat?: number | null;
    answer?: (params: { action: string }) => unknown;
  } = {},
) {
  const requests: [string, { action: string } & Record<string, unknown>][] = [];
  const clicks: [number, boolean][] = [];
  let listener: (event: InputEvent) => void = () => {};
  let wall = 1_010_000;
  const looper = createLooper(
    options.allowed ?? true,
    async (method, params) => {
      requests.push([method, params as { action: string }]);
      return options.answer?.(params as { action: string }) ?? null;
    },
    (l) => {
      listener = l;
    },
    {
      now: () => 10,
      // Audio time t is heard at wall-clock 1_000_000 + t * 1000 ms.
      toWall: (time) => 1_000_000 + time * 1000,
      fromWall: (ms) => (ms - 1_000_000) / 1000,
      wallNow: () => wall,
      bpm: () => 120,
      beatsPerBar: () => 4,
      nextDownbeat: () =>
        options.downbeat === undefined ? 12 : options.downbeat,
      click: (time, accent) => clicks.push([time, accent]),
    },
  );
  const emit = (state: Partial<LooperState>) =>
    listener({ kind: "looper", state: { ...LOOPER_EMPTY, ...state } });
  return {
    looper,
    requests,
    clicks,
    emit,
    setWall: (ms: number) => {
      wall = ms;
    },
  };
}

describe("lab.looper", () => {
  it("records a first layer once every layer is undone, though the undone loop's length is still known", async () => {
    const { looper, requests, emit } = setup();
    emit({ status: "empty", length: 2, redo: 1 });
    await looper.record({ at: "sound" }).catch((error: unknown) => {
      // Only the stand-in app's empty answer may fail here.
      expect(String(error)).not.toMatch(/first layer/);
    });
    await looper.record({ bars: 2, bpm: 90 }).catch(() => undefined);
    expect(requests.map(([, params]) => params)).toMatchObject([
      { action: "record", startOn: "sound" },
      { action: "record", bars: 2, bpm: 90 },
    ]);
  });

  it("needs the record permission", async () => {
    const { looper } = setup({ allowed: false });
    await expect(looper.record()).rejects.toThrow(/"record"/);
    expect(() => looper.onChange(() => {})).toThrow(/"record"/);
  });

  it("sets the first layer's loop in bars at the clock's tempo, starting on the next downbeat", async () => {
    const { looper, requests } = setup({
      answer: () => ({ id: "layer-abcd1234", startAt: 1_012_000 }),
    });
    const started = await looper.record({ bars: 2, at: "bar" });
    expect(started).toEqual({ id: "layer-abcd1234", at: 12 });
    expect(requests[0]![0]).toBe("looper");
    expect(requests[0]![1]).toMatchObject({
      action: "record",
      bars: 2,
      bpm: 120,
      beatsPerBar: 4,
      startAt: 1_012_000,
    });
  });

  it("counts in when asked, and leaves loop settings out of overdubs", async () => {
    const { looper, requests, clicks, emit } = setup({
      answer: () => ({ id: "layer-abcd1234", startAt: 1_012_100 }),
    });
    await looper.record({ countIn: 4 });
    expect(clicks.map(([, accent]) => accent)).toEqual([
      true,
      false,
      false,
      false,
    ]);
    expect(requests[0]![1].startAt as number).toBeCloseTo(1_012_100);
    expect(requests[0]![1]).toMatchObject({ bars: null });
    emit({
      status: "playing",
      length: 4,
      start: 1_008_000,
      layers: [
        { id: "layer-abcd1234", number: 1, muted: false, volume: 1, peak: 0.5 },
      ],
    });
    await looper.record({ at: "loop", passes: 2 });
    // The loop started at 1_008_000 and is 4 s long: the next start is at 1_012_000 (audio time 12).
    expect(requests[1]![1]).toEqual({
      action: "record",
      startAt: 1_012_000,
      passes: 2,
    });
  });

  it('waits for the musician to play with at "sound", for the first layer only, without a count-in', async () => {
    const { looper, requests, clicks, emit } = setup({
      answer: () => ({ id: "layer-abcd1234", startAt: 1_010_000 }),
    });
    const started = await looper.record({
      at: "sound",
      countIn: 4,
      quantize: "none",
    });
    expect(started).toEqual({ id: "layer-abcd1234", at: 10 });
    expect(clicks).toEqual([]);
    expect(requests[0]![1]).toMatchObject({
      action: "record",
      startOn: "sound",
      bars: null,
      quantize: "none",
    });
    expect(requests[0]![1].startAt).toBeUndefined();
    emit({
      status: "playing",
      length: 4,
      start: 1_008_000,
      layers: [
        { id: "layer-abcd1234", number: 1, muted: false, volume: 1, peak: 0.5 },
      ],
    });
    await expect(looper.record({ at: "sound" })).rejects.toThrow(/first layer/);
  });

  it("works like one footswitch with pedal(), and picks the input channel and checks it", async () => {
    const { looper, requests, emit } = setup({
      answer: () => ({ id: "layer-abcd1234", startAt: 1_012_000 }),
    });
    expect(await looper.pedal({ bars: 2 })).toBe("recorded");
    expect(requests.at(-1)![1]).toMatchObject({ action: "record", bars: 2 });
    emit({ status: "waiting" });
    expect(await looper.pedal()).toBe("cancelled");
    expect(requests.at(-1)![1]).toEqual({ action: "undo" });
    emit({ status: "recording", length: 0 });
    expect(await looper.pedal()).toBe("finished");
    expect(requests.at(-1)![1]).toEqual({ action: "finish" });
    // A press's own time (audio clock) goes with it, as wall-clock ms.
    expect(await looper.pedal({ at: 9.88 })).toBe("finished");
    expect(requests.at(-1)![1]).toEqual({ action: "finish", at: 1_009_880 });
    await looper.finish({ at: 9.9 });
    expect(requests.at(-1)![1]).toEqual({ action: "finish", at: 1_009_900 });
    emit({ status: "stopped", length: 4 });
    expect(await looper.pedal({ passes: 2, bars: 8 })).toBe("overdubbed");
    expect(requests.slice(-2).map(([, p]) => p)).toEqual([
      { action: "play" },
      { action: "record", passes: 2 },
    ]);
    await looper.setInput({
      source: "microphone",
      deviceId: "iface",
      channel: 2,
    });
    await looper.monitor();
    await looper.monitor(false);
    await looper.headphones(true);
    expect(requests.slice(-4).map(([, p]) => p)).toEqual([
      { action: "input", source: "microphone", deviceId: "iface", channel: 2 },
      { action: "monitor", on: true },
      { action: "monitor", on: false },
      { action: "headphones", on: true },
    ]);
  });

  it("checks options before asking the app", async () => {
    const { looper, requests } = setup();
    await expect(looper.volume("layer-abcd1234", 3)).rejects.toThrow(
      RangeError,
    );
    await expect(looper.record({ passes: 20 })).rejects.toThrow(/passes/);
    await expect(looper.mute({} as { id: string })).rejects.toThrow(TypeError);
    expect(requests).toHaveLength(0);
  });

  it("asks again for the microphone when the app turned it away for asking too much", async () => {
    let refusals = 2;
    const { looper, requests } = setup({
      answer: () => {
        if (refusals-- > 0)
          throw new Error("Too many requests. Try again in a moment.");
        return null;
      },
    });
    await looper.monitor(true);
    expect(requests.map(([, { action }]) => action)).toEqual([
      "monitor",
      "monitor",
      "monitor",
    ]);
    // A command isn't sent later than it was given.
    refusals = 1;
    await expect(looper.stop()).rejects.toThrow("Too many requests");
  });

  it("asks again for a recording whose start is still ahead, never for one that would begin late", async () => {
    let refusals = 2;
    const { looper, requests } = setup({
      answer: () => {
        if (refusals-- > 0)
          throw new Error("Too many requests. Try again in a moment.");
        return { id: "layer-abcd1234", startAt: 1_012_000 };
      },
    });
    // The clock says 10: a count-in ends at 12.
    expect(await looper.record({ bars: 2, at: 12 })).toEqual({
      id: "layer-abcd1234",
      at: 12,
    });
    expect(requests).toHaveLength(3);
    refusals = 1;
    await looper.record({ at: "sound" });
    for (const at of [10.2, "now"] as const) {
      refusals = 1;
      await expect(looper.record({ at })).rejects.toThrow("Too many requests");
    }
  });

  it.each(["stop", "undo", "clear", "finish"] as const)(
    "doesn't ask again for a recording once %s was pressed",
    async (end) => {
      let refusals = 1;
      const { looper, requests } = setup({
        answer: ({ action }) => {
          if (action === "record" && refusals-- > 0)
            throw new Error("Too many requests. Try again in a moment.");
          return { id: "layer-abcd1234", startAt: 1_012_000 };
        },
      });
      // Turned away, and waiting to go again: its microphone must not open after this.
      const recording = looper.record({ at: "sound" });
      await looper[end]();
      await expect(recording).rejects.toThrow("Recording was stopped.");
      expect(requests.map(([, { action }]) => action)).toEqual(["record", end]);
      // The next press records as always.
      await looper.record({ at: "sound" });
      expect(requests).toHaveLength(3);
    },
  );

  it("sends pedal presses as requests", async () => {
    const { looper, requests } = setup();
    await looper.mute("layer-abcd1234");
    await looper.mute({ id: "layer-abcd1234" }, false);
    await looper.undo();
    await looper.redo();
    await looper.setSpeed(0.5);
    await looper.setReverse(true);
    await looper.clear();
    await looper.sources();
    await looper.sources({ ask: true });
    await looper.setInput({
      source: "microphone",
      deviceId: "iface",
      label: "Guitar interface",
    });
    await looper.setInput({ source: "midi" });
    await looper.loadFile();
    expect(requests.map(([, params]) => params)).toEqual([
      { action: "layer", id: "layer-abcd1234", muted: true },
      { action: "layer", id: "layer-abcd1234", muted: false },
      { action: "undo" },
      { action: "redo" },
      { action: "playback", speed: 0.5 },
      { action: "playback", reverse: true },
      { action: "clear" },
      { action: "sources" },
      { action: "sources", ask: true },
      {
        action: "input",
        source: "microphone",
        deviceId: "iface",
        label: "Guitar interface",
      },
      { action: "input", source: "midi" },
      { action: "file" },
    ]);
  });

  it("follows the app's state, and knows where the loop is", () => {
    const { looper, emit, setWall } = setup();
    const seen: string[] = [];
    looper.onChange((state) => seen.push(state.status));
    emit({ status: "playing", length: 4, start: 1_008_000, position: 2 });
    expect(seen).toEqual(["playing"]);
    expect(looper.position()).toBeCloseTo(2);
    setWall(1_013_000);
    expect(looper.position()).toBeCloseTo(1);
    expect(looper.nextLoopStart()).toBeCloseTo(12);
    emit({
      status: "playing",
      length: 4,
      start: 1_008_000,
      position: 1.5,
      speed: 0.5,
      reverse: true,
    });
    // Half speed, reversed: 1 s later the loop is half a second further back.
    expect(looper.position()).toBeCloseTo(1.5);
    setWall(1_014_000);
    expect(looper.position()).toBeCloseTo(1);
    emit({ status: "stopped", length: 4 });
    expect(looper.position()).toBe(0);
    expect(looper.nextLoopStart()).toBeNull();
  });

  it("keeps the loop's place from the app's position, whatever the app page's wall clock says (1.0.2 (42))", () => {
    const { looper, emit, setWall } = setup();
    // The app page's clock runs 1.3 s behind this frame's (an iPhone that slept between the two):
    // its `start` says nothing useful here, its position does.
    let wall = 2_000_000;
    setWall(wall);
    const send = (position: number) =>
      emit({
        status: "playing",
        length: 2,
        start: wall - 1_300 - 500,
        position,
      });
    send(0.5);
    expect(looper.position()).toBeCloseTo(0.5);
    // Twenty messages a second, each a few ms late and uneven: the ring keeps to the loop within 5 ms.
    for (let i = 1; i <= 100; i++) {
      wall += 50;
      setWall(wall);
      const truth = (0.5 + i * 0.05) % 2;
      // Sent `late` ms ago: it says where the loop was then.
      const late = [3, 12, 5, 30, 8][i % 5]!;
      send((((truth - late / 1000) % 2) + 2) % 2);
      const off = looper.position() - truth;
      expect(Math.abs(off - Math.round(off / 2) * 2)).toBeLessThan(0.005);
    }
    // A new play jumps at once.
    send(0);
    expect(looper.position()).toBeCloseTo(0);
  });

  it("asks for a layer's waveform again once the clean-up has changed its sound", async () => {
    const { looper, requests, emit } = setup({ answer: () => [0.1] });
    const layer = {
      id: "layer-abcd1234",
      number: 1,
      muted: false,
      volume: 1,
      peak: 0.5,
    };
    emit({ status: "playing", length: 2, layers: [layer] });
    await looper.peaks(layer.id);
    emit({ layers: [{ ...layer, volume: 0.5 }] });
    await looper.peaks(layer.id);
    expect(requests).toHaveLength(1);
    emit({ layers: [{ ...layer, trimmed: true, bleedDb: -12 }] });
    await looper.peaks(layer.id);
    // Undone: what it was is kept for Redo.
    emit({ layers: [] });
    await looper.peaks(layer.id);
    expect(requests).toHaveLength(2);
  });

  it("asks for a layer's waveform once", async () => {
    const { looper, requests } = setup({ answer: () => [0.1, 0.2] });
    expect(await looper.peaks("layer-abcd1234")).toEqual([0.1, 0.2]);
    expect(await looper.peaks("layer-abcd1234")).toEqual([0.1, 0.2]);
    expect(requests).toHaveLength(1);
  });
});
