import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { status, toolFrame } from "../helpers";

/**
 * My files on the website (docs/plans/product/my-files.md). Playwright can't answer Chrome's folder picker, so the
 * page's `showDirectoryPicker` hands back a folder in the browser's private storage instead: a real
 * FileSystemDirectoryHandle, written and read with the same calls as a folder on disk.
 */
const PICK_DOCUMENTS = () => {
  (
    window as unknown as { showDirectoryPicker: () => Promise<unknown> }
  ).showDirectoryPicker = async () =>
    (await navigator.storage.getDirectory()).getDirectoryHandle("Documents", {
      create: true,
    });
};

/** Every file under the picked folder, as "Backups/name.json". */
function filesOnDisk(page: Page) {
  return page.evaluate(async () => {
    type Dir = FileSystemDirectoryHandle & {
      values(): AsyncIterable<FileSystemHandle>;
    };
    const out: string[] = [];
    const walk = async (dir: Dir, prefix: string) => {
      for await (const entry of dir.values())
        if (entry.kind === "directory")
          await walk(entry as Dir, `${prefix}${entry.name}/`);
        else out.push(`${prefix}${entry.name}`);
    };
    const root = await navigator.storage.getDirectory();
    const docs = (await root.getDirectoryHandle("Documents", {
      create: true,
    })) as Dir;
    await walk(docs, "");
    return out.sort();
  });
}

test("My files is in the sidebar and offers to pick a folder", async ({
  page,
}) => {
  await page.addInitScript(PICK_DOCUMENTS);
  await page.goto("/");
  await page.getByTestId("nav-my-files").click();
  await expect(page).toHaveURL(/\/files$/);
  await expect(
    page.getByRole("heading", { name: "My files", level: 1 }),
  ).toBeVisible();
  await expect(page.getByTestId("choose-folder-card")).toBeVisible();
  // Settings → Your data links here too.
  await page.goto("/settings");
  await page.getByTestId("settings-my-files").click();
  await expect(page).toHaveURL(/\/files$/);
});

