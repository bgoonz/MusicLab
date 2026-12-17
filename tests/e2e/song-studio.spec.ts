import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { status, toolFrame } from "./helpers";

// Song Studio (docs/plans/song-studio.md): open a song, get its key, tempo, sections and chords,
// then a written score. The recording is the chord test set's 30-second strummed song.

const FIXTURES = new URL("../fixtures/chords/", import.meta.url);

test("a song gives its key, tempo, sections and chords, then a score to save", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/templates/song-studio/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Open a song" }).press("Enter");
  await page.getByTestId("media-panel-file").setInputFiles({
    name: "01-strum-pop-c.mp3",
    mimeType: "audio/mpeg",
    buffer: readFileSync(fileURLToPath(new URL("01-strum-pop-c.mp3", FIXTURES))),
  });
  // It listens by itself once the song is open.
  await expect(frame.locator("#key")).toHaveText("C major", { timeout: 60_000 });
  const answer = JSON.parse(
    readFileSync(fileURLToPath(new URL("01-strum-pop-c.json", FIXTURES)), "utf8"),
  ) as { bpm: number; bars: number };
  await expect(frame.locator("#tempo")).toHaveText(`${answer.bpm} BPM`);
  await expect(frame.locator("#bars")).toHaveText(String(answer.bars));
  await expect(frame.locator("#progression")).toContainText("Main progression: C");
  const sections = frame.locator("#sections button");
  expect(await sections.count()).toBeGreaterThan(0);
  await expect(frame.locator("#lanes")).toContainText("C");

  // A section loops when pressed.
  await sections.first().press("Enter");
  await expect(sections.first()).toHaveAttribute("aria-pressed", "true");

  // The score: notes heard, written on the bars, drawn, and offered as files.
  await frame.getByRole("button", { name: "Write the score" }).press("Enter");
  await expect(frame.locator("#score-status")).toContainText("bars,", { timeout: 120_000 });
  await expect(frame.locator("#sheet svg").first()).toBeVisible({ timeout: 30_000 });
  await expect(frame.getByRole("button", { name: "Save as MusicXML" })).toBeVisible();
  await expect(frame.getByRole("button", { name: "Save as MIDI" })).toBeVisible();
});
