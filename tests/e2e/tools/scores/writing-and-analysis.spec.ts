import { expect, test, type Page } from "@playwright/test";
import { consolePanel, openCode, status, toolFrame } from "../../helpers";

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

test("theory calculator: notes pressed or typed are named, with their job in the key", async ({
  page,
}) => {
  const { frame } = await open(page, "theory-calculator");
  const key = (midi: number) => frame.locator(`.lab-key[data-midi="${midi}"]`);
  await expect(frame.locator("#headline")).toHaveText("C major");
  // The first press takes the example's place; pressing a key again takes its note off.
  await key(64).click();
  await expect(frame.locator("#headline")).toHaveText("E");
  await key(67).click();
  await expect(frame.locator("#headline")).toHaveText("Minor 3rd");
  await key(72).click();
  await expect(frame.locator("#headline")).toHaveText("C major");
  await expect(frame.locator("#symbol")).toHaveText("C/E");
  await expect(frame.locator("#sub")).toHaveText(
    "E at the bottom: first inversion (6)",
  );
  await expect(frame.locator("#facts")).toContainText("Fm (V6");
  await key(67).click();
  await expect(frame.locator(".lab-key.active")).toHaveCount(2);
  // Typed, the spelling counts.
  await frame.locator("#typed").fill("F#3 A3 C4 D4");
  await expect(frame.locator("#symbol")).toHaveText("D7/F♯");
  await frame.locator("#key").selectOption("C");
  await expect(frame.locator("#facts")).toContainText("V65/V");
  await expect(frame.locator("#facts")).toContainText("it leads to G (V)");
  await expect(frame.locator("#facts")).toContainText("C Dm Em F G Am Bdim");
  await frame.locator("#key").selectOption("C minor");
  await frame.locator("#typed").fill("Ab3 C4 Eb4 F#4");
  await expect(frame.locator("#headline")).toHaveText("German augmented 6th");
  await frame.locator("#typed").fill("C E H");
  await expect(frame.locator("#legend")).toContainText("Not a note: H");
  await noConsoleErrors(page);
});

test("theory calculator: guitar, bass and staff take the same notes", async ({
  page,
}) => {
  const { frame } = await open(page, "theory-calculator");
  const fret = (string: number, at: number) =>
    frame.locator(`.lab-fret[data-string="${string}"][data-fret="${at}"]`);
  await frame.locator("#instruments").getByText("Guitar").click();
  await expect(frame.locator("#headline")).toHaveText("C major");
  await expect(frame.locator(".lab-fret.active")).toHaveCount(3);
  for (const [string, at] of [
    [1, 0],
    [2, 2],
    [3, 2],
    [4, 1],
  ])
    await fret(string!, at!).click();
  await expect(frame.locator("#headline")).toHaveText("A minor");
  // One note a string: another fret on it replaces the note, the same fret takes it off.
  await fret(4, 2).click();
  await expect(frame.locator("#headline")).toHaveText("A major");
  await expect(frame.locator(".lab-fret.active")).toHaveText([
    "C♯",
    "A",
    "E",
    "A",
  ]);
  await fret(4, 2).click();
  await expect(frame.locator("#headline")).toHaveText("A power chord");
  // A bass takes several notes on a string, since it plays them one at a time.
  await frame.locator("#instruments").getByText("Bass").click();
  await frame.locator("#clear").click();
  await expect(frame.locator("#headline")).toHaveText("Press some notes");
  for (const at of [3, 7]) await fret(1, at).click();
  await fret(2, 5).click();
  await expect(frame.locator("#headline")).toHaveText("C major");
  await expect(frame.locator("#play-other")).toHaveText("Together");
  // The staff shows them, and a note written there joins them.
  await frame.locator("#instruments").getByText("Staff").click();
  await expect(frame.locator("#headline")).toHaveText("C major");
  await expect(frame.locator("lab-staff-input svg").first()).toBeVisible();
  await frame.locator(".lab-staff-input-staff").focus();
  await page.keyboard.press("b");
  await expect(frame.locator("#headline")).toHaveText("C major 7th");
  await noConsoleErrors(page);
});

test("theory calculator: Find it shows a chord, a scale and an interval on the instrument", async ({
  page,
}) => {
  const { frame } = await open(page, "theory-calculator");
  await frame.locator("#modes").getByText("Find it").click();
  await frame.locator("#ch-root").selectOption("F#");
  await frame.locator("#ch-type").selectOption("m7");
  await expect(frame.locator("#headline")).toHaveText("F♯ A C♯ E");
  await expect(frame.locator("#symbol")).toHaveText("F♯m7");
  await expect(frame.locator(".lab-key.active")).toHaveCount(4);
  await frame.locator("#instruments").getByText("Guitar").click();
  await expect(frame.locator("#legend")).toContainText(
    /^Shape 1 of \d: [\dx ]+\./,
  );
  const first = await frame.locator("#legend").textContent();
  await frame.locator("#shape").click();
  await expect(frame.locator("#legend")).not.toHaveText(first!);
  await frame.locator("#kinds").getByText("Scale").click();
  await frame.locator("#sc-tonic").selectOption("Bb");
  await expect(frame.locator("#headline")).toHaveText("B♭ C D E♭ F G A");
  await expect(frame.locator("#chords button")).toHaveText([
    "B♭I",
    "Cmii",
    "Dmiii",
    "E♭IV",
    "FV",
    "Gmvi",
    "Adimvii°",
  ]);
  // A chord of the scale sounds and shows for a moment, then the scale is back.
  const scale = await frame.locator(".lab-fret.hint").count();
  await frame.locator("#chords button").nth(4).click();
  await expect(frame.locator("#legend")).toContainText("Shape 1");
  await expect(frame.locator(".lab-fret.hint")).toHaveCount(scale);
  await expect(frame.locator("#legend")).toContainText("Filled: B♭");
  await frame.locator("#kinds").getByText("Interval").click();
  await frame.locator("#iv-name").selectOption("6m");
  await expect(frame.locator("#headline")).toHaveText("A♭");
  await noConsoleErrors(page);
});

test("theory calculator: a phone shows ten white keys, so a chord and its inversions stay in view", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const { frame } = await open(page, "theory-calculator");
  await expect(frame.locator(".lab-keys-nav")).toContainText("C4–E5");
});

test("theory calculator: a link from the last version still opens on its notes", async ({
  page,
}) => {
  const settings = Buffer.from(
    JSON.stringify({
      key: "G",
      clef: "french-violin",
      notes: "F#3 A3 C4 D4",
      build: "numeral",
      layout: "line",
      keysig: true,
      names: "movable-do",
    }),
  ).toString("base64url");
  await page.goto(`/templates/theory-calculator?settings=${settings}`);
  const frame = page.frameLocator("iframe").first();
  await expect(frame.locator("#symbol")).toHaveText("D7/F♯", {
    timeout: 15_000,
  });
  await expect(frame.locator("#key")).toHaveValue("G");
  await expect(frame.locator("#clef")).toHaveValue("treble");
  await expect(frame.locator("#names")).toHaveValue("letter");
  await expect(frame.locator("#facts")).toContainText("V65");
});
