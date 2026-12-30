import { expect, test, type Page } from "@playwright/test";
import { runTool, toolFile } from "../helpers";

// A saved copy of a template that has improved since offers "Update to the latest version". Updating
// asks first, can keep the copy as it was as its own tool, and keeps settings; "Not now" is remembered.

const ID = "my-poly-abc123";
const TITLE = "My Poly";
const bar = (page: Page) => page.getByTestId("template-update-bar");

/** Save a tool, then mark it as a copy of Polyrhythm Trainer made from its version 1, with saved settings. */
async function makeOldCopy(page: Page) {
  await runTool(
    page,
    toolFile(ID, `<p id="mine">${TITLE}</p>`, {
      title: TITLE,
      category: "Rhythm",
    }),
  );
  await page.evaluate(async (id) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open("practice-lab", 1);
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    const store = db.transaction("tools", "readwrite").objectStore("tools");
    const record = await new Promise<Record<string, unknown>>(
      (resolve) =>
        (store.get(id).onsuccess = (e) =>
          resolve((e.target as IDBRequest).result)),
    );
    await new Promise((resolve) => {
      store.put({
        ...record,
        basedOn: "polyrhythm-trainer",
        basedOnVersion: 1,
      }).onsuccess = resolve;
    });
    db.close();
    localStorage.setItem(
      `practice-lab:progress:${id}`,
      JSON.stringify({ settings: { bpm: 72 } }),
    );
  }, ID);
}

test("Not now hides the offer for this copy until the template's next version", async ({
  page,
}) => {
  await makeOldCopy(page);
  await page.goto(`/t/${ID}`);
  await expect(bar(page)).toContainText("Polyrhythm Trainer has improved");
  if (process.env.UPDATE_SHOTS)
    await page.screenshot({ path: `${process.env.UPDATE_SHOTS}/bar.png` });
  await page.getByTestId("template-update-dismiss").click();
  await expect(bar(page)).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("tool-title")).toHaveText(TITLE);
  await expect(bar(page)).toHaveCount(0);
});

test("updating keeps the old copy alongside and the settings with both", async ({
  page,
}) => {
  await makeOldCopy(page);
  await page.goto(`/t/${ID}`);
  await page.getByTestId("template-update").click();
  await expect(bar(page)).toContainText(
    "Your settings and saved progress stay",
  );
  if (process.env.UPDATE_SHOTS)
    await page.screenshot({ path: `${process.env.UPDATE_SHOTS}/confirm.png` });
  await page.getByTestId("template-update-keep-both").click();

  // The copy keeps its name and runs the latest template.
  const done = page.getByTestId("template-updated");
  await expect(done).toContainText("Updated to the latest Polyrhythm Trainer");
  await expect(page.getByTestId("tool-title")).toHaveText(TITLE);
  await expect(page.getByTestId("tool-about-section")).toContainText(
    "Two voices play a polyrhythm",
  );
  expect(
    await page.evaluate(
      (id) => localStorage.getItem(`practice-lab:progress:${id}`),
      ID,
    ),
  ).toContain('"bpm":72');

  // The copy as it was is its own tool, with the same settings, and isn't offered the update again.
  await done.getByRole("link", { name: `${TITLE} (old copy)` }).click();
  await expect(page.getByTestId("tool-title")).toHaveText(
    `${TITLE} (old copy)`,
  );
  await expect(page.getByTestId("tool-about-section")).not.toContainText(
    "Two voices play a polyrhythm",
  );
  await expect(bar(page)).toHaveCount(0);
  const oldId = page.url().split("/t/")[1]!;
  expect(
    await page.evaluate(
      (id) => localStorage.getItem(`practice-lab:progress:${id}`),
      oldId,
    ),
  ).toContain('"bpm":72');

  // The updated copy is on the latest version: no offer.
  await page.goto(`/t/${ID}`);
  await expect(page.getByTestId("tool-title")).toHaveText(TITLE);
  await expect(bar(page)).toHaveCount(0);
});
