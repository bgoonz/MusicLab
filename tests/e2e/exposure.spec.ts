import { expect, test } from "@playwright/test";
import { toolFrame } from "./helpers";

test("the public gap click reports practice only after playback and a complete silent-bar cycle", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    window.addEventListener("message", ({ source, data }) => {
      const frame = document.querySelector<HTMLIFrameElement>('iframe[data-testid="tool-iframe"]');
      if (source !== frame?.contentWindow || data?.type !== "result") return;
      const mark = data.result.measurements?.["silent-bar cycle"];
      if (mark === 0 || mark === 1) document.documentElement.setAttribute(`data-gap-milestone-${mark}`, "seen");
    });
  });
  await page.goto("/practice/metronome-with-silent-bars?utm_source=qa&utm_medium=owned&utm_campaign=exposure_preflight");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/practice\/metronome-with-silent-bars$/);
  const root = page.locator("html");
  const frame = toolFrame(page);
  const state = frame.locator("#state");
  const play = frame.locator("lab-play-button button");
  await expect(play).toBeInViewport({ ratio: 1 });
  await expect(frame.locator("#on input")).toHaveValue("2");
  await expect(frame.locator("#off input")).toHaveValue("2");
  await expect(frame.locator("#step input")).toHaveValue("0");
  await expect(root).not.toHaveAttribute("data-gap-milestone-0", "seen");

  await frame.locator("lab-tempo input[type=range]").fill("210");
  await frame.locator("#on input[type=range]").fill("1");
  await frame.locator("#off input[type=range]").fill("3");
  await play.click();
  await expect(root).toHaveAttribute("data-gap-milestone-0", "seen");
  await expect(state).toHaveText("Silent: keep the pulse going");
  await play.click();
  await expect(state).toHaveText(/Press play/);
  await expect(root).not.toHaveAttribute("data-gap-milestone-1", "seen");

  await play.click();
  await expect(state).toHaveText("Silent: keep the pulse going");
  await frame.locator("#off input[type=range]").fill("0");
  await expect(state).toHaveText("Bar 1 of 1");
  await play.click();
  await expect(root).not.toHaveAttribute("data-gap-milestone-1", "seen");

  await frame.locator("#step input[type=range]").fill("2");
  await play.click();
  // With no silent bars the ramp can advance a cycle, but that is not an activation.
  await expect(frame.locator("lab-tempo strong")).toHaveText("212");
  await play.click();
  await expect(root).not.toHaveAttribute("data-gap-milestone-1", "seen");

  await frame.locator("#off input[type=range]").fill("1");
  await frame.locator("#step input[type=range]").fill("0");
  await play.click();
  await expect(state).toHaveText("Silent: keep the pulse going");
  await expect(root).not.toHaveAttribute("data-gap-milestone-1", "seen");
  await expect(root).toHaveAttribute("data-gap-milestone-1", "seen");
  await expect(state).toHaveText("Bar 1 of 1");
  await play.click();
  await expect(frame.locator("#summary")).toContainText("Try again with a short phrase");
});

test("a signed-out visitor can find the timing drill from the Library", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const drill = page.getByRole("link", { name: "Try a two-minute timing drill" });
  await expect(drill).toBeInViewport({ ratio: 1 });
  await drill.click();
  await expect(page).toHaveURL(/\/practice\/metronome-with-silent-bars$/);
  await expect(toolFrame(page).locator("lab-play-button button")).toBeInViewport({ ratio: 1 });
});
