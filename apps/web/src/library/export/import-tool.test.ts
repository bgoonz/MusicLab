import "fake-indexeddb/auto";
import { describe, expect, it, vi } from "vitest";
import {
  parseToolFile,
  serializeToolFile,
  type Tool,
} from "@practice-lab/protocol";
import { currentUndo, dismissUndo } from "../../app/interaction/undo-and-retry/undo";
import { IndexedDbToolRepository, reviewBase } from "../../services/tools/tools";
import {
  askImport,
  importToolFile,
  whyFileFailed,
  importQuestion,
  type ImportChoice,
} from "./files";
import { exportedToolDocument } from "./standalone-file";

const tool = (id: string, title: string, body = title): Tool =>
  parseToolFile(
    `<script type="application/lab-manifest">{"id":"${id}","version":1,"sdkVersion":"0","title":"${title}","category":"Rhythm"}</script><p>${body}</p>`,
  );

let n = 0;
const repo = () => new IndexedDbToolRepository("owner", `import-${++n}`);
const plainFile = (t: Tool, name = "tool.html") =>
  new File([serializeToolFile(t)], name, { type: "text/html" });
/** The file Export saves (the site styles, the SDK and a stand-in player around the tool). */
const exportedFile = (t: Tool, name = "tool.html") =>
  new File([exportedToolDocument(t, "/* player */")], name, {
    type: "text/html",
  });

function answering(choice: ImportChoice) {
  const asked: string[] = [];
  return {
    asked,
    choose: async (existing: { title: string }) => {
      asked.push(existing.title);
      return choice;
    },
  };
}

const NO_TEMPLATES = new Set<string>();

