import { expect, test } from "@playwright/test";
import { toolFrame } from "./helpers";

test("a signed-out visitor can find the timing drill from the Library", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const drill = page.getByRole("link", {
    name: "Try a two-minute timing drill",
  });
  await expect(drill).toBeInViewport({ ratio: 1 });
  await drill.click();
  await expect(page).toHaveURL(/\/practice\/metronome-with-silent-bars$/);
  await expect(
    toolFrame(page).locator("lab-play-button button"),
  ).toBeInViewport({ ratio: 1 });
});