test("saves go into the picked folder, sorted, and can be renamed, moved and deleted", async ({
  page,
}) => {
  await page.addInitScript(PICK_DOCUMENTS);
  await page.goto("/files");
  await page.getByTestId("choose-folder").click();
  await expect(page.getByTestId("folder-bar")).toContainText(
    "Documents › Practice Lab",
  );
  await expect(page.getByText("Nothing saved yet")).toBeVisible();

  // Export everything goes into Backups, not to Downloads, and the toast says where.
  await page.goto("/settings");
  let downloaded = false;
  page.on("download", () => (downloaded = true));
  await page.getByTestId("export-all").click();
  const toast = page.getByTestId("saved-toast");
  await expect(toast).toContainText("Saved to Practice Lab");
  await expect(toast).toContainText(
    /Backups › practice-lab-\d{4}-\d{2}-\d{2}\.json/,
  );
  expect(await filesOnDisk(page)).toEqual([
    expect.stringMatching(/^Practice Lab\/Backups\/practice-lab-[\d-]+\.json$/),
  ]);
  expect(downloaded).toBe(false);

  // Show opens My files at the file, opened.
  await toast.getByRole("button", { name: "Show" }).click();
  await expect(page).toHaveURL(/\/files\?in=Backups&file=/);
  await expect(page.getByTestId("files-crumbs")).toContainText(
    "My files›Backups",
  );
  const row = page.getByTestId("file-row");
  await expect(row).toHaveCount(1);
  await expect(row.getByRole("button", { expanded: true })).toBeVisible();

  // Rename keeps the extension.
  await row.getByRole("button", { name: "Rename" }).click();
  await page.getByLabel("New name").fill("Before the big change");
  await row.getByRole("button", { name: "Save" }).click();
  await expect(row).toContainText("Before the big change.json");

  // Move to Other, which opens with its own folder.
  await row.getByRole("button", { name: "Move" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Other" }).click();
  await expect
    .poll(() => filesOnDisk(page))
    .toEqual(["Practice Lab/Other/Before the big change.json"]);

  // The top of My files: the folder card and the Recent list.
  await page.goto("/files");
  await expect(page.getByTestId("folder")).toHaveText(/Other.*1 file/);
  await page.getByPlaceholder("Search your files").fill("big change");
  await expect(page.getByText("1 file found")).toBeVisible();
  await page.getByPlaceholder("Search your files").fill("");

  // Delete asks first.
  const recent = page.getByTestId("file-row").first();
  await recent.getByRole("button", { expanded: false }).click();
  await recent.getByTestId("file-delete").click();
  await page.getByTestId("confirm-ok").click();
  await expect.poll(() => filesOnDisk(page)).toEqual([]);
  await expect(page.getByText("Nothing saved yet")).toBeVisible();
});

test("after deleting a file the keyboard is on the one that took its place, and a search forgives plurals", async ({
  page,
}) => {
  await page.addInitScript(PICK_DOCUMENTS);
  await page.goto("/files");
  await page.getByTestId("choose-folder").click();
  await expect(page.getByTestId("folder-bar")).toBeVisible();
  await putFiles(page, {
    "Notes & data/a café song.txt": "a",
    "Notes & data/b.txt": "b",
    "Notes & data/c.txt": "c",
  });
  await page.reload();
  await page.getByPlaceholder("Search your files").fill("cafe songs");
  await expect(page.getByText("1 file found")).toBeVisible();
  await page.getByPlaceholder("Search your files").fill("");
  const rows = page.getByTestId("file-row");
  await expect(rows).toHaveCount(3);
  const names = await rows.locator("strong").allTextContents();
  const head = rows.nth(1).getByRole("button", { expanded: false });
  await head.press("Enter");
  await rows.nth(1).getByTestId("file-delete").press("Enter");
  await page.getByTestId("confirm-ok").press("Enter");
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(1).getByRole("button").first()).toBeFocused();
  await expect(rows.nth(1)).toContainText(names[2]!);
});

test("the folder is remembered, and Stop using goes back to downloads", async ({
  page,
}) => {
  await page.addInitScript(PICK_DOCUMENTS);
  await page.goto("/files");
  await page.getByTestId("choose-folder").click();
  await expect(page.getByTestId("folder-bar")).toBeVisible();
  await page.reload();
  await expect(page.getByTestId("folder-bar")).toContainText(
    "Documents › Practice Lab",
  );

  // One press (rule 9): it stops at once and says where new saves go.
  await page.getByTestId("forget-folder").click();
  await expect(
    page.getByText("New saves go to your Downloads folder"),
  ).toBeVisible();
  await expect(page.getByTestId("choose-folder-card")).toBeVisible();

  await page.goto("/settings");
  const download = page.waitForEvent("download");
  await page.getByTestId("export-all").click();
  expect((await download).suggestedFilename()).toMatch(
    /^practice-lab-.*\.json$/,
  );
});

test("after the browser forgets the folder, My files offers the same one again in one press", async ({
  page,
}) => {
  await page.addInitScript(PICK_DOCUMENTS);
  await page.goto("/files");
  await page.getByTestId("choose-folder").click();
  await expect(page.getByTestId("folder-bar")).toBeVisible();
  // Sorting by name is kept with the folder.
  await putFiles(page, { "Notes & data/a.txt": "a" });
  await page.reload();
  const byName = page
    .getByRole("group", { name: "Sort" })
    .getByRole("button", { name: "Name" });
  await byName.click();
  await expect(byName).toHaveAttribute("aria-pressed", "true");

  // What clearing browsing data does to the folder: the handle and the flag go; the settings stay
  // (an account keeps them on the server; this guest keeps them on the device, so they stand in).
  await page.evaluate(async () => {
    localStorage.removeItem("practice-lab:files-folder");
    await new Promise((done) => {
      const request = indexedDB.deleteDatabase("practice-lab-files");
      request.onsuccess = request.onerror = request.onblocked = done;
    });
  });
  await page.reload();
  const card = page.getByTestId("choose-again-card");
  await expect(card).toContainText(
    "You saved to Documents › Practice Lab before",
  );
  await card.getByRole("button", { name: "Choose Documents again" }).click();
  await expect(page.getByTestId("folder-bar")).toContainText(
    "Documents › Practice Lab",
  );
  await expect(byName).toHaveAttribute("aria-pressed", "true");

  // "Use a different folder" goes back to the plain card.
  await page.evaluate(async () => {
    await new Promise((done) => {
      const request = indexedDB.deleteDatabase("practice-lab-files");
      request.onsuccess = request.onerror = request.onblocked = done;
    });
  });
  await page.reload();
  await page.getByTestId("choose-fresh").click();
  await expect(page.getByTestId("choose-folder-card")).toBeVisible();
});

// ---------- My files as the hub (20 December): add files, open them in tools, saves from tools ----------

const fixture = (name: string) =>
  fileURLToPath(
    new URL(`../../../apps/web/src/excerpts/fixtures/${name}`, import.meta.url),
  );

/** A quarter second of silence as a WAV file. */
function tinyWav(): Buffer {
  const samples = 11_025;
  const buffer = Buffer.alloc(44 + samples * 2);
  buffer.write("RIFF", 0, "latin1");
  buffer.writeUInt32LE(36 + samples * 2, 4);
  buffer.write("WAVEfmt ", 8, "latin1");
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(44_100, 24);
  buffer.writeUInt32LE(88_200, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36, "latin1");
  buffer.writeUInt32LE(samples * 2, 40);
  return buffer;
}

/** My files with a folder picked, at /files. */
async function withFolder(page: Page) {
  await page.addInitScript(PICK_DOCUMENTS);
  await page.goto("/files");
  await page.getByTestId("choose-folder").click();
  await expect(page.getByTestId("folder-bar")).toBeVisible();
}

/** Puts files into the picked folder, as "Recordings/Take.wav": bytes as an array, or text. */
function putFiles(page: Page, files: Record<string, string | number[]>) {
  return page.evaluate(async (list) => {
    const root = await navigator.storage.getDirectory();
    let docs = await root.getDirectoryHandle("Documents", { create: true });
    docs = await docs.getDirectoryHandle("Practice Lab", { create: true });
    for (const [path, data] of Object.entries(list)) {
      const parts = path.split("/");
      const name = parts.pop()!;
      let dir = docs;
      for (const part of parts)
        dir = await dir.getDirectoryHandle(part, { create: true });
      const writable = await (
        await dir.getFileHandle(name, { create: true })
      ).createWritable();
      await writable.write(
        typeof data === "string" ? data : new Uint8Array(data),
      );
      await writable.close();
    }
  }, files);
}

/** A file dropped from the computer onto `target` (a DataTransfer made in the page). */
async function dropFile(
  page: Page,
  target: ReturnType<Page["getByTestId"]>,
  name: string,
  text: string,
) {
  const dataTransfer = await page.evaluateHandle(
    ([fileName, body]) => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([body!], fileName!, { type: "text/plain" }));
      return transfer;
    },
    [name, text],
  );
  await target.dispatchEvent("dragover", { dataTransfer });
  await target.dispatchEvent("drop", { dataTransfer });
}

