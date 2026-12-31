import { devices, expect, test, type Frame, type Page } from "@playwright/test";

/**
 * The website in iPhone Safari (docs/plans/iphone-review.md): WebKit on an iPhone SE, the narrowest
 * phone still sold (375px). Checks what went wrong there before: sideways scrolling, round icon buttons
 * stretched into ovals by the 44px touch minimum, and fields under 16px, which make Safari zoom in.
 * Each page is checked at 375 px and again at 360 px (Android's common width; mobile.spec.ts's 360 px pass
 * until 20 December 2026). Every tool's own width is checked by the phone sweep in phone-fit.spec.ts.
 */
const { defaultBrowserType: _, ...iPhoneSE } = devices["iPhone SE (3rd gen)"];
// The config's Chromium flags (fake microphone) mean nothing to WebKit.
test.use({ ...iPhoneSE, browserName: "webkit", launchOptions: {} });

const PAGES = [
  "/",
  "/tools",
  "/new?code",
  "/templates",
  "/community",
  "/settings",
  "/feedback",
  "/about",
  "/accuracy",
  "/guides",
  "/guides/build-a-tool",
  "/terms",
  "/privacy",
  "/live",
  "/calendar",
  "/lessons",
  "/lessons/new",
  "/videos",
  "/admin",
  "/does-not-exist",
  "/templates/interval-ear",
  "/templates/interval-ear/edit",
  // A practice page: the tool page with its words, related practice and ratings under the tool.
  "/practice/interval-ear-training",
];

const overflow = (target: Page | Frame) =>
  target.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );

async function open(page: Page, route: string) {
  await page.goto(route);
  await page.locator("main h1, main").first().waitFor();
  await page.waitForTimeout(800);
}

for (const route of PAGES) {
  test(`${route} has no sideways scrolling on an iPhone SE or at 360 px`, async ({
    page,
  }) => {
    await open(page, route);
    expect(await overflow(page), "375 px").toBeLessThanOrEqual(0);
    await page.setViewportSize({
      width: 360,
      height: page.viewportSize()!.height,
    });
    await expect
      .poll(() => overflow(page), { message: "360 px" })
      .toBeLessThanOrEqual(0);
  });
}

test("round icon buttons stay round on a touch screen", async ({ page }) => {
  await open(page, "/settings");
  // (The model picker's "?" went in U6; the help button is the round one left on this page.)
  for (const button of [page.getByTestId("page-tip-toggle")]) {
    const box = (await button.boundingBox())!;
    expect(
      Math.abs(box.width - box.height),
      (await button.getAttribute("aria-label")) ?? "",
    ).toBeLessThanOrEqual(1);
  }
});

test("fields are 16px or larger, so Safari doesn't zoom in on them", async ({
  page,
}) => {
  const small = (target: Page | Frame) =>
    target.evaluate(() =>
      [...document.querySelectorAll("input, select, textarea")]
        .filter(
          (el) =>
            !["checkbox", "radio", "range", "color", "file", "hidden"].includes(
              (el as HTMLInputElement).type,
            ),
        )
        .filter(
          (el) =>
            el.getBoundingClientRect().width > 0 &&
            parseFloat(getComputedStyle(el).fontSize) < 16,
        )
        .map(
          (el) =>
            `${el.tagName.toLowerCase()}#${el.id} ${getComputedStyle(el).fontSize}`,
        ),
    );
  for (const route of [
    "/settings",
    "/new?code",
    "/lessons/new",
    "/templates",
    "/community",
  ]) {
    await open(page, route);
    expect(await small(page), route).toEqual([]);
  }
  await open(page, "/practice/interval-ear-training");
  expect(await small(page), "practice page").toEqual([]);
  // The Ear Trainer's fields are on its page, with no Settings panel (19 December 2026).
  await page
    .frameLocator('iframe[data-testid="tool-iframe"]')
    .locator("select")
    .first()
    .waitFor();
  const tool = page.frames().find((f) => f.url().includes("/run.html"))!;
  expect(await small(tool), "tool").toEqual([]);
});

test("full page is one bar (title, Reset, Exit) and keeps the tool clear of the bottom edge", async ({
  page,
}) => {
  await open(page, "/practice/metronome-with-silent-bars");
  await page.getByTestId("tool-full-screen").click();
  const bar = page.getByTestId("full-page-bar");
  await expect(bar.getByTestId("full-page-exit")).toBeVisible();
  await expect(bar.getByTestId("tool-reset")).toBeVisible();
  expect((await bar.boundingBox())!.height).toBeLessThanOrEqual(64);
  const tool = (await page
    .locator('iframe[data-testid="tool-iframe"]')
    .boundingBox())!;
  // An iPhone's rounded corners and home bar would cut off the tool's last row.
  expect(tool.y + tool.height).toBeLessThanOrEqual(
    page.viewportSize()!.height - 20,
  );
});

test("dialogs come up from the bottom as sheets on a phone", async ({
  page,
}) => {
  await open(page, "/practice/one-minute-chord-changes");
  // Open tuner is in the tool bar's ⋯ menu (U2).
  await page.getByTestId("tool-menu").click();
  await page.getByTestId("open-tuner").click();
  // The sheet slides up (global.css sheet-in), so measure once it has settled.
  const dialog = page.getByRole("dialog");
  await expect
    .poll(async () => {
      const b = (await dialog.boundingBox())!;
      return [Math.round(b.width), Math.round(b.y + b.height)];
    })
    .toEqual([page.viewportSize()!.width, page.viewportSize()!.height]);
});

test("the back arrow, after moving between pages, sits above the title, not on it", async ({
  page,
}) => {
  await open(page, "/");
  await page.getByRole("link", { name: "About" }).first().click();
  const back = (await page.getByTestId("page-back").boundingBox())!;
  const title = (await page.locator("main h1").first().boundingBox())!;
  expect(title.y).toBeGreaterThanOrEqual(back.y + back.height);
});
