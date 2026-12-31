import { fromRestValue } from "../firestore/firestore-rest";
import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { parseToolFile } from "@practice-lab/protocol";
import { openDB } from "idb";
import type { AppUser } from "../sign-in/auth";
import type { ToolRecord } from "../tools/tools";
import {
  DeviceCommunity,
  type CommunityRepository,
  CARD_FIELDS,
  fetchCards,
  fetchDrawings,
  FORMER_OWNER_ID,
  FORMER_OWNER_NAME,
  communityKey,
  forModeration,
  orphanedEntries,
  parsePublished,
  InvalidPublishError,
  publishedId,
  searchIndexable,
  templateKey,
  unpublishOrphans,
  unpublishIfGone,
  sweepOrphansOnce,
  SWEEP_EVERY_MS,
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

  it("refuses to publish a tool that isn't a valid file or is too big (E2)", async () => {
    const community = new DeviceCommunity(`t-${crypto.randomUUID()}`);
    const id = publishedId("me", "drill-abc");
    const tool = {
      manifest: {
        id: "drill-abc",
        version: 1,
        sdkVersion: "0" as const,
        title: "Drill",
        description: "",
        category: "Rhythm" as const,
        permissions: [],
      },
      html: "<p>x</p>",
    };
    const entry = {
      id,
      ownerId: "me",
      ownerName: "Me",
      toolId: "drill-abc",
      version: 1,
      title: "Drill",
      description: "",
      category: "Rhythm" as const,
      tool,
    };
    for (const bad of [
      { ...tool, html: "x".repeat(256_001) },
      { ...tool, html: " " },
      { ...tool, manifest: { ...tool.manifest, permissions: ["camera"] } },
    ])
      await expect(
        community.publish({ ...entry, tool: bad as typeof tool }),
      ).rejects.toThrow(InvalidPublishError);
    expect(await community.get(id)).toBeNull();
    await community.publish(entry);
    expect(await community.get(id)).not.toBeNull();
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
    /** A library on this device: get() with includeDeleted, counting what was read. */
    const library = (live: string[], deleted: string[] = []) => {
      const reads: string[] = [];
      return {
        reads,
        get: async (id: string, options?: { includeDeleted?: boolean }) => {
          reads.push(id);
          if (live.includes(id)) return { id } as ToolRecord;
          if (deleted.includes(id) && options?.includeDeleted)
            return { id, deletedAt: 1 } as ToolRecord;
          return null;
        },
      };
    };
    /** A community's methods bound to it, to fake a shared one over a device catalog. */
    const pick = (c: DeviceCommunity): CommunityRepository => ({
      scope: c.scope,
      canWrite: () => true,
      list: () => c.list(),
      cards: () => c.cards(),
      drawings: (ids) => c.drawings(ids),
      setDrawing: (id, drawing) => c.setDrawing(id, drawing),
      setImage: (id, image) => c.setImage(id, image),
      listBy: (uid) => c.listBy(uid),
      get: (id) => c.get(id),
      publish: (e) => c.publish(e),
      unpublish: (id) => c.unpublish(id),
      summary: (k) => c.summary(k),
      reviews: (k, l) => c.reviews(k, l),
      review: (k, u) => c.review(k, u),
      saveReview: (r) => c.saveReview(r),
      removeReview: (k, u) => c.removeReview(k, u),
      report: (r) => c.report(r),
      underReview: (id) => c.underReview(id),
      removeAllBy: (uid) => c.removeAllBy(uid),
    });
    async function seeded(name = `community-${++n}`) {
      const community = new DeviceCommunity(name);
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

    it("reads only the published tools, never the whole library (pass 3, C2)", async () => {
      const community = await seeded();
      const tools = library(["kept-one", "a", "b", "c"], ["binned-one"]);
      await unpublishOrphans(community, me, tools);
      expect(tools.reads.sort()).toEqual([
        "binned-one",
        "gone-one",
        "kept-one",
      ]);
      // Someone who never published reads nothing from their library at all.
      const empty = new DeviceCommunity(`community-${++n}`);
      const theirs = library(["a", "b"]);
      expect(await unpublishOrphans(empty, me, theirs)).toEqual([]);
      expect(theirs.reads).toEqual([]);
    });

    it("a signed-in owner with a large library: the clean-up reads two tools, not 90 MB (pass 3, C2)", async () => {
      // 300 tools, each record with a card picture near the 400 KB limit, as Firestore keeps them.
      const community = new DeviceCommunity(`community-${++n}`);
      await community.publish(entry("me", "tool-7"));
      await community.publish(entry("me", "tool-gone"));
      const picture = "x".repeat(300_000);
      const library = new Map(
        Array.from({ length: 300 }, (_, i) => [
          `tool-${i}`,
          { id: `tool-${i}`, thumbnail: { image: picture } } as ToolRecord,
        ]),
      );
      let bytes = 0;
      const tools = {
        get: async () => null,
        getFromServer: async (id: string) => {
          const record = library.get(id) ?? null;
          bytes += record ? JSON.stringify(record).length : 0;
          return record;
        },
      };
      const shared: CommunityRepository = {
        ...pick(community),
        scope: "everyone",
      };
      expect(await unpublishOrphans(shared, me, tools)).toEqual([
        publishedId("me", "tool-gone"),
      ]);
      // One picture's worth (the tool that exists), against 300 × 300 KB for the whole library.
      expect(bytes).toBeLessThan(400_000);
      expect(300 * picture.length).toBeGreaterThan(89_000_000);
    });

    it("leaves everything when a read fails", async () => {
      const community = await seeded();
      await expect(
        unpublishOrphans(community, me, {
          get: async () => {
            throw new Error("offline");
          },
        }),
      ).rejects.toThrow("offline");
      expect(await community.list()).toHaveLength(4);
    });

    it("trusts only the server where there is one, not a cache missing a new tool (bug hunt P)", async () => {
      const community = await seeded();
      const cacheMissesNewTool = {
        // The cache doesn't have "gone-one" yet; the server does.
        ...library(["kept-one"], ["binned-one"]),
        getFromServer: async (id: string) =>
          id === "binned-one"
            ? ({ id, deletedAt: 1 } as ToolRecord)
            : ["kept-one", "gone-one"].includes(id)
              ? ({ id } as ToolRecord)
              : null,
      };
      expect(await unpublishOrphans(community, me, cacheMissesNewTool)).toEqual(
        [publishedId("me", "binned-one")],
      );
      await expect(
        unpublishOrphans(community, me, {
          ...library(["kept-one"]),
          getFromServer: async () => {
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

    it("never cleans a shared community up from a library kept on this device", async () => {
      const device = await seeded();
      const shared: CommunityRepository = {
        ...pick(device),
        scope: "everyone",
      };
      expect(await unpublishOrphans(shared, me, library([]))).toEqual([]);
      expect(await device.list()).toHaveLength(4);
    });

    it("takes one entry out on its own page only when its tool is really gone", async () => {
      const community = await seeded();
      const tools = library(["kept-one"], ["binned-one"]);
      expect(
        await unpublishIfGone(community, me, tools, entry("me", "kept-one")),
      ).toBe(false);
      expect(
        await unpublishIfGone(community, me, tools, entry("other", "gone-two")),
      ).toBe(false);
      expect(
        await unpublishIfGone(community, me, tools, entry("me", "gone-one")),
      ).toBe(true);
      expect(tools.reads).toEqual(["kept-one", "gone-one"]);
      expect((await community.list()).map((e) => e.toolId).sort()).toEqual([
        "binned-one",
        "gone-two",
        "kept-one",
      ]);
    });

    it("sweeps at most once a day, after the page has started", async () => {
      const community = await seeded();
      const stored = new Map<string, string>();
      const storage = {
        getItem: (key: string) => stored.get(key) ?? null,
        setItem: (key: string, value: string) => void stored.set(key, value),
      };
      let clock = 1_800_000_000_000;
      const waiting: (() => void)[] = [];
      const options = {
        storage,
        now: () => clock,
        later: (task: () => void) => void waiting.push(task),
      };
      const user = { ...me, id: `me-${n}` } as AppUser;
      const tools = library([]);
      const first = sweepOrphansOnce(community, user, tools, options);
      // Nothing is read until the page has started.
      expect(tools.reads).toEqual([]);
      waiting.shift()!();
      await first;
      // The same app load: the same answer.
      expect(sweepOrphansOnce(community, user, tools, options)).toBe(first);
      expect(waiting).toHaveLength(0);
      expect([...stored.values()]).toEqual([String(clock)]);
    });

    it("skips the sweep on a later load the same day, and runs it again a day on", async () => {
      const community = await seeded();
      const key = `practice-lab:orphan-sweep:device:me-later`;
      const stored = new Map([[key, "1000"]]);
      const storage = {
        getItem: (k: string) => stored.get(k) ?? null,
        setItem: (k: string, v: string) => void stored.set(k, v),
      };
      const user = { ...me, id: "me-later" } as AppUser;
      const tools = library(["kept-one"]);
      const run = (task: () => void) => task();
      expect(
        await sweepOrphansOnce(community, user, tools, {
          storage,
          now: () => 1000 + SWEEP_EVERY_MS - 1,
          later: run,
        }),
      ).toEqual([]);
      expect(tools.reads).toEqual([]);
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

describe("the Community list reads cards, not whole entries (pass 3, C2)", () => {
  const rest = (fields: Record<string, unknown>, id = "abc-drill") => ({
    document: {
      name: `projects/p/databases/(default)/documents/community/${id}`,
      fields,
    },
  });
  const card = {
    id: { stringValue: "abc-drill" },
    ownerId: { stringValue: "abc" },
    ownerName: { stringValue: "Sam" },
    toolId: { stringValue: "drill" },
    version: { integerValue: "3" },
    title: { stringValue: "Drill" },
    description: { stringValue: "A drill." },
    category: { stringValue: "Rhythm" },
    instrument: { stringValue: "guitar" },
    publishedAt: { integerValue: "1797036940786" },
    updatedAt: { integerValue: "1797036940786" },
  };

  it("asks Firestore's REST API for the card fields only, newest first, and checks each card", async () => {
    const sent: { url: string; body: unknown }[] = [];
    const fetch = (async (url: string, init: RequestInit) => {
      sent.push({ url, body: JSON.parse(String(init.body)) });
      return new Response(
        JSON.stringify([
          rest(card),
          // A card with the wrong shape is left out, as parsePublished leaves out a bad entry.
          rest(
            {
              ...card,
              id: { stringValue: "x-bad" },
              version: { stringValue: "7" },
            },
            "x-bad",
          ),
          { readTime: "2026-12-15T00:00:00Z" },
        ]),
      );
    }) as typeof globalThis.fetch;
    const cards = await fetchCards({ projectId: "p", fetch }, 1797036940786);
    expect(cards).toEqual([
      {
        id: "abc-drill",
        ownerId: "abc",
        ownerName: "Sam",
        toolId: "drill",
        version: 3,
        title: "Drill",
        description: "A drill.",
        category: "Rhythm",
        instrument: "guitar",
        publishedAt: 1797036940786,
        updatedAt: 1797036940786,
      },
    ]);
    expect(sent[0]!.url).toBe(
      "https://firestore.googleapis.com/v1/projects/p/databases/(default)/documents:runQuery",
    );
    const query = (
      sent[0]!.body as { structuredQuery: Record<string, unknown> }
    ).structuredQuery;
    const fields = (
      query.select as { fields: { fieldPath: string }[] }
    ).fields.map((f) => f.fieldPath);
    expect(fields).toEqual([...CARD_FIELDS]);
    expect(fields).not.toContain("tool");
    expect(fields).not.toContain("image");
    expect(query.limit).toBe(200);
  });

  it("reads the pictures of the cards asked for, and leaves out those with none", async () => {
    const jpeg = "data:image/jpeg;base64,/9j/AAAA";
    let body: { documents: string[]; mask: unknown } | null = null;
    const fetch = (async (_url: string, init: RequestInit) => {
      body = JSON.parse(String(init.body));
      return new Response(
        JSON.stringify([
          {
            found: {
              name: "projects/p/databases/(default)/documents/community/a-one",
              fields: { drawing: { stringValue: jpeg } },
            },
          },
          {
            found: {
              name: "projects/p/databases/(default)/documents/community/b-two",
              fields: {},
            },
          },
          {
            missing:
              "projects/p/databases/(default)/documents/community/c-three",
          },
        ]),
      );
    }) as typeof globalThis.fetch;
    expect(
      await fetchDrawings({ projectId: "p", fetch }, [
        "a-one",
        "b-two",
        "c-three",
      ]),
    ).toEqual({ "a-one": jpeg });
    expect(body!.documents).toEqual([
      "projects/p/databases/(default)/documents/community/a-one",
      "projects/p/databases/(default)/documents/community/b-two",
      "projects/p/databases/(default)/documents/community/c-three",
    ]);
    expect(body!.mask).toEqual({ fieldPaths: ["drawing"] });
    expect(await fetchDrawings({ projectId: "p", fetch }, [])).toEqual({});
  });

  it("goes to the emulators in the live-lesson tests", async () => {
    let url = "";
    const fetch = (async (u: string) => {
      url = u;
      return new Response("[]");
    }) as typeof globalThis.fetch;
    await fetchCards({ projectId: "p", emulatorHost: "127.0.0.1", fetch });
    expect(url).toBe(
      "http://127.0.0.1:8080/v1/projects/p/databases/(default)/documents:runQuery",
    );
  });

  it("rejects when the REST API refuses, so the caller can read whole entries instead", async () => {
    const fetch = (async () =>
      new Response("no", {
        status: 403,
      })) as unknown as typeof globalThis.fetch;
    await expect(fetchCards({ projectId: "p", fetch })).rejects.toThrow("403");
  });

  it("turns REST values into plain data", () => {
    expect(
      fromRestValue({
        mapValue: {
          fields: {
            a: {
              arrayValue: {
                values: [{ stringValue: "x" }, { doubleValue: 1.5 }],
              },
            },
            b: { booleanValue: true },
            c: { nullValue: null },
            d: { arrayValue: {} },
          },
        },
      }),
    ).toEqual({ a: ["x", 1.5], b: true, c: null, d: [] });
  });

  it("gives the same cards and pictures from a catalog on this device", async () => {
    const community = new DeviceCommunity(`community-${++n}`);
    const jpeg = "data:image/jpeg;base64,/9j/AAAA";
    await community.publish({
      id: "me-drill-abc",
      ownerId: "me",
      ownerName: "Sam",
      toolId: "drill-abc",
      version: 1,
      title: "Drill",
      description: "",
      category: "Rhythm",
      tool,
      image: "data:image/jpeg;base64,/9j/BBBB",
      drawing: jpeg,
    });
    const [only] = await community.cards();
    expect(only).not.toHaveProperty("tool");
    expect(only).not.toHaveProperty("image");
    expect(only).not.toHaveProperty("drawing");
    expect(only!.title).toBe("Drill");
    expect(await community.drawings(["me-drill-abc", "nope"])).toEqual({
      "me-drill-abc": jpeg,
    });
  });
});
