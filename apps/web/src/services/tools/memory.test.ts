import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import {
  handleMemoryRequest,
  MemoryRequestSchema,
  type MemoryItem,
  type MemoryRecord,
} from "@practice-lab/protocol";
import {
  DeviceMemoryRepository,
  forgetToolMemory,
  savedByTool,
  MemoryFileStore,
  memoryBackend,
  moveDeviceMemory,
  type MemoryRepository,
  type StoredMemoryRecord,
} from "./memory";
import type { SetupRecord } from "./setups";
import { describeToolMemory, summarizeToolMemory } from "../../app/settings/ToolMemory";

let next = 0;
const owner = () => `owner-${(next += 1)}`;

/** The account's items, in this page (Firestore in the app). */
function accountRecords(ownerId: string): MemoryRepository {
  const records = new Map<string, StoredMemoryRecord>();
  return {
    async listFor(tool) {
      return [...records.values()].filter((r) => r.tool === tool);
    },
    async list() {
      return [...records.values()];
    },
    async get(id) {
      return records.get(id) ?? null;
    },
    async save(record: MemoryRecord) {
      const saved = { ...record, ownerId };
      records.set(record.id, saved);
      return saved;
    },
    async remove(id) {
      records.delete(id);
    },
  };
}

const ask = (
  backend: ReturnType<typeof memoryBackend>,
  tool: string,
  request: unknown,
) => handleMemoryRequest(backend, tool, MemoryRequestSchema.parse(request));

