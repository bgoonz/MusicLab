import { devices, expect, test, type Page } from "@playwright/test";
import { MUTE_SCRIPT } from "../mute";
import { toolFrame } from "./helpers";

// The phone changes Bryan approved on 20 December 2026 (docs/human-tasks.md, E12), in WebKit at phone size.
// The build panel and the Workshop's order are in ai-progress-phone.spec.ts; Rhythm Reading's takes in
// rhythm-reading.spec.ts.
const { defaultBrowserType: _, ...iPhone } = devices["iPhone 13"];
test.use({ ...iPhone, browserName: "webkit", launchOptions: {} });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(MUTE_SCRIPT);
});

/** The page inside the tool frame. */
const inTool = <T>(page: Page, run: () => T) =>
  toolFrame(page).locator("body").evaluate(run);

test("Templates starts with the ones opened last, newest first", async ({
  page,
}) => {
  await page.goto("/templates");
  await expect(page.getByTestId("all-templates")).toBeVisible();
  await expect(page.getByTestId("recent-templates")).toHaveCount(0);
  for (const id of ["groove-pads", "trade-fours"]) {
    await page.goto(`/templates/${id}`);
    await expect(toolFrame(page).locator("body")).toBeVisible();
  }
  await page.goto("/templates");
  const strip = page.getByTestId("recent-templates");
  await expect(strip.getByRole("link").locator("strong")).toHaveText([
    /Trade Fours/,
    /Groove Pads/,
  ]);
  // Searching shows only what matches, so the strip steps aside.
  await page.getByRole("searchbox").first().fill("metronome");
  await expect(strip).toHaveCount(0);
});

for (const width of [360, 390, 430])
  test(`Community cards stand two across at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/community");
    const cards = page.getByTestId("community-card");
    await expect(cards.nth(1)).toBeVisible();
    const [a, b] = [
      (await cards.nth(0).boundingBox())!,
      (await cards.nth(1).boundingBox())!,
    ];
    expect(Math.abs(a.y - b.y)).toBeLessThan(2);
    expect(b.x).toBeGreaterThan(a.x + a.width);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
    ).toBeLessThanOrEqual(0);
  });

test("a slider's track is coloured up to its handle, also when the tool moves it", async ({
  page,
}) => {
  await page.goto("/templates/groove-pads");
  await expect(toolFrame(page).locator("lab-play-button button")).toBeVisible();
  const fill = await inTool(page, () => {
    const slider = document.createElement("input");
    slider.type = "range";
    slider.min = "0";
    slider.max = "200";
    slider.value = "50";
    document.body.append(slider);
    const read = () => slider.style.getPropertyValue("--lab-fill");
    return new Promise<string[]>((resolve) =>
      requestAnimationFrame(() => {
        const first = read();
        slider.value = "100";
        resolve([first, read()]);
      }),
    );
  });
  expect(fill.map(Number)).toEqual([0.25, 0.5]);
});

test("Key Signatures' writing staff is large on a touch screen and never changes size", async ({
  page,
}) => {
  await page.goto("/templates/key-signature-reader");
  const tool = toolFrame(page);
  await expect(tool.locator("lab-play-button, #staff").first()).toBeVisible();
  await inTool(page, () =>
    document
      .querySelector<HTMLElement>(
        '#task-switch [data-task="write"], #read-switch [data-read="write"], [data-switch="write"]',
      )!
      .click(),
  );
  const staff = tool.locator("lab-staff-input .lab-staff-input-staff");
  await expect(staff.locator("svg")).toBeVisible();
  /** Where the staff's top and bottom lines are, and the box around them. */
  const measure = () =>
    staff.evaluate((box) => {
      const lines = box.querySelector(".abcjs-staff")!.getBoundingClientRect();
      const outer = box.getBoundingClientRect();
      return [lines.top - outer.top, lines.height, outer.height].map(
        Math.round,
      );
    });
  const empty = await measure();
  // Four spaces between five lines: a line and the space next to it are at least 7 px apart.
  expect(empty[1]).toBeGreaterThanOrEqual(56);
  await staff.focus();
  for (const letter of ["f", "c", "g", "d", "a", "e", "b"]) {
    await page.keyboard.press(letter);
    await expect(staff).toHaveAttribute("aria-label", /Key signature/);
    await page.waitForTimeout(150);
    expect(await measure(), `after ${letter}`).toEqual(empty);
  }
});
