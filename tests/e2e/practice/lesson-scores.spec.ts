import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

// A lesson can hold MusicXML scores. The app keeps the file on the device and the sandbox's score
// page (OpenSheetMusicDisplay) draws it, away from the app's own origin.

const fixture = (name: string) =>
  fileURLToPath(
    new URL(`../../../apps/web/src/excerpts/fixtures/${name}`, import.meta.url),
  );

test("a lesson shows an attached MusicXML score, refuses other files, and removes it", async ({
  page,
}) => {
  await page.goto("/lessons/new");
  await page.getByTestId("lesson-title").fill("Piano lesson");
  await page
    .getByTestId("lesson-transcript")
    .fill("Minuet, first eight bars hands separately.");
  await page.getByTestId("lesson-save-raw").click();
  await expect(page.getByTestId("lesson-heading")).toHaveText("Piano lesson");

  // Not a score: a plain message, nothing saved.
  await page
    .getByTestId("score-file")
    .setInputFiles({
      name: "notes.xml",
      mimeType: "text/xml",
      buffer: Buffer.from("<html><body>not music</body></html>"),
    });
  await expect(
    page.getByTestId("lesson-scores").getByRole("alert"),
  ).toContainText("isn't a MusicXML score");

  // A compressed .mxl is unzipped and drawn on the sandbox site.
  await page.getByTestId("score-file").setInputFiles(fixture("melody.mxl"));
  const frame = page.getByTestId("score-frame");
  await expect(frame).toHaveAttribute("data-state", "shown", {
    timeout: 20_000,
  });
  expect(new URL((await frame.getAttribute("src"))!).origin).not.toBe(
    new URL(page.url()).origin,
  );
  const score = page.frameLocator('[data-testid="score-frame"]');
  await expect(score.locator("svg").first()).toBeVisible();
  expect(await score.locator("svg path").count()).toBeGreaterThan(20);
  await expect(score.locator("#zoom")).toHaveText("100%");
  await score.locator("#larger").click();
  await expect(score.locator("#zoom")).toHaveText("110%");

  // It plays: the cursor moves through the bars, and Stop ends it.
  await score.locator("#count").uncheck();
  await score.locator("#play").press("Enter");
  await expect(score.locator("body")).toHaveAttribute("data-playing", "true");
  await expect(score.locator("body")).toHaveAttribute("data-bar", /^[2-9]/, {
    timeout: 15_000,
  });
  await score.locator("#play").press("Enter");
  await expect(score.locator("body")).toHaveAttribute("data-playing", "false");

  // Still there after a reload (kept on this device), then removed.
  await page.reload();
  await expect(page.getByTestId("score-frame")).toHaveAttribute(
    "data-state",
    "shown",
    { timeout: 20_000 },
  );
  await page
    .getByTestId("lesson-scores")
    .getByRole("button", { name: /^Remove / })
    .click();
  await expect(page.getByTestId("score-frame")).toHaveCount(0);
  await expect(page.getByTestId("lesson-scores")).toContainText(
    "Scores stay on this device",
  );
});
