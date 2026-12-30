import { describe, expect, it } from "vitest";
import {
  FilePickRequestSchema,
  FilePickResultSchema,
  acceptParts,
  acceptWords,
  acceptsFile,
  fileTypes,
  FILE_PICK_MAX_BYTES,
} from "./file-pick";
import { MEDIA_ACCEPT } from "../media/media";
import { HostToSandboxSchema, REQUEST_METHODS } from "../messages";

const SCORES =
  ".musicxml,.xml,.mxl,application/vnd.recordare.musicxml+xml,application/vnd.recordare.musicxml";
const TAB = ".gp,.gp3,.gp4,.gp5,.gpx,.musicxml,.xml,.mxl,.txt";
const READING = ".musicxml,.xml,.mxl,.mid,.midi,.abc,.txt";

const takes = (accept: string, ...names: string[]) =>
  names.filter((name) => acceptsFile(accept, { name }));

describe("acceptsFile", () => {
  const folder = [
    "Groove at 92 BPM.wav",
    "Take 3.webm",
    "Lesson.m4a",
    "Clip.mp4",
    "Groove 3.mid",
    "Autumn Leaves.musicxml",
    "Etude.mxl",
    "Riff.gp5",
    "Riff.txt",
    "Practice log.csv",
    "Staff paper.pdf",
    "My tool.html",
    "practice-lab-2026-12-20.json",
    "README",
  ];

  it("gives an audio player sound only: no MIDI, no video, no scores", () => {
    expect(takes(MEDIA_ACCEPT.audio, ...folder)).toEqual([
      "Groove at 92 BPM.wav",
      "Take 3.webm",
      "Lesson.m4a",
    ]);
  });

  it("gives a video player video, and a media player both", () => {
    expect(takes(MEDIA_ACCEPT.video, ...folder)).toEqual([
      "Take 3.webm",
      "Clip.mp4",
    ]);
    expect(takes(MEDIA_ACCEPT.any, ...folder)).toEqual([
      "Groove at 92 BPM.wav",
      "Take 3.webm",
      "Lesson.m4a",
      "Clip.mp4",
    ]);
  });

  it("gives score tools MusicXML, and MIDI only where they say so", () => {
    expect(takes(SCORES, ...folder)).toEqual([
      "Autumn Leaves.musicxml",
      "Etude.mxl",
    ]);
    expect(takes(READING, ...folder)).toEqual([
      "Groove 3.mid",
      "Autumn Leaves.musicxml",
      "Etude.mxl",
      "Riff.txt",
    ]);
  });

  it("gives Tab Riff its tab formats", () => {
    expect(takes(TAB, ...folder)).toEqual([
      "Autumn Leaves.musicxml",
      "Etude.mxl",
      "Riff.gp5",
      "Riff.txt",
    ]);
  });

  it("matches extensions and types without regard to case, and a whole extension only", () => {
    expect(acceptsFile(".MXL", { name: "ETUDE.MXL" })).toBe(true);
    expect(acceptsFile(".mid", { name: "Groove.midi" })).toBe(false);
    expect(acceptsFile(".xml", { name: "Score.musicxml" })).toBe(false);
    expect(acceptsFile("TEXT/PLAIN", { name: "notes.txt" })).toBe(true);
  });

  it("uses a file's own type when it has one", () => {
    expect(
      acceptsFile("audio/*", { name: "recording", type: "audio/webm" }),
    ).toBe(true);
    expect(
      acceptsFile("audio/*", { name: "song.bin", type: "audio/mpeg; x=1" }),
    ).toBe(true);
    expect(
      acceptsFile("image/*", { name: "song.bin", type: "audio/mpeg" }),
    ).toBe(false);
    // A MIDI file is never "audio" to a player, even when it says audio/midi.
    expect(acceptsFile("audio/*", { name: "groove", type: "audio/midi" })).toBe(
      false,
    );
    expect(acceptsFile("audio/midi", { name: "groove.mid" })).toBe(true);
  });

  it("takes anything when accept is empty or names nothing usable", () => {
    expect(acceptsFile("", { name: "README" })).toBe(true);
    expect(acceptsFile(" , ", { name: "a.wav" })).toBe(true);
    expect(acceptsFile("not a type", { name: "a.wav" })).toBe(true);
    expect(acceptsFile(".", { name: "a." })).toBe(false);
  });
});

