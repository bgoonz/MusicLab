import { devices, expect, test, type Page } from "@playwright/test";
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { isTemplateAvailable } from "../../templates/feature-flags";
import { runTool, toolFile } from "./helpers";

/**
 * Every tool fits one phone screen (Bryan, 8 December 2026: "This needs to be fixed for ALL tools").
 * iPhone Safari on a 390pt phone shows about 393×659 of page. Opening a tool's page lands on the tool,
 * and the whole tool is on that first screen: its frame ends above the bottom edge, and nothing scrolls
 * inside it. How to lay a tool out for this: templates/README.md (Conventions) and REFERENCE.md (Phones).
 */
const { defaultBrowserType: _, ...iPhone } = devices["iPhone 15 Pro"];
// The config's Chromium flags (fake microphone) mean nothing to WebKit.
test.use({ ...iPhone, browserName: "webkit", launchOptions: {} });

/**
 * Templates that don't fit yet, and by how many pixels they may run past the bottom today. Each number
 * only goes down; delete the line when the template fits. A template not listed here must fit.
 * The first three take a passage of music, whose picker sits above the tool; the rest arrived on
 * 8 December (musictheory.net gaps) and are being fitted.
 */
const STILL_TOO_TALL: Record<string, number> = {
  "tab-riff-trainer": 50,
  "rhythm-reading": 185,
  "wait-mode-play-along": 240,
  "roman-numeral-decoder": 55,
  "note-ear": 255,
  "keyboard-shapes": 325,
  "staff-writer": 340,
  "fretboard-shapes": 345,
  "key-signature-reader": 475,
  "scale-reader": 530,
  "staff-paper": 585,
  "chord-reader": 590,
  "interval-reader": 680,
  "tone-row-matrix": 830,
  "theory-calculator": 1195,
};

const templatesDir = fileURLToPath(new URL("../../templates/", import.meta.url));
const TEMPLATES = readdirSync(templatesDir)
  .filter((f) => f.endsWith(".html"))
  .map((f) => f.slice(0, -5))
  .filter((file) => isTemplateAvailable(file));

/** How far the tool's frame runs past the bottom of the first screen (≤ 0 fits), once its height settles. */
async function overflowBelow(page: Page) {
  const frame = page.locator('iframe[data-testid="tool-iframe"]');
  await expect(frame).toBeVisible({ timeout: 15_000 });
  let last = -1;
  await expect
    .poll(
      async () => {
        const box = await frame.boundingBox();
        const height = Math.round(box?.height ?? 0);
        const settled = height > 80 && height === last;
        last = height;
        return settled;
      },
      { intervals: [400], timeout: 15_000 },
    )
    .toBe(true);
  return page.evaluate(() => {
    const rect = document.querySelector('iframe[data-testid="tool-iframe"]')!.getBoundingClientRect();
    return Math.round(rect.bottom + scrollY - innerHeight);
  });
}

/** Nothing scrolls inside the tool: its page is no taller than its frame. */
async function innerScroll(page: Page) {
  const frame = page.frames().find((f) => f !== page.mainFrame() && f.url().includes("/run"));
  if (!frame) return 0;
  return frame.evaluate(() => document.documentElement.scrollHeight - innerHeight);
}

for (const id of TEMPLATES) {
  test(`${id} fits one phone screen`, async ({ page }) => {
    await page.goto(`/templates/${id}`);
    const below = await overflowBelow(page);
    expect(await innerScroll(page), "the tool scrolls inside its frame").toBeLessThanOrEqual(1);
    const allowed = STILL_TOO_TALL[id] ?? 0;
    expect(below, `${id} runs ${below}px past the first screen (allowed ${allowed})`).toBeLessThanOrEqual(allowed);
  });
}

test("a tool built from the SDK's parts fits one phone screen on its own page", async ({ page }) => {
  // An AI-built quiz laid out the way templates/README.md asks: scores beside Start, the neck, the
  // feedback line, twelve answers, and its settings under Advanced.
  const answers = ["m2", "M2", "m3", "M3", "P4", "TT", "P5", "m6", "M6", "m7", "M7", "P8"]
    .map((name) => `<button>${name}</button>`)
    .join("");
  await runTool(
    page,
    toolFile(
      "phone-fit-sample",
      `<style>.quiz { display: grid; gap: var(--lab-space-4); }</style><div class="quiz">` +
        `<div class="lab-row"><button class="lab-primary">Start</button><button>Play again</button>` +
        `<div class="lab-stats"><div><span class="lab-label">Score</span><strong>0/0</strong></div>` +
        `<div><span class="lab-label">Streak</span><strong>0</strong></div></div></div>` +
        `<lab-fretboard frets="5"></lab-fretboard>` +
        `<p class="lab-feedback">Press Start to mark two notes on the neck.</p>` +
        `<div class="lab-choices">${answers}</div>` +
        `<details class="lab-card" id="advanced"><summary>Advanced</summary><div class="lab-settings">` +
        `<label>Strings<select><option>All</option></select></label><label>Quiz on<select><option>All</option></select></label>` +
        `</div><label><input type="checkbox" /> Play automatically</label></details></div>`,
      { title: "Phone Fit Sample", description: "A quiz built from SDK parts." },
    ),
  );
  await page.goto("/t/phone-fit-sample");
  const below = await overflowBelow(page);
  expect(await innerScroll(page)).toBeLessThanOrEqual(1);
  expect(below, `the sample tool runs ${below}px past the first screen`).toBeLessThanOrEqual(0);
});
