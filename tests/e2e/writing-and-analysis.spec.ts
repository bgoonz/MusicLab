import { expect, test, type Page } from "@playwright/test";
import { consolePanel, openCode, status, toolFrame } from "./helpers";

// Tall enough that every control is on screen: a click scrolled to the bottom of the page can land on
// the workshop's own bar instead of the tool.
test.use({ viewport: { width: 1280, height: 2400 } });

/** Opens a template and gives the tool frame and the sandbox frame (for its state). */
async function open(page: Page, id: string) {
  await page.goto(`/templates/${id}/edit`);
  await expect(status(page)).toHaveText("running");
  // The workshop can start the tool a second time just after it opens; let that settle first.
  await page.waitForTimeout(1_500);
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  const sandbox = (await (await page
    .locator('iframe[data-testid="tool-iframe"]')
    .elementHandle())!.contentFrame())!;
  return { frame, sandbox };
}

async function noConsoleErrors(page: Page) {
  await openCode(page);
  await expect(consolePanel(page).locator("li.error, li.warn")).toHaveCount(0);
}

test("staff writer: the interval spelled right is right; the same key spelled another way is not", async ({
  page,
}) => {
  const { frame, sandbox } = await open(page, "staff-writer");
  await expect.poll(() => sandbox.evaluate("Boolean(current)")).toBe(true);
  await frame.locator('#modes button[data-mode="interval"]').click();
  await expect.poll(() => sandbox.evaluate("current?.mode")).toBe("interval");
  await sandbox.evaluate("entry.value = current.answer.join(' ')");
  await frame.locator("#check").click();
  await expect(frame.locator("#feedback")).toHaveText(
    /^Right: .+ is an? .+\.$/,
  );
  await expect(frame.locator("#score")).toHaveText("1 / 1");
  await frame.locator("#next").click();
  // Respell the answer (D♯ for E♭): it sounds the same, so the feedback is about spelling.
  await sandbox.evaluate(
    "for (let i = 0; i < 50 && current.answer[1] === lab.theory.Note.enharmonic(current.answer[1]); i++) next()",
  );
  await sandbox.evaluate(
    "entry.value = current.given[0] + ' ' + lab.theory.Note.enharmonic(current.answer[1])",
  );
  await frame.locator("#check").click();
  await expect(frame.locator("#feedback")).toHaveText(
    /sounds the same, but it's spelled/,
  );
  await expect(frame.locator("#answer-card")).toBeVisible();
  await expect(frame.locator("#score")).toHaveText("1 / 2");
  await noConsoleErrors(page);
});

test("staff writer: the challenge length is locked during a challenge, so a best is filed under the length played (batch 9)", async ({
  page,
}) => {
  const { frame, sandbox } = await open(page, "staff-writer");
  await expect.poll(() => sandbox.evaluate("Boolean(current)")).toBe(true);
  await frame.locator("#challenge-button").click();
  await expect(frame.locator("#challenge-button")).toHaveText("Stop challenge");
  await expect(frame.locator("#challenge")).toBeDisabled();
  await expect(frame.locator('[data-mode="chord"]')).toBeDisabled();
  // A note beside the challenge length says why (step 3).
  await expect(frame.locator("#locked")).toHaveJSProperty("hidden", false);
  await frame.locator("#challenge-button").click();
  await expect(frame.locator("#challenge-button")).toHaveText("Challenge");
  await expect(frame.locator("#challenge")).toBeEnabled();
  await expect(frame.locator('[data-mode="chord"]')).toBeEnabled();
  await expect(frame.locator("#locked")).toHaveJSProperty("hidden", true);
});

test("theory calculator: typed notes are named as a chord and a Roman numeral in the key", async ({
  page,
}) => {
  const { frame } = await open(page, "theory-calculator");
  await expect(frame.locator("#headline")).toHaveText("C");
  await frame.locator("#typed").fill("F#3 A3 C4 D4");
  await expect(frame.locator("#headline")).toHaveText("D7/F♯");
  await expect(frame.locator("#facts")).toContainText("first inversion (6/5)");
  await expect(frame.locator("#facts")).toContainText("V65/V");
  await frame.locator("#key").selectOption("G");
  await expect(frame.locator("#facts")).toContainText("In G major");
  await expect(
    frame.locator("#facts dd").filter({ hasText: "V65" }).first(),
  ).not.toContainText("/V");
  // Spelled with F♯, A♭ C E♭ is an augmented sixth, not A♭7.
  await frame.locator("#key").selectOption("C minor");
  await frame.locator("#typed").fill("Ab3 C4 Eb4 F#4");
  await expect(frame.locator("#headline")).toHaveText("German augmented sixth");
  // Build: a scale is written out one note after another.
  await frame.locator('#builds button[data-build="scale"]').click();
  await expect(frame.locator("#headline")).toHaveText("C major");
  await expect(frame.locator("#typed")).toHaveValue(
    /^C\d D\d E\d F\d G\d A\d B\d C\d$/,
  );
  await noConsoleErrors(page);
});

test("roman numeral decoder: saved settings from version 2 still load; the chromatic level spells its chords", async ({
  page,
}) => {
  let { frame, sandbox } = await open(page, "roman-numeral-decoder");
  await expect.poll(() => sandbox.evaluate("Boolean(current)")).toBe(true);
  // Version 2 saved this shape, with no level.
  await sandbox.evaluate(
    "lab.save({ best: 7, direction: 'chord', keys: 'minor', sevenths: true, accidentalKeys: false })",
  );
  await page.waitForTimeout(1_000);
  ({ frame, sandbox } = await open(page, "roman-numeral-decoder"));
  await expect(frame.locator("#best")).toHaveText("7");
  await expect(frame.locator("#direction")).toHaveValue("chord");
  await expect(frame.locator("#keys")).toHaveValue("minor");
  await expect(frame.locator("#level")).toHaveValue("diatonic");
  await expect(frame.locator("#answers button")).toHaveCount(7);

  await frame.locator("#direction").selectOption("numeral");
  await frame.locator("#level").selectOption("chromatic");
  await expect.poll(() => sandbox.evaluate("current.level")).toBe("chromatic");
  const notes = (await sandbox.evaluate("current.notes")) as string;
  await frame.locator(`#answers button[data-value="${notes}"]`).click();
  await expect(frame.locator("#feedback")).toHaveText(/^✓ .+ is .+\.$/);
  await expect(frame.locator("#why")).not.toHaveText("");
  await expect(frame.locator("#staff")).toBeVisible();
  await noConsoleErrors(page);
});