describe("the parts of an accept", () => {
  it("keeps extensions and media types, lower case", () => {
    expect(acceptParts(" .MID, audio/* ,junk, ,text/plain")).toEqual([
      ".mid",
      "audio/*",
      "text/plain",
    ]);
  });

  it("names what a tool opens in words", () => {
    expect(
      acceptWords(".musicxml,.mxl,application/vnd.recordare.musicxml"),
    ).toEqual([".musicxml", ".mxl"]);
    expect(acceptWords("audio/*,.mp3,video/*")).toEqual([
      "audio files",
      ".mp3",
      "video files",
    ]);
    expect(acceptWords("")).toEqual([]);
  });

  it("names a media type by its extensions", () => {
    expect(acceptWords("image/jpeg,image/png,image/webp,image/gif")).toEqual([
      ".jpg",
      ".jpeg",
      ".png",
      ".webp",
      ".gif",
    ]);
    expect(acceptWords(".json,application/json")).toEqual([".json"]);
    expect(acceptWords("application/x-unknown")).toEqual([]);
  });

  it("knows a .webm may be sound or video", () => {
    expect(fileTypes("Take.webm")).toEqual(["audio/webm", "video/webm"]);
    expect(fileTypes("Take.webm", "audio/webm;codecs=opus")).toEqual([
      "audio/webm",
      "video/webm",
    ]);
    expect(fileTypes("README")).toEqual([]);
  });
});

describe("the file.pick request", () => {
  it("is a request the host accepts", () => {
    expect(REQUEST_METHODS).toContain("file.pick");
  });

  it("takes an accept, empty by default, and refuses a long one", () => {
    expect(FilePickRequestSchema.parse({})).toEqual({ accept: "" });
    expect(FilePickRequestSchema.parse({ accept: ".mid" })).toEqual({
      accept: ".mid",
    });
    expect(
      FilePickRequestSchema.safeParse({ accept: "x".repeat(1001) }).success,
    ).toBe(false);
  });

  it("answers a file with its bytes, or null", () => {
    expect(FilePickResultSchema.parse(null)).toBeNull();
    expect(
      FilePickResultSchema.safeParse({
        name: "Riff.gp5",
        type: "",
        bytes: new Uint8Array([1, 2]),
        modified: 1,
        from: "my-files",
      }).success,
    ).toBe(true);
    expect(
      FilePickResultSchema.safeParse({
        name: "Riff.gp5",
        type: "",
        bytes: "not bytes",
        modified: 1,
        from: "device",
      }).success,
    ).toBe(false);
  });
});

describe("the open-file message", () => {
  const good = {
    kind: "open-file",
    id: 1,
    input: "file",
    name: "Tune.musicxml",
    type: "",
    bytes: new Uint8Array(3),
    modified: 0,
  };
  const ok = (more: object) =>
    HostToSandboxSchema.safeParse({
      type: "input",
      event: { ...good, ...more },
    }).success;

  it("is one named file, no bigger than a picked one, and nothing else", () => {
    expect(ok({})).toBe(true);
    expect(ok({ bytes: "text" })).toBe(false);
    expect(ok({ name: "" })).toBe(false);
    expect(ok({ input: "" })).toBe(false);
    expect(ok({ path: ["Sheet music"] })).toBe(false);
    expect(ok({ bytes: new Uint8Array(FILE_PICK_MAX_BYTES + 1) })).toBe(false);
  });
});
