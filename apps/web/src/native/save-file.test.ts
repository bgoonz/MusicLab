import { describe, expect, it, vi } from "vitest";

vi.mock("@capacitor/core", () => ({ registerPlugin: () => ({}) }));
const { blobToBase64, shareFile } = await import("./save-file");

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
    const share = vi.fn(async () => ({
      completed: true,
      activityType: "com.apple.DocumentManagerUICore.SaveToFiles",
    }));
    const fallback = vi.fn();
    const saved = await shareFile(
      "practice-lab-2026-12-10.json",
      new Blob(["x"]),
      fallback,
      { share },
    );
    expect(saved).toBe(true);
    expect(share).toHaveBeenCalledWith({
      name: "practice-lab-2026-12-10.json",
      data: Buffer.from("x").toString("base64"),
    });
    expect(fallback).not.toHaveBeenCalled();
  });

  it("reports a closed sheet as not saved", async () => {
    const saved = await shareFile("take.m4a", new Blob(["x"]), () => {}, {
      share: async () => ({ completed: false, activityType: "" }),
    });
    expect(saved).toBe(false);
  });

  it("falls back to the download link where the plugin isn't built in (Android)", async () => {
    const fallback = vi.fn();
    const saved = await shareFile("a.mid", new Blob(["x"]), fallback, {
      share: async () => {
        throw Object.assign(new Error("not implemented"), {
          code: "UNIMPLEMENTED",
        });
      },
    });
    expect(saved).toBe(false);
    expect(fallback).toHaveBeenCalledTimes(1);
  });

  it("passes a real failure on, so the app can say so", async () => {
    await expect(
      shareFile("big.mov", new Blob(["x"]), () => {}, {
        share: async () => {
          throw Object.assign(new Error("That file is too big"), {
            code: "save/too-big",
          });
        },
      }),
    ).rejects.toThrow("too big");
  });
});
