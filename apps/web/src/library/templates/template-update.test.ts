import { describe, expect, it } from "vitest";
import "fake-indexeddb/auto";
import { parseToolFile, type ToolManifest } from "@practice-lab/protocol";
import { IndexedDbToolRepository } from "../../services/tools/tools";
import {
  isBehind,
  templateVersionOf,
  updateOffer,
  updateToLatest,
} from "./template-update";
import type { Template } from "./templates";

const template = (id: string, version: number): Template => ({
  file: id,
  tool: {
    manifest: { id, version, title: `T ${id}` } as unknown as ToolManifest,
  },
});
const catalog = [template("polyrhythm-trainer", 3), template("metronome", 1)];

describe("isBehind", () => {
  it("is behind when the template's version is higher", () => {
    expect(isBehind(2, 3)).toBe(true);
  });
  it("is not behind on the same or a newer version", () => {
    expect(isBehind(3, 3)).toBe(false);
    expect(isBehind(4, 3)).toBe(false);
  });
  it("counts a copy that doesn't say its version as behind, unless the template never changed", () => {
    expect(isBehind(undefined, 2)).toBe(true);
    expect(isBehind(undefined, 1)).toBe(false);
  });
  it("ignores nonsense numbers", () => {
    expect(isBehind(Number.NaN, 3)).toBe(true);
    expect(isBehind(2, Number.NaN)).toBe(false);
  });
});

describe("updateOffer", () => {
  it("offers the newer template for an older copy", () => {
    expect(
      updateOffer(
        { basedOn: "polyrhythm-trainer", basedOnVersion: 2 },
        catalog,
      ),
    ).toEqual({
      file: "polyrhythm-trainer",
      title: "T polyrhythm-trainer",
      latest: 3,
    });
  });
  it("offers nothing for a current copy", () => {
    expect(
      updateOffer(
        { basedOn: "polyrhythm-trainer", basedOnVersion: 3 },
        catalog,
      ),
    ).toBeNull();
  });
  it("offers an update to copies saved before versions were recorded", () => {
    expect(
      updateOffer({ basedOn: "polyrhythm-trainer" }, catalog)?.latest,
    ).toBe(3);
    // Metronome is still at version 1: it never changed, so nothing to offer.
    expect(updateOffer({ basedOn: "metronome" }, catalog)).toBeNull();
  });
  it("offers nothing for your own tools or community copies", () => {
    expect(updateOffer({}, catalog)).toBeNull();
    expect(updateOffer({ basedOn: "someone-elses-tool" }, catalog)).toBeNull();
  });
});

describe("templateVersionOf", () => {
  it("is the template's version, or undefined for anything else", () => {
    expect(templateVersionOf("polyrhythm-trainer", catalog)).toBe(3);
    expect(templateVersionOf("community-thing", catalog)).toBeUndefined();
    expect(templateVersionOf(undefined, catalog)).toBeUndefined();
  });
});

describe("updateToLatest", () => {
  const file = (body: string) =>
    parseToolFile(
      `<script type="application/lab-manifest">{"id":"copy","version":1,"sdkVersion":"0","title":"Mine","category":"Rhythm"}</script><p>${body}</p>`,
    );
  const latest = file("the template now");
  let n = 0;
  async function copy() {
    const tools = new IndexedDbToolRepository("owner", `update-${++n}`);
    const add = (body: string) =>
      tools.addVersion({ tool: file(body), label: body, kind: "edited" });
    const { record, version } = await add("as this page read it");
    await add("saved on another device");
    let fail = false;
    const progress = {
      load: async () => {
        if (fail) throw new Error("offline");
        return null;
      },
    } as never;
    return {
      tools,
      progress,
      update: (keepOld: boolean, made?: object) =>
        updateToLatest(record, version.tool, latest, {
          tools,
          progress,
          keepOld,
          ...(made ? { made } : {}),
        }),
      failing: (now: boolean) => (fail = now),
    };
  }
  const htmls = async (tools: IndexedDbToolRepository, id: string) =>
    (await tools.versions(id)).map((v) => v.tool.html);

  it("the old copy is the tool as stored, not as this page read it", async () => {
    const { tools, update } = await copy();
    const { oldCopy } = await update(true);
    expect((await htmls(tools, oldCopy!.id)).join()).toContain(
      "saved on another device",
    );
    expect(await htmls(tools, "copy")).toHaveLength(1);
  });

  it("without an old copy, a version this page never showed stays", async () => {
    const { tools, update } = await copy();
    await update(false);
    const left = (await htmls(tools, "copy")).join();
    expect(left).toContain("saved on another device");
    expect(left).not.toContain("as this page read it");
  });

  it("pressed again after a failure, it goes on with the copy already made", async () => {
    const { tools, update, failing } = await copy();
    const made = {};
    failing(true);
    await expect(update(true, made)).rejects.toThrow("offline");
    failing(false);
    const { oldCopy } = await update(true, made);
    expect((await tools.list()).map((t) => t.id).sort()).toEqual(
      ["copy", oldCopy!.id].sort(),
    );
  });
});
