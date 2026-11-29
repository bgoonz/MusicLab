import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { parseToolFile } from "@practice-lab/protocol";
import { IndexedDbToolRepository, asNewTool } from "./tools";

const tool = (id: string, title = "Drill") =>
  parseToolFile(`<script type="application/lab-manifest">{"id":"${id}","version":1,"sdkVersion":"0","title":"${title}","description":"A drill.","category":"Rhythm"}</script><p>${title}</p>`);

let n = 0;
const repo = (owner = "guest-a") => new IndexedDbToolRepository(owner, `test-${++n}`);

describe("IndexedDbToolRepository", () => {
  it("creates a tool on its first version and lists it", async () => {
    const tools = repo();
    const { record, version } = await tools.addVersion({ tool: tool("drill-1"), label: "Built: a drill", kind: "created" });
    expect(record).toMatchObject({ id: "drill-1", title: "Drill", category: "Rhythm", versionCount: 1, currentVersionId: version.id });
    expect(version).toMatchObject({ number: 1, label: "Built: a drill" });
    expect((await tools.list()).map((t) => t.id)).toEqual(["drill-1"]);
  });

  it("keeps every version, numbers them, and tracks the current one", async () => {
    const tools = repo();
    await tools.addVersion({ tool: tool("drill-1"), label: "v1", kind: "created" });
    const second = await tools.addVersion({ tool: tool("drill-1", "Better Drill"), label: "v2", kind: "changed" });
    expect(second.record).toMatchObject({ title: "Better Drill", versionCount: 2 });
    expect(second.version.tool.manifest.version).toBe(2);
    const versions = await tools.versions("drill-1");
    expect(versions.map((v) => v.label)).toEqual(["v1", "v2"]);

    const reverted = await tools.setCurrent("drill-1", versions[0]!.id);
    expect(reverted).toMatchObject({ title: "Drill", currentVersionId: versions[0]!.id });
    expect((await tools.current("drill-1"))?.label).toBe("v1");

    // A version saved after going back is still numbered after the others.
    const third = await tools.addVersion({ tool: tool("drill-1"), label: "v3", kind: "edited" });
    expect(third.version.number).toBe(3);
  });

  it("orders tools by most recent change", async () => {
    const tools = repo();
    await tools.addVersion({ tool: tool("tool-a"), label: "a", kind: "created" });
    await new Promise((r) => setTimeout(r, 5));
    await tools.addVersion({ tool: tool("tool-b"), label: "b", kind: "created" });
    await new Promise((r) => setTimeout(r, 5));
    await tools.addVersion({ tool: tool("tool-a"), label: "a2", kind: "changed" });
    expect((await tools.list()).map((t) => t.id)).toEqual(["tool-a", "tool-b"]);
  });

  it("deletes a tool with all its versions", async () => {
    const tools = repo();
    await tools.addVersion({ tool: tool("gone"), label: "v1", kind: "created" });
    await tools.addVersion({ tool: tool("gone"), label: "v2", kind: "changed" });
    await tools.remove("gone");
    expect(await tools.get("gone")).toBeNull();
    expect(await tools.versions("gone")).toEqual([]);
    expect(await tools.list()).toEqual([]);
  });

  it("only shows each owner their own tools", async () => {
    const name = `shared-${++n}`;
    const alice = new IndexedDbToolRepository("guest-alice", name);
    const bob = new IndexedDbToolRepository("guest-bob", name);
    await alice.addVersion({ tool: tool("mine"), label: "v1", kind: "created" });
    expect(await bob.list()).toEqual([]);
    expect(await bob.get("mine")).toBeNull();
    await expect(bob.addVersion({ tool: tool("mine"), label: "steal", kind: "changed" })).rejects.toThrow(/someone else/);
    await bob.remove("mine");
    expect(await alice.get("mine")).not.toBeNull();
  });

  it("copies a tool under a fresh id and remembers where it came from", async () => {
    const tools = repo();
    const copy = asNewTool(tool("gap-click-ramp", "Gap Click Ramp"));
    expect(copy.manifest.id).toMatch(/^gap-click-ramp-[0-9a-f]{6}$/);
    const { record } = await tools.addVersion({ tool: copy, label: "Copied", kind: "copied", basedOn: "gap-click-ramp" });
    expect(record.basedOn).toBe("gap-click-ramp");
  });
});
