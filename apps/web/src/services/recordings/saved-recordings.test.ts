import { MEDIA_ACCEPT, acceptsFile } from "@practice-lab/protocol";
import { describe, expect, it, vi } from "vitest";
import type { FileEntry, FileStore } from "../../files/store";
import {
  PLAYER_TAKE,
  deviceSources,
  extensionFor,
  listSavedRecordings,
  searchRecordings,
  takeSource,
  type SavedSources,
} from "./saved-recordings";
import type { Take } from "./takes";
import type { StoredTake } from "./tool-takes";

const here = vi.hoisted(() => ({ state: {} as object }));
vi.mock("../../files/storage/location", () => ({
  loadFiles: async () => {},
  filesState: () => here.state,
}));

const toolTake = (over: Partial<StoredTake>): StoredTake => ({
  id: "t1",
  owner: "looper",
  tool: "Bryan's Looper",
  name: "Loop 3",
  note: "",
  createdAt: 3_000,
  duration: 8,
  startBar: null,
  bpm: 90,
  rate: 1,
  refStart: null,
  offset: 0,
  mime: "audio/wav",
  bytes: 4,
  blob: new Blob(["RIFF"], { type: "audio/wav" }),
  peaks: [],
  data: { looper: { layer: null, layers: 2, bars: 4 } },
  ...over,
});

const practiceTake: Take = {
  id: "p1",
  fileKey: "song.mp3::1::1",
  refStart: 0,
  rate: 1,
  latencyCut: 0,
  duration: 12,
  blob: new Blob(["x"], { type: "audio/webm" }),
  note: "Verse, cleaner\nsecond line",
  createdAt: 2_000,
};

function store(entries: FileEntry[]): FileStore {
  return {
    backing: "folder",
    label: "Practice Lab",
    list: async () => [],
    all: async () => entries,
    save: async () => entries[0]!,
    read: async () => new Blob(["mp3"], { type: "audio/mpeg" }),
    open: async () => ({ url: "", release() {} }),
    rename: async (f) => f,
    move: async (f) => f,
    remove: async () => {},
  };
}

const file = (
  name: string,
  modified: number,
  path: string[] = [],
): FileEntry => ({
  kind: "file",
  name,
  path,
  size: 3,
  modified,
});

