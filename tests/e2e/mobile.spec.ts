import { expect, test } from "@playwright/test";

// Phones on a music stand are a main way to practice (docs/history/ideation/ui-improvements.md).
test.use({ viewport: { width: 360, height: 780 }, hasTouch: true });

const ROUTES = ["/", "/calendar", "/lessons", "/lessons/new", "/new", "/practice/interval-ear-training"];

test("main pages fit a 360px screen without sideways scrolling", async ({ page }) => {
  for (const route of ROUTES) {
    await page.goto(route);
    // Pages with ratings keep a database connection open, so wait for the content, not the network.
    await page.locator("main h1").first().waitFor();
    await page.waitForTimeout(800);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, route).toBeLessThanOrEqual(0);
  }
});

test("the header collapses its navigation into a menu", async ({ page }) => {
  await page.goto("/");
  const community = page.getByRole("link", { name: "Community", exact: true });
  await expect(community).toBeHidden();
  const menu = page.getByTestId("menu-button");
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await menu.click();
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await community.click();
  await expect(page).toHaveURL(/\/community$/);
  // Navigating closes the menu again.
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await expect(community).toBeHidden();
});

test.describe("phone in landscape", () => {
  // A phone on a music stand: wide enough for the full nav once, but it didn't fit (812 × 375).
  test.use({ viewport: { width: 812, height: 375 }, hasTouch: true });

  test("the header uses the menu and doesn't stick to the top", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("menu-button")).toBeVisible();
    await expect(page.getByRole("link", { name: "Community", exact: true })).toBeHidden();
    const header = page.getByTestId("app-header");
    expect(await header.evaluate((el) => getComputedStyle(el).position)).not.toBe("sticky");
    expect((await header.boundingBox())!.height).toBeLessThanOrEqual(64);
  });
});

test("on a phone a tall tool grows the page instead of scrolling inside its frame", async ({ page }) => {
  await page.goto("/practice/chord-progression-play-along");
  const frame = page.locator(".tool-stage").getByTestId("tool-frame");
  // With Advanced open the play-along is about twice the screen's height; the frame follows it.
  // A click while the frame is still sizing itself to the tool can miss, so retry until Advanced is open.
  const advanced = page.frameLocator('iframe[data-testid="tool-iframe"]').locator("#advanced");
  await expect(async () => {
    if ((await advanced.getAttribute("open")) === null) await advanced.locator("summary").click();
    expect(await advanced.getAttribute("open")).not.toBeNull();
  }).toPass();
  await expect.poll(async () => (await frame.boundingBox())?.height ?? 0, { timeout: 10_000 }).toBeGreaterThan(1_000);
  const overflow = await page.frameLocator('iframe[data-testid="tool-iframe"]').locator("html").evaluate((el) => el.scrollHeight - el.clientHeight);
  expect(overflow).toBeLessThanOrEqual(1);
});

test("a three-octave keyboard shows one playable octave at a time on a phone", async ({ page }) => {
  await page.goto("/practice/note-reading-practice");
  const tool = page.frameLocator('iframe[data-testid="tool-iframe"]');
  const key = tool.locator("lab-keyboard .lab-key.white").first();
  await expect.poll(async () => (await key.boundingBox())?.width ?? 0).toBeGreaterThanOrEqual(32);
  const nav = tool.locator("lab-keyboard .lab-keys-nav");
  await expect(nav).toBeVisible();
  await expect(nav.locator("span")).toHaveText("C4–B4");
  await nav.getByRole("button", { name: "Higher octave" }).click();
  await expect(nav.locator("span")).toHaveText("C5–B5");
  await expect(nav.getByRole("button", { name: "Higher octave" })).toBeDisabled();
});

test("the drum grid fits a phone, eight steps to a line", async ({ page }) => {
  await page.goto("/practice/online-drum-machine");
  const pads = page.frameLocator('iframe[data-testid="tool-iframe"]').locator("lab-pads");
  await expect(pads.locator(".lab-pad").first()).toBeVisible();
  const fits = await pads.evaluate((el) => el.scrollWidth <= el.clientWidth);
  expect(fits).toBe(true);
  const [first, ninth] = await Promise.all([pads.locator(".lab-pad").nth(0).boundingBox(), pads.locator(".lab-pad").nth(8).boundingBox()]);
  expect(ninth!.y).toBeGreaterThan(first!.y);
  expect(Math.abs(ninth!.x - first!.x)).toBeLessThan(2);
});

test("a page opened from far down another starts at the top", async ({ page }) => {
  // Make a routine, so the Calendar lists it below the week (well down the page on a phone).
  await page.goto("/calendar");
  await page.getByTestId("starter-routine").click();
  await expect(page).toHaveURL(/\/routines\/.+\/play$/);
  await page.goto("/calendar");
  const play = page.getByTestId("routine-card").first().getByRole("link", { name: "Start" });
  await play.scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(200);
  await play.click();
  await expect(page.getByTestId("drill-title")).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});
