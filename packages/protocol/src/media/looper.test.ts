import { describe, expect, it } from "vitest";
import { InputEventSchema, REQUEST_METHODS } from "../index";
import {
  LOOPER_EMPTY,
  LOOPER_LIMITS,
  LooperRequestSchema,
  LooperStateSchema,
  barsToSeconds,
  quantizeLoopLength,
} from "./looper";

describe("lab.looper protocol", () => {
  it("is a request method and an input event", () => {
    expect(REQUEST_METHODS).toContain("looper");
    expect(
      InputEventSchema.safeParse({ kind: "looper", state: LOOPER_EMPTY })
        .success,
    ).toBe(true);
  });

  it("accepts the documented requests", () => {
    const ok = [
      { action: "record", startAt: 1_000, bars: 2, bpm: 90, beatsPerBar: 4 },
      { action: "record", bars: null, bpm: 120, quantize: "bar" },
      { action: "record", passes: 3 },
      { action: "finish" },
      { action: "play", startAt: 5 },
      { action: "stop" },
      { action: "layer", id: "layer-abcd1234", muted: true, volume: 0.5 },
      { action: "remove", id: "layer-abcd1234" },
      { action: "undo" },
      { action: "redo" },
      { action: "clear" },
      { action: "playback", speed: 0.5, reverse: true },
      { action: "volume", volume: 0.8 },
      { action: "peaks", id: "layer-abcd1234" },
      { action: "save", name: "Loop", passes: 4 },
      { action: "keep", layers: true },
      { action: "sources" },
      { action: "sources", ask: true },
      {
        action: "input",
        source: "microphone",
        deviceId: "iface-1",
        label: "Guitar interface",
      },
      { action: "input", source: "midi" },
      { action: "file" },
    ];
    for (const request of ok)
      expect(
        LooperRequestSchema.safeParse(request).success,
        JSON.stringify(request),
      ).toBe(true);
  });

  it("refuses bad requests", () => {
    const bad = [
      { action: "record", bars: 0 },
      { action: "record", bars: LOOPER_LIMITS.maxBars + 1 },
      { action: "record", passes: 9 },
      { action: "record", startAt: -1 },
      { action: "layer", id: "../etc", muted: true },
      { action: "layer", id: "layer-abcd1234", volume: 2 },
      { action: "playback", speed: 2 },
      { action: "save", passes: 100 },
      { action: "save", name: "" },
      { action: "input", source: "file" },
      { action: "input", source: "microphone", deviceId: "x".repeat(201) },
      { action: "eval" },
    ];
    for (const request of bad)
      expect(
        LooperRequestSchema.safeParse(request).success,
        JSON.stringify(request),
      ).toBe(false);
  });

  it("keeps the state small and bounded", () => {
    const layers = Array.from(
      { length: LOOPER_LIMITS.maxLayers + 1 },
      (_, i) => ({
        id: `layer-abcd${i}xyz`,
        number: i + 1,
        muted: false,
        volume: 1,
        peak: 0.5,
      }),
    );
    expect(
      LooperStateSchema.safeParse({
        ...LOOPER_EMPTY,
        layers: layers.slice(0, LOOPER_LIMITS.maxLayers),
      }).success,
    ).toBe(true);
    expect(
      LooperStateSchema.safeParse({ ...LOOPER_EMPTY, layers }).success,
    ).toBe(false);
    expect(
      LooperStateSchema.safeParse({ ...LOOPER_EMPTY, level: 1.5 }).success,
    ).toBe(false);
  });

  it("rounds a free loop to the beat or bar, within the limits", () => {
    expect(barsToSeconds(2, 120, 4)).toBe(4);
    expect(quantizeLoopLength(4.2, { bpm: 120, beatsPerBar: 4 })).toEqual({
      seconds: 4,
      bars: 2,
    });
    expect(
      quantizeLoopLength(4.3, { bpm: 120, beatsPerBar: 4, quantize: "beat" })
        .seconds,
    ).toBe(4.5);
    expect(
      quantizeLoopLength(5.2, { bpm: 120, beatsPerBar: 4, quantize: "bar" }),
    ).toEqual({ seconds: 6, bars: 3 });
    expect(quantizeLoopLength(0.1, { bpm: 120, quantize: "bar" }).seconds).toBe(
      2,
    );
    expect(quantizeLoopLength(3.33, {})).toEqual({ seconds: 3.33, bars: null });
    expect(quantizeLoopLength(0.01, { quantize: "none" }).seconds).toBe(
      LOOPER_LIMITS.minSeconds,
    );
    expect(
      quantizeLoopLength(200, { bpm: 60, beatsPerBar: 4, quantize: "bar" })
        .seconds,
    ).toBeLessThanOrEqual(LOOPER_LIMITS.maxSeconds);
  });
});