describe("importing a tool file (D-1: never replace one of your tools unasked)", () => {
  it("a tool you don't have comes in under its own id (an export round trip on a new device)", async () => {
    const tools = repo();
    const original = tool("groove-abc123", "Groove");
    const record = await importToolFile(
      exportedFile(original),
      tools,
      NO_TEMPLATES,
    );
    expect(record?.id).toBe("groove-abc123");
    expect((await tools.current("groove-abc123"))?.tool.html).toBe(
      original.html,
    );
  });

  it("re-importing the exact tool you have just opens it: no question, no copy", async () => {
    const tools = repo();
    const original = tool("groove-abc123", "Groove");
    await tools.addVersion({ tool: original, label: "Made", kind: "edited" });
    const { asked, choose } = answering("replace");
    const record = await importToolFile(
      exportedFile(original),
      tools,
      NO_TEMPLATES,
      choose,
    );
    expect(record?.id).toBe("groove-abc123");
    expect(asked).toEqual([]);
    expect(await tools.list()).toHaveLength(1);
  });

  it("an older file of a tool you changed since asks; Keep both adds it as a new tool", async () => {
    const tools = repo();
    const old = tool("groove-abc123", "Groove", "old");
    await tools.addVersion({
      tool: tool("groove-abc123", "Groove", "new"),
      label: "AI change",
      kind: "changed",
    });
    const { asked, choose } = answering("copy");
    const record = await importToolFile(
      plainFile(old),
      tools,
      NO_TEMPLATES,
      choose,
    );
    expect(asked).toEqual(["Groove"]);
    expect(record?.id).not.toBe("groove-abc123");
    expect(await tools.list()).toHaveLength(2);
    expect((await tools.current("groove-abc123"))?.tool.html).toContain("new");
  });

  it("Cancel changes nothing", async () => {
    const tools = repo();
    await tools.addVersion({
      tool: tool("groove-abc123", "Groove", "mine"),
      label: "Made",
      kind: "edited",
    });
    const { choose } = answering(null);
    const record = await importToolFile(
      plainFile(tool("groove-abc123", "Groove", "file")),
      tools,
      NO_TEMPLATES,
      choose,
    );
    expect(record).toBeNull();
    expect(await tools.list()).toHaveLength(1);
    expect((await tools.current("groove-abc123"))?.tool.html).toContain("mine");
  });

  it("Replace puts the file in place of yours, and Undo brings yours back", async () => {
    const tools = repo();
    await tools.addVersion({
      tool: tool("groove-abc123", "Groove", "mine"),
      label: "Made",
      kind: "edited",
    });
    const { choose } = answering("replace");
    const record = await importToolFile(
      plainFile(tool("groove-abc123", "Groove", "file")),
      tools,
      NO_TEMPLATES,
      choose,
    );
    expect(record?.id).toBe("groove-abc123");
    expect((await tools.current("groove-abc123"))?.tool.html).toContain("file");
    expect(await tools.versions("groove-abc123")).toHaveLength(1);
    const undo = currentUndo();
    expect(undo?.message).toContain("Groove");
    await undo?.onUndo?.();
    dismissUndo();
    expect((await tools.current("groove-abc123"))?.tool.html).toContain("mine");
    expect(await tools.list()).toHaveLength(1);
  });

  it("Undo of a Replace brings an AI change back still waiting for Keep or Undo", async () => {
    const tools = repo();
    const add = (body: string, replaces?: string) =>
      tools.addVersion({
        tool: tool("groove-abc123", "Groove", body),
        label: body,
        kind: "changed",
        ...(replaces ? { replaces } : {}),
      });
    const first = await add("mine");
    await add("AI", first.version.id);
    await importToolFile(
      plainFile(tool("groove-abc123", "Groove", "file")),
      tools,
      NO_TEMPLATES,
      answering("replace").choose,
    );
    expect(await tools.versions("groove-abc123")).toHaveLength(1);
    await currentUndo()?.onUndo?.();
    dismissUndo();
    const now = await tools.current("groove-abc123");
    const all = await tools.versions("groove-abc123");
    expect(all.map((v) => v.label)).toEqual(["mine", "AI"]);
    expect(now?.label).toBe("AI");
    expect(reviewBase(all, now)?.label).toBe("mine");
  });

  it("Undo of a Replace, pressed again after failing at any step, leaves one tool", async () => {
    for (const step of ["addVersion", "second addVersion", "keepOnly"]) {
      const tools = repo();
      const add = (body: string, replaces?: string) =>
        tools.addVersion({
          tool: tool("groove-abc123", "Groove", body),
          label: body,
          kind: "changed",
          ...(replaces ? { replaces } : {}),
        });
      const first = await add("mine");
      await add("AI", first.version.id);
      await importToolFile(
        plainFile(tool("groove-abc123", "Groove", "file")),
        tools,
        NO_TEMPLATES,
        answering("replace").choose,
      );
      const undo = currentUndo();
      const refused = () => Promise.reject(new Error("refused"));
      if (step === "keepOnly")
        vi.spyOn(tools, "keepOnly").mockImplementationOnce(refused);
      else {
        const real = tools.addVersion.bind(tools);
        const spy = vi.spyOn(tools, "addVersion");
        if (step === "second addVersion") spy.mockImplementationOnce(real);
        spy.mockImplementationOnce(refused);
      }
      await expect(undo?.onUndo?.()).rejects.toThrow("refused");
      await undo?.onUndo?.();
      dismissUndo();
      expect(await tools.list(), step).toHaveLength(1);
      const all = await tools.versions("groove-abc123");
      expect(all.map((v) => v.label)).toEqual(["mine", "AI"]);
    }
  });

  it("an AI change finishing after a Replace survives its Undo: yours comes back beside it", async () => {
    const tools = repo();
    await tools.addVersion({
      tool: tool("groove-abc123", "Groove", "mine"),
      label: "Made",
      kind: "edited",
    });
    const { choose } = answering("replace");
    await importToolFile(
      plainFile(tool("groove-abc123", "Groove", "file")),
      tools,
      NO_TEMPLATES,
      choose,
    );
    const undo = currentUndo();
    // The build started before the import lands now.
    await tools.addVersion({
      tool: tool("groove-abc123", "Groove", "late AI"),
      label: "AI change",
      kind: "changed",
    });
    await undo?.onUndo?.();
    dismissUndo();
    expect((await tools.current("groove-abc123"))?.tool.html).toContain(
      "late AI",
    );
    const all = await tools.list();
    expect(all).toHaveLength(2);
    const copy = all.find((r) => r.id !== "groove-abc123")!;
    expect((await tools.current(copy.id))?.tool.html).toContain("mine");
  });

  it("with no one to ask, a clash comes in as a new tool", async () => {
    const tools = repo();
    await tools.addVersion({
      tool: tool("groove-abc123", "Groove", "mine"),
      label: "Made",
      kind: "edited",
    });
    const record = await importToolFile(
      plainFile(tool("groove-abc123", "Groove", "file")),
      tools,
      NO_TEMPLATES,
    );
    expect(record?.id).not.toBe("groove-abc123");
    expect((await tools.current("groove-abc123"))?.tool.html).toContain("mine");
  });

  it("a tool in Recently deleted stays there; a template's id never comes in", async () => {
    const tools = repo();
    await tools.addVersion({
      tool: tool("groove-abc123", "Groove", "mine"),
      label: "Made",
      kind: "edited",
    });
    await tools.trash("groove-abc123");
    const { asked, choose } = answering("replace");
    const back = await importToolFile(
      plainFile(tool("groove-abc123", "Groove", "file")),
      tools,
      NO_TEMPLATES,
      choose,
    );
    expect(asked).toEqual([]);
    expect(back?.id).not.toBe("groove-abc123");
    const fromTemplate = await importToolFile(
      plainFile(tool("metronome", "Metronome")),
      tools,
      new Set(["metronome"]),
      choose,
    );
    expect(fromTemplate?.id).not.toBe("metronome");
  });

  it("the question maps Keep both and Replace to the two answers", async () => {
    const record = { title: "Groove" } as Parameters<typeof importQuestion>[0];
    expect(importQuestion(record)).toMatchObject({
      action: "Keep both",
      other: "Replace",
    });
    expect(await askImport(async () => "action")(record)).toBe("copy");
    expect(await askImport(async () => "other")(record)).toBe("replace");
    expect(await askImport(async () => null)(record)).toBeNull();
  });
});

it("an import's failure is explained in the app's words, and its own words are kept", async () => {
  const tools = {
    get: () => Promise.reject(new TypeError("Failed to fetch")),
  } as never;
  const why = (file: File) =>
    importToolFile(file, tools, NO_TEMPLATES).then(
      () => "",
      (error: unknown) => whyFileFailed(error),
    );
  expect(await why(plainFile(tool("groove-abc123", "Groove")))).toContain(
    "couldn't be reached",
  );
  expect(await why({ size: 9_000_000 } as File)).toBe(
    "That file is too large to be a tool file.",
  );
});
