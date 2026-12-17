import { describe, expect, it } from "vitest";
import {
  MediaControlSchema,
  MediaOfferSchema,
  MediaRequestSchema,
  MediaStateSchema,
  audioStateOf,
} from "./media";
import { AudioOfferSchema } from "./audio";
import { InitMessage } from "./messages";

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
