import "fake-indexeddb/auto";
import { parseToolFile } from "@practice-lab/protocol";
import { describe, expect, it, vi } from "vitest";
import { mount } from "../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../testing/mini-react")).hooks,
}));
vi.mock("react-router", async (original) => ({
  ...(await original<typeof import("react-router")>()),
  useNavigate: () => () => {},
}));
const services = vi.hoisted(() => ({ tools: {} as unknown }));
vi.mock("../app/services", () => ({ useServices: () => services }));

import { IndexedDbToolRepository } from "../services/tools/tools";
import {
  hasTypedCode,
  saveApart,
  useToolVersions,
  versionToReview,
} from "./useToolVersions";

it("signing in on the page reads the tool again without emptying the editor", async () => {
  const tool = { manifest: { id: "a" } };
  const holding = () => ({
    get: async () => ({ id: "a", currentVersionId: "v1" }),
    versions: async () => [{ id: "v1", number: 1, tool }],
  });
  const show = vi.fn();
  const showResult = vi.fn();
  const route: { id?: string } = {};
  services.tools = holding();
  const page = mount(() => useToolVersions({ ...route, show, showResult }));
  const go = async () => {
    page.render();
    await page.settle();
  };
  await go();
  expect(show.mock.calls).toEqual([[null]]);
  services.tools = holding();
  await go();
  expect(show).toHaveBeenCalledTimes(1);

  // Another tool fills it; the same one again leaves what is typed alone.
  route.id = "a";
  await go();
  expect(show).toHaveBeenLastCalledWith(tool);
  services.tools = holding();
  await go();
  expect(show).toHaveBeenCalledTimes(2);
  expect(showResult.mock.calls).toEqual([[tool]]);
  delete route.id;
  await go();
  expect(show).toHaveBeenLastCalledWith(null);
});

describe("versionToReview", () => {
  const shown = { id: "shown", createdAt: 100 };
  const waiting = { id: "before-the-change" };

  it("a change waits beside the version shown, and later saves join it", () => {
    expect(versionToReview({ shown, waiting: null, review: true })).toBe(
      "shown",
    );
    expect(versionToReview({ shown, waiting })).toBe("before-the-change");
    expect(versionToReview({ shown, waiting: null })).toBeUndefined();
  });

  it("an AI result never replaces an edit saved after it was asked for (10-7)", () => {
    const late = { shown, startedAt: 99 };
    expect(versionToReview({ ...late, waiting: null })).toBe("shown");
    expect(versionToReview({ ...late, waiting })).toBe("shown");
    // Asked for after the version shown was saved: an automatic fix replaces it, as before.
    expect(
      versionToReview({ shown, waiting: null, startedAt: 101 }),
    ).toBeUndefined();
  });
});

it("typed code is anything not run yet, but not an emptied editor", () => {
  expect(hasTypedCode("<p>mine</p>", "<p>saved</p>")).toBe(true);
  expect(hasTypedCode("<p>saved</p>", "<p>saved</p>")).toBe(false);
  expect(hasTypedCode(" \n", "<p>saved</p>")).toBe(false);
});

it("a change collected on another tool's page waits for Keep or Undo on its own", async () => {
  const tool = { manifest: { id: "a" } } as Parameters<typeof saveApart>[1];
  const v1 = { id: "v1", number: 1, createdAt: 1, tool };
  const tools = {
    get: async () => ({ id: "a", currentVersionId: "v1" }),
    versions: async () => [v1],
    addVersion: vi.fn(async () => ({
      record: { id: "a" },
      version: { id: "v2", tool },
    })),
    keepOnly: vi.fn(),
  };
  const save = (review: boolean) =>
    saveApart(
      tools as unknown as Parameters<typeof saveApart>[0],
      tool,
      { label: "Slower", kind: "changed" },
      review,
    );
  await save(true);
  expect(tools.addVersion).toHaveBeenLastCalledWith(
    expect.objectContaining({ replaces: "v1" }),
  );
  expect(tools.keepOnly).not.toHaveBeenCalled();
  await save(false);
  expect(tools.keepOnly).toHaveBeenCalledWith("a", "v2", ["v1"]);
});

