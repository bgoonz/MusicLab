import { describe, expect, it } from "vitest";
import {
  MEMORY_LIMITS,
  MemoryRequestSchema,
  createMemoryBackendInPage,
  handleMemoryRequest,
  type MemoryItem,
  type MemoryItemWithData,
  type MemoryRequest,
  type MemoryUsage,
} from "./memory";

function setup(synced = false) {
  const backend = createMemoryBackendInPage(synced);
  let clock = 1_000;
  const ask = (tool: string, request: unknown) =>
    handleMemoryRequest(
      backend,
      tool,
      MemoryRequestSchema.parse(request) as MemoryRequest,
      () => (clock += 10),
    );
  return { backend, ask };
}

describe("lab.memory requests", () => {
  it("adds, lists newest first, gets with data, updates and removes", async () => {
    const { ask } = setup();
    const a = (await ask("riff-tool", {
      action: "add",
      shelf: "riffs",
      name: "First",
      data: { tab: [[1, 2]] },
    })) as MemoryItem;
    const b = (await ask("riff-tool", {
      action: "add",
      shelf: "riffs",
      name: "Second",
      data: null,
    })) as MemoryItem;
    expect(a.id).toMatch(/^mem-[a-z0-9]+$/);
    expect(
      (
        (await ask("riff-tool", {
          action: "list",
          shelf: "riffs",
        })) as MemoryItem[]
      ).map((item) => item.name),
    ).toEqual(["Second", "First"]);
    const got = (await ask("riff-tool", {
      action: "get",
      shelf: "riffs",
      id: a.id,
    })) as MemoryItemWithData;
    expect(got.data).toEqual({ tab: [[1, 2]] });
    await ask("riff-tool", {
      action: "update",
      shelf: "riffs",
      id: a.id,
      name: "First, renamed",
    });
    expect(
      (
        (await ask("riff-tool", {
          action: "get",
          shelf: "riffs",
          id: a.id,
        })) as MemoryItemWithData
      ).data,
    ).toEqual({ tab: [[1, 2]] });
    expect(
      (
        (await ask("riff-tool", {
          action: "list",
          shelf: "riffs",
        })) as MemoryItem[]
      ).map((item) => item.name),
    ).toEqual(["First, renamed", "Second"]);
    expect(
      await ask("riff-tool", { action: "remove", shelf: "riffs", id: b.id }),
    ).toBe(true);
    expect(
      await ask("riff-tool", { action: "remove", shelf: "riffs", id: b.id }),
    ).toBe(false);
    expect(
      (await ask("riff-tool", {
        action: "list",
        shelf: "riffs",
      })) as MemoryItem[],
    ).toHaveLength(1);
  });

  it("keeps each tool and shelf apart", async () => {
    const { ask } = setup();
    const mine = (await ask("tool-a", {
      action: "add",
      shelf: "riffs",
      name: "Mine",
    })) as MemoryItem;
    expect(await ask("tool-b", { action: "list", shelf: "riffs" })).toEqual([]);
    expect(
      await ask("tool-b", { action: "get", shelf: "riffs", id: mine.id }),
    ).toBeNull();
    expect(
      await ask("tool-a", { action: "get", shelf: "scores", id: mine.id }),
    ).toBeNull();
    expect(
      await ask("tool-b", { action: "remove", shelf: "riffs", id: mine.id }),
    ).toBe(false);
    await expect(
      ask("tool-b", {
        action: "update",
        shelf: "riffs",
        id: mine.id,
        name: "Taken",
      }),
    ).rejects.toThrow(/isn't in this tool's memory/);
    expect(
      (await ask("community:abc", {
        action: "list",
        shelf: "riffs",
      })) as MemoryItem[],
    ).toEqual([]);
    expect(await ask("tool-a", { action: "clear", shelf: "scores" })).toBe(0);
    expect(await ask("tool-a", { action: "clear", shelf: "riffs" })).toBe(1);
  });

  it("keeps a file with an item, replaces it and takes it away", async () => {
    const { ask, backend } = setup();
    const bytes = new TextEncoder().encode("<score-partwise/>");
    const item = (await ask("score-player", {
      action: "add",
      shelf: "scores",
      name: "Ode",
      data: { rate: 0.8 },
      file: { name: "ode.musicxml", type: "application/xml", bytes },
    })) as MemoryItem;
    expect(item.file).toEqual({
      name: "ode.musicxml",
      type: "application/xml",
      size: bytes.byteLength,
      here: true,
    });
    const file = (await ask("score-player", {
      action: "file",
      shelf: "scores",
      id: item.id,
    })) as { name: string; bytes: Uint8Array };
    expect(new TextDecoder().decode(file.bytes)).toBe("<score-partwise/>");
    const bigger = new Uint8Array(1_000);
    expect(
      (
        (await ask("score-player", {
          action: "update",
          shelf: "scores",
          id: item.id,
          file: { name: "ode.mxl", type: "", bytes: bigger },
        })) as MemoryItem
      ).file?.size,
    ).toBe(1_000);
    expect(
      (await ask("score-player", { action: "usage" })) as MemoryUsage,
    ).toMatchObject({ items: 1, fileBytes: 1_000, synced: false });
    expect(
      (
        (await ask("score-player", {
          action: "update",
          shelf: "scores",
          id: item.id,
          file: null,
        })) as MemoryItem
      ).file,
    ).toBeNull();
    expect(
      await ask("score-player", {
        action: "file",
        shelf: "scores",
        id: item.id,
      }),
    ).toBeNull();
    expect(await backend.fileBytes()).toBe(0);
  });

  it("says when a file was added on another device", async () => {
    const { ask, backend } = setup(true);
    const item = (await ask("score-player", {
      action: "add",
      shelf: "scores",
      name: "Elsewhere",
      file: { name: "a.mxl", type: "", bytes: new Uint8Array(4) },
    })) as MemoryItem;
    await backend.removeFile(item.id);
    const [listed] = (await ask("score-player", {
      action: "list",
      shelf: "scores",
    })) as MemoryItem[];
    expect(listed!.file).toMatchObject({ here: false });
    expect(
      await ask("score-player", {
        action: "file",
        shelf: "scores",
        id: item.id,
      }),
    ).toBeNull();
    expect(
      ((await ask("score-player", { action: "usage" })) as MemoryUsage).synced,
    ).toBe(true);
  });

  it("refuses requests past the limits", async () => {
    const { ask } = setup();
    expect(
      MemoryRequestSchema.safeParse({
        action: "add",
        shelf: "Riffs",
        name: "x",
      }).success,
    ).toBe(false);
    expect(
      MemoryRequestSchema.safeParse({
        action: "add",
        shelf: "riffs",
        name: "   ",
      }).success,
    ).toBe(false);
    expect(
      MemoryRequestSchema.safeParse({
        action: "add",
        shelf: "riffs",
        name: "x",
        data: "a".repeat(MEMORY_LIMITS.dataBytes),
      }).success,
    ).toBe(false);
    expect(
      MemoryRequestSchema.safeParse({
        action: "add",
        shelf: "riffs",
        name: "x",
        file: {
          name: "f",
          type: "",
          bytes: new Uint8Array(MEMORY_LIMITS.fileBytes + 1),
        },
      }).success,
    ).toBe(false);
    expect(
      MemoryRequestSchema.safeParse({
        action: "get",
        shelf: "riffs",
        id: "../../progress",
      }).success,
    ).toBe(false);
    expect(
      MemoryRequestSchema.safeParse({
        action: "add",
        shelf: "riffs",
        name: "x",
        file: { name: "f", type: "<script>", bytes: new Uint8Array(1) },
      }).success,
    ).toBe(false);
    for (let i = 0; i < MEMORY_LIMITS.itemsPerTool; i += 1)
      await ask("busy", { action: "add", shelf: "s", name: `n${i}` });
    await expect(
      ask("busy", { action: "add", shelf: "s", name: "one more" }),
    ).rejects.toThrow(/at most 200 items/);
    // Changing an item that's already there is still fine.
    const [first] = (await ask("busy", {
      action: "list",
      shelf: "s",
    })) as MemoryItem[];
    await expect(
      ask("busy", {
        action: "update",
        shelf: "s",
        id: first!.id,
        name: "changed",
      }),
    ).resolves.toBeTruthy();
  });

  it("counts a replaced file as freed only when it is on this device (bug hunt U)", async () => {
    const { ask, backend } = setup(true);
    const big = new Uint8Array(MEMORY_LIMITS.fileBytes);
    const add = (name: string) =>
      ask("files", {
        action: "add",
        shelf: "f",
        name,
        file: { name: "f", type: "", bytes: big },
      }) as Promise<MemoryItem>;
    const elsewhere = await add("kept on another device");
    // Its file lives on the other device: this one has the record, not the bytes.
    await backend.removeFile(elsewhere.id);
    const perTool = MEMORY_LIMITS.fileBytesPerTool / MEMORY_LIMITS.fileBytes;
    for (let i = 0; i < perTool; i += 1) await add(`here ${i}`);
    await expect(
      ask("files", {
        action: "update",
        shelf: "f",
        id: elsewhere.id,
        file: { name: "f", type: "", bytes: big },
      }),
    ).rejects.toThrow(/at most 50 MB/);
  });

  it("refuses files past a tool's space", async () => {
    const { ask } = setup();
    const big = new Uint8Array(MEMORY_LIMITS.fileBytes);
    for (
      let i = 0;
      i < MEMORY_LIMITS.fileBytesPerTool / MEMORY_LIMITS.fileBytes;
      i += 1
    ) {
      await ask("files", {
        action: "add",
        shelf: "f",
        name: `f${i}`,
        file: { name: "f", type: "", bytes: big },
      });
    }
    await expect(
      ask("files", {
        action: "add",
        shelf: "f",
        name: "too many",
        file: { name: "f", type: "", bytes: new Uint8Array(1) },
      }),
    ).rejects.toThrow(/at most 50 MB/);
    // Another tool has its own space.
    await expect(
      ask("other", {
        action: "add",
        shelf: "f",
        name: "fine",
        file: { name: "f", type: "", bytes: new Uint8Array(1) },
      }),
    ).resolves.toBeTruthy();
  });
});