describe("saved recordings", () => {
  it.each([
    ["ready", "ready"],
    ["app", "ready"],
    ["cloud", "ready"],
    ["locked", "locked"],
    ["none", "none"],
    ["unavailable", "none"],
  ])("looks in My files where it is here (%s)", async (status, listed) => {
    here.state = { status, store: store([]) };
    const files = await (await deviceSources()).files();
    expect(files.status).toBe(listed);
  });

  it("lists loops, takes and audio files newest first, with where each came from", async () => {
    const sources: SavedSources = {
      toolTakes: async () => [
        toolTake({}),
        toolTake({
          id: "t2",
          name: "Take 1",
          tool: "Video Loop Practice",
          data: null,
          createdAt: 1_000,
        }),
        toolTake({
          id: "t3",
          name: "Loop 3 · layer 1",
          createdAt: 3_001,
          data: { looper: { layer: 1, layers: 2, bars: 4 } },
        }),
      ],
      practiceTakes: async () => [practiceTake],
      files: async () => ({
        status: "ready",
        store: store([
          file("Lesson.m4a", 4_000, ["Lessons"]),
          file("Chart.pdf", 5_000),
          file("Demo.MP3", 500),
        ]),
      }),
    };
    const { recordings, files, unread } = await listSavedRecordings(sources);
    expect(files).toBe("ready");
    expect(unread).toBe(false);
    expect(recordings.map((r) => [r.name, r.from, r.seconds])).toEqual([
      ["Lesson.m4a", "My files › Lessons", null],
      ["Loop 3 · layer 1", "Bryan's Looper, loop layer", 8],
      ["Loop 3", "Bryan's Looper, loop", 8],
      ["Verse, cleaner", "Audio Practice", 12],
      ["Take 1", "Video Loop Practice", 8],
      ["Demo.MP3", "My files", null],
    ]);
    const loop = await recordings[2]!.file();
    expect(loop.name).toBe("Loop 3.wav");
    expect(loop.type).toBe("audio/wav");
    const lesson = await recordings[0]!.file();
    expect(lesson.name).toBe("Lesson.m4a");
  });

  it("lists videos in My files too for a player that opens them", async () => {
    const { recordings } = await listSavedRecordings(
      {
        toolTakes: async () => [],
        practiceTakes: async () => [],
        files: async () => ({
          status: "ready",
          store: store([
            file("Lesson.mp4", 4_000),
            file("Demo.mp3", 500),
            file("Chart.pdf", 5_000),
          ]),
        }),
      },
      (name) => acceptsFile(MEDIA_ACCEPT.any, { name }),
    );
    expect(recordings.map((r) => r.name)).toEqual(["Lesson.mp4", "Demo.mp3"]);
  });

  it("starts a take where its music starts, at its make-up gain", async () => {
    const calls: [number, number][] = [];
    const { recordings } = await listSavedRecordings({
      toolTakes: async () => [
        toolTake({ offset: 0.8, gain: 4, mime: "audio/webm", data: null }),
      ],
      practiceTakes: async () => [],
      files: async () => ({ status: "none" }),
      render: async (_blob, offset, gain) => {
        calls.push([offset, gain]);
        return new Blob(["wav"], { type: "audio/wav" });
      },
    });
    const opened = await recordings[0]!.file();
    expect(calls).toEqual([[0.8, 4]]);
    expect(opened.name).toBe("Loop 3.wav");
  });

  it("keeps the stored file when it can't be decoded, and leaves out places that fail", async () => {
    const { recordings, files, unread } = await listSavedRecordings({
      toolTakes: async () => [toolTake({ offset: 0.5, mime: "audio/webm" })],
      practiceTakes: async () => {
        throw new Error("blocked");
      },
      files: async () => ({ status: "locked" }),
      render: async () => null,
    });
    expect(files).toBe("locked");
    // The list says that some are missing, instead of "none yet".
    expect(unread).toBe(true);
    expect(recordings).toHaveLength(1);
    const opened = await recordings[0]!.file();
    expect(opened.type).toBe("audio/wav");
  });

  it("searches names and places, and names extensions", () => {
    const list = [
      { id: "a", name: "Loop 3", from: "Bryan's Looper, loop" },
      { id: "b", name: "Lesson.m4a", from: "My files" },
    ].map((r) => ({
      ...r,
      seconds: 1,
      createdAt: 1,
      file: async () => new File([], ""),
    }));
    expect(searchRecordings(list, "looper loop").map((r) => r.id)).toEqual([
      "a",
    ]);
    // Without the accent, or in the plural, as in the library's own search.
    expect(searchRecordings(list, "loopers").map((r) => r.id)).toEqual(
      searchRecordings(list, "looper").map((r) => r.id),
    );
    expect(searchRecordings(list, "  ").map((r) => r.id)).toEqual(["a", "b"]);
    expect(extensionFor("audio/mp4")).toBe("m4a");
    expect(extensionFor("audio/webm;codecs=opus")).toBe("webm");
    expect(takeSource({ tool: "", data: null })).toBe("A tool");
  });
});

it("offers Delete, which can be undone, for every take: the tool that made it may be gone", async () => {
  const kept = new Map(
    [
      toolTake({ id: "own" }),
      toolTake({ id: "player", data: PLAYER_TAKE }),
    ].map((take) => [take.id, take]),
  );
  const { recordings } = await listSavedRecordings({
    toolTakes: async () => [...kept.values()],
    takeStore: {
      put: async (take) => void kept.set(take.id, take),
      delete: async (id) => void kept.delete(id),
    },
    practiceTakes: async () => [practiceTake],
    files: async () => ({ status: "none" }),
  });
  const offered = recordings.filter((item) => item.remove);
  expect(offered.map((item) => item.id).sort()).toEqual([
    "tool:own",
    "tool:player",
  ]);
  const player = offered.find((item) => item.id === "tool:player")!;
  const undo = await player.remove!();
  expect([...kept.keys()]).toEqual(["own"]);
  await undo();
  expect(kept.get("player")?.data).toBe(PLAYER_TAKE);
});
