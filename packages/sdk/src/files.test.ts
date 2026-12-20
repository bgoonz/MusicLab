import { describe, expect, it, vi } from "vitest";
import type { InputEvent } from "@practice-lab/protocol";
import { createFiles } from "./files";

function host(myFiles: boolean, answer: unknown = null) {
  const listeners: ((event: InputEvent) => void)[] = [];
  const request = vi.fn(async () => answer);
  return {
    request,
    onInput: (listener: (event: InputEvent) => void) =>
      listeners.push(listener),
    myFiles,
    send: (event: InputEvent) =>
      listeners.forEach((listener) => listener(event)),
  };
}

describe("lab.files", () => {
  it("asks the app for a file, with the accept, and hands back a File", async () => {
    const fake = host(true, {
      name: "Riff.gp5",
      type: "",
      bytes: new Uint8Array([71, 80]),
      modified: 1_700_000_000_000,
      from: "my-files",
    });
    const files = createFiles(fake, async () => null);
    expect(files.available).toBe(true);
    const file = await files.pick({ accept: ".gp5,.txt" });
    expect(fake.request).toHaveBeenCalledWith("file.pick", {
      accept: ".gp5,.txt",
    });
    expect(file).toBeInstanceOf(File);
    expect(file?.name).toBe("Riff.gp5");
    expect(file?.lastModified).toBe(1_700_000_000_000);
    expect([...new Uint8Array(await file!.arrayBuffer())]).toEqual([71, 80]);
  });

  it("is null when the musician picks nothing", async () => {
    const files = createFiles(host(true, null), async () => null);
    expect(await files.pick()).toBeNull();
  });

  it("follows the app as My files comes and goes", () => {
    const fake = host(false);
    const files = createFiles(fake, async () => null);
    expect(files.available).toBe(false);
    fake.send({ kind: "my-files", available: true });
    expect(files.available).toBe(true);
    fake.send({ kind: "my-files", available: false });
    expect(files.available).toBe(false);
  });

  it("saves through lab.export", async () => {
    const save = vi.fn(async () => ({ saved: true, name: "Groove.mid" }));
    const files = createFiles(host(true), save);
    const file = { name: "Groove", type: "midi", data: "x" } as never;
    await files.save(file);
    expect(save).toHaveBeenCalledWith(file);
  });
});
