import { expect, test, type Page } from "@playwright/test";
import { consolePanel, openCode, status, toolFrame } from "./helpers";

/** Opens a template in the workshop; returns its frame locator and the sandbox frame (for its globals). */
async function open(page: Page, id: string, title: string) {
  await page.goto(`/templates/${id}/edit`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(status(page)).toHaveText("running");
  const sandbox = page.frames().find((f) => f.url().includes("/run"))!;
  // Let the saved settings arrive (they may ask a fresh question) before reading the question asked.
  await page.waitForTimeout(800);
  return { frame: toolFrame(page), sandbox };
}

// Buttons are pressed with Enter: the frame grows to fit what appears, so a click can miss.
async function noErrors(page: Page) {
  await openCode(page);
  await expect(consolePanel(page).locator("li.error, li.warn")).toHaveCount(0);
}

test("keyboard shapes names a lit chord, and builds one on the keys", async ({ page }) => {
  const { frame, sandbox } = await open(page, "keyboard-shapes", "Keyboard Shapes");
  // Name it: the root, then the kind.
  const asked = (await sandbox.evaluate("({ root: current.rootPc, id: current.item.id })")) as { root: number; id: string };
  await frame.locator(`#roots [data-pc="${asked.root}"]`).press("Enter");
  await frame.locator(`#qualities [data-id="${asked.id}"]`).press("Enter");
  await expect(frame.locator("#feedback")).toHaveText(/^Yes: /);
  await expect(frame.locator("#score")).toHaveText("1 / 1");
  // Build it: press the chord's keys (root position), then Check.
  await frame.locator('[data-direction="build"]').press("Enter");
  const midis = (await sandbox.evaluate("current.item.semis.map((s) => current.midis[0] - current.item.semis[current.inversion] + s)")) as number[];
  for (const midi of midis) await frame.locator(`lab-keyboard .lab-key[data-midi="${midi}"]`).dispatchEvent("pointerdown");
  await frame.locator("#check").press("Enter");
  await expect(frame.locator("#feedback")).toHaveText(/^Yes: /);
  await expect(frame.locator("#score")).toHaveText("2 / 2");
  await noErrors(page);
});

test("keyboard shapes spells an interval from its lower note", async ({ page }) => {
  const { frame, sandbox } = await open(page, "keyboard-shapes", "Keyboard Shapes");
  await frame.locator('[data-mode="intervals"]').press("Enter");
  const id = (await sandbox.evaluate("current.item.id")) as string;
  await frame.locator(`#qualities [data-id="${id}"]`).press("Enter");
  await expect(frame.locator("#feedback")).toHaveText(/^Yes: .+, \S+ \S+\.$/);
  // A minor 6th up from E♭ is C♭ but up from D♯ is B: the spelling with fewer accidentals wins.
  expect(await sandbox.evaluate('spellRoot(3, ["1P", "6m"]).notes')).toEqual(["D#", "B"]);
  expect(await sandbox.evaluate('spellRoot(3, ["1P", "3M", "5P"]).notes')).toEqual(["Eb", "G", "Bb"]);
});

test("fretboard shapes names notes, intervals and chords on four instruments", async ({ page }) => {
  const { frame, sandbox } = await open(page, "fretboard-shapes", "Fretboard Shapes");
  // Intervals (the default): the two marked frets.
  await expect(frame.locator("lab-fretboard .lab-fret.active")).toHaveCount(2);
  await frame.locator(`#qualities [data-id="${await sandbox.evaluate("current.item.id")}"]`).press("Enter");
  await expect(frame.locator("#feedback")).toHaveText(/^Yes: /);
  // Chords on each instrument: the root, then the kind.
  await frame.locator('[data-mode="chords"]').press("Enter");
  for (const instrument of ["guitar", "bass", "ukulele", "banjo"]) {
    await frame.locator("#instrument").selectOption(instrument);
    const asked = (await sandbox.evaluate("({ root: current.rootPc, id: current.item.id, marks: current.marks.length })")) as { root: number; id: string; marks: number };
    expect(asked.marks).toBeGreaterThanOrEqual(3);
    await frame.locator(`#roots [data-pc="${asked.root}"]`).press("Enter");
    await frame.locator(`#qualities [data-id="${asked.id}"]`).press("Enter");
    await expect(frame.locator("#feedback")).toHaveText(/^Yes: /);
  }
  // Notes on the banjo, whose fifth string starts at the 5th fret.
  await frame.locator('[data-mode="notes"]').press("Enter");
  await frame.locator(`#roots [data-pc="${await sandbox.evaluate("current.rootPc")}"]`).press("Enter");
  await expect(frame.locator("#feedback")).toHaveText(/^Yes: .+, string \d, (open|fret \d+)\.$/);
  await expect(frame.locator("#score")).toHaveText("6 / 6");
  await noErrors(page);
});

test("note ear trainer names the note heard, and finds it on the keyboard", async ({ page }) => {
  const { frame, sandbox } = await open(page, "note-ear", "Note Ear Trainer");
  await frame.locator("#start").press("Enter");
  await frame.locator(`#choices [data-pc="${await sandbox.evaluate("current.pc")}"]`).press("Enter");
  await expect(frame.locator("#feedback")).toHaveText(/^Yes: [A-G]/);
  // Find it, only the right octave counting: an octave off is wrong, and says so.
  await frame.locator('[data-answer="find"]').press("Enter");
  await frame.locator("#advanced summary").press("Enter");
  await frame.locator("#exact").press("Space");
  await expect(frame.locator("#exact")).toBeChecked();
  await frame.locator("#range").selectOption("two");
  await frame.locator("#start").press("Enter");
  const midi = (await sandbox.evaluate("current.midi")) as number;
  await sandbox.evaluate(`keys.dispatchEvent(new CustomEvent("note", { detail: { midi: ${midi + 12} } }))`);
  await expect(frame.locator("#feedback")).toHaveText(/^Right note, wrong octave/);
  await expect(frame.locator("#score")).toHaveText("1 / 2");
  await noErrors(page);
});
