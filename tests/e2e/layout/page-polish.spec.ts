import { expect, test, type Locator } from "@playwright/test";

/**
 * Things beside each other line up (Bryan, 30 December 2026: "two buttons that should be the same size but
 * aren't the same size next to each other"). Each test here is a mismatch that was really on a page.
 */
const box = async (locator: Locator) => {
  await expect(locator).toBeVisible();
  return (await locator.boundingBox())!;
};

test("every button in a tool's bar is the same height", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/templates/standard-metronome");
  const bar = page.getByTestId("tool-bar");
  const reset = await box(bar.getByTestId("tool-reset"));
  for (const name of ["Full screen", "Customize with AI", "Share", "More"]) {
    const button = await box(
      bar.getByRole(name === "Customize with AI" ? "link" : "button", {
        name,
      }),
    );
    expect(button.height, name).toBeCloseTo(reset.height, 0);
    expect(button.y, name).toBeCloseTo(reset.y, 0);
  }
});

test("on a touch tablet the bar's buttons stay big enough for a finger", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 1024, height: 1366 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.goto("/templates/standard-metronome");
  const bar = page.getByTestId("tool-bar");
  for (const button of [
    bar.getByTestId("tool-reset"),
    bar.getByRole("link", { name: "Customize with AI" }),
  ])
    expect((await box(button)).height).toBeGreaterThanOrEqual(44);
  await context.close();
});

test("a tool that is in no list has no Previous and Next", async ({ page }) => {
  await page.goto("/templates/video-loop-practice");
  await expect(page.getByTestId("tool-bar")).toBeVisible();
  await expect(page.getByText("Previous tool")).toHaveCount(0);
  await page.goto("/templates/standard-metronome");
  await expect(page.getByTestId("next-tool")).toBeVisible();
});

test("on a phone the footer starts at the page's own left edge", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/templates");
  const title = await box(page.getByRole("heading", { level: 1 }));
  const footer = page.getByTestId("app-footer");
  const name = await box(footer.getByText("Practice Lab", { exact: true }));
  const about = await box(footer.getByRole("link", { name: "About" }));
  expect(name.x).toBeCloseTo(title.x, 0);
  expect(about.x).toBeCloseTo(title.x, 0);
});

test("a template search with no match can be cleared", async ({ page }) => {
  await page.goto("/templates?q=zzzz");
  await page.getByRole("button", { name: "Clear the search" }).click();
  await expect(
    page.getByRole("heading", { name: "Metronome", exact: true }),
  ).toBeVisible();
});

test("in the editor on a phone the gear stands beside the main button", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/templates/groove-pads/edit");
  const change = await box(page.getByTestId("ai-refine"));
  const gear = await box(
    page.locator("[data-ai-bar] [data-ai-options] > button").first(),
  );
  expect(gear.x).toBeGreaterThanOrEqual(change.x + change.width);
  expect(gear.y).toBeLessThan(change.y + change.height);
  // Its card opens under the buttons, inside the screen.
  await page
    .locator("[data-ai-bar] [data-ai-options] > button")
    .first()
    .click();
  const panel = await box(page.locator("[data-ai-options-panel]"));
  expect(panel.x).toBeGreaterThanOrEqual(0);
  expect(panel.x + panel.width).toBeLessThanOrEqual(390);
});

for (const width of [1280, 1700])
  test(`at ${width}px every page's title starts on the same line`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/templates");
    const left = (await box(page.getByRole("heading", { level: 1 }))).x;
    for (const path of ["/files", "/settings", "/pricing", "/videos"]) {
      await page.goto(path);
      const title = await box(page.getByRole("heading", { level: 1 }));
      expect(title.x, path).toBeCloseTo(left, 0);
    }
  });

test("a small link that looks like a button is as high as a small button", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/tools");
  const code = await box(page.getByTestId("write-code"));
  const file = await box(
    page.getByRole("button", { name: "Import tool file" }),
  );
  expect(code.height).toBeCloseTo(file.height, 0);
});

test("the tuner's note stands over the middle of its needle", async ({
  page,
}) => {
  await page.goto("/templates/chromatic-tuner");
  const tool = page.frameLocator('iframe[data-testid="tool-iframe"]');
  const note = await box(tool.locator(".lab-tuner-note strong"));
  const scale = await box(tool.locator(".lab-tuner-scale"));
  expect(
    Math.abs(note.x + note.width / 2 - (scale.x + scale.width / 2)),
  ).toBeLessThan(2);
});

test("on a narrow phone a long reading leaves the tuner's note over its needle", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/templates/chromatic-tuner");
  const tool = page.frameLocator('iframe[data-testid="tool-iframe"]');
  await expect(tool.locator(".lab-tuner-note")).toBeVisible();
  // A note far from the chosen string, the widest the tuner shows.
  const off = await tool.locator("lab-tuner").evaluate((tuner) => {
    tuner.querySelector(".lab-tuner-note strong")!.textContent = "C♯4";
    tuner.querySelector(".lab-tuner-cents")!.textContent = "−1200¢";
    const middle = (selector: string) => {
      const box = tuner.querySelector(selector)!.getBoundingClientRect();
      return box.left + box.width / 2;
    };
    return {
      note: middle(".lab-tuner-note strong") - middle(".lab-tuner-scale"),
      sideways:
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    };
  });
  expect(Math.abs(off.note)).toBeLessThan(2);
  expect(off.sideways).toBeLessThanOrEqual(0);
});

test("Groove Pads keeps Tap tempo inside the editor's narrower frame", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/templates/groove-pads/edit");
  const frame = page.getByTestId("tool-iframe");
  const tap = await box(
    page
      .frameLocator('iframe[data-testid="tool-iframe"]')
      .locator(".lab-tempo-tap"),
  );
  const edge = await box(frame);
  expect(tap.x + tap.width).toBeLessThan(edge.x + edge.width - 16);
});
