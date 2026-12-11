import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { parseToolFile } from "@practice-lab/protocol";
import { openDB } from "idb";
import type { AppUser } from "./auth";
import type { ToolRecord } from "./tools";
import {
  DeviceCommunity,
  FORMER_OWNER_ID,
  FORMER_OWNER_NAME,
  communityKey,
  forModeration,
  orphanedEntries,
  parsePublished,
  publishedId,
  searchIndexable,
  templateKey,
  unpublishOrphans,
  addedFromCommunityLabel,
  unpublishTool,
  validPublished,
} from "./community";

const tool = parseToolFile(
  `<script type="application/lab-manifest">{"id":"drill-abc","version":2,"sdkVersion":"0","title":"Drill","description":"A drill.","category":"Rhythm"}</script><p>x</p>`,
);
let n = 0;

describe("community", () => {
  it("publishes one entry per person and tool, updating it when published again", async () => {
    const community = new DeviceCommunity(`community-${++n}`);
    const id = publishedId("Uid_123ABC456xyz", "drill-abc");
    expect(id).toBe("uid123abc4-drill-abc");
    const entry = {
      id,
      ownerId: "uid",
      ownerName: "Sam",
      toolId: "drill-abc",
      version: 1,
      title: "Drill",
      description: "",
      category: "Rhythm" as const,
      tool,
    };
    const first = await community.publish(entry);
    const second = await community.publish({ ...entry, version: 2 });
    expect(second.publishedAt).toBe(first.publishedAt);
    expect((await community.list()).map((e) => e.version)).toEqual([2]);
    await community.unpublish(id);
    expect(await community.list()).toEqual([]);
  });

  it("deleting a tool unpublishes only its owner's entry; ratings stay", async () => {
    const community = new DeviceCommunity(`community-${++n}`);
    const entry = (ownerId: string) => ({
      id: publishedId(ownerId, "drill-abc"),
      ownerId,
      ownerName: "Sam",
      toolId: "drill-abc",
      version: 1,
      title: "Drill",
      description: "",
      category: "Rhythm" as const,
      tool,
    });
    await community.publish(entry("alice"));
    await community.publish(entry("bob"));
    const key = communityKey(publishedId("alice", "drill-abc"));
    await community.saveReview({
      toolKey: key,
      uid: "bob",
      name: "Bob",
      rating: 8,
      text: "",
    });
    expect(await unpublishTool(community, "alice", "drill-abc")).toBe(true);
    expect(await unpublishTool(community, "alice", "drill-abc")).toBe(false);
    expect(await unpublishTool(community, "alice", "not-published")).toBe(
      false,
    );
    expect((await community.list()).map((e) => e.ownerId)).toEqual(["bob"]);
    expect(await community.summary(key)).toEqual({ average: 8, count: 1 });
  });

  it("finds your entries whose tool is no longer in your library", async () => {
    const community = new DeviceCommunity(`community-${++n}`);
    const entry = (ownerId: string, toolId: string) => ({
      id: publishedId(ownerId, toolId),
      ownerId,
      ownerName: "Sam",
      toolId,
      version: 1,
      title: toolId,
      description: "",
      category: "Rhythm" as const,
      tool,
    });
    for (const e of [
      entry("me", "kept-one"),
      entry("me", "gone-one"),
      entry("other", "gone-two"),
    ])
      await community.publish(e);
    const list = await community.list();
    expect(
      orphanedEntries(list, "me", ["kept-one"]).map((e) => e.toolId),
    ).toEqual(["gone-one"]);
    expect(orphanedEntries(list, "me", ["kept-one", "gone-one"])).toEqual([]);
  });

  it("names who a community copy came from only when there is a name", () => {
    const base = { title: "Drone", ownerId: "u1" };
    expect(addedFromCommunityLabel({ ...base, ownerName: "Sam" })).toBe(
      "Added from the community (Drone by Sam)",
    );
    expect(addedFromCommunityLabel({ ...base, ownerName: "(unknown)" })).toBe(
      "Added from the community (Drone)",
    );
    expect(addedFromCommunityLabel({ ...base, ownerName: "" })).toBe(
      "Added from the community (Drone)",
    );
    expect(
      addedFromCommunityLabel({
        ...base,
        ownerId: FORMER_OWNER_ID,
        ownerName: FORMER_OWNER_NAME,
      }),
    ).toBe("Added from the community (Drone by a former member)");
  });

  describe("unpublishOrphans", () => {
    const me = { id: "me", name: "Me", isGuest: false } as AppUser;
    const entry = (ownerId: string, toolId: string) => ({
      id: publishedId(ownerId, toolId),
      ownerId,
      ownerName: "Sam",
      toolId,
      version: 1,
      title: toolId,
      description: "",
      category: "Rhythm" as const,
      tool,
    });
    const library = (live: string[], deleted: string[] = []) => ({
      list: async () => live.map((id) => ({ id }) as ToolRecord),
      listDeleted: async () => deleted.map((id) => ({ id }) as ToolRecord),
    });
    async function seeded() {
      const community = new DeviceCommunity(`community-${++n}`);
      for (const e of [
        entry("me", "kept-one"),
        entry("me", "gone-one"),
        entry("me", "binned-one"),
        entry("other", "gone-two"),
      ])
        await community.publish(e);
      return community;
    }

    it("takes the owner's entries whose tool is gone or in Recently deleted out, and nobody else's", async () => {
      const community = await seeded();
      const removed = await unpublishOrphans(
        community,
        me,
        library(["kept-one"], ["binned-one"]),
      );
      expect(removed.sort()).toEqual(
        [publishedId("me", "binned-one"), publishedId("me", "gone-one")].sort(),
      );
      expect((await community.list()).map((e) => e.toolId).sort()).toEqual([
        "gone-two",
        "kept-one",
      ]);
    });

    it("leaves everything when the library fails to load or comes back completely empty", async () => {
      const community = await seeded();
      await expect(
        unpublishOrphans(community, me, {
          list: async () => {
            throw new Error("offline");
          },
          listDeleted: async () => [],
        }),
      ).rejects.toThrow("offline");
      expect(await unpublishOrphans(community, me, library([], []))).toEqual(
        [],
      );
      expect(await community.list()).toHaveLength(4);
    });

    it("trusts only the server's list where there is one, not a cache missing a new tool (bug hunt P)", async () => {
      const community = await seeded();
      const cacheMissesNewTool = {
        // The cache doesn't have "gone-one" yet; the server does.
        ...library(["kept-one"], ["binned-one"]),
        listAllFromServer: async () =>
          ["kept-one", "gone-one"]
            .map((id) => ({ id }) as ToolRecord)
            .concat([{ id: "binned-one", deletedAt: 1 } as ToolRecord]),
      };
      expect(await unpublishOrphans(community, me, cacheMissesNewTool)).toEqual(
        [publishedId("me", "binned-one")],
      );
      await expect(
        unpublishOrphans(community, me, {
          ...library(["kept-one"]),
          listAllFromServer: async () => {
            throw new Error("unreachable");
          },
        }),
      ).rejects.toThrow("unreachable");
      expect((await community.list()).map((e) => e.toolId).sort()).toEqual([
        "gone-one",
        "gone-two",
        "kept-one",
      ]);
    });
  });

  it("averages ratings out of 10, one review per person, and rejects other numbers", async () => {
    const community = new DeviceCommunity(`community-${++n}`);
    const key = templateKey("interval-ear");
    await community.saveReview({
      toolKey: key,
      uid: "a",
      name: "A",
      rating: 7,
      text: "ok",
    });
    await community.saveReview({
      toolKey: key,
      uid: "a",
      name: "A",
      rating: 9,
      text: "better",
    });
    await community.saveReview({
      toolKey: key,
      uid: "b",
      name: "B",
      rating: 6,
      text: "",
    });
    expect(await community.summary(key)).toEqual({ average: 7.5, count: 2 });
    expect(await community.summary(communityKey("other"))).toEqual({
      average: null,
      count: 0,
    });
    await expect(
      community.saveReview({
        toolKey: key,
        uid: "c",
        name: "C",
        rating: 11,
        text: "",
      }),
    ).rejects.toThrow(/1 to 10/);
    await expect(
      community.saveReview({
        toolKey: key,
        uid: "c",
        name: "C",
        rating: 7.5,
        text: "",
      }),
    ).rejects.toThrow(/whole numbers/);
    await community.removeAllBy("a");
    expect(await community.summary(key)).toEqual({ average: 6, count: 1 });
  });

  it("keeps what a deleted account published, anonymized, and deletes the reviews it wrote", async () => {
    const community = new DeviceCommunity(`community-${++n}`);
    const mineId = publishedId("Uid_123ABC456xyz", "drill-abc");
    const theirsId = publishedId("other", "drill-abc");
    const mine = await community.publish({
      id: mineId,
      ownerId: "Uid_123ABC456xyz",
      ownerName: "Sam",
      toolId: "drill-abc",
      version: 2,
      title: "Drill",
      description: "A drill.",
      category: "Rhythm",
      instrument: "guitar",
      level: "beginner",
      image: "data:image/jpeg;base64,AAAA",
      tool,
    });
    await community.publish({
      ...mine,
      id: theirsId,
      ownerId: "other",
      ownerName: "Alex",
    });
    // A rating on their own tool by someone else stays; the one they gave Alex goes.
    await community.saveReview({
      toolKey: communityKey(mineId),
      uid: "other",
      name: "Alex",
      rating: 8,
      text: "nice",
    });
    await community.saveReview({
      toolKey: communityKey(theirsId),
      uid: "Uid_123ABC456xyz",
      name: "Sam",
      rating: 3,
      text: "meh",
    });
    await community.removeAllBy("Uid_123ABC456xyz");

    const kept = await community.get(mineId);
    expect(kept).toEqual({
      ...mine,
      ownerId: FORMER_OWNER_ID,
      ownerName: FORMER_OWNER_NAME,
    });
    expect(JSON.stringify(kept)).not.toMatch(/Uid_123ABC456xyz|Sam/);
    expect(await community.summary(communityKey(mineId))).toEqual({
      average: 8,
      count: 1,
    });
    expect(await community.summary(communityKey(theirsId))).toEqual({
      average: null,
      count: 0,
    });
    expect((await community.get(theirsId))?.ownerName).toBe("Alex");
    // Nobody can take it down as its owner any more (admins still can).
    expect(
      await unpublishTool(community, "Uid_123ABC456xyz", "drill-abc"),
    ).toBe(false);
    expect(await community.listBy("Uid_123ABC456xyz")).toEqual([]);
  });

  describe("checking entries from other accounts (bug hunt AG)", () => {
    const now = 1_800_000_000_000;
    const good = {
      id: "uid123abc4-drill-abc",
      ownerId: "Uid_123ABC456xyz",
      ownerName: "Sam",
      toolId: "drill-abc",
      version: 2,
      title: "Drill",
      description: "A drill.",
      category: "Rhythm",
      instrument: "guitar",
      level: "beginner",
      tool,
      publishedAt: now - 1000,
      updatedAt: now - 1000,
    };

    it("keeps a good entry and drops one with a bad instrument instead of crashing", () => {
      expect(parsePublished(good.id, good, now)?.title).toBe("Drill");
      expect(
        parsePublished(good.id, { ...good, instrument: 7 }, now),
      ).toBeNull();
      const kept = validPublished(
        [
          { id: good.id, data: good },
          { id: "bad-one", data: { ...good, id: "bad-one", instrument: 7 } },
        ],
        now,
      );
      expect(kept.map((e) => e.id)).toEqual([good.id]);
    });

    it("drops entries of the wrong shape, with a different id, or dated in the future", () => {
      for (const bad of [
        null,
        "x",
        {},
        { ...good, category: "Nope" },
        { ...good, level: "expert" },
        { ...good, title: 5 },
        { ...good, version: "2" },
        { ...good, tool: { html: "<p>x</p>" } },
        { ...good, updatedAt: "soon" },
        { ...good, updatedAt: now + 7 * 24 * 60 * 60 * 1000 },
        { ...good, updatedAt: Number.MAX_SAFE_INTEGER },
      ])
        expect(parsePublished(good.id, bad, now)).toBeNull();
      expect(parsePublished("someone-else", good, now)).toBeNull();
    });

    it("leaves a bad entry out of the device catalog's list and get", async () => {
      const name = `community-${++n}`;
      const community = new DeviceCommunity(name);
      await community.publish({
        ...good,
        category: "Rhythm" as const,
        instrument: undefined,
        level: undefined,
      });
      const db = await openDB(name, 1);
      await db.put("community", { ...good, id: "bad-entry", instrument: 7 });
      db.close();
      expect((await community.list()).map((e) => e.id)).toEqual([good.id]);
      expect(await community.get("bad-entry")).toBeNull();
    });

    it("shows a bad entry to admins as a safe stand-in they can unpublish", () => {
      const entry = forModeration("bad-entry", {
        ...good,
        instrument: 7,
        title: { evil: true },
      });
      expect(entry.id).toBe("bad-entry");
      expect(entry.ownerId).toBe(good.ownerId);
      expect(entry.title).toBe("(invalid entry) bad-entry");
      expect(forModeration(good.id, good).title).toBe("Drill");
    });
  });
});

