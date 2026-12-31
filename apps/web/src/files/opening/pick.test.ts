import { beforeEach, expect, it, vi } from "vitest";
import { find, mount } from "../../testing/mini-react";
import type { FileEntry, FileStore } from "../store";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../../testing/mini-react")).hooks,
}));
const now = vi.hoisted(() => ({ state: {} as Record<string, unknown> }));
vi.mock("../storage/location", async (original) => ({
  ...(await original<typeof import("../storage/location")>()),
  filesState: () => now.state,
  loadFiles: async () => {},
}));

import { FromMyFiles, usePickFile } from "./pick";
import { PickFileDialog } from "./pick-dialog";

const song: FileEntry = {
  name: "song.mp3",
  path: [],
  size: 1,
  modified: 1,
} as unknown as FileEntry;

/** The browser's own chooser, closed without a file as soon as it opens. */
let choosers: number;

beforeEach(() => {
  choosers = 0;
  vi.stubGlobal("navigator", { userActivation: { isActive: true } });
  vi.stubGlobal("document", {
    addEventListener() {},
    removeEventListener() {},
    body: { appendChild() {} },
    createElement: () => {
      const heard: Record<string, () => void> = {};
      return {
        dataset: {},
        remove() {},
        addEventListener: (type: string, fn: () => void) => (heard[type] = fn),
        click: () => {
          choosers++;
          heard.cancel!();
        },
      };
    },
  });
});

const store = (files: FileEntry[], waiting = false) =>
  ({ all: async () => files, waiting }) as unknown as FileStore;

const button = async (status: string, files: FileEntry[]) => {
  now.state = { status, store: store(files) };
  const page = mount(() =>
    FromMyFiles({ accept: "audio/*", onFile: () => {} }),
  );
  await page.settle();
  const shown = find(
    page.result,
    ({ props }) => props["data-testid"] === "from-my-files",
  );
  page.unmount();
  return Boolean(shown);
};

it("offers From My files only with a file to open there, in a folder or in the cloud", async () => {
  for (const status of ["ready", "cloud"]) {
    expect(await button(status, [song])).toBe(true);
    expect(await button(status, [])).toBe(false);
  }
  // It can't look before the browser's OK.
  expect(await button("locked", [])).toBe(true);
});

it("shows the list, not the browser's chooser, while the cloud's first list is on its way", async () => {
  now.state = { status: "cloud", store: store([], true) };
  const page = mount(() => usePickFile());
  const picked = page.result.pick("audio/*");
  await page.settle();
  await page.settle();
  expect(choosers).toBe(0);
  expect(page.result.dialog).toBeTruthy();
  page.unmount();
  expect(await picked).toBeNull();

  // It came, with nothing this can open: straight to the browser's chooser.
  now.state = { status: "cloud", store: store([]) };
  const after = mount(() => usePickFile());
  expect(await after.result.pick("audio/*")).toBeNull();
  expect(choosers).toBe(1);
  expect(after.result.dialog).toBeNull();
});

it("the chooser doesn't say there is nothing before the cloud's first list has come", async () => {
  vi.stubGlobal("window", globalThis);
  const says = async (waiting: boolean) => {
    now.state = { status: "cloud", store: store([], waiting) };
    const page = mount(() =>
      PickFileDialog({
        accept: "audio/*",
        onPick: () => {},
        onClose: () => {},
      }),
    );
    await page.settle();
    const empty = find(
      page.result,
      ({ props }) => props.title === "No files this can open yet",
    );
    page.unmount();
    return Boolean(empty);
  };
  expect(await says(true)).toBe(false);
  expect(await says(false)).toBe(true);
});
