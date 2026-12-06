import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { status, toolFrame } from "./helpers";

// The Score Player template: <lab-sheet> opens the musician's MusicXML in the tool, draws it with
// OpenSheetMusicDisplay (loaded on demand from the sandbox), and plays it with a cursor.

const fixture = (name: string) => fileURLToPath(new URL(`../../apps/web/src/excerpts/fixtures/${name}`, import.meta.url));

test("the score player opens an .mxl, plays bars with a cursor, mutes parts, and keeps the score", async ({ page }) => {
  await page.goto("/templates/score-player/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  const sheet = frame.locator("lab-sheet");

  await frame.locator('lab-sheet input[type="file"]').setInputFiles(fixture("trio.musicxml"));
  await expect(sheet.locator("svg").first()).toBeVisible({ timeout: 20_000 });
  await expect(frame.locator("#note")).toContainText("3 parts");
  // Three parts: each has a box to mute it.
  await expect(sheet.locator('[aria-label="Parts that play"] input')).toHaveCount(3);

  await sheet.getByLabel("Last bar").fill("1");
  await sheet.getByLabel("Last bar").press("Enter");
  await sheet.getByRole("checkbox", { name: "Count-in" }).uncheck();
  await sheet.getByRole("checkbox", { name: "Loop" }).check();
  await sheet.getByRole("button", { name: "Play" }).press("Enter");
  await expect(sheet).toHaveAttribute("playing", "");
  await expect(sheet).toHaveAttribute("data-bar", "1");
  // The loop comes round.
  await expect(sheet.locator('[data-f="where"]')).toContainText("pass 2", { timeout: 15_000 });
  await sheet.getByRole("button", { name: "Stop" }).press("Enter");
  await expect(sheet).not.toHaveAttribute("playing", "");

  // Kept for next time.
  await page.reload();
  await expect(status(page)).toHaveText("running");
  await expect(toolFrame(page).locator("lab-sheet svg").first()).toBeVisible({ timeout: 20_000 });
  await expect(toolFrame(page).locator("#note")).toContainText("from last time");
});

/** A key on a MIDI keyboard, posted to the tool frame the way the app forwards it. */
async function key(page: import("@playwright/test").Page, midi: number) {
  await page.evaluate((midi) => {
    const tool = document.querySelector<HTMLIFrameElement>('iframe[data-testid="tool-iframe"]')!.contentWindow!;
    const at = performance.timeOrigin + performance.now();
    tool.postMessage({ type: "input", event: { kind: "midi", type: "note-on", midi, velocity: 0.8, channel: 1, input: "Test keyboard", at } }, "*");
    tool.postMessage({ type: "input", event: { kind: "midi", type: "note-off", midi, velocity: 0, channel: 1, input: "Test keyboard", at: at + 10 } }, "*");
  }, midi);
}

test("wait mode holds the cursor until each note is played on a MIDI keyboard", async ({ page }) => {
  // A browser with MIDI but no keyboard plugged in; the notes come from key() below.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "requestMIDIAccess", { value: async () => ({ inputs: new Map(), outputs: new Map(), onstatechange: null, addEventListener() {}, removeEventListener() {} }) });
  });
  await page.goto("/templates/score-player/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  const sheet = frame.locator("lab-sheet");
  await frame.locator('lab-sheet input[type="file"]').setInputFiles(fixture("melody.mxl"));
  await expect(sheet.locator("svg").first()).toBeVisible({ timeout: 20_000 });

  // Keys, not clicks: the tool frame resizes as the score draws.
  await sheet.getByRole("checkbox", { name: "Wait for me (MIDI)" }).press("Space");
  await expect(sheet.getByRole("checkbox", { name: "Wait for me (MIDI)" })).toBeChecked();
  await sheet.getByRole("button", { name: "Play" }).press("Enter");
  await expect(sheet).toHaveAttribute("waiting", "");
  const expected = () => sheet.evaluate((el) => (el as HTMLElement & { expected: number[] }).expected);
  const first = await expected();
  expect(first.length).toBeGreaterThan(0);

  // A wrong key doesn't move the cursor.
  await key(page, first[0]! + 1);
  await page.waitForTimeout(100);
  expect(await expected()).toEqual(first);

  // Every right note, to the end.
  for (let i = 0; i < 200; i++) {
    if (!(await sheet.getAttribute("waiting") === "")) break;
    const want = await expected();
    for (const midi of want) await key(page, midi);
    await expect.poll(async () => JSON.stringify(await expected()) !== JSON.stringify(want) || (await sheet.getAttribute("waiting")) === null).toBe(true);
  }
  await expect(sheet).not.toHaveAttribute("waiting", "");
  await expect(sheet).not.toHaveAttribute("playing", "");
});

test("on a phone the score fits the width, shows as pages, and goes full page with the app's Exit bar", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/templates/score-player/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  const sheet = frame.locator("lab-sheet");
  await frame.locator('lab-sheet input[type="file"]').setInputFiles(fixture("trio.musicxml"));
  await expect(sheet.locator("svg").first()).toBeVisible({ timeout: 20_000 });

  // Nothing wider than the screen, and the practice options folded so the score keeps the room.
  expect(await frame.locator("html").evaluate((html) => html.scrollWidth <= innerWidth)).toBe(true);
  await expect(sheet.locator(".lab-sheet-more")).not.toHaveAttribute("open", "");

  await sheet.getByRole("button", { name: "Pages" }).click();
  await expect(sheet).toHaveAttribute("layout", "pages");
  await expect(sheet.getByRole("button", { name: "Pages" })).toHaveAttribute("aria-pressed", "true");

  await sheet.getByRole("button", { name: "Full page" }).click();
  await expect(page.getByTestId("full-page-bar")).toBeVisible();
  await expect(sheet).toHaveAttribute("full-page", "");
  const box = await page.getByTestId("tool-frame").boundingBox();
  expect(box && Math.round(box.width)).toBe(390);
  expect(box && Math.round(box.y)).toBe(0);

  await page.getByTestId("full-page-exit").click();
  await expect(page.getByTestId("full-page-bar")).toHaveCount(0);
  await expect(sheet).not.toHaveAttribute("full-page", "");
});
