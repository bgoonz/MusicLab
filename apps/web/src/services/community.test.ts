import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { parseToolFile } from "@practice-lab/protocol";
import { openDB } from "idb";
import { DeviceCommunity, communityKey, forModeration, parsePublished, publishedId, searchIndexable, templateKey, validPublished } from "./community";

const tool = parseToolFile(`<script type="application/lab-manifest">{"id":"drill-abc","version":2,"sdkVersion":"0","title":"Drill","description":"A drill.","category":"Rhythm"}</script><p>x</p>`);
let n = 0;

describe("community", () => {
  it("publishes one entry per person and tool, updating it when published again", async () => {
    const community = new DeviceCommunity(`community-${++n}`);
    const id = publishedId("Uid_123ABC456xyz", "drill-abc");
    expect(id).toBe("uid123abc4-drill-abc");
    const entry = { id, ownerId: "uid", ownerName: "Sam", toolId: "drill-abc", version: 1, title: "Drill", description: "", category: "Rhythm" as const, tool };
    const first = await community.publish(entry);
    const second = await community.publish({ ...entry, version: 2 });
    expect(second.publishedAt).toBe(first.publishedAt);
    expect((await community.list()).map((e) => e.version)).toEqual([2]);
    await community.unpublish(id);
    expect(await community.list()).toEqual([]);
  });

  it("averages ratings out of 10, one review per person, and rejects other numbers", async () => {
    const community = new DeviceCommunity(`community-${++n}`);
    const key = templateKey("interval-ear");
    await community.saveReview({ toolKey: key, uid: "a", name: "A", rating: 7, text: "ok" });
    await community.saveReview({ toolKey: key, uid: "a", name: "A", rating: 9, text: "better" });
    await community.saveReview({ toolKey: key, uid: "b", name: "B", rating: 6, text: "" });
    expect(await community.summary(key)).toEqual({ average: 7.5, count: 2 });
    expect(await community.summary(communityKey("other"))).toEqual({ average: null, count: 0 });
    await expect(community.saveReview({ toolKey: key, uid: "c", name: "C", rating: 11, text: "" })).rejects.toThrow(/1 to 10/);
    await expect(community.saveReview({ toolKey: key, uid: "c", name: "C", rating: 7.5, text: "" })).rejects.toThrow(/whole numbers/);
    await community.removeAllBy("a");
    expect(await community.summary(key)).toEqual({ average: 6, count: 1 });
  });

  describe("checking entries from other accounts (bug hunt AG)", () => {
    const now = 1_800_000_000_000;
    const good = { id: "uid123abc4-drill-abc", ownerId: "Uid_123ABC456xyz", ownerName: "Sam", toolId: "drill-abc", version: 2, title: "Drill", description: "A drill.", category: "Rhythm", instrument: "guitar", level: "beginner", tool, publishedAt: now - 1000, updatedAt: now - 1000 };

    it("keeps a good entry and drops one with a bad instrument instead of crashing", () => {
      expect(parsePublished(good.id, good, now)?.title).toBe("Drill");
      expect(parsePublished(good.id, { ...good, instrument: 7 }, now)).toBeNull();
      const kept = validPublished([{ id: good.id, data: good }, { id: "bad-one", data: { ...good, id: "bad-one", instrument: 7 } }], now);
      expect(kept.map((e) => e.id)).toEqual([good.id]);
    });

    it("drops entries of the wrong shape, with a different id, or dated in the future", () => {
      for (const bad of [
        null, "x", {}, { ...good, category: "Nope" }, { ...good, level: "expert" }, { ...good, title: 5 },
        { ...good, version: "2" }, { ...good, tool: { html: "<p>x</p>" } }, { ...good, updatedAt: "soon" },
        { ...good, updatedAt: now + 7 * 24 * 60 * 60 * 1000 }, { ...good, updatedAt: Number.MAX_SAFE_INTEGER },
      ]) expect(parsePublished(good.id, bad, now)).toBeNull();
      expect(parsePublished("someone-else", good, now)).toBeNull();
    });

    it("leaves a bad entry out of the device catalog's list and get", async () => {
      const name = `community-${++n}`;
      const community = new DeviceCommunity(name);
      await community.publish({ ...good, category: "Rhythm" as const, instrument: undefined, level: undefined });
      const db = await openDB(name, 1);
      await db.put("community", { ...good, id: "bad-entry", instrument: 7 });
      db.close();
      expect((await community.list()).map((e) => e.id)).toEqual([good.id]);
      expect(await community.get("bad-entry")).toBeNull();
    });

    it("shows a bad entry to admins as a safe stand-in they can unpublish", () => {
      const entry = forModeration("bad-entry", { ...good, instrument: 7, title: { evil: true } });
      expect(entry.id).toBe("bad-entry");
      expect(entry.ownerId).toBe(good.ownerId);
      expect(entry.title).toBe("(invalid entry) bad-entry");
      expect(forModeration(good.id, good).title).toBe("Drill");
    });
  });
});

describe("searchIndexable", () => {
  const entry = (description: string, instructions?: string) => ({
    title: "Swing Drill", description,
    tool: { ...tool, manifest: { ...tool.manifest, ...(instructions ? { instructions } : {}) } },
  });
  it("keeps thin tools out of search and lets described ones in", () => {
    expect(searchIndexable(entry("A drill."))).toBe(false);
    expect(searchIndexable(entry("Practice swung eighths against a ride pattern at any tempo."))).toBe(false);
    expect(searchIndexable(entry("Practice swung eighths against a ride pattern at any tempo.", "Start slow, count out loud, and only raise the tempo once four bars in a row feel relaxed and even."))).toBe(true);
    // A long description needs no instructions, but a bare title and instructions aren't enough.
    expect(searchIndexable(entry("Practice swung eighths against a ride pattern, with a count-in, an accent on two and four, and a tempo that climbs a little after every clean pass, so it keeps pushing you."))).toBe(true);
    expect(searchIndexable(entry("Swing.", "Start slow, count out loud, and only raise the tempo once four bars in a row feel relaxed and even, then keep going."))).toBe(false);
  });
});
