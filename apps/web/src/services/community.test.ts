import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { parseToolFile } from "@practice-lab/protocol";
import { DeviceCommunity, communityKey, publishedId, templateKey } from "./community";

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
});
