import { expect, test, type FrameLocator, type Page } from "@playwright/test";
import { status, toolFrame } from "../../helpers";

// Sing-Back Intervals and Melodies (sing-back.html). It now also holds Pitch Match's single-note matching ("One note"), for singers and players.

async function openSingBack(page: Page) {
  await page.goto("/templates/sing-back/edit");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Sing-Back Intervals and Melodies",
  );
  await expect(status(page)).toHaveText("running");
  return toolFrame(page);
}

/** By keyboard, like every button press here: the frame resizes as the tool redraws, which can move a
 *  mouse click off its target. */
async function openAdvanced(frame: FrameLocator) {
  await frame.locator("#advanced summary").press("Enter");
  await expect(frame.locator("#advanced")).toHaveAttribute("open", "");
}

/** The tool's own frame (where its scripts run), to read and call its globals. */
const sandboxFrame = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run"))!;

/** Post pitch readings to the tool frame, 40 a second; each note is followed by half a second of silence. */
async function sing(page: Page, notes: [number, number][]) {
  await page.evaluate(async (notes) => {
    const tool = document.querySelector<HTMLIFrameElement>(
      'iframe[data-testid="tool-iframe"]',
    )!.contentWindow!;
    const at = () => performance.timeOrigin + performance.now();
    for (const [hz, seconds] of notes) {
      const start = performance.now();
      while (performance.now() - start < seconds * 1000) {
        tool.postMessage(
          {
            type: "input",
            event: { kind: "pitch", hz, clarity: 0.95, at: at() },
          },
          "*",
        );
        await new Promise((resolve) => setTimeout(resolve, 25));
      }
      tool.postMessage(
        { type: "input", event: { kind: "silence", at: at() } },
        "*",
      );
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }, notes);
}

const hz = (midi: number, cents = 0) =>
  440 * 2 ** ((midi - 69 + cents / 100) / 12);

test("sing-back opens on one simple screen (Start, what to sing, Advanced closed); one note is sung in any octave, judged in cents, the result right under the note card, and Skip moves on", async ({
  page,
}) => {
  const frame = await openSingBack(page);
  await expect(frame.getByRole("button", { name: "Start" })).toBeVisible();
  await expect(frame.locator("#mode")).toHaveValue("note");
  await expect(frame.locator("#prompt")).toHaveText(
    "Press Start to hear the first one.",
  );
  await expect(frame.locator("#advanced")).not.toHaveAttribute("open");
  for (const id of ["#range", "#tolerance", "#record", "#instrument"])
    await expect(frame.locator(id)).toBeHidden();
  for (const id of ["#done", "#trace", "#stats", "#level-line"])
    await expect(frame.locator(id)).toBeHidden();
  // Hear it again and Skip hold their places (disabled), so the row doesn't jump on a phone after Start.
  for (const id of ["#skip", "#replay"])
    await expect(frame.locator(id)).toBeDisabled();

  // One note.
  const sandbox = sandboxFrame(page);
  await sandbox.evaluate("lab.mic.start = async () => {}");
  await frame.getByRole("button", { name: "Start" }).press("Enter");
  await expect(frame.locator("#prompt")).toHaveText("Now sing it: 1 note", {
    timeout: 6_000,
  });
  await expect(frame.getByRole("button", { name: "Done" })).toBeVisible();
  await expect(frame.locator("#next")).toBeHidden();
  let [target] = (await sandbox.evaluate("current.notes")) as [number];
  // An octave up and 30 cents flat: the right note, out of tune.
  await sing(page, [[hz(target + 12, -30), 0.8]]);
  await expect(frame.locator("#verdict")).toHaveText(
    /^Not quite: [A-G]♯?\d was 30 cents flat\.$/,
    { timeout: 6_000 },
  );
  await expect(frame.locator("#notes li.bad small")).toHaveText("−30¢");
  // The sentence sits directly under the note cards.
  expect(
    await sandbox.evaluate(
      "document.getElementById('notes').nextElementSibling.id",
    ),
  ).toBe("verdict");
  await expect(frame.getByRole("button", { name: "Next" })).toBeEnabled();

  await frame.getByRole("button", { name: "Next" }).press("Enter");
  await expect(frame.locator("#prompt")).toHaveText("Now sing it: 1 note", {
    timeout: 6_000,
  });
  [target] = (await sandbox.evaluate("current.notes")) as [number];
  await sing(page, [[hz(target, 8), 0.8]]);
  await expect(frame.locator("#verdict")).toHaveText(
    /^In tune: [A-G]♯?\d, within 25 cents\.$/,
    { timeout: 6_000 },
  );
  await expect(frame.locator("#score")).toHaveText("1 / 2");
  await expect(frame.locator("#best-label")).toHaveText("Best streak");

  // Can't sing it: Skip asks the next one without counting it.
  await frame.getByRole("button", { name: "Next" }).press("Enter");
  await expect(frame.getByRole("button", { name: "Skip" })).toBeVisible();
  await frame.getByRole("button", { name: "Skip" }).press("Enter");
  await expect(frame.locator("#verdict")).toHaveText(
    /^Skipped: it was [A-G]♯?\d\.$/,
  );
  await expect(frame.locator("#prompt")).toHaveText("Now sing it: 1 note", {
    timeout: 6_000,
  });
  await expect(frame.locator("#score")).toHaveText("1 / 2");

  // What Advanced holds.
  await openAdvanced(frame);
  await expect(frame.locator("#range")).toBeVisible();
  await expect(frame.getByLabel("I'm playing an instrument")).toBeVisible();
  await expect(frame.getByLabel("Record my singing")).toBeVisible();
  // Levels belong to intervals and melodies.
  await expect(frame.locator("#level")).toBeHidden();

  // Playing an instrument: the words follow, and Done ends the answer.
  await frame.getByLabel("I'm playing an instrument").press("Space");
  await expect(frame.locator("#mode-label")).toHaveText("Play back");
  await frame.getByRole("button", { name: "Done" }).press("Enter");
  await expect(frame.locator("#verdict")).toHaveText(
    /^Not quite: [A-G]♯?\d wasn't heard\. (Heard only short sounds: hold each note about half a second|Nothing was heard: check the microphone \(its level shows in the Listening sign\), or sing or play louder)\.$/,
  );
  await expect(frame.locator("#score")).toHaveText("1 / 3");
  await frame.getByRole("button", { name: "Next" }).press("Enter");
  await expect(frame.locator("#prompt")).toHaveText("Now play it: 1 note", {
    timeout: 6_000,
  });

  // Levels show for intervals.
  await frame.locator("#mode").selectOption("interval");
  await expect(frame.locator("#level")).toBeVisible();
  await expect(frame.locator("#level-name")).toHaveText("Level 1 of 5");
});

test("one note still plays the reference without a microphone and shows the note", async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (navigator.mediaDevices)
      navigator.mediaDevices.getUserMedia = () =>
        Promise.reject(
          new DOMException("Permission denied", "NotAllowedError"),
        );
  });
  const frame = await openSingBack(page);
  await frame.locator("#start button").press("Enter");
  await expect(frame.locator("#prompt")).toHaveText(/Microphone off/);
  await expect(frame.locator("#verdict")).toContainText(
    "Checking needs the microphone",
  );
  await expect(frame.locator("#notes li strong")).toHaveText(/^[A-G]/);
  await expect(frame.locator("#next")).toBeEnabled();
});

