import { expect, test, type Page } from "@playwright/test";

/**
 * My files on the website (docs/plans/my-files.md). Playwright can't answer Chrome's folder picker, so the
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
  await expect(page.getByText("New saves go to your Downloads folder")).toBeVisible();
  await expect(page.getByTestId("choose-folder-card")).toBeVisible();

  await page.goto("/settings");
  const download = page.waitForEvent("download");
  await page.getByTestId("export-all").click();
  expect((await download).suggestedFilename()).toMatch(
    /^practice-lab-.*\.json$/,
  );
});
