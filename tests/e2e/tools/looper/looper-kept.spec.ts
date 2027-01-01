import { expect, test, type Page } from "@playwright/test";
import { runTool, toolFile, toolFrame } from "../../helpers";

// Bug hunt, round 13: a loop was gone without a word after leaving the page, a reload or Reset.

async function open(page: Page) {
  await page.setViewportSize({ width: 1280, height: 2000 });
  await page.goto("/templates/looper");
  const frame = toolFrame(page);
  await expect(frame.locator("#hint")).not.toBeEmpty({ timeout: 15_000 });
  return frame;
}

async function record(page: Page) {
  const frame = await open(page);
  // The page is still settling: a press can land where the choice was a moment ago.
  await expect(() =>
    frame
      .locator('input[name="length"][value="1"]')
      .check({ force: true, timeout: 1_000 }),
  ).toPass();
  await frame.locator("#bpm").fill("180");
  await frame.locator("#bpm").press("Tab");
  await frame.locator("#pedal").click();
  await expect(frame.locator("#status")).toHaveText("Stopped", {
    timeout: 15_000,
  });
  return frame;
}

const layers = (page: Page) => page.getByTestId("looper-panel");

test("the Looper's loop is there again after a reload, another page and Reset, until it is cleared", async ({
  page,
}) => {
  test.setTimeout(90_000);
  let frame = await record(page);
  await page.reload();
  await expect(frame.locator("#status")).toHaveText("Stopped", {
    timeout: 15_000,
  });
  await expect(layers(page)).toContainText("1 layer");

  // Left while it plays.
  await frame.locator("#play").click();
  await expect(frame.locator("#status")).toHaveText("Playing");
  await page.goto("/templates");
  frame = await open(page);
  await expect(frame.locator("#status")).toHaveText("Stopped");

  await page.getByTestId("tool-reset").click();
  await page.getByTestId("confirm-ok").click();
  await expect(frame.locator("#status")).toHaveText("Stopped", {
    timeout: 15_000,
  });
  await expect(layers(page)).toContainText("1 layer");

  await frame.locator("#clear").click();
  await expect(frame.locator("#status")).toHaveText("Ready to record");
  await page.reload();
  await expect(frame.locator("#hint")).not.toBeEmpty();
  await expect(frame.locator("#status")).toHaveText("Ready to record");
});

test("a loop in another tool, which isn't kept, is asked about before the page is left", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "own-looper",
      `<button id="record">Record</button>
  <script>
    document.getElementById("record").onclick = () => lab.looper.record({ bars: 1, bpm: 240, playAfter: false });
  </script>`,
      { permissions: ["record"] },
    ),
  );
  await toolFrame(page).getByRole("button", { name: "Record" }).click();
  await expect(layers(page)).toContainText("1 layer", { timeout: 10_000 });
  await page.locator('a[href="/"]').first().click();
  await expect(page.getByTestId("confirm-dialog")).toContainText(
    "Leave without saving?",
  );
});
