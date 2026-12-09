import { expect, test } from "@playwright/test";
import { runTool, toolFile, toolFrame } from "./helpers";

// Third batch from the UX research of 7 December 2026 (ux-research/RANKED.md, sections B, C and E).

test("the listening sign shows how loud the microphone hears you", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "mic-level",
      `<button id="go">Listen</button><script>document.getElementById("go").onclick = () => lab.mic.start();</script>`,
      { permissions: ["microphone"] },
    ),
  );
  await toolFrame(page).locator("#go").click();
  const sign = page.getByTestId("listening");
  await expect(sign).toBeVisible();
  const meter = sign.getByTestId("mic-level");
  await expect(meter).toBeVisible();
  // The test microphone plays bursts of A4: the bar moves.
  await expect
    .poll(
      () =>
        meter
          .locator("span")
          .evaluate((bar) =>
            Number((bar as HTMLElement).style.getPropertyValue("--level") || 0),
          ),
      { timeout: 8000 },
    )
    .toBeGreaterThan(0.05);
});

test("on a phone the neck pans only when the next note would be out of view", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  // Reduced motion: the neck jumps instead of gliding, so positions can be read at once.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await runTool(
    page,
    toolFile(
      "neck-pan",
      `<lab-fretboard id="neck" frets="12"></lab-fretboard>`,
    ),
  );
  const neck = toolFrame(page).locator("#neck");
  await expect(neck.locator(".lab-fret").first()).toBeVisible();
  const at = (fret: number) =>
    neck.evaluate((el, f) => {
      (el as HTMLElement & { clear(): void; mark(p: object): void }).clear();
      (el as HTMLElement & { mark(p: object): void }).mark({
        string: 1,
        fret: f,
      });
    }, fret);
  const left = () => neck.evaluate((el) => el.scrollLeft);
  await at(3);
  await page.waitForTimeout(400);
  expect(await left()).toBe(0);
  await at(11);
  await expect.poll(left).toBeGreaterThan(100);
  await page.waitForTimeout(500);
  const settled = await left();
  // Frets near the last one are already in view: the neck stays where it is.
  await at(10);
  await page.waitForTimeout(400);
  await at(9);
  await page.waitForTimeout(400);
  expect(await left()).toBe(settled);
});
