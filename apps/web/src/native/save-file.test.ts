import { describe, expect, it, vi } from "vitest";

vi.mock("@capacitor/core", () => ({ registerPlugin: () => ({}) }));
const { blobToBase64, shareFile, CHUNK_BYTES, MAX_BYTES } =
  await import("./save-file");

// Node has Blob but not FileReader: a small stand-in with the same API.
class FakeFileReader {
  result: string | null = null;
  error: Error | null = null;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  readAsDataURL(blob: Blob) {
    void blob.arrayBuffer().then((buffer) => {
      this.result = `data:${blob.type || "application/octet-stream"};base64,${Buffer.from(buffer).toString("base64")}`;
      this.onload?.();
    });
  }
}
vi.stubGlobal("FileReader", FakeFileReader);

describe("saving a file in the app", () => {
  it("sends the bytes as plain base64", async () => {
    const blob = new Blob(['{"tools":[]}'], { type: "application/json" });
    expect(await blobToBase64(blob)).toBe(
      Buffer.from('{"tools":[]}').toString("base64"),
    );
  });

  it("opens the share sheet with the app's file name", async () => {
    const plugin = fakePlugin({
      completed: true,
      activityType: "com.apple.DocumentManagerUICore.SaveToFiles",
    });
    const fallback = vi.fn();
    const saved = await shareFile(
      "practice-lab-2026-12-10.json",
      new Blob(["x"]),
      fallback,
      plugin,
    );
    expect(saved).toBe(true);
    expect(plugin.begin).toHaveBeenCalledWith({
      name: "practice-lab-2026-12-10.json",
    });
    expect(plugin.append).toHaveBeenCalledWith({
      id: "file-1",
      data: Buffer.from("x").toString("base64"),
    });
    expect(plugin.finish).toHaveBeenCalledWith({ id: "file-1" });
    expect(fallback).not.toHaveBeenCalled();
  });

  // M-6 of professionalization pass 3: a long take was one base64 message of up to 512 MB.
  it("sends a big file in pieces, none over CHUNK_BYTES, that make up the file", async () => {
    const bytes = new Uint8Array(CHUNK_BYTES * 2 + 1000);
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = (i * 7) % 256;
    const plugin = fakePlugin();
    await shareFile("take.mov", new Blob([bytes]), () => {}, plugin);
    const pieces = plugin.append.mock.calls.map(([options]) =>
      Buffer.from(options.data, "base64"),
    );
    expect(pieces).toHaveLength(3);
    for (const piece of pieces)
      expect(piece.length).toBeLessThanOrEqual(CHUNK_BYTES);
    expect(Buffer.concat(pieces).equals(Buffer.from(bytes))).toBe(true);
    expect(plugin.finish).toHaveBeenCalledTimes(1);
  });

  it("refuses a file over MAX_BYTES before sending any of it", async () => {
    const plugin = fakePlugin();
    const huge = {
      size: MAX_BYTES + 1,
      slice: () => new Blob(),
    } as unknown as Blob;
    await expect(shareFile("long.mov", huge, () => {}, plugin)).rejects.toThrow(
      "too big",
    );
    expect(plugin.begin).not.toHaveBeenCalled();
  });

  it("deletes a half-sent file when a piece fails, and says why", async () => {
    const plugin = fakePlugin();
    plugin.append.mockRejectedValueOnce(
      Object.assign(new Error("The file couldn't be saved: no space"), {
        code: "save/write-failed",
      }),
    );
    await expect(
      shareFile("take.m4a", new Blob(["x"]), () => {}, plugin),
    ).rejects.toThrow("no space");
    expect(plugin.cancel).toHaveBeenCalledWith({ id: "file-1" });
    expect(plugin.finish).not.toHaveBeenCalled();
  });

  it("reports a closed sheet as not saved", async () => {
    const saved = await shareFile(
      "take.m4a",
      new Blob(["x"]),
      () => {},
      fakePlugin({ completed: false, activityType: "" }),
    );
    expect(saved).toBe(false);
  });

  it("falls back to the download link where the plugin isn't built in (Android)", async () => {
    const fallback = vi.fn();
    const plugin = fakePlugin();
    plugin.begin.mockRejectedValueOnce(
      Object.assign(new Error("not implemented"), { code: "UNIMPLEMENTED" }),
    );
    const saved = await shareFile("a.mid", new Blob(["x"]), fallback, plugin);
    expect(saved).toBe(false);
    expect(fallback).toHaveBeenCalledTimes(1);
    expect(plugin.append).not.toHaveBeenCalled();
  });

  it("passes a real failure on, so the app can say so", async () => {
    const plugin = fakePlugin();
    plugin.append.mockRejectedValueOnce(
      Object.assign(new Error("That file is too big"), {
        code: "save/too-big",
      }),
    );
    await expect(
      shareFile("big.mov", new Blob(["x"]), () => {}, plugin),
    ).rejects.toThrow("too big");
  });
});

/** The plugin's four methods, answering as SaveFilePlugin.swift does. */
function fakePlugin(
  result = {
    completed: true,
    activityType: "com.apple.UIKit.activity.AirDrop",
  },
) {
  return {
    begin: vi.fn(async (_options: { name: string }) => ({ id: "file-1" })),
    append: vi.fn(async (_options: { id: string; data: string }) => {}),
    finish: vi.fn(async (_options: { id: string }) => result),
    cancel: vi.fn(async (_options: { id: string }) => {}),
  };
}
