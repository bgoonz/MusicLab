import { expect, test } from "@playwright/test";
import { toolFrame } from "./helpers";

// A teacher sets up a built-in tool and sends a link; it opens with those settings, no account.

test("a drill shared from a practice page opens with its settings, and you can go back to your own", async ({ page }) => {
  await page.goto("/practice/chord-progression-play-along");
  await expect(toolFrame(page).locator("#progression")).toHaveValue("C G Am F");
  await page.getByTestId("share-drill").click();
  const panel = page.getByTestId("share-drill-panel");
  await panel.locator("#share-progression").fill("Dm7 G7 Cmaj7");
  await panel.locator("#share-bpm").fill("120");
  await panel.locator("#share-loop").check();
  const link = page.getByTestId("share-drill-link");
  await expect(link).toHaveValue(/\/practice\/chord-progression-play-along\?_preset&progression=Dm7\+G7\+Cmaj7&bpm=120&loop=1$/);

  // Open the link as the student would.
  await page.goto(await link.inputValue());
  await expect(page.getByTestId("shared-preset")).toContainText("Chord progression: Dm7 G7 Cmaj7 · Tempo: 120 BPM · Loop part of the progression: on");
  const frame = toolFrame(page);
  await expect(frame.locator("#progression")).toHaveValue("Dm7 G7 Cmaj7");
  await expect(frame.locator("lab-tempo strong")).toHaveText("120");
  await expect(frame.locator("#loop")).toBeChecked();

  await page.getByTestId("shared-preset-clear").click();
  await expect(page).toHaveURL(/\/practice\/chord-progression-play-along$/);
  await expect(page.getByTestId("shared-preset")).toHaveCount(0);
  await expect(toolFrame(page).locator("#progression")).toHaveValue("C G Am F");
});

test("a shared link's values are checked like any preset", async ({ page }) => {
  await page.goto("/templates/chord-play-along?_preset&bpm=999&drums=nope&progression=Am+F");
  await expect(page.getByTestId("shared-preset")).toHaveText(/Chord progression: Am F · Tempo: 200 BPM\./);
  await expect(toolFrame(page).locator("lab-tempo strong")).toHaveText("200");
  await expect(toolFrame(page).locator("#drums")).toHaveValue("pop");
  // The share button on a template links to its public page.
  await page.getByTestId("share-drill").click();
  await expect(page.getByTestId("share-drill-link")).toHaveValue(/\/practice\/chord-progression-play-along\?_preset&progression=Am\+F&bpm=200$/);
});