describe("tool memory on this device", () => {
  it("keeps items and files for their owner only", async () => {
    const me = owner(),
      someoneElse = owner();
    const mine = memoryBackend(
      new DeviceMemoryRepository(me),
      new MemoryFileStore(me),
      false,
    );
    const theirs = memoryBackend(
      new DeviceMemoryRepository(someoneElse),
      new MemoryFileStore(someoneElse),
      false,
    );
    const item = (await ask(mine, "score-player", {
      action: "add",
      shelf: "scores",
      name: "Ode",
      file: { name: "ode.xml", type: "", bytes: new Uint8Array([1, 2, 3]) },
    })) as MemoryItem;
    expect(
      (
        (await ask(mine, "score-player", {
          action: "list",
          shelf: "scores",
        })) as MemoryItem[]
      )[0]!.file?.here,
    ).toBe(true);
    expect(
      await ask(theirs, "score-player", { action: "list", shelf: "scores" }),
    ).toEqual([]);
    expect(
      await ask(theirs, "score-player", {
        action: "file",
        shelf: "scores",
        id: item.id,
      }),
    ).toBeNull();
    // The same id can't be written over by another owner's file.
    await expect(
      new MemoryFileStore(someoneElse).write(
        item.id,
        "score-player",
        new Uint8Array(1),
      ),
    ).rejects.toThrow(/someone else/);
    expect(await new MemoryFileStore(someoneElse).read(item.id)).toBeNull();
    expect(
      Array.from(
        (
          (await ask(mine, "score-player", {
            action: "file",
            shelf: "scores",
            id: item.id,
          })) as { bytes: Uint8Array }
        ).bytes,
      ),
    ).toEqual([1, 2, 3]);
  });

  it("moves a guest's items into the account and hands over their files", async () => {
    const guest = owner(),
      account = owner();
    const device = {
      records: new DeviceMemoryRepository(guest),
      files: new MemoryFileStore(guest),
    };
    const cloud = {
      records: accountRecords(account),
      files: new MemoryFileStore(account),
    };
    const asGuest = memoryBackend(device.records, device.files, false);
    await ask(asGuest, "score-player", {
      action: "add",
      shelf: "scores",
      name: "With a file",
      data: { rate: 0.8 },
      file: { name: "a.xml", type: "", bytes: new Uint8Array(10) },
    });
    await ask(asGuest, "my-tool", {
      action: "add",
      shelf: "riffs",
      name: "Riff",
    });

    expect(
      await moveDeviceMemory(
        device,
        cloud,
        new Map([["my-tool", "my-tool-2"]]),
      ),
    ).toBe(2);
    expect(await device.records.list()).toEqual([]);
    expect(await device.files.list()).toEqual([]);

    const signedIn = memoryBackend(cloud.records, cloud.files, true);
    const [score] = (await ask(signedIn, "score-player", {
      action: "list",
      shelf: "scores",
    })) as MemoryItem[];
    expect(score).toMatchObject({ name: "With a file", file: { here: true } });
    expect(
      (
        (await ask(signedIn, "score-player", {
          action: "file",
          shelf: "scores",
          id: score!.id,
        })) as { bytes: Uint8Array }
      ).bytes.byteLength,
    ).toBe(10);
    // A renamed tool keeps its items under its new id.
    expect(
      await ask(signedIn, "my-tool", { action: "list", shelf: "riffs" }),
    ).toEqual([]);
    expect(
      (
        (await ask(signedIn, "my-tool-2", {
          action: "list",
          shelf: "riffs",
        })) as MemoryItem[]
      ).map((i) => i.name),
    ).toEqual(["Riff"]);
    // Running it again moves nothing twice.
    expect(await moveDeviceMemory(device, cloud)).toBe(0);
  });

  it("forgets everything one tool keeps, and sums it up by tool for Settings", async () => {
    const me = owner();
    const records = new DeviceMemoryRepository(me),
      files = new MemoryFileStore(me);
    const backend = memoryBackend(records, files, false);
    await ask(backend, "score-player", {
      action: "add",
      shelf: "scores",
      name: "A",
      data: "x".repeat(2_000),
      file: { name: "a", type: "", bytes: new Uint8Array(1_500_000) },
    });
    await ask(backend, "score-player", {
      action: "add",
      shelf: "scores",
      name: "B",
    });
    await ask(backend, "my-tool", { action: "add", shelf: "riffs", name: "C" });

    const summary = summarizeToolMemory(
      await records.list(),
      await files.list(),
    );
    expect(summary.map((s) => [s.tool, s.items])).toEqual([
      ["score-player", 2],
      ["my-tool", 1],
    ]);
    expect(describeToolMemory(summary[0]!)).toBe(
      "2 items · 2 KB · 1.5 MB of files on this device",
    );
    expect(describeToolMemory(summary[1]!)).toBe("1 item · 1 KB");

    await forgetToolMemory(records, files, "score-player");
    expect((await records.list()).map((r) => r.tool)).toEqual(["my-tool"]);
    expect(await files.list()).toEqual([]);
  });

  it("deleting a tool for good clears its progress and what it kept, files too", async () => {
    const me = owner();
    const records = new DeviceMemoryRepository(me),
      files = new MemoryFileStore(me);
    const backend = memoryBackend(records, files, false);
    await ask(backend, "gone", {
      action: "add",
      shelf: "scores",
      name: "A",
      file: { name: "a", type: "", bytes: new Uint8Array(1_000) },
    });
    await ask(backend, "kept", { action: "add", shelf: "riffs", name: "B" });
    const cleared: string[] = [];
    const setups = new Map(
      ["gone", "kept"].map((id) => [
        `setup-${id}`,
        { id: `setup-${id}`, tool: { kind: "saved", id } } as SetupRecord,
      ]),
    );
    const saved = savedByTool({
      progress: {
        clear: async (id) => {
          cleared.push(id);
          if (id === "gone") throw new Error("offline");
        },
      },
      memory: records,
      memoryFiles: files,
      setups: {
        list: async () => [...setups.values()],
        remove: async (id) => void setups.delete(id),
      },
    });
    await saved.clear("gone");
    // Its setups go too, with their state: nothing lists them once the tool is gone.
    expect(cleared).toEqual(["gone", "setup:setup-gone"]);
    expect([...setups.keys()]).toEqual(["setup-kept"]);
    expect((await records.list()).map((r) => r.tool)).toEqual(["kept"]);
    expect(await files.list()).toEqual([]);
  });
});