test("files are added on My files: by kind from the top, into a folder dropped on, and into a new folder", async ({
  page,
}) => {
  await withFolder(page);
  // Add files: each goes in the folder for its kind.
  const chooser = page.waitForEvent("filechooser");
  await page.getByTestId("add-files").click();
  await (
    await chooser
  ).setFiles([
    { name: "Groove at 92 BPM.wav", mimeType: "audio/wav", buffer: tinyWav() },
    {
      name: "melody.musicxml",
      mimeType: "application/vnd.recordare.musicxml+xml",
      buffer: readFileSync(fixture("melody.musicxml")),
    },
    {
      name: "riff.gp5",
      mimeType: "",
      buffer: readFileSync(fixture("riff.gp5")),
    },
  ]);
  await expect(page.getByText("Added 3 files.")).toBeVisible();
  await expect
    .poll(() => filesOnDisk(page))
    .toEqual([
      "Practice Lab/Recordings/Groove at 92 BPM.wav",
      "Practice Lab/Sheet music & MIDI/melody.musicxml",
      "Practice Lab/Sheet music & MIDI/riff.gp5",
    ]);
  await expect(page.getByTestId("folder")).toHaveCount(2);

  // New folder: there at once, empty, and a file dropped on it goes in it.
  await page.getByTestId("new-folder").click();
  await page.getByLabel("Folder name").fill("Gigs");
  await page.getByRole("button", { name: "Make folder" }).click();
  const gigs = page.getByTestId("folder").filter({ hasText: "Gigs" });
  await expect(gigs).toContainText("Empty");
  await dropFile(page, gigs, "Set list.txt", "Autumn Leaves\nBlue Bossa");
  await expect(page.getByText("Added Set list.txt to Gigs.")).toBeVisible();
  await expect(gigs).toContainText("1 file");

  // Inside a folder, a file dropped on the page goes into that folder, whatever its kind.
  await page.getByTestId("folder").filter({ hasText: "Recordings" }).click();
  await expect(page.getByTestId("files-crumbs")).toContainText("Recordings");
  await dropFile(page, page.getByTestId("files-drop"), "Notes.txt", "count in");
  await expect(page.getByTestId("file-row")).toHaveCount(2);
  expect(await filesOnDisk(page)).toEqual([
    "Practice Lab/Gigs/Set list.txt",
    "Practice Lab/Recordings/Groove at 92 BPM.wav",
    "Practice Lab/Recordings/Notes.txt",
    "Practice Lab/Sheet music & MIDI/melody.musicxml",
    "Practice Lab/Sheet music & MIDI/riff.gp5",
  ]);
});