describe("searchIndexable", () => {
  const entry = (description: string, instructions?: string) => ({
    title: "Swing Drill",
    description,
    tool: {
      ...tool,
      manifest: { ...tool.manifest, ...(instructions ? { instructions } : {}) },
    },
  });
  it("keeps thin tools out of search and lets described ones in", () => {
    expect(searchIndexable(entry("A drill."))).toBe(false);
    expect(
      searchIndexable(
        entry("Practice swung eighths against a ride pattern at any tempo."),
      ),
    ).toBe(false);
    expect(
      searchIndexable(
        entry(
          "Practice swung eighths against a ride pattern at any tempo.",
          "Start slow, count out loud, and only raise the tempo once four bars in a row feel relaxed and even.",
        ),
      ),
    ).toBe(true);
    // A long description needs no instructions, but a bare title and instructions aren't enough.
    expect(
      searchIndexable(
        entry(
          "Practice swung eighths against a ride pattern, with a count-in, an accent on two and four, and a tempo that climbs a little after every clean pass, so it keeps pushing you.",
        ),
      ),
    ).toBe(true);
    expect(
      searchIndexable(
        entry(
          "Swing.",
          "Start slow, count out loud, and only raise the tempo once four bars in a row feel relaxed and even, then keep going.",
        ),
      ),
    ).toBe(false);
  });
});
