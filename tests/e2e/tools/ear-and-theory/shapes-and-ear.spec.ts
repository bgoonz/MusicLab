import { expect, test, type Page } from "@playwright/test";
import { consolePanel, openCode, status, toolFrame } from "../../helpers";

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

test("keyboard shapes names a lit chord, and builds one on the keys", async ({
  page,
}) => {
  const { frame, sandbox } = await open(
    page,
    "keyboard-shapes",
    "Keyboard Shapes",
  );
  // Name it: the root, then the kind.
  const asked = (await sandbox.evaluate(
    "({ root: current.rootPc, id: current.item.id })",
  )) as { root: number; id: string };
  await frame.locator(`#roots [data-pc="${asked.root}"]`).press("Enter");
  await frame.locator(`#qualities [data-id="${asked.id}"]`).press("Enter");
  await expect(frame.locator("#feedback")).toHaveText(/^Correct: /);
  await expect(frame.locator("#score")).toHaveText("1 / 1");
  // Build it: press the chord's keys (root position), then Check.
  await frame.locator('[data-direction="build"]').press("Enter");
  const midis = (await sandbox.evaluate(
    "current.item.semis.map((s) => current.midis[0] - current.item.semis[current.inversion] + s)",
  )) as number[];
  for (const midi of midis)
    await frame
      .locator(`lab-keyboard .lab-key[data-midi="${midi}"]`)
      .dispatchEvent("pointerdown");
  await frame.locator("#check").press("Enter");
  await expect(frame.locator("#feedback")).toHaveText(/^Correct: /);
  await expect(frame.locator("#score")).toHaveText("2 / 2");
  await noErrors(page);
});

test("keyboard shapes spells an interval from its lower note", async ({
  page,
}) => {
  const { frame, sandbox } = await open(
    page,
    "keyboard-shapes",
    "Keyboard Shapes",
  );
  await frame.locator('[data-mode="intervals"]').press("Enter");
  const id = (await sandbox.evaluate("current.item.id")) as string;
  await frame.locator(`#qualities [data-id="${id}"]`).press("Enter");
  await expect(frame.locator("#feedback")).toHaveText(
    /^Correct: .+, \S+ \S+\.$/,
  );
  // A minor 6th up from E♭ is C♭ but up from D♯ is B: the spelling with fewer accidentals wins.
  expect(await sandbox.evaluate('spellRoot(3, ["1P", "6m"]).notes')).toEqual([
    "D#",
    "B",
  ]);
  expect(
    await sandbox.evaluate('spellRoot(3, ["1P", "3M", "5P"]).notes'),
  ).toEqual(["Eb", "G", "Bb"]);
});

test("fretboard shapes names notes, intervals and chords on four instruments", async ({
  page,
}) => {
  const { frame, sandbox } = await open(
    page,
    "fretboard-shapes",
    "Fretboard Shapes",
  );
  // Intervals (the default): the two marked frets.
  await expect(frame.locator("lab-fretboard .lab-fret.active")).toHaveCount(2);
  await frame
    .locator(
      `#qualities [data-id="${await sandbox.evaluate("current.item.id")}"]`,
    )
    .press("Enter");
  await expect(frame.locator("#feedback")).toHaveText(/^Correct: /);
  // Chords on each instrument: the root, then the kind.
  await frame.locator('[data-mode="chords"]').press("Enter");
  for (const instrument of ["guitar", "bass", "ukulele", "banjo"]) {
    await frame.locator("#instrument").selectOption(instrument);
    const asked = (await sandbox.evaluate(
      "({ root: current.rootPc, id: current.item.id, marks: current.marks.length })",
    )) as { root: number; id: string; marks: number };
    expect(asked.marks).toBeGreaterThanOrEqual(3);
    await frame.locator(`#roots [data-pc="${asked.root}"]`).press("Enter");
    await frame.locator(`#qualities [data-id="${asked.id}"]`).press("Enter");
    await expect(frame.locator("#feedback")).toHaveText(/^Correct: /);
  }
  // Notes on the banjo, whose fifth string starts at the 5th fret.
  await frame.locator('[data-mode="notes"]').press("Enter");
  await frame
    .locator(`#roots [data-pc="${await sandbox.evaluate("current.rootPc")}"]`)
    .press("Enter");
  await expect(frame.locator("#feedback")).toHaveText(
    /^Correct: .+, string \d, (open|fret \d+)\.$/,
  );
  await expect(frame.locator("#score")).toHaveText("6 / 6");
  await noErrors(page);
});

