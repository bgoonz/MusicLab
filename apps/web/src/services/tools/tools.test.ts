import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { parseToolFile } from "@practice-lab/protocol";
import {
  DELETED_KEEP_MS,
  IndexedDbToolRepository,
  asNewTool,
  daysLeft,
  expired,
  remainingDeleted,
  reviewBase,
} from "./tools";

const tool = (id: string, title = "Drill") =>
  parseToolFile(
    `<script type="application/lab-manifest">{"id":"${id}","version":1,"sdkVersion":"0","title":"${title}","description":"A drill.","category":"Rhythm"}</script><p>${title}</p>`,
  );

let n = 0;
const repo = (owner = "guest-a") =>
  new IndexedDbToolRepository(owner, `test-${++n}`);

describe("IndexedDbToolRepository", () => {
  it("creates a tool on its first version and lists it", async () => {
    const tools = repo();
    const { record, version } = await tools.addVersion({
      tool: tool("drill-1"),
      label: "Built: a drill",
      kind: "created",
    });
    expect(record).toMatchObject({
      id: "drill-1",
      title: "Drill",
      category: "Rhythm",
      versionCount: 1,
      currentVersionId: version.id,
    });
    expect(version).toMatchObject({ number: 1, label: "Built: a drill" });
    expect((await tools.list()).map((t) => t.id)).toEqual(["drill-1"]);
  });

  it("keeps every version, numbers them, and tracks the current one", async () => {
    const tools = repo();
    await tools.addVersion({
      tool: tool("drill-1"),
      label: "v1",
      kind: "created",
    });
    const second = await tools.addVersion({
      tool: tool("drill-1", "Better Drill"),
      label: "v2",
      kind: "changed",
    });
    expect(second.record).toMatchObject({
      title: "Better Drill",
      versionCount: 2,
    });
    expect(second.version.tool.manifest.version).toBe(2);
    const versions = await tools.versions("drill-1");
    expect(versions.map((v) => v.label)).toEqual(["v1", "v2"]);

    const reverted = await tools.setCurrent("drill-1", versions[0]!.id);
    expect(reverted).toMatchObject({
      title: "Drill",
      currentVersionId: versions[0]!.id,
    });
    expect((await tools.current("drill-1"))?.label).toBe("v1");

    // A version saved after going back is still numbered after the others.
    const third = await tools.addVersion({
      tool: tool("drill-1"),
      label: "v3",
      kind: "edited",
    });
    expect(third.version.number).toBe(3);
  });

  it("keeps only the chosen version: Keep deletes the earlier one, Undo deletes the change", async () => {
    const tools = repo();
    const first = await tools.addVersion({
      tool: tool("drill-1"),
      label: "Built",
      kind: "created",
    });
    await tools.setThumbnail("drill-1", {
      image: "data:image/jpeg;base64,AA==",
      versionId: first.version.id,
      takenAt: 1,
    });
    const change = await tools.addVersion({
      tool: tool("drill-1", "Louder Drill"),
      label: "Changed: louder",
      kind: "changed",
      replaces: first.version.id,
    });
    expect(change.version.replaces).toBe(first.version.id);
    expect(
      reviewBase(await tools.versions("drill-1"), change.version)?.id,
    ).toBe(first.version.id);

    // Keep: the change is the only version, and the picture of the old one goes.
    const kept = await tools.keepOnly("drill-1", change.version.id, [
      first.version.id,
    ]);
    expect(kept.record).toMatchObject({
      title: "Louder Drill",
      currentVersionId: change.version.id,
      versionCount: 2,
    });
    expect(kept.record.thumbnail).toBeUndefined();
    const left = await tools.versions("drill-1");
    expect(left.map((v) => v.id)).toEqual([change.version.id]);
    expect(reviewBase(left, left[0]!)).toBeNull();

    // Undo: back to the version the change would have replaced.
    const again = await tools.addVersion({
      tool: tool("drill-1", "Quiet Drill"),
      label: "Changed: quieter",
      kind: "changed",
      replaces: change.version.id,
    });
    const undone = await tools.keepOnly("drill-1", change.version.id, [
      again.version.id,
    ]);
    expect(undone.record).toMatchObject({
      title: "Louder Drill",
      currentVersionId: change.version.id,
    });
    expect((await tools.versions("drill-1")).map((v) => v.id)).toEqual([
      change.version.id,
    ]);
    expect(again.version.number).toBe(3);
    await expect(
      tools.keepOnly("drill-1", again.version.id, []),
    ).rejects.toThrow("Version not found.");
  });

  it("treats an older tool with several versions as waiting on the newest other one", async () => {
    const tools = repo();
    await tools.addVersion({
      tool: tool("drill-1"),
      label: "v1",
      kind: "created",
    });
    const second = await tools.addVersion({
      tool: tool("drill-1"),
      label: "v2",
      kind: "changed",
    });
    const third = await tools.addVersion({
      tool: tool("drill-1"),
      label: "v3",
      kind: "changed",
    });
    const versions = await tools.versions("drill-1");
    expect(reviewBase(versions, third.version)?.id).toBe(second.version.id);
    expect(reviewBase(versions, versions[0]!)?.id).toBe(third.version.id);
    expect(reviewBase(versions, null)).toBeNull();
  });

  it("orders tools by most recent change", async () => {
    const tools = repo();
    await tools.addVersion({
      tool: tool("tool-a"),
      label: "a",
      kind: "created",
    });
    await new Promise((r) => setTimeout(r, 5));
    await tools.addVersion({
      tool: tool("tool-b"),
      label: "b",
      kind: "created",
    });
    await new Promise((r) => setTimeout(r, 5));
    await tools.addVersion({
      tool: tool("tool-a"),
      label: "a2",
      kind: "changed",
    });
    expect((await tools.list()).map((t) => t.id)).toEqual(["tool-a", "tool-b"]);
  });

  it("deletes a tool with all its versions", async () => {
    const tools = repo();
    await tools.addVersion({
      tool: tool("gone"),
      label: "v1",
      kind: "created",
    });
    await tools.addVersion({
      tool: tool("gone"),
      label: "v2",
      kind: "changed",
    });
    await tools.remove("gone");
    expect(await tools.get("gone")).toBeNull();
    expect(await tools.versions("gone")).toEqual([]);
    expect(await tools.list()).toEqual([]);
  });

  it("only shows each owner their own tools", async () => {
    const name = `shared-${++n}`;
    const alice = new IndexedDbToolRepository("guest-alice", name);
    const bob = new IndexedDbToolRepository("guest-bob", name);
    await alice.addVersion({
      tool: tool("mine"),
      label: "v1",
      kind: "created",
    });
    expect(await bob.list()).toEqual([]);
    expect(await bob.get("mine")).toBeNull();
    await expect(
      bob.addVersion({ tool: tool("mine"), label: "steal", kind: "changed" }),
    ).rejects.toThrow(/someone else/);
    await bob.remove("mine");
    expect(await alice.get("mine")).not.toBeNull();
  });

  it("copies a tool under a fresh id and remembers where it came from", async () => {
    const tools = repo();
    const copy = asNewTool(tool("gap-click-ramp", "Gap Click Ramp"));
    expect(copy.manifest.id).toMatch(/^gap-click-ramp-[0-9a-f]{6}$/);
    const { record } = await tools.addVersion({
      tool: copy,
      label: "Copied",
      kind: "copied",
      basedOn: "gap-click-ramp",
    });
    expect(record.basedOn).toBe("gap-click-ramp");
  });

  it("keeps the template version a copy was made from until an update replaces it", async () => {
    const tools = repo();
    const copy = asNewTool(tool("gap-click-ramp", "Gap Click Ramp"));
    const first = await tools.addVersion({
      tool: copy,
      label: "Copied",
      kind: "copied",
      basedOn: "gap-click-ramp",
      basedOnVersion: 2,
    });
    expect(first.record.basedOnVersion).toBe(2);
    const edited = await tools.addVersion({
      tool: copy,
      label: "Edited by hand",
      kind: "edited",
    });
    expect(edited.record.basedOnVersion).toBe(2);
    const updated = await tools.addVersion({
      tool: copy,
      label: "Updated",
      kind: "copied",
      basedOnVersion: 3,
    });
    expect(updated.record).toMatchObject({
      basedOn: "gap-click-ramp",
      basedOnVersion: 3,
    });
    const kept = await tools.keepOnly(copy.manifest.id, updated.version.id, []);
    expect(kept.record.basedOnVersion).toBe(3);
  });

  it("remembers that a copy came from the community through every later change (E1)", async () => {
    const tools = repo();
    const copy = asNewTool(tool("drone", "Drone"));
    const id = copy.manifest.id;
    const added = await tools.addVersion({
      tool: copy,
      label: "Added from the community (Drone)",
      kind: "copied",
      basedOn: "abcdefghij-drone",
      fromCommunity: true,
    });
    expect(added.record.fromCommunity).toBe(true);
    const edited = await tools.addVersion({
      tool: copy,
      label: "Louder",
      kind: "changed",
    });
    expect(edited.record.fromCommunity).toBe(true);
    await tools.keepOnly(id, edited.version.id, [added.version.id]);
    await tools.trash(id);
    await tools.restore(id);
    expect((await tools.get(id))?.fromCommunity).toBe(true);
    // Only a community copy is one: `basedOn` alone says nothing.
    const own = await tools.addVersion({
      tool: asNewTool(tool("mine", "Mine")),
      label: "Copied",
      kind: "copied",
      basedOn: "mine",
    });
    expect(own.record).not.toHaveProperty("fromCommunity");
  });
});

