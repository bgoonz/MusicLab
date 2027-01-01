import { afterEach, describe, expect, it, vi } from "vitest";
import { downloadBlob } from "./download";
import { currentUndo } from "../../app/interaction/undo-and-retry/undo";

const shareFile = vi.fn(async () => true);
vi.mock("../../native/save-file", () => ({ shareFile }));
const saveToMyFiles = vi.fn(
  async (..._args: unknown[]): Promise<object | null> => null,
);
vi.mock("../../files/saving/save", () => ({ saveToMyFiles }));
const { flags, announce, offered } = vi.hoisted(() => ({
  offered: vi.fn((_file: unknown) => false),
  flags: { folder: false, tip: false },
  announce: vi.fn(),
}));
vi.mock("../../files/flags", () => ({
  savesToMyFiles: () => flags.folder,
  countDownloadForTip: () => flags.tip,
}));
vi.mock("../../files/saving/offer", () => ({
  offerAfterDownload: (file: unknown) => offered(file),
}));
vi.mock("../../files/saving/announce", () => ({ announce }));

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
  saveToMyFiles.mockReset();
  saveToMyFiles.mockResolvedValue(null);
  announce.mockClear();
  flags.folder = false;
  flags.tip = false;
  vi.unstubAllGlobals();
});

describe("saving a file", () => {
  it("clicks a download link on the website", () => {
    const { doc, clicked } = fakeDocument();
    const release = vi.fn();
    downloadBlob("groove.mid", new Blob(["x"]), {
      doc,
      release,
      native: false,
    });
    expect(clicked).toHaveLength(1);
    expect(clicked[0]!.download).toBe("groove.mid");
    expect(clicked[0]!.href).toMatch(/^blob:/);
    expect(release).toHaveBeenCalledWith(clicked[0]!.href);
    expect(shareFile).not.toHaveBeenCalled();
  });

  it("opens the share sheet in the app instead (a blob: link does nothing in its web view)", async () => {
    const { doc, clicked } = fakeDocument();
    const blob = new Blob(["{}"], { type: "application/json" });
    downloadBlob("practice-lab.json", blob, {
      doc,
      release: () => {},
      native: true,
    });
    await vi.waitFor(() => expect(shareFile).toHaveBeenCalledTimes(1));
    expect(shareFile).toHaveBeenCalledWith(
      "practice-lab.json",
      blob,
      expect.any(Function),
    );
    expect(clicked).toHaveLength(0);
  });

  it("says so when the app couldn't save it", async () => {
    shareFile.mockRejectedValueOnce(new Error("The disk is full."));
    downloadBlob("take.m4a", new Blob(["x"]), {
      doc: fakeDocument().doc,
      release: () => {},
      native: true,
    });
    await vi.waitFor(() => expect(currentUndo()).not.toBeNull());
    // A message at the bottom of the screen, not a browser pop-up.
    expect(currentUndo()).toMatchObject({
      tone: "notice",
      message: "take.m4a couldn't be saved. The disk is full.",
    });
  });

  it("goes into My files in the app when it has one, with the folder hint", async () => {
    const { doc, clicked } = fakeDocument();
    saveToMyFiles.mockResolvedValueOnce({ name: "Take.m4a" });
    const blob = new Blob(["x"], { type: "audio/mp4" });
    const hint = { folder: "recordings" as const, sub: "Looper" };
    downloadBlob("Take.m4a", blob, { doc, hint, native: true });
    await vi.waitFor(() => expect(saveToMyFiles).toHaveBeenCalledTimes(1));
    expect(saveToMyFiles).toHaveBeenCalledWith("Take.m4a", blob, hint, true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(shareFile).not.toHaveBeenCalled();
    expect(clicked).toHaveLength(0);
  });

  it("goes into the picked folder on the website, not to Downloads", async () => {
    flags.folder = true;
    const { doc, clicked } = fakeDocument();
    saveToMyFiles.mockResolvedValueOnce({ name: "groove.mid" });
    downloadBlob("groove.mid", new Blob(["x"]), { doc, native: false });
    await vi.waitFor(() => expect(saveToMyFiles).toHaveBeenCalledTimes(1));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(clicked).toHaveLength(0);
  });

  it("downloads instead, and says why, when the folder can't take it", async () => {
    flags.folder = true;
    const { doc, clicked } = fakeDocument();
    saveToMyFiles.mockRejectedValueOnce(new Error("The folder was moved."));
    downloadBlob("groove.mid", new Blob(["x"]), {
      doc,
      release: () => {},
      native: false,
    });
    await vi.waitFor(() => expect(clicked).toHaveLength(1));
    expect(announce).toHaveBeenCalledWith({
      type: "failed",
      name: "groove.mid",
      reason: "The folder was moved.",
    });
  });

  it("downloads at once with no folder picked, and offers the tip when it's due", () => {
    flags.tip = true;
    const { doc, clicked } = fakeDocument();
    downloadBlob("a.csv", new Blob(["x"]), {
      doc,
      release: () => {},
      native: false,
    });
    expect(clicked).toHaveLength(1);
    expect(saveToMyFiles).not.toHaveBeenCalled();
    expect(announce).toHaveBeenCalledWith({ type: "tip", name: "a.csv" });
  });

  it("downloads first, then offers to connect a cloud, in place of the folder tip", () => {
    flags.tip = true;
    const { doc, clicked } = fakeDocument();
    offered.mockImplementationOnce(() => {
      expect(clicked).toHaveLength(1);
      return true;
    });
    const blob = new Blob(["x"]);
    const hint = { folder: "recordings" as const, sub: "Looper" };
    downloadBlob("Take.m4a", blob, {
      doc,
      hint,
      release: () => {},
      native: false,
    });
    expect(offered).toHaveBeenLastCalledWith({ name: "Take.m4a", blob, hint });
    expect(announce).not.toHaveBeenCalled();
  });
});
