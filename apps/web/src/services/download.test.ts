import { afterEach, describe, expect, it, vi } from "vitest";
import { downloadBlob } from "./download";

const shareFile = vi.fn(async () => true);
vi.mock("../native/save-file", () => ({ shareFile }));

function fakeDocument() {
  const clicked: { href: string; download: string }[] = [];
  const doc = {
    body: { appendChild: () => {} },
    createElement: () => {
      const link = {
        href: "",
        download: "",
        rel: "",
        style: {} as Record<string, string>,
        click: () => clicked.push({ href: link.href, download: link.download }),
        remove: () => {},
      };
      return link;
    },
  } as unknown as Document;
  return { doc, clicked };
}

afterEach(() => {
  shareFile.mockClear();
  vi.unstubAllGlobals();
});

describe("saving a file", () => {
  it("clicks a download link on the website", () => {
    const { doc, clicked } = fakeDocument();
    const release = vi.fn();
    downloadBlob("groove.mid", new Blob(["x"]), doc, release, false);
    expect(clicked).toHaveLength(1);
    expect(clicked[0]!.download).toBe("groove.mid");
    expect(clicked[0]!.href).toMatch(/^blob:/);
    expect(release).toHaveBeenCalledWith(clicked[0]!.href);
    expect(shareFile).not.toHaveBeenCalled();
  });

  it("opens the share sheet in the app instead (a blob: link does nothing in its web view)", async () => {
    const { doc, clicked } = fakeDocument();
    const blob = new Blob(["{}"], { type: "application/json" });
    downloadBlob("practice-lab.json", blob, doc, () => {}, true);
    await vi.waitFor(() => expect(shareFile).toHaveBeenCalledTimes(1));
    expect(shareFile).toHaveBeenCalledWith(
      "practice-lab.json",
      blob,
      expect.any(Function),
    );
    expect(clicked).toHaveLength(0);
  });

  it("says so when the app couldn't save it", async () => {
    const alert = vi.fn();
    vi.stubGlobal("window", { alert });
    shareFile.mockRejectedValueOnce(new Error("The disk is full."));
    downloadBlob(
      "take.m4a",
      new Blob(["x"]),
      fakeDocument().doc,
      () => {},
      true,
    );
    await vi.waitFor(() => expect(alert).toHaveBeenCalledTimes(1));
    expect(alert.mock.calls[0]![0]).toBe(
      "take.m4a couldn't be saved. The disk is full.",
    );
  });
});