describe("Recently deleted (IndexedDB)", () => {
  const DAY = 86_400_000;

  it("moves a deleted tool out of the lists, keeping its version, until it is restored", async () => {
    const tools = repo();
    const { version } = await tools.addVersion({
      tool: tool("drill-1"),
      label: "v1",
      kind: "created",
    });
    await tools.addVersion({
      tool: tool("drill-2"),
      label: "v1",
      kind: "created",
    });
    await tools.trash("drill-1", 1_000);

    expect((await tools.list()).map((t) => t.id)).toEqual(["drill-2"]);
    expect(await tools.get("drill-1")).toBeNull();
    expect(await tools.current("drill-1")).toBeNull();
    expect((await tools.listDeleted()).map((t) => [t.id, t.deletedAt])).toEqual(
      [["drill-1", 1_000]],
    );
    expect(await tools.get("drill-1", { includeDeleted: true })).toMatchObject({
      id: "drill-1",
      deletedAt: 1_000,
      currentVersionId: version.id,
    });

    await tools.restore("drill-1");
    expect((await tools.list()).map((t) => t.id).sort()).toEqual([
      "drill-1",
      "drill-2",
    ]);
    expect(await tools.listDeleted()).toEqual([]);
    expect((await tools.get("drill-1"))?.deletedAt).toBeUndefined();
    expect((await tools.current("drill-1"))?.id).toBe(version.id);
  });

  it("lists the most recently deleted first, and a save doesn't bring a deleted tool back", async () => {
    const tools = repo();
    await tools.addVersion({ tool: tool("aa"), label: "v1", kind: "created" });
    await tools.addVersion({ tool: tool("bb"), label: "v1", kind: "created" });
    await tools.trash("aa", 1_000);
    await tools.trash("bb", 2_000);
    expect((await tools.listDeleted()).map((t) => t.id)).toEqual(["bb", "aa"]);
    await tools.addVersion({
      tool: tool("aa", "Changed"),
      label: "v2",
      kind: "changed",
    });
    expect(await tools.get("aa")).toBeNull();
    expect((await tools.get("aa", { includeDeleted: true }))?.deletedAt).toBe(
      1_000,
    );
  });

  it("purges tools deleted 30 or more days ago, with what they saved, and keeps the rest", async () => {
    const tools = repo();
    const now = 100 * DAY;
    for (const id of ["old", "recent", "kept"])
      await tools.addVersion({ tool: tool(id), label: "v1", kind: "created" });
    await tools.trash("old", now - 30 * DAY);
    await tools.trash("recent", now - 29 * DAY);
    const cleared: string[] = [];
    expect(
      await remainingDeleted(
        tools,
        {
          clear: async (id) => {
            cleared.push(id);
          },
        },
        undefined,
        now,
      ),
    ).toMatchObject([{ id: "recent" }]);
    expect(cleared).toEqual(["old"]);
    expect(await tools.get("old", { includeDeleted: true })).toBeNull();
    expect(await tools.versions("old")).toEqual([]);
    expect((await tools.listDeleted()).map((t) => t.id)).toEqual(["recent"]);
    expect((await tools.list()).map((t) => t.id)).toEqual(["kept"]);
  });

  it("counts the days left", () => {
    expect(daysLeft(0, 0)).toBe(30);
    expect(daysLeft(0, 1)).toBe(30);
    expect(daysLeft(0, 29.5 * DAY)).toBe(1);
    expect(daysLeft(0, 31 * DAY)).toBe(0);
    expect(expired({ deletedAt: 0 }, DELETED_KEEP_MS - 1)).toBe(false);
    expect(expired({ deletedAt: 0 }, DELETED_KEEP_MS)).toBe(true);
    expect(expired({}, DELETED_KEEP_MS * 9)).toBe(false);
  });

  it("only lets the owner delete or restore", async () => {
    const name = `shared-${++n}`;
    const alice = new IndexedDbToolRepository("guest-alice", name);
    const bob = new IndexedDbToolRepository("guest-bob", name);
    await alice.addVersion({
      tool: tool("mine"),
      label: "v1",
      kind: "created",
    });
    await bob.trash("mine");
    expect(await alice.get("mine")).not.toBeNull();
    await alice.trash("mine");
    expect(await bob.listDeleted()).toEqual([]);
    await bob.restore("mine");
    expect(await alice.get("mine")).toBeNull();
  });
});