test("a tool's Open lists only the files in My files it can open, beside From this device", async ({
  page,
}) => {
  await withFolder(page);
  await putFiles(page, {
    "Recordings/Groove at 92 BPM.wav": [...tinyWav()],
    "Sheet music & MIDI/Little Tune.musicxml": readFileSync(
      fixture("melody.musicxml"),
      "utf8",
    ),
    "Sheet music & MIDI/riff.gp5": [...readFileSync(fixture("riff.gp5"))],
    "Sheet music & MIDI/Groove Pads/Groove 3.mid": "MThd",
  });
  await page.goto("/templates/score-player/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await expect(frame.locator("#open")).toBeVisible({ timeout: 20_000 });

  // The tool's own <input type="file"> asks the app, which lists only MusicXML: no WAV, Guitar Pro or MIDI.
  await frame.locator("#open").press("Enter");
  const dialog = page.getByTestId("pick-file-dialog");
  await expect(dialog).toContainText("Open a file in Score Player");
  await expect(dialog.getByTestId("pick-file-takes")).toHaveText(
    "Opens .musicxml, .xml, .mxl",
  );
  const rows = dialog.getByTestId("pick-file-row");
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText("Little Tune.musicxml");
  await expect(rows).toContainText("Sheet music & MIDI");
  await rows.click();
  await expect(dialog).toHaveCount(0);
  await expect(frame.locator("#title")).toHaveText("Little Tune & Friends", {
    timeout: 20_000,
  });

  // From this device opens the browser's chooser, with the tool's accept.
  await frame.getByRole("button", { name: "← Your scores" }).press("Enter");
  await frame.locator("#open").press("Enter");
  const chooser = page.waitForEvent("filechooser");
  await dialog.getByTestId("pick-file-device").click();
  const picker = await chooser;
  expect(await picker.element().getAttribute("accept")).toContain(".mxl");
  await picker.setFiles(fixture("melody.mxl"));
  await expect(dialog).toHaveCount(0);
  await expect(frame.locator("#sheet svg").first()).toBeVisible({
    timeout: 20_000,
  });
});

test("Tab Riff's Open lists its tab formats, and the player's lists take only what it plays", async ({
  page,
}) => {
  page.on("filechooser", () => {});
  await withFolder(page);
  await putFiles(page, {
    "Recordings/Groove at 92 BPM.wav": [...tinyWav()],
    "Recordings/Lesson.mp4": [0],
    "Sheet music & MIDI/riff.gp5": [...readFileSync(fixture("riff.gp5"))],
    "Sheet music & MIDI/Little Tune.musicxml": readFileSync(
      fixture("melody.musicxml"),
      "utf8",
    ),
    "Notes & data/Practice log.csv": "day,minutes",
  });

  await page.goto("/templates/tab-riff-trainer/edit");
  await expect(status(page)).toHaveText("running");
  const tab = toolFrame(page);
  await tab.locator("#open").press("Enter");
  const dialog = page.getByTestId("pick-file-dialog");
  await expect(dialog.getByTestId("pick-file-row")).toHaveText([
    /Little Tune\.musicxml/,
    /riff\.gp5/,
  ]);
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toHaveCount(0);

  // Loop a Passage with nothing open: Open goes to the browser's chooser with no box (Bryan, 29 December),
  // and the tool's own Saved recordings lists what My files holds for the player, videos too.
  await page.goto("/templates/video-loop-practice/edit");
  await expect(status(page)).toHaveText("running");
  const loop = toolFrame(page);
  const mode = loop.locator('[data-switch="recording"]');
  await mode.press("Enter");
  await loop.getByRole("button", { name: "Saved recordings" }).press("Enter");
  const saved = page
    .getByTestId("saved-recordings")
    .getByTestId("saved-recording");
  await expect(saved).toHaveCount(2);
  await expect(saved.filter({ hasText: "Lesson.mp4" })).toHaveCount(1);
  await saved.filter({ hasText: "Groove at 92 BPM.wav" }).click();
  await expect(loop.locator("#file")).toHaveText("Groove at 92 BPM.wav");
  // With a file open, the player's own From My files is there as before.
  await page.getByTestId("media-panel-my-files").click();
  await expect(dialog.getByTestId("pick-file-row")).toHaveCount(2);
  await dialog
    .getByTestId("pick-file-row")
    .filter({ hasText: "Groove at 92 BPM.wav" })
    .click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByTestId("media-panel")).toContainText(
    "Groove at 92 BPM.wav",
  );
});

