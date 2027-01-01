import { expect, test, type Page } from "@playwright/test";
import {
  fromMenu,
  openCode,
  practiceOverASecond,
  status,
  toolFile,
  toolFrame,
} from "../helpers";

// Recovery and data safety (practice improvements rank 4; pass 3 D-1 and D-3). Settings after a failed
// read (D-2) are covered by apps/web/src/app/settings/settings-sync.test.ts: the guest store can't fail a read here.

const drill = (text: string) =>
  toolFile("shareable-drill", `<p id="ok">${text}</p>`, {
    title: "Shareable Drill",
    category: "Rhythm",
  });

async function importFile(page: Page, text: string) {
  await page.goto("/tools");
  await page.getByTestId("import-file").setInputFiles({
    name: "shareable-drill.html",
    mimeType: "text/html",
    buffer: Buffer.from(drill(text)),
  });
}

test("importing a file of one of your tools asks first: Replace (with Undo) or Keep both", async ({
  page,
}) => {
  await page.goto("/new?code");
  await openCode(page);
  await page.getByTestId("source").fill(drill("mine"));
  await page.getByTestId("run").click();
  await expect(status(page)).toHaveText("running");

  // An export round trip: the exported file of the tool as it is just opens it, with no question.
  await page.goto("/t/shareable-drill");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    fromMenu(page, "export-tool"),
  ]);
  await page.goto("/tools");
  await page.getByTestId("import-file").setInputFiles(await download.path());
  await expect(page).toHaveURL(/\/t\/shareable-drill$/);
  await expect(page.getByTestId("confirm-dialog")).toHaveCount(0);

  // A different file of it asks. Cancel changes nothing.
  await importFile(page, "from the file");
  const dialog = page.getByTestId("confirm-dialog");
  await expect(dialog).toContainText("You already have Shareable Drill");
  await page.getByTestId("confirm-cancel").click();
  await expect(page).toHaveURL(/\/tools$/);
  await expect(page.getByTestId("tool-card")).toHaveCount(1);

  // Replace puts it in place, and Undo puts yours back.
  await importFile(page, "from the file");
  await page.getByTestId("confirm-other").click();
  await expect(page).toHaveURL(/\/t\/shareable-drill$/);
  await expect(toolFrame(page).locator("#ok")).toHaveText("from the file");
  await expect(page.getByTestId("undo-text")).toContainText(
    "Replaced Shareable Drill",
  );
  await page.getByTestId("undo-button").click();
  await expect(page.getByTestId("undo-message")).toHaveCount(0);
  await page.reload();
  await expect(toolFrame(page).locator("#ok")).toHaveText("mine");

  // Keep both adds the file as a new tool beside yours.
  await importFile(page, "from the file");
  await page.getByTestId("confirm-ok").click();
  await expect(page).toHaveURL(/\/t\/shareable-drill-[0-9a-f]{6}$/);
  await expect(toolFrame(page).locator("#ok")).toHaveText("from the file");
  await page.goto("/tools");
  await expect(page.getByTestId("tool-card")).toHaveCount(2);
});

test("a routine interrupted by a reload picks up at the same drill, and Start over starts again", async ({
  page,
}) => {
  await page.goto("/calendar");
  await page.getByTestId("starter-routine").click();
  await expect(page.getByTestId("drill-title")).toBeVisible();
  const first = await page.getByTestId("drill-title").textContent();
  await page.getByTestId("start-drill").click();
  await practiceOverASecond(page);
  await page.getByTestId("next-drill").click();
  const second = await page.getByTestId("drill-title").textContent();
  expect(second).not.toBe(first);

  await page.reload();
  await expect(page.getByTestId("practice-restored")).toBeVisible();
  await expect(page.getByTestId("drill-title")).toHaveText(second!);
  // The first drill's time came back too: the recap counts it.
  await page.getByRole("button", { name: "End the session now" }).click();
  await expect(
    page.getByTestId("recap").locator("li").first(),
  ).not.toContainText("Skipped");

  // A reload on the recap comes back to the recap; Start over goes back to the first drill.
  await page.reload();
  await expect(page.getByTestId("recap")).toBeVisible();
  await page.getByTestId("start-over").click();
  await expect(page.getByTestId("drill-title")).toHaveText(first!);
  await page.reload();
  await expect(page.getByTestId("drill-title")).toHaveText(first!);
  await expect(page.getByTestId("practice-restored")).toHaveCount(0);
});

test("Start over loads the drill's tool again, and the recap opens at its top", async ({
  page,
}) => {
  // Low enough that the page is longer than the screen.
  await page.setViewportSize({ width: 390, height: 500 });
  await page.goto("/calendar");
  await page.getByTestId("starter-routine").click();
  await page.getByTestId("start-drill").click();
  await practiceOverASecond(page);
  await page.reload();
  await expect(page.getByTestId("practice-restored")).toBeVisible();
  // A mark in the tool's own page: a tool that only carried on would still have it.
  const tool = toolFrame(page).locator("body");
  await tool.evaluate((body) => body.setAttribute("data-before", "yes"));
  await expect(tool).toHaveAttribute("data-before", "yes");
  await page.getByTestId("start-over").click();
  await expect(tool).toBeVisible();
  await expect(tool).not.toHaveAttribute("data-before", "yes");
  await expect(page.getByTestId("practice-restored")).toHaveCount(0);

  await page.getByTestId("start-drill").click();
  await practiceOverASecond(page);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
  // Pressed where it is: a click of Playwright's own would scroll to it first.
  await page
    .getByRole("button", { name: "End the session now" })
    .evaluate((button: HTMLElement) => button.click());
  await expect(page.getByTestId("recap")).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await expect(page.locator("h1")).toBeFocused();
});

test("a routine saved and finished isn't picked up again", async ({ page }) => {
  await page.goto("/calendar");
  await page.getByTestId("starter-routine").click();
  await page.getByTestId("start-drill").click();
  await practiceOverASecond(page);
  const url = page.url();
  await page.getByRole("button", { name: "End the session now" }).click();
  await page.getByTestId("save-session").click();
  await expect(page).toHaveURL(/\/calendar$/);
  await page.goto(url);
  await expect(page.getByTestId("drill-title")).toBeVisible();
  await expect(page.getByTestId("practice-restored")).toHaveCount(0);
});

test("a full store (quota error) says so once, and the routine goes on", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key.startsWith("practice-lab:routine-progress:"))
        throw new DOMException("full", "QuotaExceededError");
      return setItem.call(this, key, value);
    };
  });
  await page.goto("/calendar");
  await page.getByTestId("starter-routine").click();
  await page.getByTestId("start-drill").click();
  await expect(page.getByTestId("undo-text")).toContainText("storage is full");
  await practiceOverASecond(page);
  await page.getByTestId("next-drill").click();
  await expect(page.getByTestId("drill-title")).toBeVisible();
});
