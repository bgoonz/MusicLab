import { devices, expect, test, type Page } from "@playwright/test";
import { toolFrame } from "../helpers";

/**
 * A tool's guide (/guides/{slug}-guide): one running tool that shows at the top, and in the place below the guide
 * once the top is out of view (Bryan, 31 December 2026). It must be the same tool there: still playing, same settings.
 */
const { defaultBrowserType: _, ...iPhone } = devices["iPhone 15 Pro"];
const SCREENS = {
  desktop: {},
  // Chromium's emulated scale doesn't reach the tool's frame (docs/gotchas/testing.md), so its presses would miss.
  phone: { ...iPhone, deviceScaleFactor: 1 },
};

const tool = (page: Page) => page.getByTestId("guide-tool");
const frames = (page: Page) => page.locator("iframe");

/** Where the running tool is: inside the place below the guide, or above the guide's text. */
const place = (page: Page) =>
  page.evaluate(() => {
    const box = (selector: string) =>
      document.querySelector(selector)!.getBoundingClientRect();
    const [stage, below, text] = [
      box('[data-testid="guide-tool"]'),
      box('[data-testid="guide-tool-below"]'),
      box("[data-guide-text]"),
    ];
    if (stage.bottom <= text.top) return "top";
    return Math.abs(stage.top - below.top) < 1 &&
      stage.bottom <= below.bottom + 1
      ? "below"
      : "elsewhere";
  });

const pageHeight = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollHeight);

async function openGuide(page: Page, slug: string) {
  await page.goto(`/guides/${slug}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(toolFrame(page).locator("body")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Every setting and control" }),
  ).toBeAttached();
}

for (const [name, screen] of Object.entries(SCREENS))
  test.describe(name, () => {
    test.use(screen);

    test("the one tool goes below the guide and back, still playing", async ({
      page,
    }) => {
      await openGuide(page, "online-metronome-guide");
      const metronome = toolFrame(page);
      await metronome.getByRole("button", { name: "Play" }).click();
      await expect(
        metronome.getByRole("button", { name: "Stop" }),
      ).toBeVisible();
      await expect(metronome.locator("#status")).toContainText("Bar");
      // Gone if the frame ever loads again.
      await metronome.locator("body").evaluate((body) => {
        body.dataset.sameTool = "yes";
      });
      expect(await place(page)).toBe("top");
      await expect(frames(page)).toHaveCount(1);
      const height = await pageHeight(page);

      const isTheSame = async () => {
        await expect(frames(page)).toHaveCount(1);
        await expect(metronome.locator("body")).toHaveAttribute(
          "data-same-tool",
          "yes",
        );
        await expect(
          metronome.getByRole("button", { name: "Stop" }),
        ).toBeAttached();
        expect(await pageHeight(page)).toBe(height);
      };

      await page.getByTestId("guide-tool-below").scrollIntoViewIfNeeded();
      await expect.poll(() => place(page)).toBe("below");
      await expect(tool(page)).toBeInViewport();
      await isTheSame();

      await page.evaluate(() => scrollTo(0, 0));
      await expect.poll(() => place(page)).toBe("top");
      await expect(tool(page)).toBeInViewport();
      await isTheSame();
    });
  });

test.describe("phone panel", () => {
  test.use(SCREENS.phone);

  test("the tool stays put while a panel is open in it", async ({ page }) => {
    await openGuide(page, "online-metronome-guide");
    const settings = page
      .getByTestId("guide-tool")
      .getByRole("button", { name: "Settings" });
    await settings.click();
    await expect(
      page.locator("dialog[open], [data-swipe-blocked]").first(),
    ).toBeAttached();
    await page
      .getByTestId("guide-tech")
      .evaluate((end) => end.scrollIntoView());
    await page.waitForTimeout(300);
    expect(await place(page)).toBe("top");
  });
});

test("Tab goes through the page in the order it shows", async ({ page }) => {
  await openGuide(page, "online-metronome-guide");
  await page.getByTestId("guide-tool-below").scrollIntoViewIfNeeded();
  await expect.poll(() => place(page)).toBe("below");
  const focused = () =>
    page.evaluate(() => {
      const on = document.activeElement!;
      return on.closest('[data-testid="guide-tool"]')
        ? "tool"
        : on.closest("[data-guide-text]")
          ? "guide"
          : on.closest('[data-testid="guide-tech"]')
            ? "after"
            : on.tagName;
    });
  await page.locator("[data-guide-text] a").last().focus();
  expect(await focused()).toBe("guide");
  await page.keyboard.press("Tab");
  expect(await focused()).toBe("tool");
  await page.keyboard.press("Shift+Tab");
  expect(await focused()).toBe("guide");
});

test("a tool's page and its guide link to each other", async ({ page }) => {
  await page.goto("/practice/online-metronome");
  await page.getByTestId("tool-guide-link").click();
  await expect(page).toHaveURL(/\/guides\/online-metronome-guide$/);
  await page.getByRole("link", { name: /on its own page/ }).click();
  await expect(page).toHaveURL(/\/practice\/online-metronome$/);
});