test("a recording, a tab and a score each open in their own tool, in one press and once", async ({
  page,
}) => {
  await withFolder(page);
  await putFiles(page, {
    "Recordings/Groove at 92 BPM.wav": [...tinyWav()],
    "Sheet music & MIDI/riff.gp5": [...readFileSync(fixture("riff.gp5"))],
    "Sheet music & MIDI/Little Tune.musicxml": readFileSync(
      fixture("melody.musicxml"),
      "utf8",
    ),
    "Backups/practice-lab.json": "{}",
  });
  const openRow = async (folder: string, name: string) => {
    await page.goto("/files");
    await page.getByTestId("folder").filter({ hasText: folder }).click();
    const row = page.getByTestId("file-row").filter({ hasText: name });
    // Closed at first: pressing the row shows the file's actions.
    await row.getByRole("button").first().click();
  };

  // Opening a song asks for no separation or transcription: those start, and count, only when pressed.
  const paid: string[] = [];
  page.on("request", (request) => {
    if (/\/(stems|notes)\/ticket|\/separate/.test(request.url()))
      paid.push(request.url());
  });
  await openRow("Recordings", "Groove at 92 BPM.wav");
  await page.getByRole("button", { name: "Open in Song Studio" }).click();
  await expect(page).toHaveURL(/\/practice\/song-chords-tempo-key-score$/);
  await expect(toolFrame(page).locator("#file")).toHaveText(
    "Groove at 92 BPM",
    { timeout: 20_000 },
  );
  // Once: the page loaded again starts empty.
  await page.reload();
  await expect(toolFrame(page).locator("#open")).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByTestId("media-panel")).toHaveCount(0);
  expect(paid).toEqual([]);

  await openRow("Sheet music", "riff.gp5");
  await page.getByRole("button", { name: "Open in Tab Riff Trainer" }).click();
  await expect(page).toHaveURL(/\/practice\/guitar-tab-riff-trainer$/);
  // Several parts: the app asks which, and which bars, as when the file is picked in the tool.
  await expect(page.getByTestId("excerpt-form")).toBeVisible({
    timeout: 20_000,
  });

  // A score too, and it is kept in the tool as one picked there is; opened again after a reload, it isn't sent twice.
  await openRow("Sheet music", "Little Tune.musicxml");
  await expect(page.getByRole("button", { name: /new tab/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Open in Score Player" }).click();
  await expect(page).toHaveURL(/\/practice\/musicxml-score-player$/);
  const player = toolFrame(page);
  await expect(player.locator("#title")).toHaveText("Little Tune & Friends", {
    timeout: 20_000,
  });
  await expect(player.locator("#sheet svg").first()).toBeVisible({
    timeout: 20_000,
  });
  await page.reload();
  await expect(player.locator("#open")).toBeVisible({ timeout: 20_000 });

  // A backup is only code: no tool, and no new tab.
  await openRow("Backups", "practice-lab.json");
  await expect(page.getByTestId("file-open-in")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /new tab/ })).toHaveCount(0);
});

