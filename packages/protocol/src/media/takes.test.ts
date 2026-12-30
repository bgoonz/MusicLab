import { describe, expect, it } from "vitest";
import { InputEventSchema, REQUEST_METHODS, ToolManifestSchema } from "../index";
import {
  TAKES_LIMITS,
  TakesRequestSchema,
  TakesStateSchema,
  nextTakeName,
  takeExtension,
  takesRoom,
} from "./takes";

describe("lab.takes protocol", () => {
  it("is a request method and a manifest permission", () => {
    expect(REQUEST_METHODS).toContain("takes");
    const manifest = ToolManifestSchema.parse({
      id: "t1",
      version: 1,
      sdkVersion: "0",
      title: "T",
      category: "Rhythm",
      permissions: ["record"],
    });
    expect(manifest.permissions).toEqual(["record"]);
  });

  it("accepts the documented requests and refuses bad ones", () => {
    const ok = [
      {
        action: "record",
        startAt: 1_000,
        name: "Bar 4",
        startBar: 4,
        bpm: 90,
        maxSeconds: 60,
        withReference: true,
      },
      { action: "stop" },
      {
        action: "play",
        id: "take-abcd1234",
        from: 2,
        startAt: 5,
        withReference: true,
        volume: 0.5,
      },
      { action: "list", all: true },
      { action: "note", id: "take-abcd1234", note: "rushed bar 3" },
      { action: "data", id: "take-abcd1234", data: { trace: [1, 2, 3] } },
      { action: "save", id: "take-abcd1234" },
    ];
    for (const request of ok)
      expect(
        TakesRequestSchema.safeParse(request).success,
        JSON.stringify(request),
      ).toBe(true);
    const bad = [
      { action: "record", maxSeconds: TAKES_LIMITS.maxSeconds + 1 },
      { action: "record", name: "" },
      { action: "play", id: "../etc/passwd" },
      { action: "rename", id: "take-abcd1234", name: "x".repeat(61) },
      {
        action: "data",
        id: "take-abcd1234",
        data: "x".repeat(TAKES_LIMITS.dataBytes),
      },
      { action: "upload", id: "take-abcd1234" },
    ];
    for (const request of bad)
      expect(
        TakesRequestSchema.safeParse(request).success,
        JSON.stringify(request),
      ).toBe(false);
  });

  it("carries the recorder's state to the tool as an input event", () => {
    const state = {
      status: "recording",
      take: "take-abcd1234",
      time: 1.5,
      count: 2,
    };
    expect(TakesStateSchema.parse(state)).toEqual(state);
    expect(InputEventSchema.safeParse({ kind: "takes", state }).success).toBe(
      true,
    );
    expect(
      InputEventSchema.safeParse({
        kind: "takes",
        state: { ...state, status: "uploading" },
      }).success,
    ).toBe(false);
  });

  it("names new takes after the highest number", () => {
    expect(nextTakeName([])).toBe("Take 1");
    expect(nextTakeName([{ name: "Take 1" }, { name: "Take 4" }])).toBe(
      "Take 5",
    );
    expect(nextTakeName([{ name: "Verse" }, { name: "Chorus" }])).toBe(
      "Take 3",
    );
  });

  it("refuses a new take when the device is full", () => {
    expect(takesRoom([{ bytes: 1_000 }])).toEqual({ ok: true });
    const many = Array.from({ length: TAKES_LIMITS.maxCount }, () => ({
      bytes: 10,
    }));
    expect(takesRoom(many)).toMatchObject({
      ok: false,
      error: expect.stringContaining("Delete some"),
    });
    expect(
      takesRoom([{ bytes: TAKES_LIMITS.maxTotalBytes - 1_000 }]),
    ).toMatchObject({ ok: false });
  });

  it("picks the file extension from the recorder's type", () => {
    expect(takeExtension("audio/webm;codecs=opus")).toBe("webm");
    expect(takeExtension("audio/mp4")).toBe("m4a");
    expect(takeExtension("audio/ogg; codecs=opus")).toBe("ogg");
    expect(takeExtension("")).toBe("webm");
  });
});
