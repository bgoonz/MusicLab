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
  await expect(frame.locator("#feedback")).toHaveText(/^Yes: /);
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
  await expect(frame.locator("#feedback")).toHaveText(/^Yes: /);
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
  await expect(frame.locator("#feedback")).toHaveText(/^Yes: .+, \S+ \S+\.$/);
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
  await expect(frame.locator("#feedback")).toHaveText(/^Yes: /);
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
    await expect(frame.locator("#feedback")).toHaveText(/^Yes: /);
  }
  // Notes on the banjo, whose fifth string starts at the 5th fret.
  await frame.locator('[data-mode="notes"]').press("Enter");
  await frame
    .locator(`#roots [data-pc="${await sandbox.evaluate("current.rootPc")}"]`)
    .press("Enter");
  await expect(frame.locator("#feedback")).toHaveText(
    /^Yes: .+, string \d, (open|fret \d+)\.$/,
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
  await expect(frame.locator("#feedback")).toHaveText(/^Yes: /);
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

test("note ear trainer: a challenge keeps going when the instrument or range changes, and locks what its best is filed under (batch 9)", async ({
  page,
}) => {
  const { frame, sandbox } = await open(page, "note-ear", "Note Ear Trainer");
  await frame.locator("#challenge").press("Enter");
  await expect(frame.locator("#challenge")).toHaveText("Stop");
  const answer = async () =>
    frame
      .locator(`#choices [data-pc="${await sandbox.evaluate("current.pc")}"]`)
      .press("Enter");
  await answer();
  await expect
    .poll(() => sandbox.evaluate("challenge && challenge.score"))
    .toBe(1);
  await expect(frame.locator("#reference")).toBeDisabled();
  await expect(frame.locator('[data-answer="find"]')).toBeDisabled();
  const before = await sandbox.evaluate("current");
  await frame.locator("#instrument").selectOption({ index: 1 });
  await frame.locator("#advanced summary").press("Enter");
  await frame.locator("#range").selectOption("two");
  // Still the same challenge, with its score, and a question to answer.
  await expect(frame.locator("#challenge")).toHaveText("Stop");
  expect(await sandbox.evaluate("challenge.score")).toBe(1);
  expect(await sandbox.evaluate("current")).not.toBeNull();
  expect(await sandbox.evaluate("answered")).toBe(false);
  expect(before).not.toBeNull();
  await answer();
  await expect
    .poll(() => sandbox.evaluate("challenge && challenge.score"))
    .toBe(2);
  // Stopping unlocks them.
  await frame.locator("#challenge").press("Enter");
  await expect(frame.locator("#reference")).toBeEnabled();
  await expect(frame.locator('[data-answer="find"]')).toBeEnabled();
});

test("note ear trainer names the note heard, and finds it on the keyboard", async ({
  page,
}) => {
  const { frame, sandbox } = await open(page, "note-ear", "Note Ear Trainer");
  await frame.locator("#start").press("Enter");
  await frame
    .locator(`#choices [data-pc="${await sandbox.evaluate("current.pc")}"]`)
    .press("Enter");
  await expect(frame.locator("#feedback")).toHaveText(/^Yes: [A-G]/);
  // Find it, only the right octave counting: an octave off is wrong, and says so.
  await frame.locator('[data-answer="find"]').press("Enter");
  await frame.locator("#advanced summary").press("Enter");
  await frame.locator("#exact").press("Space");
  await expect(frame.locator("#exact")).toBeChecked();
  await frame.locator("#range").selectOption("two");
  await frame.locator("#start").press("Enter");
  const midi = (await sandbox.evaluate("current.midi")) as number;
  await sandbox.evaluate(
    `keys.dispatchEvent(new CustomEvent("note", { detail: { midi: ${midi + 12} } }))`,
  );
  await expect(frame.locator("#feedback")).toHaveText(
    /^Right note, wrong octave/,
  );
  await expect(frame.locator("#score")).toHaveText("1 / 2");
  await noErrors(page);
});
