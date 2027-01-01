import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";

/**
 * lab.memory with an account, against the Auth and Firestore emulators and the real firestore.rules:
 * a guest's kept score moves into the account on sign-in, reaches a second device (without its file),
 * and Settings → Your data → Kept by tools lists and deletes it. See docs/features/tools/tool-memory.md.
 */
const fixture = (name: string) =>
  fileURLToPath(
    new URL(`../../apps/web/src/excerpts/fixtures/${name}`, import.meta.url),
  );
const run = Date.now().toString(36);

async function signIn(page: Page, email: string) {
  await page.waitForFunction(() => "__testSignIn" in window);
  await page.evaluate(
    (address) =>
      (
        window as unknown as { __testSignIn: (e: string) => Promise<void> }
      ).__testSignIn(address),
    email,
  );
}

const tool = (page: Page) =>
  page.frameLocator('iframe[data-testid="tool-iframe"]');

async function openScorePlayer(page: Page) {
  await page.goto("/templates/score-player");
  await expect(page.locator('iframe[data-testid="tool-iframe"]')).toBeVisible({
    timeout: 20_000,
  });
}

test("a guest's kept score moves into the account, follows it to another device, and Settings deletes it", async ({
  browser,
  browserName,
}) => {
  test.skip(
    browserName !== "chromium",
    "one engine is enough: no browser-specific code here",
  );
  const email = `memory-${run}@example.com`;
  const context = await browser.newContext();
  const page = await context.newPage();

  // As a guest, open a score: Score Player keeps it on its shelf, on this device.
  await openScorePlayer(page);
  await tool(page)
    .locator('input[type="file"]')
    .setInputFiles(fixture("trio.musicxml"));
  await expect(tool(page).locator("lab-sheet svg").first()).toBeVisible({
    timeout: 20_000,
  });
  await expect(tool(page).locator("lab-shelf .lab-shelf-item")).toHaveCount(1);
  await expect(tool(page).locator("lab-shelf")).toContainText("Trio");

  // Sign in; the library offers to move what's on the device, and moves it.
  await page.goto("/");
  await signIn(page, email);
  const banner = page.getByTestId("move-banner");
  await expect(banner).toBeVisible();
  await banner.getByRole("button", { name: "Move to my account" }).click();
  await expect(banner).toBeHidden({ timeout: 30_000 });

  // Signed in, the tool lists it from the account, with its file still here.
  await openScorePlayer(page);
  const shelf = tool(page).locator("lab-shelf");
  await expect(shelf.locator(".lab-shelf-item")).toHaveCount(1);
  await expect(shelf).toContainText("Trio");
  await expect(shelf).not.toContainText("file on another device");

  // A second device signed in to the same account sees the item, but not its file.
  const other = await browser.newContext();
  const second = await other.newPage();
  await second.goto("/");
  await signIn(second, email);
  await openScorePlayer(second);
  await expect(tool(second).locator("lab-shelf")).toContainText("Trio");
  await expect(tool(second).locator("lab-shelf")).toContainText(
    "file on another device",
  );
  await other.close();

  // Settings → Your data → Kept by tools lists it and deletes it.
  await page.goto("/settings");
  const kept = page.getByTestId("tool-memory");
  await kept.scrollIntoViewIfNeeded();
  const row = kept.getByTestId("tool-memory-row");
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("Score Player");
  await expect(row).toContainText("1 item");
  await row
    .getByRole("button", { name: "Delete what Score Player keeps" })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(kept.getByTestId("tool-memory-empty")).toBeVisible();

  // Gone from the account: the tool's shelf is empty after a reload.
  await openScorePlayer(page);
  await expect(
    tool(page).getByRole("button", { name: "Open a score" }),
  ).toBeVisible();
  await expect(tool(page).locator("lab-shelf")).toContainText("No scores yet");
  await expect(tool(page).locator("lab-shelf .lab-shelf-item")).toHaveCount(0);
  await context.close();
});
