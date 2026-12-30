import { describe, expect, it } from "vitest";
import {
  MARKERS_MAX,
  MediaControlSchema,
  MediaStateSchema,
  applyMarkerControl,
  findMarker,
  markerLoop,
  tidyMarkers,
  type Marker,
} from "./media";
import {
  VideoControlSchema,
  VideoPlayerCommandSchema,
  VideoStateSchema,
  videoMarkerKey,
} from "./video";

const markers: Marker[] = [
  { id: "intro", time: 0, name: "Intro" },
  { id: "verse", time: 12, name: "Verse" },
  { id: "solo", time: 40.5, name: "Solo" },
];

describe("markers", () => {
  it("finds a marker by id, then by name ignoring case", () => {
    expect(findMarker(markers, "verse")?.time).toBe(12);
    expect(findMarker(markers, "SOLO")?.id).toBe("solo");
    expect(findMarker(markers, "bridge")).toBeUndefined();
  });

  it("adds in time order, replaces a repeated id, renames and removes", () => {
    let list = applyMarkerControl(markers, {
      action: "marker-add",
      marker: { id: "b", time: 30, name: "Bridge" },
    });
    expect(list.map((m) => m.id)).toEqual(["intro", "verse", "b", "solo"]);
    list = applyMarkerControl(list, {
      action: "marker-add",
      marker: { id: "b", time: 35, name: "Bridge" },
    });
    expect(list.filter((m) => m.id === "b")).toEqual([
      { id: "b", time: 35, name: "Bridge" },
    ]);
    list = applyMarkerControl(list, {
      action: "marker-rename",
      marker: "Bridge",
      name: "Middle 8",
    });
    expect(findMarker(list, "b")?.name).toBe("Middle 8");
    list = applyMarkerControl(list, {
      action: "marker-remove",
      marker: "intro",
    });
    expect(list.map((m) => m.id)).toEqual(["verse", "b", "solo"]);
    expect(
      applyMarkerControl(list, { action: "marker-remove", marker: "nope" }),
    ).toBe(list);
  });

  it("keeps markers inside the recording and at most MARKERS_MAX", () => {
    expect(
      tidyMarkers([{ id: "x", time: 90, name: "Late" }], 60)[0]?.time,
    ).toBe(60);
    const full = Array.from({ length: MARKERS_MAX }, (_, i) => ({
      id: `m${i}`,
      time: i,
      name: `M${i}`,
    }));
    expect(
      applyMarkerControl(full, {
        action: "marker-add",
        marker: { id: "extra", time: 1, name: "Extra" },
      }),
    ).toBe(full);
  });

  it("works out a named loop's passage", () => {
    expect(markerLoop(markers, "verse", "solo", 60)).toEqual({
      start: 12,
      end: 40.5,
    });
    expect(markerLoop(markers, "Solo", "verse", 60)).toEqual({
      start: 12,
      end: 40.5,
    });
    expect(markerLoop(markers, "verse", null, 60)).toEqual({
      start: 12,
      end: 40.5,
    });
    expect(markerLoop(markers, "solo", null, 60)).toEqual({
      start: 40.5,
      end: 60,
    });
    expect(markerLoop(markers, 5, 8, 60)).toEqual({ start: 5, end: 8 });
    expect(markerLoop(markers, "verse", 90, 60)).toEqual({
      start: 12,
      end: 60,
    });
    expect(markerLoop(markers, "missing", null, 60)).toBeNull();
    expect(markerLoop(markers, "verse", "verse", 60)).toBeNull();
  });

  it("validates marker commands for media and video, and keeps them away from player pages", () => {
    expect(
      MediaControlSchema.safeParse({
        action: "marker-add",
        marker: { id: "a1", time: 3, name: "  Verse " },
      }).data,
    ).toEqual({
      action: "marker-add",
      marker: { id: "a1", time: 3, name: "Verse" },
    });
    expect(
      MediaControlSchema.safeParse({
        action: "marker-add",
        marker: { id: "bad id!", time: 3, name: "x" },
      }).success,
    ).toBe(false);
    expect(
      MediaControlSchema.safeParse({
        action: "marker-rename",
        marker: "a1",
        name: "",
      }).success,
    ).toBe(false);
    expect(
      MediaControlSchema.safeParse({
        action: "loop-between",
        from: "a1",
        to: null,
      }).success,
    ).toBe(true);
    expect(
      MediaControlSchema.safeParse({
        action: "set",
        settings: { markers, loop: true },
      }).success,
    ).toBe(true);
    expect(
      VideoControlSchema.safeParse({
        action: "loop-between",
        from: 3,
        to: "Solo",
      }).success,
    ).toBe(true);
    expect(
      VideoControlSchema.safeParse({ action: "set", settings: { markers } })
        .success,
    ).toBe(true);
    expect(
      VideoPlayerCommandSchema.safeParse({
        type: "lab-video-command",
        command: { action: "marker-remove", marker: "a1" },
      }).success,
    ).toBe(false);
  });

  it("reads states from an app without markers as having none", () => {
    const media = MediaStateSchema.parse({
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
    });
    expect(media.markers).toEqual([]);
    const video = VideoStateSchema.parse({
      provider: "youtube",
      loaded: false,
      playing: false,
      time: 0,
      duration: 0,
      rate: 1,
      start: 0,
      end: null,
      loop: false,
      gap: 0,
      passes: 0,
    });
    expect(video.markers).toEqual([]);
    expect(
      videoMarkerKey({ provider: "tiktok", id: "6718335390845095173" }),
    ).toBe("tiktok:6718335390845095173");
  });
});