test("fretboard intervals go to two octaves, ask only the ticked ones, and ask a miss again", async ({
  page,
}) => {
  const { frame, sandbox } = await open(
    page,
    "fretboard-shapes",
    "Fretboard Shapes",
  );
  await frame.locator("#range").selectOption("two");
  // The ticks are in Settings (U3).
  await frame.locator("#advanced > summary").press("Enter");
  await expect(frame.locator("#pick-list input")).toHaveCount(24);
  // Thirds in two octaves, then untick down to a minor 10th, major 10th and perfect 11th.
  await frame.locator("#set").selectOption("small");
  await expect(frame.locator("#pick-list input:checked")).toHaveCount(8);
  for (const id of ["2m", "2M", "3m", "3M", "9m", "9M"])
    await frame.locator(`#pick-list input[data-id="${id}"]`).press("Space");
  await frame.locator('#pick-list input[data-id="11P"]').press("Space");
  await expect(frame.locator("#set")).toHaveValue("custom");
  await expect(frame.locator("#pick-list input:checked")).toHaveCount(3);
  const ids = ["10m", "10M", "11P"];
  const asked = () => sandbox.evaluate("current.item.id") as Promise<string>;
  const missed = await asked();
  expect(ids).toContain(missed);
  // Miss it, answer the next one right: the missed one is asked again straight after.
  await frame
    .locator(`#qualities [data-id="${ids.find((id) => id !== missed)}"]`)
    .press("Enter");
  await expect(frame.locator("#feedback")).toHaveText(/^It's /);
  await frame.locator("#next").press("Enter");
  const between = await asked();
  expect(between).not.toBe(missed);
  await frame.locator(`#qualities [data-id="${between}"]`).press("Enter");
  await expect(frame.locator("#feedback")).toHaveText(/^Correct: /);
  await frame.locator("#next").press("Enter");
  expect(await asked()).toBe(missed);
  await noErrors(page);
});

test("fretboard shapes: a challenge locks what its best is filed under and says why; other options keep it going (batch 9)", async ({
  page,
}) => {
  const { frame, sandbox } = await open(
    page,
    "fretboard-shapes",
    "Fretboard Shapes",
  );
  const note = frame.getByText("Stop to change these.");
  await expect(note).toBeHidden();
  await frame.locator("#challenge").press("Enter");
  await expect(frame.locator("#challenge")).toHaveText("Stop");
  await expect(note).toBeVisible();
  await expect(frame.locator('[data-mode="notes"]')).toBeDisabled();
  await expect(frame.locator("#instrument")).toBeDisabled();
  // A change to the labels used to end the challenge: now it asks on.
  await frame.locator("#labels").evaluate((box) => {
    (box as HTMLInputElement).checked = !(box as HTMLInputElement).checked;
    box.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await expect(frame.locator("#challenge")).toHaveText("Stop");
  expect(await sandbox.evaluate("challenge !== null")).toBe(true);
  await frame.locator("#challenge").press("Enter");
  await expect(frame.locator("#challenge")).toHaveText("60-second challenge");
  await expect(note).toBeHidden();
  await expect(frame.locator('[data-mode="notes"]')).toBeEnabled();
  await expect(frame.locator("#instrument")).toBeEnabled();
});

test("keyboard shapes: a challenge locks the mode and Name it / Build it, and says why (batch 9)", async ({
  page,
}) => {
  const { frame } = await open(page, "keyboard-shapes", "Keyboard Shapes");
  const note = frame.getByText("Stop to change these.");
  await frame.locator("#challenge").press("Enter");
  await expect(frame.locator("#challenge")).toHaveText("Stop");
  await expect(note).toBeVisible();
  await expect(frame.locator('[data-direction="build"]')).toBeDisabled();
  await expect(frame.locator('[data-mode="scales"]')).toBeDisabled();
  await frame.locator("#challenge").press("Enter");
  await expect(frame.locator("#challenge")).toHaveText("60-second challenge");
  await expect(note).toBeHidden();
  await expect(frame.locator('[data-direction="build"]')).toBeEnabled();
});

// Template reduction round 2 (docs/plans/template-reduction-2.md): Fretboard Finder became Fretboard Shapes'
// Find notes mode on 11 December 2026. Every mode is one press away, switching leaves no errors, the old tool's
// saved progress comes into its mode, and the old public address opens it.

/** Opens a template in the workshop and waits for it to run. */
async function openWorkshop(page: Page, file: string) {
  await page.goto(`/templates/${file}/edit`);
  await expect(status(page)).toHaveText("running", { timeout: 20_000 });
  return toolFrame(page);
}

/** Open a template in the workshop, where the tests can reach the tool's own script. */
async function openTemplate(page: Page, file: string, title: string) {
  await page.goto(`/templates/${file}/edit`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(status(page)).toHaveText("running");
  return toolFrame(page);
}

const sandboxFrame = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run"))!;

/** The mode switch's button for `mode`. */
const modeButton = (page: Page, mode: string) =>
  toolFrame(page).locator(`[data-switch="${mode}"]`);

async function choose(page: Page, mode: string) {
  await modeButton(page, mode).press("Enter");
  await expect(modeButton(page, mode)).toHaveAttribute("aria-pressed", "true");
}

/** Settings as a shared link carries them (tool/settings/settings-link.ts), the way the old addresses redirect. */
const settingsParam = (values: Record<string, unknown>) =>
  Buffer.from(JSON.stringify(values))
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

/** Open the Advanced section (retrying, in case the tool was still starting when first clicked). */
async function openAdvanced(frame: ReturnType<typeof toolFrame>) {
  const details = frame.locator("#advanced");
  await expect(async () => {
    if ((await details.getAttribute("open")) === null)
      await details.locator("summary").click();
    await expect(details).toHaveAttribute("open", "", { timeout: 1_000 });
  }).toPass();
}

test.describe("Fretboard Shapes with Find notes (Fretboard Finder until 11 December 2026)", () => {
  test("both modes are one press away, switching back and forth leaves no errors, and Fretboard Finder's saved progress comes into Find notes", async ({
    page,
  }) => {
    await page.goto("/");
    await page.evaluate(() =>
      localStorage.setItem(
        "practice-lab:progress:fretboard-finder",
        JSON.stringify({ best: 11 }),
      ),
    );
    const frame = await openWorkshop(page, "fretboard-shapes");
    await expect(modeButton(page, "shapes")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(frame.locator("lab-fretboard .lab-fret.active")).toHaveCount(
      2,
    );
    await choose(page, "finder");
    await expect(frame.locator("#best")).toHaveText("11");
    await expect(frame.locator("#feedback")).toHaveText("What note is this?");
    await expect(frame.locator("#names button")).toHaveCount(12);
    await expect(frame.locator("#mode-find")).toBeVisible();
    await choose(page, "shapes");
    await expect(frame.locator("#qualities")).toBeVisible();
    await expect(frame.locator("#mode-find")).toHaveCount(0);
    await choose(page, "finder");
    await expect(frame.locator("#names button")).toHaveCount(12);
    await openCode(page);
    await expect(consolePanel(page).locator("li.error")).toHaveCount(0);
  });

  // From the reading group's friction pass: the finder opens on the question, the neck and the answers, and
  // the whole neck fits a phone (the sweeps check its width in finder mode).
  test.describe(() => {
    test.use({ viewport: { width: 1280, height: 800 } });

    test("the old address opens Find notes on the question, the neck and the answers, and the whole neck fits a phone", async ({
      page,
    }) => {
      // The old addresses, guitar-fretboard-notes among them, redirect here (firebase.json).
      await page.goto(
        `/practice/guitar-fretboard-intervals-chords?settings=${settingsParam({ tool: "finder", finderFrets: 7 })}`,
      );
      const frame = toolFrame(page);
      await expect(modeButton(page, "finder")).toHaveAttribute(
        "aria-pressed",
        "true",
        { timeout: 20_000 },
      );
      await expect(frame.locator("#names button")).toHaveCount(12);
      await expect(frame.locator("#feedback")).toHaveText("What note is this?");
      await expect(frame.locator("#feedback")).toBeInViewport();
      await expect(frame.locator("#names button").first()).toBeInViewport({
        ratio: 1,
      });
      await expect(frame.locator("#advanced")).not.toHaveAttribute("open", "");
      await expect(frame.locator("#maxFret")).toBeHidden();
      // On a phone: the whole neck, with the twelfth fret on screen.
      await page.setViewportSize({ width: 390, height: 844 });
      const neck = frame.locator("#neck");
      await expect(neck.locator(".lab-fret")).toHaveCount(78);
      // The neck doesn't scroll inside itself (the page's own width is the phone sweep's).
      await expect
        .poll(() => neck.evaluate((el) => el.scrollWidth - el.clientWidth))
        .toBeLessThanOrEqual(1);
      await expect(
        neck.locator('.lab-fret[data-string="5"][data-fret="12"]'),
      ).toBeInViewport();
    });
  });

  test("the fretboard finder waits for Next after a wrong answer", async ({
    page,
  }) => {
    const frame = await openTemplate(
      page,
      "fretboard-shapes",
      "Fretboard Shapes",
    );
    await frame.locator('[data-switch="finder"]').press("Enter");
    const sandbox = sandboxFrame(page);
    await expect(frame.locator("#feedback")).toHaveText("What note is this?");
    const right = (await sandbox.evaluate(
      "NAMES[current.midi % 12]",
    )) as string;
    await frame
      .locator("#names button")
      .filter({ hasNotText: new RegExp(`^${right.replace("#", "\\#")}$`) })
      .first()
      .click();
    await expect(frame.locator("#feedback")).toHaveText(
      `Not quite. It's ${right}. Here is every ${right} on the neck.`,
    );
    await page.waitForTimeout(3_000);
    await expect(frame.locator("#feedback")).toContainText(
      `Not quite. It's ${right}`,
    );
    await frame.locator("#next").click();
    await expect(frame.locator("#feedback")).toHaveText("What note is this?");
    await expect(frame.locator("#next")).toBeHidden();
    // The fret range is under Advanced and still asks only within it.
    await openAdvanced(frame);
    await expect(frame.locator("#maxFret")).toBeVisible();
  });
});
