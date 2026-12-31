import { describe, expect, it, vi } from "vitest";
import {
  MemoryRequestSchema,
  createMemoryBackendInPage,
  handleMemoryRequest,
  type MemoryItem,
} from "@practice-lab/protocol";
import { createMemory } from "./memory";

/** lab.memory against the shared handler, as the app answers it (structured clone aside). */
function lab(tool = "tool-a") {
  const backend = createMemoryBackendInPage();
  let clock = 0;
  const request = vi.fn(async (method: string, params?: unknown) => {
    expect(method).toBe("memory");
    return handleMemoryRequest(
      backend,
      tool,
      MemoryRequestSchema.parse(params),
      () => (clock += 1000),
    );
  });
  return { memory: createMemory(request), request };
}

describe("lab.memory", () => {
  it("is a shelf of named items", async () => {
    const { memory } = lab();
    const riffs = memory("riffs");
    expect(memory("riffs")).toBe(riffs);
    const added = await riffs.add({ name: "Blues lick", data: { bars: 2 } });
    expect((await riffs.get(added))?.data).toEqual({ bars: 2 });
    expect((await riffs.get(added.id))?.name).toBe("Blues lick");
    await riffs.update(added, { data: { bars: 4 } });
    expect((await riffs.get(added))?.data).toEqual({ bars: 4 });
    expect(await riffs.remove(added)).toBe(true);
    expect(await riffs.list()).toEqual([]);
  });

  it("put() replaces the item with the same name", async () => {
    const { memory } = lab();
    const shelf = memory("sessions");
    await shelf.put("Monday", { minutes: 10 });
    await shelf.put("Monday", { minutes: 20 });
    await shelf.put("Tuesday", { minutes: 5 });
    const items = await shelf.list();
    expect(items.map((item) => item.name)).toEqual(["Tuesday", "Monday"]);
    expect((await shelf.get(items[1]!))?.data).toEqual({ minutes: 20 });
  });

  it("put() twice at once with a new name keeps one item, the later one", async () => {
    const { memory } = lab();
    const shelf = memory("sessions");
    await Promise.all([
      shelf.put("Monday", { minutes: 10 }),
      shelf.put("Monday", { minutes: 20 }),
    ]);
    const items = await shelf.list();
    expect(items).toHaveLength(1);
    expect((await shelf.get(items[0]!))?.data).toEqual({ minutes: 20 });
  });

  it("keeps files from a Blob, bytes or text and gives back a File", async () => {
    const { memory } = lab();
    const scores = memory("scores");
    const fromBlob = await scores.add({
      name: "Ode",
      file: new File(["<xml/>"], "ode.musicxml", { type: "application/xml" }),
    });
    expect(fromBlob.file).toMatchObject({
      name: "ode.musicxml",
      type: "application/xml",
      size: 6,
      here: true,
    });
    const file = await scores.file(fromBlob);
    expect(file?.name).toBe("ode.musicxml");
    expect(await file?.text()).toBe("<xml/>");
    const fromText = await scores.add({
      name: "Notes",
      file: "hello",
      fileName: "notes.txt",
    });
    expect(fromText.file).toMatchObject({
      name: "notes.txt",
      type: "text/plain",
    });
    const fromBytes = await scores.add({
      name: "Raw",
      file: new Uint8Array([1, 2, 3]),
    });
    expect(fromBytes.file).toMatchObject({ name: "Raw", size: 3 });
    await scores.update(fromBytes, { file: null });
    expect(await scores.file(fromBytes)).toBeNull();
  });

  it("tells listeners after a change", async () => {
    const { memory } = lab();
    const seen: MemoryItem[][] = [];
    const stop = memory("riffs").onChange((items) => seen.push(items));
    await memory("riffs").add({ name: "One" });
    await vi.waitFor(() => expect(seen).toHaveLength(1));
    stop();
    await memory("riffs").add({ name: "Two" });
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(seen).toHaveLength(1);
  });

  it("tries again when the app is busy", async () => {
    let calls = 0;
    const memory = createMemory(async () => {
      calls += 1;
      if (calls < 3)
        throw new Error("Too many requests. Try again in a moment.");
      return [];
    });
    await expect(memory("riffs").list()).resolves.toEqual([]);
    expect(calls).toBe(3);
    const failing = createMemory(async () => {
      throw new Error("Something else");
    });
    await expect(failing("riffs").list()).rejects.toThrow("Something else");
  });

  it("explains mistakes before asking the app", async () => {
    const { memory, request } = lab();
    expect(() => memory("My Riffs")).toThrow(/lower-case/);
    await expect(memory().add({ name: "" })).rejects.toThrow(/needs a name/);
    await expect(
      memory().add({ name: "x", data: { big: "a".repeat(100_001) } }),
    ).rejects.toThrow(/limit is 100000/);
    await expect(memory().add({ name: "x", data: () => 1 })).rejects.toThrow(
      /JSON-serializable/,
    );
    expect(request).not.toHaveBeenCalled();
    expect(memory.limits.fileBytes).toBe(10_000_000);
    expect((await memory.usage()).items).toBe(0);
  });
});
