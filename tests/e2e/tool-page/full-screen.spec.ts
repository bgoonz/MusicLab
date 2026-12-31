import { expect, test, type Page } from "@playwright/test";
import { toolFrame } from "../helpers";

// Every tool gets the app's bar (sandbox/tool-view/tool-bar.tsx): Full screen covers the window with just the
// tool and an Exit bar; Exit, Escape and the browser's Back all put the page back, with the tool as it was.

const ROUTE = "/practice/interval-ear-training";

async function openTool(page: Page) {
  await page.goto(ROUTE);
  const frame = page.locator(".tool-stage").getByTestId("tool-frame");
  await expect(frame).toBeVisible();
  // Wait for the tool to run, then leave a mark in it that only survives if the frame isn't reloaded.
  await expect(toolFrame(page).locator("body")).not.toBeEmpty();
  await toolFrame(page)
    .locator("body")
    .evaluate(() => {
      (window as unknown as { kept: number }).kept = 42;
    });
  return frame;
}

async function expectCoversWindow(
  page: Page,
  frame: ReturnType<Page["locator"]>,
) {
  const size = page.viewportSize()!;
  await expect(page.getByTestId("full-page-exit")).toBeVisible();
  const box = (await frame.boundingBox())!;
  expect(box.x).toBe(0);
  expect(box.y).toBe(0);
  expect(Math.round(box.width)).toBe(size.width);
  expect(Math.round(box.height)).toBe(size.height);
  // The rest of the site is underneath: the tool's frame is what's at the corners.
  const covered = await page.evaluate(
    ({ w, h }) =>
      (
        [
          [2, 2],
          [w - 2, h - 2],
          [2, h - 2],
        ] as const
      ).every(
        ([x, y]) =>
          document
            .elementFromPoint(x, y)
            ?.closest('[data-testid="tool-frame"]') != null,
      ),
    { w: size.width, h: size.height },
  );
  expect(covered).toBe(true);
  // The tool itself fits on screen below the bars.
  const tool = (await page
    .locator('.tool-stage iframe[data-testid="tool-iframe"]')
    .boundingBox())!;
  expect(tool.y + tool.height).toBeLessThanOrEqual(size.height + 1);
}

async function expectBackToNormal(
  page: Page,
  frame: ReturnType<Page["locator"]>,
) {
  await expect(page.getByTestId("full-page-exit")).toBeHidden();
  await expect(page.getByTestId("tool-full-screen")).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`${ROUTE}$`));
  await expect(frame).not.toHaveAttribute("data-full-page");
  // The browser's own full screen (desktop) also ends: no :fullscreen styles left on the frame.
  await expect
    .poll(() =>
      frame.evaluate((el) => [
        getComputedStyle(el).position,
        document.fullscreenElement === null,
      ]),
    )
    .toEqual(["relative", true]);
  await expect(page.locator("main h1")).toBeAttached();
  expect(
    await toolFrame(page)
      .locator("body")
      .evaluate(() => (window as unknown as { kept?: number }).kept),
  ).toBe(42);
}

for (const [name, viewport] of [
  ["desktop", { width: 1280, height: 800 }],
  ["phone", { width: 375, height: 812 }],
] as const) {
  test.describe(name, () => {
    test.use({ viewport, hasTouch: name === "phone" });

    test("Full screen shows only the tool; Exit, Escape and Back leave it, keeping the tool", async ({
      page,
    }) => {
      // A phone is pressed with a finger. A click would leave the test's mouse where Exit was, on the page
      // tip's "?" in the top bar, and a mouse resting there opens the tip, whose card covers the tool's bar.
      const press = (id: string) =>
        name === "phone"
          ? page.getByTestId(id).tap()
          : page.getByTestId(id).click();
      const frame = await openTool(page);

      await press("tool-full-screen");
      await expectCoversWindow(page, frame);
      await press("full-page-exit");
      await expectBackToNormal(page, frame);

      await press("tool-full-screen");
      await expectCoversWindow(page, frame);
      await page.keyboard.press("Escape");
      await expectBackToNormal(page, frame);

      await press("tool-full-screen");
      await expectCoversWindow(page, frame);
      await page.goBack();
      await expectBackToNormal(page, frame);
    });
  });
}

test("Reset asks, then forgets what the tool saved and starts it again", async ({
  page,
}) => {
  await openTool(page);
  await toolFrame(page)
    .locator("body")
    .evaluate(() =>
      (
        window as unknown as { lab: { save(data: unknown): Promise<void> } }
      ).lab.save({ streak: 9 }),
    );
  await page.evaluate(() =>
    localStorage.setItem("practice-lab:progress:another-tool", '"kept"'),
  );
  const saved = () =>
    page.evaluate(() =>
      Object.keys(localStorage).filter(
        (key) =>
          key.startsWith("practice-lab:progress:") &&
          !key.endsWith("another-tool"),
      ),
    );
  expect(await saved()).toHaveLength(1);

  // Cancel keeps everything.
  await page.getByTestId("tool-reset").click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Cancel" })
    .click();
  expect(await saved()).toHaveLength(1);

  await page.getByTestId("tool-reset").click();
  await expect(page.getByRole("dialog")).toContainText(
    "forgets everything it saved",
  );
  await page.getByRole("dialog").getByRole("button", { name: "Reset" }).click();
  await expect.poll(saved).toHaveLength(0);
  expect(
    await page.evaluate(() =>
      localStorage.getItem("practice-lab:progress:another-tool"),
    ),
  ).toBe('"kept"');
  // A fresh tool: the mark left in the old one is gone.
  await expect
    .poll(() =>
      toolFrame(page)
        .locator("body")
        .evaluate(() => (window as unknown as { kept?: number }).kept ?? null),
    )
    .toBeNull();
});
