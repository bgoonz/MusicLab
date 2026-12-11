import { ENABLE_TAB_RIFF_TRAINER } from "../../templates/feature-flags";
import { expect, test, type Page } from "@playwright/test";
import type {} from "../../packages/sdk/src/index"; // window.lab typing
import { status, toolFrame } from "./helpers";

// Tab Riff Trainer on a phone (Bryan, 10 December 2026): the bar being played stays in the middle of
// the tab's box and is shaded, and the page itself doesn't move.

test.use({ viewport: { width: 375, height: 667 }, hasTouch: true });

const sandboxFrame = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run"))!;

test("tab riff trainer: on a phone the bar being played stays centered and shaded in the tab's box", async ({
  page,
}) => {
  test.skip(
    !ENABLE_TAB_RIFF_TRAINER,
    "Tab Riff Trainer is off in the default build",
  );
  await page.goto("/templates/tab-riff-trainer/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  const sandbox = sandboxFrame(page);
  const tab = frame.locator("lab-tab");
  // The built-in riff runs over more lines than the box shows, so the box scrolls.
  await expect
    .poll(() => tab.evaluate((el) => el.scrollHeight > el.clientHeight))
    .toBe(true);
  // The sound switch waits under Advanced on a phone; the riff plays silently.
  await frame.locator("#sound").evaluate((box) => {
    (box as HTMLInputElement).checked = false;
    box.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await frame.locator("lab-tempo input[type=range]").fill("200");
  // Start and the tab are on one screen together.
  const start = frame.locator("#start");
  await start.press("Enter");
  await expect(start).toHaveText("Stop");
  const pageScroll = await page.evaluate(() => scrollY);
  // Once the second bar (on the line below, on a phone: the built-in riff is two bars) is playing and
  // the box has scrolled, its playing note sits inside the box, within 30% of its middle.
  await expect
    .poll(
      () =>
        sandbox.evaluate(`(() => {
          const tab = document.querySelector("lab-tab");
          const note = tab.querySelector(".lab-tab-active");
          if (litBar !== 1 || !note) return "bar " + litBar;
          const box = tab.getBoundingClientRect();
          const at = note.getBoundingClientRect();
          const inside = at.top >= box.top && at.bottom <= box.bottom;
          const off = Math.abs(at.top + at.height / 2 - (box.top + box.height / 2));
          return inside && off <= box.height * 0.3
            ? "centered"
            : "box " + Math.round(box.top) + "-" + Math.round(box.bottom) + " note " + Math.round(at.top) + "-" + Math.round(at.bottom) + " scrollTop " + tab.scrollTop + "/" + (tab.scrollHeight - tab.clientHeight);
        })()`),
      { timeout: 15_000, intervals: [100] },
    )
    .toBe("centered");
  await expect(frame.locator("lab-tab .lab-tab-playing")).toHaveCount(1);
  for (const target of [start, tab]) {
    const at = (await target.boundingBox())!;
    expect(at.y).toBeGreaterThanOrEqual(0);
    expect(at.y + Math.min(at.height, 60)).toBeLessThanOrEqual(667);
  }
  // Only the tab's box scrolled.
  expect(await page.evaluate(() => scrollY)).toBe(pageScroll);
  await start.press("Enter");
  await expect(frame.locator("lab-tab .lab-tab-playing")).toHaveCount(0);
});
