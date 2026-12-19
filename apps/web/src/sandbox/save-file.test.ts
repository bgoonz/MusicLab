import { describe, expect, it, vi } from "vitest";
import { prepareExport, type ExportFile } from "@practice-lab/protocol";
import {
  EXPORT_COOLDOWN_MS,
  EXPORT_MAX_COOLDOWN_MS,
  createExportGate,
  downloadFile,
  exportPrompt,
} from "./save-file";

const file = (): ExportFile => {
  const prepared = prepareExport({
    name: "Groove 3",
    type: "csv",
    data: "a,b\n1,2\n",
  });
  if (!prepared.ok) throw new Error(prepared.error);
  return prepared.file;
};

describe("exportPrompt", () => {
  it("names the file, the tool, the kind of file and its size", () => {
    expect(exportPrompt(file(), "Groove Pads")).toEqual({
      title: "Save Groove 3.csv?",
      body: "“Groove Pads” wants to save a spreadsheet (CSV) (8 bytes) to your device.",
      action: "Save",
    });
  });
});

describe("createExportGate", () => {
  it("downloads only when the musician says Save", async () => {
    const download = vi.fn();
    const saved = createExportGate({ confirm: async () => true, download });
    expect(await saved(file())).toBe(true);
    expect(download).toHaveBeenCalledOnce();

    const cancelled = createExportGate({
      confirm: async () => false,
      download: (download.mockClear(), download),
    });
    expect(await cancelled(file())).toBe(false);
    expect(download).not.toHaveBeenCalled();
  });

  it("saves at once on one press, without asking (rule 9)", async () => {
    const download = vi.fn();
    const confirm = vi.fn(async () => false);
    const gate = createExportGate({ confirm, download });
    expect(await gate(file(), true)).toBe(true);
    expect(confirm).not.toHaveBeenCalled();
    expect(download).toHaveBeenCalledOnce();
    // Without the press, it asks.
    expect(await gate(file())).toBe(false);
    expect(confirm).toHaveBeenCalledOnce();
  });

  it("doesn't download for a tool that closed while asking", async () => {
    const download = vi.fn();
    const gate = createExportGate({
      confirm: async () => true,
      download,
      alive: () => false,
    });
    expect(await gate(file())).toBe(false);
    expect(download).not.toHaveBeenCalled();
  });

  it("refuses to ask again right after a Cancel", async () => {
    let time = 0;
    const confirm = vi.fn(async () => false);
    const gate = createExportGate({
      confirm,
      download: vi.fn(),
      now: () => time,
    });
    await gate(file());
    time += EXPORT_COOLDOWN_MS - 1;
    expect(await gate(file())).toBe(false);
    expect(confirm).toHaveBeenCalledTimes(1);
    time += 1;
    await gate(file());
    expect(confirm).toHaveBeenCalledTimes(2);
  });

  it("waits longer after each Cancel in a row, and forgets after a Save", async () => {
    let time = 0;
    let answer = false;
    const confirm = vi.fn(async () => answer);
    const gate = createExportGate({
      confirm,
      download: vi.fn(),
      now: () => time,
    });
    await gate(file());
    time += EXPORT_COOLDOWN_MS;
    await gate(file());
    expect(confirm).toHaveBeenCalledTimes(2);
    // Two Cancels: the next ask waits twice as long.
    time += EXPORT_COOLDOWN_MS;
    expect(await gate(file())).toBe(false);
    expect(confirm).toHaveBeenCalledTimes(2);
    time += EXPORT_COOLDOWN_MS;
    answer = true;
    expect(await gate(file())).toBe(true);
    // After a Save, a Cancel waits the short time again.
    answer = false;
    await gate(file());
    time += EXPORT_COOLDOWN_MS;
    await gate(file());
    expect(confirm).toHaveBeenCalledTimes(5);
    for (let i = 0; i < 20; i += 1) {
      time += EXPORT_MAX_COOLDOWN_MS;
      await gate(file());
    }
    time += EXPORT_MAX_COOLDOWN_MS - 1;
    const before = confirm.mock.calls.length;
    await gate(file());
    expect(confirm.mock.calls.length).toBe(before);
  });
});

describe("downloadFile", () => {
  it("clicks a download link with the safe name, then releases its URL", () => {
    const clicked: { href: string; download: string }[] = [];
    const link = {
      href: "",
      download: "",
      rel: "",
      style: {} as Record<string, string>,
      click() {
        clicked.push({ href: this.href, download: this.download });
      },
      remove: vi.fn(),
    };
    const doc = {
      createElement: () => link,
      body: { appendChild: vi.fn() },
    } as unknown as Document;
    const release = vi.fn();
    const created = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:test/1");
    downloadFile(file(), { doc, release });
    expect(clicked).toEqual([
      { href: "blob:test/1", download: "Groove 3.csv" },
    ]);
    expect(link.remove).toHaveBeenCalled();
    expect(release).toHaveBeenCalledWith("blob:test/1");
    const blob = created.mock.calls[0]?.[0] as Blob;
    expect(blob.type).toBe("text/csv");
    expect(blob.size).toBe(8);
    created.mockRestore();
  });
});
