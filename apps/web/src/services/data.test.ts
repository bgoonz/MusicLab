import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseToolFile } from "@practice-lab/protocol";
import {
  addSlot,
  emptyWeek,
  withDay,
  type CalendarWeek,
} from "./practice/calendar/calendar";
import type { CommunityRepository } from "./community/community";
import type { ExcerptRecord } from "./lessons/excerpts";
import {
  clearGuestData,
  countAll,
  deleteAllLessons,
  deleteAllTools,
  deleteEverything,
  exportAll,
  exportFileName,
  importAll,
  parseExport,
  RESTORE_LIMITS,
  whyNotRestorable,
} from "./data";
import { DeviceCommunity, publishedId } from "./community/community";
import type { ScoreRecord } from "./lessons/scores";
import { IndexedDbLessonRepository, newLesson } from "./lessons/lessons";
import type { ProgressRepository } from "./tools/progress";
import { IndexedDbRecords } from "./records";
import { unfinishedImport } from "./account/unfinished-import";
import {
  starterRoutine,
  type RoutineRecord,
  type SessionRecord,
} from "./practice/routines/routines";
import { IndexedDbToolRepository } from "./tools/tools";
import type { SettingsRepository } from "./account/user-settings";
import type { UserSettings } from "@practice-lab/protocol";
import {
  appendVideo,
  newVideoPlaylist,
  PLAYLIST_VIDEO_MAX,
  savedVideoId,
  type SavedVideo,
  type VideoPlaylist,
} from "./tools/youtube-library";

class MemoryProgress implements ProgressRepository {
  data = new Map<string, unknown>();
  async load(id: string) {
    return this.data.get(id) ?? null;
  }
  async save(id: string, value: unknown) {
    this.data.set(id, value);
  }
  async clear(id: string) {
    this.data.delete(id);
  }
  async list() {
    return [...this.data.entries()].map(([toolId, data]) => ({ toolId, data }));
  }
  async clearAll() {
    this.data.clear();
  }
}
class MemorySettings implements SettingsRepository {
  value: UserSettings | null = null;
  async load() {
    return this.value;
  }
  async save(settings: UserSettings) {
    this.value = settings;
  }
  async clear() {
    this.value = null;
  }
}

afterEach(() => vi.unstubAllEnvs());

let n = 0;
const stores = (owner: string) => {
  n += 1;
  return {
    tools: new IndexedDbToolRepository(owner, `data-tools-${n}`),
    progress: new MemoryProgress(),
    lessons: new IndexedDbLessonRepository(owner, `data-lessons-${n}`),
    routines: new IndexedDbRecords<RoutineRecord>(
      owner,
      "routines",
      `data-routines-${n}`,
    ),
    sessions: new IndexedDbRecords<SessionRecord>(
      owner,
      "sessions",
      `data-sessions-${n}`,
    ),
    settings: new MemorySettings(),
    calendar: new IndexedDbRecords<CalendarWeek>(
      owner,
      "calendar",
      `data-calendar-${n}`,
    ),
    videos: new IndexedDbRecords<SavedVideo>(
      owner,
      "videos",
      `data-videos-${n}`,
    ),
    playlists: new IndexedDbRecords<VideoPlaylist>(
      owner,
      "playlists",
      `data-playlists-${n}`,
    ),
  };
};
const tool = (id: string, body: string) =>
  parseToolFile(
    `<script type="application/lab-manifest">{"id":"${id}","version":1,"sdkVersion":"0","title":"Drill","category":"Rhythm"}</script><p>${body}</p>`,
  );

