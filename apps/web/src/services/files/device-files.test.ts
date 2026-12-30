import "fake-indexeddb/auto";
import { readZip } from "@practice-lab/sdk/zip";
import { describe, expect, it, vi } from "vitest";
import { zipBlobs } from "../../library/export/zip";
import { audioExtension, deviceFiles } from "./device-files";
import { DeviceMemoryRepository, MemoryFileStore } from "../tools/memory";
import { memoryTakeStore, type StoredTake } from "../recordings/tool-takes";

const bytes = (text: string) => new TextEncoder().encode(text);
const text = (data: Uint8Array) => new TextDecoder().decode(data);

const take = (id: string, name: string, body: string): StoredTake =>
  ({
    id,
    owner: "metronome",
    tool: "Click / Trainer",
    name,
    note: "",
    createdAt: Date.UTC(2026, 11, 10),
    duration: 1,
    startBar: null,
    bpm: null,
    rate: 1,
    refStart: null,
    offset: 0,
    mime: "audio/webm;codecs=opus",
    bytes: body.length,
    blob: new Blob([body], { type: "audio/webm" }),
    peaks: [],
    data: null,
  }) as StoredTake;

describe("the files download (bug hunt B)", () => {
  it("zips kept files, takes and recordings, and reads back byte for byte", async () => {
    const memory = new DeviceMemoryRepository("me");
    const memoryFiles = new MemoryFileStore("me");
    const item = (id: string, tool: string, name: string) => ({
      id,
      tool,
      shelf: "files",
      name,
      json: "null",
      size: 3,
      file: { name, type: "audio/wav", size: 3 },
      createdAt: 0,
      updatedAt: 0,
    });
    await memory.save(item("m1", "ear-trainer", "lick.wav") as never);
    await memoryFiles.write("m1", "ear-trainer", bytes("abc"));
    // A tool in Recently deleted: its file stays out.
    await memory.save(item("m2", "gone-tool", "old.wav") as never);
    await memoryFiles.write("m2", "gone-tool", bytes("xyz"));
    // An item whose file is on another device: nothing to download.
    await memory.save(item("m3", "ear-trainer", "elsewhere.wav") as never);

    const files = await deviceFiles({
      memory,
      memoryFiles,
      tools: {
        get: async (id: string) =>
          (id === "gone-tool" ? { deletedAt: 1 } : null) as never,
      },
      toolTakes: memoryTakeStore([
        take("t1", "Take: 1", "one"),
        take("t2", "Take: 1", "two"),
      ]),
      audioTakes: async () => [
        {
          id: "a1",
          createdAt: Date.UTC(1970, 0, 1, 12),
          blob: new Blob(["aud"], { type: "audio/mp4" }),
        },
      ],
      audioLoops: async () => [
        {
          id: "l1",
          fileKey: "song.mp3::10::5",
          name: "Bridge",
          start: 3,
          end: 8,
          rate: 0.75,
          note: "",
          createdAt: 0,
        },
      ],
      recordings: async () => [
        { id: "r1", title: "Lesson 10/12", mimeType: "video/webm", bytes: 4 },
      ],
      recording: async () => new Blob(["rec", "!"]),
    });
    expect(files.map((f) => f.path)).toEqual([
      "Kept by tools/ear-trainer/lick.wav",
      "Takes/Click Trainer/Take 1.webm",
      "Takes/Click Trainer/Take 1 (2).webm",
      "Audio page takes/Take 1970-01-01.m4a",
      "Audio page takes/Saved sections.json",
      "Lesson recordings/Lesson 10 12.webm",
    ]);

    const zip = new Uint8Array(await (await zipBlobs(files)).arrayBuffer());
    const read = new Map<string, string>();
    for (const entry of readZip(zip))
      read.set(entry.name, text(await entry.read()));
    expect(Object.fromEntries(read)).toEqual({
      "Kept by tools/ear-trainer/lick.wav": "abc",
      "Takes/Click Trainer/Take 1.webm": "one",
      "Takes/Click Trainer/Take 1 (2).webm": "two",
      "Audio page takes/Take 1970-01-01.m4a": "aud",
      "Audio page takes/Saved sections.json": JSON.stringify(
        [
          {
            file: "song.mp3",
            name: "Bridge",
            startSeconds: 3,
            endSeconds: 8,
            speed: 0.75,
            note: "",
          },
        ],
        null,
        2,
      ),
      "Lesson recordings/Lesson 10 12.webm": "rec!",
    });
  });

  it("keeps the song, place, speed and note of each Audio page take", async () => {
    const files = await deviceFiles({
      tools: { get: async () => null },
      toolTakes: memoryTakeStore(),
      audioTakes: async () =>
        ["a1", "a2"].map((id) => ({
          id,
          createdAt: Date.UTC(1970, 0, 1, 12),
          blob: new Blob([id], { type: "audio/webm" }),
          fileKey: "song.mp3::10::5",
          refStart: 12.5,
          rate: 0.75,
          note: `Note of ${id}`,
        })),
      audioLoops: async () => [],
      recordings: async () => [],
    });
    const about = files.find((f) => f.path.endsWith("About the takes.json"));
    const place = { file: "song.mp3", startSeconds: 12.5, speed: 0.75 };
    expect(JSON.parse(await (about!.blob as Blob).text())).toEqual([
      { take: "Take 1970-01-01.webm", ...place, note: "Note of a1" },
      { take: "Take 1970-01-01 (2).webm", ...place, note: "Note of a2" },
    ]);
  });

  it("names an evening's take with that day, not the next one's", async () => {
    vi.stubEnv("TZ", "America/New_York");
    const files = await deviceFiles({
      tools: { get: async () => null },
      toolTakes: memoryTakeStore([]),
      audioTakes: async () => [
        {
          id: "a1",
          createdAt: Date.UTC(2026, 11, 26, 1, 30),
          blob: new Blob(["aud"], { type: "audio/mp4" }),
        },
      ],
      recordings: async () => [],
    });
    vi.unstubAllEnvs();
    expect(files.map((f) => f.path)).toEqual([
      "Audio page takes/Take 2026-12-25.m4a",
    ]);
  });

  it("has nothing to offer on a device without files", async () => {
    const files = await deviceFiles({
      tools: { get: async () => null },
      toolTakes: memoryTakeStore(),
      audioTakes: async () => [],
      audioLoops: async () => [],
      recordings: async () => [],
    });
    expect(files).toEqual([]);
  });

  it("names audio files by their type", () => {
    expect(audioExtension("audio/webm;codecs=opus")).toBe("webm");
    expect(audioExtension("audio/mp4")).toBe("m4a");
    expect(audioExtension("video/mp4")).toBe("mp4");
    expect(audioExtension("audio/wav")).toBe("wav");
    expect(audioExtension("")).toBe("bin");
  });
});
