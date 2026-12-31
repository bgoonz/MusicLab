import { devices, expect, test } from "@playwright/test";
import { toolFrame } from "../../helpers";

/** Standard Metronome on an iPhone: the main controls stay on the first screen while it plays (phone-fit checks it stopped). */
const { defaultBrowserType: _, ...iPhone } = devices["iPhone 15 Pro"];
test.use({ ...iPhone, browserName: "webkit", launchOptions: {} });

test("every control fits one screen while it plays; only a pattern of your own waits in Settings", async ({
  page,
}) => {
  await page.goto("/templates/standard-metronome");
  const view = toolFrame(page);
  await expect(view.getByRole("button", { name: "Play" })).toBeVisible();
  await view.locator("#signature").selectOption("7/8");
  await view.getByRole("button", { name: "Play" }).press("Enter");
  // Bar 1 shows with the first beat heard: enough, since only the layout is checked while it plays. A whole bar
  // more could take over 10 s when the Mac's audio service is overloaded (docs/gotchas/testing.md).
  await expect(view.locator("#status")).toContainText("Bar 1", {
    timeout: 10_000,
  });
  for (const control of [
    "#signature",
    "#subdivision",
    "lab-beats",
    "lab-tempo",
    "lab-play-button",
    "#grouping",
    "#pattern",
    "#silent",
    "#stopAfter",
    "#speedUp",
  ]) {
    const box = await view.locator(control).boundingBox();
    expect(box, control).not.toBeNull();
    expect(box!.y + box!.height, control).toBeLessThanOrEqual(
      page.viewportSize()!.height,
    );
  }
  await expect(view.locator("#steps")).toBeHidden();
  await view.getByRole("button", { name: "Stop" }).click();
  const frame = page.locator('iframe[data-testid="tool-iframe"]');
  const bottom = await frame.evaluate(
    (el) => el.getBoundingClientRect().bottom + scrollY - innerHeight,
  );
  expect(bottom).toBeLessThanOrEqual(0);
});