describe("a tool another tab or device changes meanwhile", () => {
  const tool = (body: string) =>
    parseToolFile(
      `<script type="application/lab-manifest">{"id":"drill","version":1,"sdkVersion":"0","title":"Drill","category":"Rhythm"}</script><p>${body}</p>`,
    );
  let n = 0;
  async function opened() {
    const tools = new IndexedDbToolRepository("owner", `workshop-${++n}`);
    services.tools = tools;
    const add = async (label: string, replaces?: string) =>
      (
        await tools.addVersion({
          tool: tool(label),
          label,
          kind: replaces ? "changed" : "edited",
          ...(replaces ? { replaces } : {}),
        })
      ).version.id;
    const v1 = await add("v1");
    const showResult = vi.fn();
    const show = vi.fn();
    const page = mount(() =>
      useToolVersions({ id: "drill", show, showResult }),
    );
    await vi.waitFor(async () => {
      await page.settle();
      expect(page.result.version?.label).toBe("v1");
    });
    const labels = async () =>
      (await tools.versions("drill")).map((v) => v.label);
    return { tools, add, v1, page, showResult, labels };
  }

  it("code run under the id of a deleted tool becomes a new tool, and the deleted one stays as it was", async () => {
    const { tools } = await opened();
    await tools.trash("drill");
    const [show, showResult] = [vi.fn(), vi.fn()];
    const page = mount(() =>
      useToolVersions({ id: undefined, show, showResult }),
    );
    await page.settle();
    const saved = await page.result.saveEdited(tool("pasted"));
    expect(saved.manifest.id).not.toBe("drill");
    expect(await tools.get(saved.manifest.id)).not.toBeNull();
    expect((await tools.versions("drill")).length).toBe(1);
  });

  it("an edit here waits beside the AI change made there, instead of deleting it", async () => {
    const { add, v1, page, labels } = await opened();
    const there = await add("AI", v1);
    await page.result.save(tool("mine"), "mine", "edited");
    await page.settle();
    expect(await labels()).toEqual(["v1", "AI", "mine"]);
    expect(page.result.review?.base.id).toBe(there);

    // Undo goes back to that change, which goes on waiting for its own Keep or Undo.
    await page.result.undo();
    await page.settle();
    expect(await labels()).toEqual(["v1", "AI"]);
    expect(page.result.review?.base.id).toBe(v1);
    await page.result.keep();
    expect(await labels()).toEqual(["AI"]);
  });

  it("Keep here deletes nothing when a newer change was saved there: it shows that one and says so", async () => {
    const { add, v1, page, showResult, labels } = await opened();
    await page.result.save(tool("AI"), "AI", "changed", { review: true });
    await page.settle();
    await add("newer", v1);
    await expect(page.result.keep()).rejects.toThrow("changed in another tab");
    await page.settle();
    expect(await labels()).toEqual(["v1", "AI", "newer"]);
    expect(page.result.version?.label).toBe("newer");
    expect(showResult.mock.lastCall?.[0].html).toContain("newer");
    await page.result.keep();
    expect(await labels()).toEqual(["newer"]);
  });

  it("a build another device saved first is shown as it is there, not saved over it", async () => {
    const { tools, page, labels } = await opened();
    const build = { versionId: "run-1", tool: tool("built"), label: "built" };
    await tools.addVersion({ ...build, kind: "changed" });
    await tools.addVersion({
      tool: tool("edited there"),
      label: "edited there",
      kind: "edited",
    });
    await page.result.save(build.tool, "built", "changed", {
      versionId: "run-1",
    });
    await page.settle();
    expect(await labels()).toEqual(["v1", "built", "edited there"]);
    expect(page.result.version?.label).toBe("edited there");
  });

  it("an ordinary edit still replaces the version shown", async () => {
    const { page, labels } = await opened();
    await page.result.save(tool("mine"), "mine", "edited");
    await page.settle();
    expect(await labels()).toEqual(["mine"]);
    expect(page.result.review).toBeNull();
  });
});
