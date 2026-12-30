import { describe, expect, it } from "vitest";
import {
  MediaControlSchema,
  MediaOfferSchema,
  MediaRequestSchema,
  MediaStateSchema,
  audioStateOf,
} from "./media";
import { z } from "zod";
import { AudioOfferSchema } from "./audio";
import { InitMessage } from "../messages";
import {
  FINE_STEMS,
  MediaStemsSchema,
  STEMS,
  STEM_PARTS,
  STEM_PEAKS,
  STEM_SOURCES,
  StemLevelsSchema,
} from "./stems";

describe("media opens (Song Studio 2)", () => {
  it("accepts open and a length-limited link", () => {
    expect(
      MediaOfferSchema.parse({ open: "link", link: " https://youtu.be/x " }),
    ).toEqual({ open: "link", link: "https://youtu.be/x" });
    for (const open of ["file", "record", "saved", "link"])
      expect(MediaOfferSchema.safeParse({ open }).success).toBe(true);
    expect(MediaOfferSchema.safeParse({ open: "camera" }).success).toBe(false);
    expect(MediaOfferSchema.safeParse({ link: "x".repeat(301) }).success).toBe(
      false,
    );
  });

  it("is ignored, not rejected, by a schema from before it (old hosts strip unknown keys)", () => {
    // AudioOfferSchema is what MediaOfferSchema extended before `open`: an old host's parse.
    const old = AudioOfferSchema.extend({
      record: MediaOfferSchema.shape.record,
    });
    expect(old.parse({ open: "file", link: "x", record: true })).toEqual({
      record: true,
    });
    expect(
      MediaRequestSchema.safeParse({
        action: "show",
        offer: { open: "record" },
      }).success,
    ).toBe(true);
  });

  it("has a stop-recording control and a recording state that lab.audio never sees", () => {
    expect(
      MediaControlSchema.safeParse({ action: "stop-recording" }).success,
    ).toBe(true);
    const state = MediaStateSchema.parse({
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
      recording: { seconds: 2, source: "video" },
      source: "link",
    });
    expect(state.recording).toEqual({ seconds: 2, source: "video" });
    const audio = audioStateOf(state);
    expect(audio).not.toHaveProperty("recording");
    expect(audio).not.toHaveProperty("source");
  });

  it("keeps the init flags optional", () => {
    expect(InitMessage.shape.mediaOpen.safeParse(undefined).success).toBe(true);
    expect(InitMessage.shape.mediaLink.safeParse(true).success).toBe(true);
  });
});

describe("separated parts: guitar, piano and the rest (20 December 2026)", () => {
  const state = {
    loaded: true,
    duration: 60,
    time: 0,
    playing: false,
    rate: 1,
    start: 0,
    end: 60,
    loop: false,
    kind: "audio",
    transpose: 0,
    focus: "full",
    gap: 0,
    trainer: null,
    mirror: false,
    passes: 0,
  } as const;
  const four = { vocals: 1, drums: 1, bass: 1, other: 1 };

  it("names every part, the four that make the whole first", () => {
    expect(STEMS).toEqual(["vocals", "drums", "bass", "other"]);
    expect(FINE_STEMS).toEqual(["guitar", "piano", "rest"]);
    expect(STEM_PARTS).toEqual([...STEMS, ...FINE_STEMS]);
    // What transcribe and analyze listen to is unchanged.
    expect(STEM_SOURCES).toEqual([...STEMS, "no-drums"]);
  });

  it("carries the parts, their levels and their waveforms; a state without them still reads", () => {
    const parsed = MediaStateSchema.parse({
      ...state,
      stems: {
        status: "ready",
        levels: { ...four, guitar: 0 },
        parts: STEM_PARTS.map((name) => ({ name, level: 0.2 })),
      },
      stemPeaks: { guitar: [0, 0.5, 1], rest: [] },
    });
    expect(parsed.stems?.parts).toHaveLength(7);
    expect(parsed.stems?.levels.guitar).toBe(0);
    expect(parsed.stemPeaks?.guitar).toEqual([0, 0.5, 1]);
    expect(audioStateOf(parsed)).not.toHaveProperty("stemPeaks");
    // A host from before: four levels and no parts.
    expect(
      MediaStateSchema.safeParse({
        ...state,
        stems: { status: "ready", levels: four },
      }).success,
    ).toBe(true);
    // An unknown part, or a waveform too long, is refused.
    expect(
      MediaStemsSchema.safeParse({
        status: "ready",
        levels: four,
        parts: [{ name: "kazoo" }],
      }).success,
    ).toBe(false);
    expect(
      MediaStateSchema.safeParse({
        ...state,
        stemPeaks: { guitar: new Array(STEM_PEAKS + 1).fill(0) },
      }).success,
    ).toBe(false);
  });

  it("is stripped, not refused, by a schema from before it", () => {
    // MediaStemsSchema as it was: four levels, no parts.
    const old = z.object({
      status: MediaStemsSchema.shape.status,
      levels: z.object({
        vocals: z.number(),
        drums: z.number(),
        bass: z.number(),
        other: z.number(),
      }),
    });
    expect(
      old.parse({
        status: "ready",
        levels: { ...four, guitar: 1, piano: 1, rest: 1 },
        parts: [{ name: "guitar" }],
      }),
    ).toEqual({ status: "ready", levels: four });
  });

  it("has a save-stem control for any part, and levels for the pieces of other", () => {
    for (const stem of STEM_PARTS)
      expect(
        MediaControlSchema.safeParse({ action: "save-stem", stem }).success,
      ).toBe(true);
    expect(
      MediaControlSchema.safeParse({ action: "save-stem", stem: "no-drums" })
        .success,
    ).toBe(false);
    expect(StemLevelsSchema.parse({ guitar: 0, rest: 0.5 })).toEqual({
      guitar: 0,
      rest: 0.5,
    });
    expect(StemLevelsSchema.safeParse({ piano: 2 }).success).toBe(false);
  });
});
