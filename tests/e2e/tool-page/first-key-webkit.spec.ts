import { devices, expect, test } from "@playwright/test";
import { MUTE_SCRIPT } from "../../mute";
import { toolFrame } from "../helpers";

// The first key of a piano nobody loaded plays from its own sample, without waiting for the other files.
// instrument-sounds.spec.ts checks the same in Chromium; this is Safari's engine.
const { defaultBrowserType: _, ...iPhone } = devices["iPhone 15 Pro"];
test.use({ ...iPhone, browserName: "webkit", launchOptions: {} });

test("the first key plays the real piano from its own sample in WebKit", async ({
  page,
}) => {
  await page.addInitScript(MUTE_SCRIPT); // WebKit has no mute switch (tests/mute.ts).
  const asked: string[] = [];
  let letIn = () => {};
  const open = new Promise<void>((done) => (letIn = done));
  await page.route(/\/sounds\/.*piano.*\.mp3/, async (route) => {
    asked.push(route.request().url());
    if (asked.length > 1) await open;
    await route.continue().catch(() => {});
  });
  await page.goto("/templates/keyboard-shapes");
  const key = toolFrame(page).locator("lab-keyboard .lab-key").first();
  await expect(key).toBeVisible();
  const sandbox = page.frames().find((f) => f.url().includes("/run"))!;
  const loaded = () => sandbox.evaluate(`lab.sound.isLoaded("piano")`);
  expect(await loaded()).toBe(false);
  await key.click();
  await expect.poll(loaded).toBe(true);
  const before = asked.length;
  letIn();
  await expect.poll(() => asked.length).toBeGreaterThan(before);
});