test("a long file name and its actions fit a 360 px phone", async ({
  page,
}) => {
  await withFolder(page);
  const name = `Rehearsal_${"BlueInGreen".repeat(9)}_take 12.wav`;
  await putFiles(page, { [`Recordings/${name}`]: [...tinyWav()] });
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/files");
  await page.getByTestId("folder").filter({ hasText: "Recordings" }).click();
  const row = page.getByTestId("file-row");
  await row.getByRole("button").first().click();
  await expect(page.getByTestId("file-open-in")).toBeVisible();
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    ),
  ).toBeLessThanOrEqual(0);
  for (const button of await row.getByRole("button").all()) {
    const box = (await button.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(360);
  }
});

test("a tool's save lands in My files, in its folder, and shows on the page", async ({
  page,
}) => {
  await withFolder(page);
  let downloaded = false;
  page.on("download", () => (downloaded = true));
  await page.goto("/templates/groove-pads/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  // Settings open, retried: a press while the tool settles can leave it closed (groove-pads.spec).
  const advanced = frame.locator("details#advanced");
  await expect(async () => {
    if ((await advanced.getAttribute("open")) === null)
      await advanced.locator("summary").press("Enter");
    await expect(advanced).toHaveAttribute("open", "", { timeout: 1_000 });
  }).toPass();
  await frame.locator("#save-midi").press("Enter");
  // The ask-before-saving rule stays: the app's own Save first.
  await page.getByTestId("confirm-ok").click();
  await expect(frame.locator("#save-status")).toHaveText(
    "Saved Groove at 70 BPM.mid.",
  );
  await expect(page.getByTestId("saved-toast")).toContainText(
    "Sheet music & MIDI › Groove Pads › Groove at 70 BPM.mid",
  );
  expect(await filesOnDisk(page)).toEqual([
    "Practice Lab/Sheet music & MIDI/Groove Pads/Groove at 70 BPM.mid",
  ]);
  expect(downloaded).toBe(false);
  await page.goto("/files");
  await expect(page.getByTestId("file-row")).toContainText(
    "Groove at 70 BPM.mid",
  );
});