describe("export and import", () => {
  let source: ReturnType<typeof stores>;
  beforeEach(async () => {
    source = stores("a");
    await source.tools.addVersion({
      tool: tool("drill", "v1"),
      label: "Built",
      kind: "created",
    });
    await source.tools.addVersion({
      tool: tool("drill", "v2"),
      label: "Changed",
      kind: "changed",
    });
    await source.progress.save("drill", { best: 3 });
    await source.lessons.save(
      newLesson({ ownerId: "a", transcript: "x", lessonDate: "2026-11-20" }),
    );
    const routine = await source.routines.save(starterRoutine("a"));
    await source.calendar.save(
      withDay(emptyWeek("2026-W48", "a"), "2026-11-25", (day) =>
        addSlot(day, routine.id),
      ),
    );
  });

  it("round-trips every version, progress, lessons and routines through a file", async () => {
    const file = JSON.stringify(await exportAll(source));
    const target = stores("b");
    const counts = await importAll(target, parseExport(file));
    expect(counts).toMatchObject({
      tools: 1,
      lessons: 1,
      routines: 1,
      weeks: 1,
      skipped: 0,
    });
    expect(
      (await target.calendar.get("2026-W48"))?.days.wed.slots,
    ).toHaveLength(1);
    expect((await target.tools.versions("drill")).map((v) => v.label)).toEqual([
      "Built",
      "Changed",
    ]);
    expect(await target.progress.load("drill")).toEqual({ best: 3 });
  });

  it("brings a tool back showing the version it showed, not the newest", async () => {
    const [first] = await source.tools.versions("drill");
    await source.tools.setCurrent("drill", first!.id);
    const data = parseExport(JSON.stringify(await exportAll(source)));
    const target = stores("b");
    await importAll(target, data);
    expect((await target.tools.current("drill"))?.tool.html).toContain("v1");
    expect(await target.tools.versions("drill")).toHaveLength(2);
    // A copy under a new id too.
    await importAll(target, data);
    const copy = (await target.tools.list()).find((t) => t.id !== "drill")!;
    expect((await target.tools.current(copy.id))?.tool.html).toContain("v1");
  });

  it("the same file again after an import that stopped goes on from there, without a second copy", async () => {
    const kept = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => void kept.set(k, v),
      removeItem: (k: string) => void kept.delete(k),
    });
    try {
      await source.tools.addVersion({
        tool: tool("second", "s1"),
        label: "Built",
        kind: "created",
      });
      const text = JSON.stringify(await exportAll(source));
      const data = parseExport(text);
      // One tool there already (it comes in as a copy), the other new.
      const target = stores("b");
      await target.tools.addVersion({
        tool: tool("second", "other"),
        label: "Built",
        kind: "created",
      });
      const add = target.tools.addVersion.bind(target.tools);
      for (const stopAfter of [1, 1]) {
        let left = stopAfter;
        target.tools.addVersion = async (given) => {
          if (left-- <= 0) throw new Error("offline");
          return add(given);
        };
        await expect(
          importAll(target, data, undefined, unfinishedImport("b", text)),
        ).rejects.toThrow("offline");
      }
      target.tools.addVersion = add;
      const last = unfinishedImport("b", text);
      expect(await importAll(target, data, undefined, last)).toMatchObject({
        tools: 2,
      });
      last.end();
      expect(await target.tools.list()).toHaveLength(3);
      expect(
        (await target.tools.versions("drill")).map((v) => v.label),
      ).toEqual(["Built", "Changed"]);
      // Ended: importing it once more on purpose makes copies, as it always did.
      const again = unfinishedImport("b", text);
      expect(again.ids.size).toBe(0);
      await importAll(target, data, undefined, again);
      expect(await target.tools.list()).toHaveLength(5);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("keeps the library's order, and leaves out the card pictures an import wouldn't read", async () => {
    const { version } = await source.tools.addVersion({
      tool: tool("newer", "v1"),
      label: "Built",
      kind: "created",
    });
    await source.tools.setThumbnail("newer", {
      image: "data:image/jpeg;base64,AA==",
      versionId: version.id,
      takenAt: 1,
    });
    const order = async (from: typeof source) =>
      (await from.tools.list()).map((t) => t.id);
    const data = await exportAll(source);
    expect(data.tools.some((t) => t.record.thumbnail)).toBe(false);
    const target = stores("b");
    // Each save a moment after the one before, as on a real device.
    let now = Date.now();
    const clock = vi.spyOn(Date, "now").mockImplementation(() => ++now);
    await importAll(target, data);
    clock.mockRestore();
    expect(await order(target)).toEqual(await order(source));
  });

  it("says when an import wouldn't take the export back", async () => {
    const data = await exportAll(source);
    expect(whyNotRestorable(data, JSON.stringify(data))).toBeNull();
    const huge = { ...data, lessons: Array(3_001).fill(data.lessons[0]) };
    expect(whyNotRestorable(huge, "{}")).toMatch(/more lessons/);
    const text = { length: RESTORE_LIMITS.textChars + 1 } as string;
    expect(whyNotRestorable(data, text)).toMatch(/too large/);
  });

  it("deleting an account's lessons offline says so at once, before any goes", async () => {
    vi.stubGlobal("navigator", { onLine: false });
    try {
      await expect(
        deleteAllLessons(source, { account: true }),
      ).rejects.toMatchObject({ code: "unavailable" });
      expect(await source.lessons.list()).toHaveLength(1);
      // A guest's are on this device: no connection needed.
      await deleteAllLessons(source);
      expect(await source.lessons.list()).toEqual([]);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("exports lesson scores and brings them back with their lesson (bug hunt B)", async () => {
    const score = (owner: string) =>
      new IndexedDbRecords<ScoreRecord>(
        owner,
        "scores",
        `data-scores-${n}-${owner}`,
      );
    const from = { ...source, scores: score("a") };
    const lesson = (await source.lessons.list())[0]!;
    await from.scores.save({
      id: "score-1",
      ownerId: "a",
      updatedAt: 0,
      createdAt: 5,
      lessonId: lesson.id,
      title: "Etude",
      fileName: "etude.musicxml",
      xml: "<score-partwise/>",
    });
    const data = parseExport(JSON.stringify(await exportAll(from)));
    expect(data.scores).toEqual([
      expect.objectContaining({
        id: "score-1",
        lessonId: lesson.id,
        xml: "<score-partwise/>",
      }),
    ]);
    expect(data.scores![0]).not.toHaveProperty("ownerId");
    const target = { ...stores("b"), scores: score("b") };
    await importAll(target, data);
    expect(await target.scores.get("score-1")).toMatchObject({
      ownerId: "b",
      lessonId: lesson.id,
      title: "Etude",
    });
    // Again: nothing is doubled.
    await importAll(target, data);
    expect(await target.scores.list()).toHaveLength(1);
    // A score whose lesson isn't in the account stays out.
    const stray = {
      ...data,
      scores: [{ ...data.scores![0]!, id: "score-2", lessonId: "gone" }],
    };
    await importAll(target, stray);
    expect(await target.scores.get("score-2")).toBeNull();
    // A damaged score is refused, before anything is written.
    const { xml: _xml, ...noText } = data.scores![0]!;
    expect(() =>
      parseExport(JSON.stringify({ ...data, scores: [noText] })),
    ).toThrow(/lesson score/);
    // An older export, without scores, still imports.
    const { scores: _none, ...older } = data;
    await expect(
      importAll(stores("c"), parseExport(JSON.stringify(older))),
    ).resolves.toBeTruthy();
  });

  it("names an evening's export with that day, not the next one's", () => {
    vi.stubEnv("TZ", "America/New_York");
    expect(exportFileName("2026-12-26T01:30:00.000Z")).toBe(
      "practice-lab-2026-12-25.json",
    );
  });

  it("imports a tool whose id is taken as a copy, and skips what's already there", async () => {
    const data = parseExport(JSON.stringify(await exportAll(source)));
    const counts = await importAll(source, data);
    expect(counts).toMatchObject({
      tools: 1,
      lessons: 0,
      routines: 0,
      weeks: 0,
      skipped: 3,
    });
    expect((await source.tools.list()).length).toBe(2);
    expect(() => parseExport("{}")).toThrow(/isn't a Practice Lab export/);
  });

  it("exports, restores and deletes videos, playlists and their lesson and routine associations", async () => {
    const reference = { videoId: "M7lc1UVf-VE", title: "Guitar lesson" };
    const id = savedVideoId(reference.videoId);
    await source.videos.save({
      ...reference,
      id,
      category: "Guitar",
      ownerId: "a",
      updatedAt: 0,
    });
    const playlist = await source.playlists.save({
      ...newVideoPlaylist("a", "Guitar practice"),
      videos: [reference],
    });
    const [lesson] = await source.lessons.list();
    const [routine] = await source.routines.list();
    await source.lessons.save({
      ...lesson!,
      videos: [reference],
      playlistIds: [playlist.id],
    });
    await source.routines.patch(routine!.id, {
      videos: [reference],
      playlistIds: [playlist.id],
    });

    const data = parseExport(JSON.stringify(await exportAll(source)));
    const target = stores("b");
    expect(await importAll(target, data)).toMatchObject({
      videos: 1,
      playlists: 1,
    });
    expect(await target.videos.get(id)).toMatchObject({
      ...reference,
      category: "Guitar",
      ownerId: "b",
    });
    expect(await target.playlists.get(playlist.id)).toMatchObject({
      title: "Guitar practice",
      videos: [reference],
      ownerId: "b",
    });
    expect(await target.lessons.get(lesson!.id)).toMatchObject({
      videos: [reference],
      playlistIds: [playlist.id],
    });
    expect(await target.routines.get(routine!.id)).toMatchObject({
      videos: [reference],
      playlistIds: [playlist.id],
    });
    expect(await importAll(target, data)).toMatchObject({
      videos: 0,
      playlists: 0,
    });
    await deleteEverything(target);
    expect(await target.videos.list()).toEqual([]);
    expect(await target.playlists.list()).toEqual([]);
    expect(await target.lessons.list()).toEqual([]);
  });

  it("keeps both playlist additions when they are saved together and leaves a deleted playlist deleted", async () => {
    const playlist = await source.playlists.save(
      newVideoPlaylist("a", "Warm-up"),
    );
    const add = (videoId: string) =>
      source.playlists.update(playlist.id, (current) => ({
        ...current,
        videos: appendVideo(
          current.videos,
          { videoId, title: videoId },
          PLAYLIST_VIDEO_MAX,
        ),
      }));
    await Promise.all([add("M7lc1UVf-VE"), add("dQw4w9WgXcQ")]);
    expect(
      (await source.playlists.get(playlist.id))?.videos.map(
        (video) => video.videoId,
      ),
    ).toEqual(["M7lc1UVf-VE", "dQw4w9WgXcQ"]);
    await expect(add("M7lc1UVf-VE")).rejects.toThrow(/already here/);
    await source.playlists.remove(playlist.id);
    await expect(add("dQw4w9WgXcQ")).rejects.toThrow(/no longer available/);
    expect(await source.playlists.get(playlist.id)).toBeNull();
  });

  it("refuses a damaged or oversized export whole, before writing anything", async () => {
    const good = JSON.parse(JSON.stringify(await exportAll(source))) as Record<
      string,
      unknown[]
    >;
    const damaged = {
      ...good,
      routines: [{ id: "r1", drills: [{ minutes: 5 }] }],
    };
    expect(() => parseExport(JSON.stringify(damaged))).toThrow(
      /damaged or too large: a routine is incomplete/,
    );
    const huge = {
      ...good,
      lessons: Array.from({ length: 3_001 }, (_, i) => ({
        id: `l${i}`,
        plan: [],
      })),
    };
    expect(() => parseExport(JSON.stringify(huge))).toThrow(
      /more lessons than a restore accepts/,
    );
    const badTool = {
      ...good,
      tools: [
        {
          record: { id: "t" },
          versions: [{ tool: { html: "x".repeat(300_000), manifest: {} } }],
        },
      ],
    };
    expect(() => parseExport(JSON.stringify(badTool))).toThrow(
      /larger than a tool may be/,
    );
    const badVideo = {
      ...good,
      lessons: [
        {
          id: "l1",
          plan: [],
          videos: [{ videoId: "https://example.com", title: "Video" }],
        },
      ],
    };
    expect(() => parseExport(JSON.stringify(badVideo))).toThrow(
      /invalid video links/,
    );
  });

  it("deleting all tools takes the published ones out of the community, and only the owner's", async () => {
    const community = new DeviceCommunity(`data-community-${n}`);
    const [record] = await source.tools.list();
    const entry = (ownerId: string) => ({
      id: publishedId(ownerId, record!.id),
      ownerId,
      ownerName: "Sam",
      toolId: record!.id,
      version: 1,
      title: "Drill",
      description: "",
      category: "Rhythm" as const,
      tool: tool("drill", "v1"),
    });
    await community.publish(entry("a"));
    await community.publish(entry("someoneelse"));
    await deleteAllTools(source, { repository: community, uid: "a" });
    expect(await source.tools.list()).toEqual([]);
    expect((await community.list()).map((e) => e.ownerId)).toEqual([
      "someoneelse",
    ]);
  });

  it("deleting the account leaves its published tools up as a Former member's and removes the rest", async () => {
    const community = new DeviceCommunity(`data-community-account-${n}`);
    const [record] = await source.tools.list();
    const entry = (ownerId: string) => ({
      id: publishedId(ownerId, record!.id),
      ownerId,
      ownerName: "Sam",
      toolId: record!.id,
      version: 1,
      title: "Drill",
      description: "",
      category: "Rhythm" as const,
      instrument: "guitar",
      tool: tool("drill", "v1"),
    });
    const before = await community.publish(entry("a"));
    await community.publish(entry("someoneelse"));
    await deleteEverything(source, { repository: community, uid: "a" });
    expect(await source.tools.list()).toEqual([]);
    expect(await source.lessons.list()).toEqual([]);
    expect(await source.routines.list()).toEqual([]);
    const kept = await community.get(before.id);
    expect(kept).toEqual({
      ...before,
      ownerId: "former-member",
      ownerName: "Former member",
    });
    expect(
      (await community.list()).map((e) => [e.ownerId, e.ownerName]).sort(),
    ).toEqual([
      ["former-member", "Former member"],
      ["someoneelse", "Sam"],
    ]);
  });

  it("leaves deleted tools and their progress out of an export, and imports over a deleted id as a copy", async () => {
    await source.tools.addVersion({
      tool: tool("gone", "x"),
      label: "Built",
      kind: "created",
    });
    await source.progress.save("gone", { best: 1 });
    await source.tools.trash("gone", 1_000);
    const data = await exportAll(source);
    expect(data.tools.map((t) => t.record.id)).toEqual(["drill"]);
    expect(data.progress.map((p) => p.toolId)).toEqual(["drill"]);

    // An older export that still has the tool: the one in Recently deleted stays as it is.
    const old = parseExport(
      JSON.stringify({
        ...data,
        tools: [
          {
            record: { ...data.tools[0]!.record, id: "gone" },
            versions: data.tools[0]!.versions,
          },
        ],
      }),
    );
    await importAll(source, old);
    expect(
      (await source.tools.listDeleted()).map((t) => [t.id, t.deletedAt]),
    ).toEqual([["gone", 1_000]]);
    expect((await source.tools.list()).some((t) => t.basedOn === "gone")).toBe(
      true,
    );
  });

  it("deletes everything, Recently deleted too", async () => {
    await source.tools.addVersion({
      tool: tool("gone", "x"),
      label: "Built",
      kind: "created",
    });
    await source.tools.trash("gone");
    await deleteEverything(source);
    expect(await source.tools.listDeleted()).toEqual([]);
    expect(await source.tools.list()).toEqual([]);
    expect(await source.lessons.list()).toEqual([]);
    expect(await source.routines.list()).toEqual([]);
    expect(await source.progress.list()).toEqual([]);
  });

  it("clearing this device takes the passages too, and the confirmation counts them", async () => {
    const excerpts = new IndexedDbRecords<ExcerptRecord>(
      "a",
      "excerpts",
      `data-excerpts-${n}`,
    );
    await excerpts.save({ id: "passage-1" } as ExcerptRecord);
    const device = { ...source, excerpts };
    expect(await countAll(device)).toMatchObject({ passages: 1, tools: 1 });
    await clearGuestData(device);
    expect(await excerpts.list()).toEqual([]);
    expect(await countAll(device)).toMatchObject({
      passages: 0,
      tools: 0,
      lessons: 0,
      routines: 0,
    });
  });

  it("deletes lesson scores with the lessons, and stops shared routines before deleting routines", async () => {
    const scores = new IndexedDbRecords<ScoreRecord>(
      "a",
      "scores",
      `data-scores-${n}`,
    );
    const lesson = (await source.lessons.list())[0]!;
    await scores.save({
      id: "score-1",
      ownerId: "a",
      updatedAt: 0,
      createdAt: 0,
      lessonId: lesson.id,
      title: "Etude",
      fileName: "etude.musicxml",
      xml: "<score-partwise/>",
    });
    // An account's can't be deleted offline: it says so before the first one, and none goes.
    vi.stubGlobal("navigator", { onLine: false });
    await expect(
      deleteAllLessons({ lessons: source.lessons, scores }, { account: true }),
    ).rejects.toMatchObject({ code: "unavailable" });
    expect(await source.lessons.list()).not.toEqual([]);
    vi.unstubAllGlobals();
    await deleteAllLessons({ lessons: source.lessons, scores });
    expect(await scores.list()).toEqual([]);

    await scores.save({
      id: "score-2",
      ownerId: "a",
      updatedAt: 0,
      createdAt: 0,
      lessonId: "l",
      title: "Etude",
      fileName: "etude.musicxml",
      xml: "<score-partwise/>",
    });
    const order: string[] = [];
    const real = source.routines;
    const routines = {
      list: () => real.list(),
      get: (id: string) => real.get(id),
      save: (r: RoutineRecord) => real.save(r),
      remove: async (id: string) => {
        order.push("routine");
        await real.remove(id);
      },
    };
    await deleteEverything(
      { ...source, scores, routines },
      {
        repository: {
          removeAllBy: async () => {},
        } as unknown as CommunityRepository,
        uid: "a",
        unshare: async () => {
          order.push("unshare");
        },
      },
    );
    expect(order).toEqual(["unshare", "routine"]);
    expect(await scores.list()).toEqual([]);
  });
});
