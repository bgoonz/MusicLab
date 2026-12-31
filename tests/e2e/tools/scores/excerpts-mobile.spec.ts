import { ENABLE_TAB_RIFF_TRAINER } from "../../../../templates/feature-flags";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { runTool, toolFile, toolFrame } from "../../helpers";

// The passage picker (Import score or tab, Paste tab) on a phone: above the tool on the page, under the
// bar in full screen, and on a tool's Community page (Bryan, 8 December 2026: no Import on his phone).

test.use({
  viewport: { width: 375, height: 812 },
  hasTouch: true,
  isMobile: true,
});

const fixture = (name: string) =>
  fileURLToPath(
    new URL(`../../../../apps/web/src/excerpts/fixtures/${name}`, import.meta.url),
  );

/** Import riff.gp5's first four bars of Lead Guitar with the picker on screen. */
async function importRiff(page: Page) {
  await page.getByTestId("excerpt-file").setInputFiles(fixture("riff.gp5"));
  await expect(page.getByTestId("excerpt-form")).toBeVisible();
  await page.getByTestId("excerpt-from").selectOption({ label: "1" });
  await page.getByTestId("excerpt-to").selectOption({ label: "4" });
  await page.getByTestId("excerpt-save").click();
  await expect(page.getByTestId("excerpt-summary")).toHaveText(
    "Lead Guitar · bars 1–4",
  );
}

/** The control is on screen, a finger wide, and not pushed past the right edge. */
async function expectReachable(page: Page, testId: string) {
  const button = page.getByTestId(testId);
  await expect(button).toBeVisible();
  await expect(button).toBeInViewport();
  // Polled: the page can still be settling (the tool starts, the picker reads its saved choice).
  await expect
    .poll(async () => {
      const box = await button.boundingBox();
      return box
        ? box.height >= 40 && box.x + box.width <= 375
        : "not drawn yet";
    })
    .toBe(true);
}

test("Tab Riff Trainer on a phone: Import is above the tool and imports a Guitar Pro file", async ({
  page,
}) => {
  test.skip(
    !ENABLE_TAB_RIFF_TRAINER,
    "Tab Riff Trainer is off in the default build",
  );
  await page.goto("/practice/guitar-tab-riff-trainer");
  await expectReachable(page, "excerpt-import");
  await expectReachable(page, "excerpt-paste");
  await importRiff(page);
  await expect(toolFrame(page).locator("#riff")).toHaveValue("score", {
    timeout: 10_000,
  });
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("Tab Riff Trainer in full screen on a phone keeps Import under the bar", async ({
  page,
}) => {
  test.skip(
    !ENABLE_TAB_RIFF_TRAINER,
    "Tab Riff Trainer is off in the default build",
  );
  await page.goto("/templates/tab-riff-trainer");
  await expect(toolFrame(page).locator("#riff")).toBeVisible({
    timeout: 10_000,
  });
  await page.getByTestId("tool-full-screen").click();
  await expect(page.getByTestId("full-page-exit")).toBeVisible();
  const passage = page.getByTestId("full-page-passage");
  await expect(passage.getByTestId("excerpt-picker")).toBeVisible();
  await expectReachable(page, "excerpt-import");
  // Short: the long explanation stays on the page, so the tool keeps most of the screen.
  await expect(page.getByTestId("excerpt-hint")).toBeHidden();
  const pickerHeight = (await passage.boundingBox())!.height;
  expect(pickerHeight).toBeLessThan(812 * 0.3);

  // Importing there works, and the tool gets the passage without leaving full screen.
  await importRiff(page);
  await expect(page.getByTestId("full-page-exit")).toBeVisible();
  await expect(toolFrame(page).locator("#riff")).toHaveValue("score", {
    timeout: 10_000,
  });

  // Back on the page, the picker is above the tool again, with the choice kept.
  await page.getByTestId("full-page-exit").click();
  await expect(page.getByTestId("full-page-passage")).toHaveCount(0);
  await expect(
    page.locator(".tool-before").getByTestId("excerpt-summary"),
  ).toHaveText("Lead Guitar · bars 1–4");
});

test("a tool that takes a passage gets Import on its Community page too", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("practice-lab:community", "device"),
  );
  await runTool(
    page,
    toolFile(
      "passage-tool-abc123",
      `<output id="out">none</output><script>document.getElementById("out").textContent = lab.excerpt ? lab.excerpt.title : "none";</script>`,
      { title: "Passage Tool", description: "Uses a passage.", excerpt: true },
    ),
  );
  await page.goto("/t/passage-tool-abc123");
  await page.getByTestId("publish").click();
  await page.getByTestId("confirm-publish").click();
  await page.getByTestId("view-published").click();
  await expect(page).toHaveURL(/\/community\//);
  await expectReachable(page, "excerpt-import");
  await expect(toolFrame(page).locator("#out")).toHaveText("none", {
    timeout: 10_000,
  });
  await importRiff(page);
  await expect(toolFrame(page).locator("#out")).toHaveText(/GP Riff/, {
    timeout: 10_000,
  });
});
