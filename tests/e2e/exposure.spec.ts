import { expect, test } from "@playwright/test";
import { toolFrame } from "./helpers";

// U4 put the daily five first; the timing drill is one press from home in "What is Practice Lab Music?".
test("a signed-out visitor can find the timing drill from the Library", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByTestId("home-intro").locator("summary").click();
  const drill = page
    .getByTestId("home-popular")
    .getByRole("link", { name: /^Metronome with Silent Bars/ });
  await drill.scrollIntoViewIfNeeded();
  await drill.click();
  await expect(page).toHaveURL(/\/practice\/metronome-with-silent-bars$/);
  await expect(
    toolFrame(page).locator("lab-play-button button"),
  ).toBeInViewport({ ratio: 1 });
});