test("the sing-back check judges each sung note in cents and moves the level", async ({
  page,
}) => {
  const frame = await openSingBack(page);
  const sandbox = sandboxFrame(page);
  await sandbox.evaluate("lab.mic.start = async () => {}");
  await frame.locator("#mode").selectOption("interval");
  await openAdvanced(frame);
  // By keyboard: the frame resizes as Advanced opens, which can move a mouse click off the box.
  await frame.locator("#adapt").press("Space");
  await expect(frame.locator("#adapt")).not.toBeChecked();
  await expect(frame.locator("#level-name")).toHaveText("Level 1 of 5");

  // An interval sung an octave down, the second note 40 cents sharp.
  await frame.locator("#start button").press("Enter");
  await expect(frame.locator("#prompt")).toHaveText("Now sing it: 2 notes", {
    timeout: 6_000,
  });
  let [first, second] = (await sandbox.evaluate("current.notes")) as [
    number,
    number,
  ];
  await sing(page, [
    [hz(first - 12), 0.6],
    [hz(second - 12, 40), 0.6],
  ]);
  await expect(frame.locator("#verdict")).toHaveText(
    /^1 of 2 in tune \(a .+ up\): [A-G][♯♭]?\d was 40 cents sharp\.$/,
    { timeout: 6_000 },
  );
  await expect(frame.locator("#notes li.good")).toHaveCount(1);
  await expect(frame.locator("#notes li.bad small")).toHaveText("+40¢");
  await expect(frame.locator("#staff svg")).toBeVisible();

  // The same, in tune.
  await frame.locator("#next").press("Enter");
  await expect(frame.locator("#prompt")).toHaveText("Now sing it: 2 notes", {
    timeout: 6_000,
  });
  [first, second] = (await sandbox.evaluate("current.notes")) as [
    number,
    number,
  ];
  await sing(page, [
    [hz(first, -10), 0.6],
    [hz(second, 8), 0.6],
  ]);
  await expect(frame.locator("#verdict")).toHaveText(
    /^In tune: a .+ up, every note within 25 cents\.$/,
    { timeout: 6_000 },
  );
  await expect(frame.locator("#score")).toHaveText("1 / 2");

  // Three right in a row moves up a level; two misses move back down.
  await frame.locator("#adapt").press("Space");
  await expect(frame.locator("#adapt")).toBeChecked();
  await sandbox.evaluate(
    "streak = 2; current = { mode: 'interval', notes: [60, 64], label: 'major 3rd up' }; sung = [60, 64]; listening = true; finish()",
  );
  await expect(frame.locator("#verdict")).toHaveText(
    "In tune: a major 3rd up, every note within 25 cents. Up to level 2.",
  );
  await expect(frame.locator("#level-name")).toHaveText("Level 2 of 5");
  await expect(frame.locator("#best")).toHaveText("1");
  await sandbox.evaluate(
    "for (let i = 0; i < 2; i++) { current = { mode: 'interval', notes: [60, 65], label: 'perfect 4th up' }; sung = [60]; listening = true; finish(); }",
  );
  await expect(frame.locator("#verdict")).toHaveText(
    "1 of 2 in tune (a perfect 4th up): F4 wasn't heard. Hold each note about half a second. Back to level 1 for a while.",
  );
  expect(await sandbox.evaluate("[...missed.keys()]")).toContain(
    "perfect 4th up",
  );
  // Why a note wasn't heard: only short sounds, or nothing at all.
  await sandbox.evaluate(
    "current = { mode: 'note', notes: [60], label: 'C4' }; sung = []; brief = 2; listening = true; finish()",
  );
  await expect(frame.locator("#verdict")).toHaveText(
    "Not quite: C4 wasn't heard. Heard only short sounds: hold each note about half a second.",
  );
  await sandbox.evaluate(
    "current = { mode: 'note', notes: [60], label: 'C4' }; sung = []; brief = 0; listening = true; finish()",
  );
  await expect(frame.locator("#verdict")).toHaveText(
    /^Not quite: C4 wasn't heard\. Nothing was heard: check the microphone/,
  );

  // A melody, every note in tune.
  await frame.locator("#mode").selectOption("melody");
  await frame.locator("#next").press("Enter");
  await expect(frame.locator("#prompt")).toHaveText(/^Now sing it: \d notes$/, {
    timeout: 8_000,
  });
  const notes = (await sandbox.evaluate("current.notes")) as number[];
  await sing(
    page,
    notes.map((n) => [hz(n), 0.5] as [number, number]),
  );
  await expect(frame.locator("#verdict")).toHaveText(
    "In tune: that melody, every note within 25 cents.",
    { timeout: 6_000 },
  );
  await expect(frame.locator("#notes li.good")).toHaveCount(notes.length);
});

