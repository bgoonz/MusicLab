import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { status, toolFrame } from "../../helpers";

// A press on Open opens the file chooser at once (lab.media.offer, Song Studio 2). Intercepting it keeps
// headless Chromium from cancelling it, which would close the player before the test sets its file.
test.beforeEach(({ page }) => {
  page.on("filechooser", () => {});
});

// Task 11 of docs/plans/template-reduction.md: Loop a Passage's My recording gives a dependable chord
// chart. The recordings are the chord test set (tests/fixtures/chords/, made with the app's own
// instruments), each with its chords written down.

const FIXTURES = new URL("../../../fixtures/chords/", import.meta.url);

function fixture(id: string) {
  const answer = JSON.parse(
    readFileSync(fileURLToPath(new URL(`${id}.json`, FIXTURES)), "utf8"),
  ) as {
    file: string;
    bars: number;
    bpm: number;
    chart: string;
    repeat: number;
  };
  const buffer = readFileSync(fileURLToPath(new URL(answer.file, FIXTURES)));
  return { answer, buffer };
}

async function openRecording(page: Page) {
  await page.goto("/templates/video-loop-practice/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  const mode = frame.locator('[data-switch="recording"]');
  await mode.press("Enter");
  await expect(mode).toHaveAttribute("aria-pressed", "true");
  return frame;
}

async function openFile(page: Page, id: string) {
  const { answer, buffer } = fixture(id);
  const frame = await openRecording(page);
  await expect(
    frame.getByRole("button", { name: "Record yourself" }),
  ).toBeVisible();
  await frame.getByRole("button", { name: "Open a recording" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles({
    name: answer.file,
    mimeType: "audio/mpeg",
    buffer,
  });
  const find = frame.getByRole("button", { name: "Find the chords" });
  await expect(find).toBeEnabled({ timeout: 20_000 });
  return { frame, answer, find };
}

test("a strummed recording gives a chart with the right bars, chords, key and tempo", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const { frame, answer, find } = await openFile(page, "01-strum-pop-c");
  await find.press("Enter");
  const bars = frame.locator("#bars > li");
  await expect(bars).toHaveCount(answer.bars, { timeout: 60_000 });
  const want = Array.from({ length: answer.repeat }, () =>
    answer.chart.split("|").map((bar) => bar.trim()),
  ).flat();
  const got = await bars.evaluateAll((items) =>
    items.map((li) => li.textContent!.trim().replace(/\s+/g, " ")),
  );
  const right = got.filter((text, i) => text === want[i]).length;
  expect(right / want.length).toBeGreaterThanOrEqual(0.8);
  await expect(frame.locator("#chart-head")).toContainText("C major");
  await expect(frame.locator("#chart-head")).toContainText(`${answer.bpm} BPM`);
  await expect(frame.locator("#chord-status")).toContainText("tap a bar");
  // Copy chart and the timeline that follows the music are there too.
  await expect(frame.getByRole("button", { name: "Copy chart" })).toBeVisible();
  await expect(frame.locator("#changes button").first()).toHaveText(/^C0:/);
});

test("a four-minute recording can be cancelled, then finishes", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const { frame, answer, find } = await openFile(page, "12-long-song");
  await find.press("Enter");
  const cancel = frame.getByRole("button", { name: "Cancel" });
  await expect(cancel).toBeVisible();
  await cancel.press("Enter");
  await expect(frame.locator("#chord-status")).toHaveText(
    "Stopped. Press Find the chords to start again.",
  );
  await expect(cancel).toBeHidden();
  await expect(frame.locator("#bars > li")).toHaveCount(0);

  await expect(find).toBeEnabled();
  await find.press("Enter");
  await expect(frame.locator("#bars > li")).toHaveCount(answer.bars, {
    timeout: 120_000,
  });
  await expect(frame.locator("#chart-head")).toContainText("C major");
  await expect(frame.locator("#chord-progress")).toBeHidden();
});