// On a phone, the buttons under the thumb stay put when a session starts (from ux-batch-2.spec.ts, the UX
// research of 7 December 2026). music-theory-flashcards left the Library on 12 December 2026 (template
// reduction round 3): the same check runs on its kept copy, in WebKit for every deck, in flashcards-webkit.spec.ts.
test("at phone width, sing-back keeps its buttons in place after Start", async ({
  page,
}) => {
  const start = "#start button";
  const keep = ["#replay", "#skip", "#prompt"];
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/practice/sing-back-intervals-melodies");
  const frame = toolFrame(page);
  await expect(frame.locator(start)).toBeEnabled();
  // Inside the tool (the app's own bar may add a line for the listening sign, above the tool), within 3 px.
  const iframe = page.locator('iframe[data-testid="tool-iframe"]');
  const ys = async () => {
    const top = (await iframe.boundingBox())!.y;
    return Promise.all(
      keep.map(async (s) => (await frame.locator(s).boundingBox())!.y - top),
    );
  };
  const before = await ys();
  await frame.locator(start).press("Enter");
  await expect(
    frame.locator("#replay, #choices button:not(.placeholder)").first(),
  ).toBeVisible();
  await page.waitForTimeout(1500);
  (await ys()).forEach((y, i) =>
    expect(Math.abs(y - before[i]!), `${keep[i]} moved`).toBeLessThanOrEqual(3),
  );
});
