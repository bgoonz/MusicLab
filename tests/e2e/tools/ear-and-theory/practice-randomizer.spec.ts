import { expect, test, type Page } from "@playwright/test";
import type {} from "../../../../packages/sdk/src/index"; // window.lab typing
import { status, toolFrame } from "../../helpers";

// Random Chord Progression and Rhythm (practice-randomizer.html). From the reading group's friction pass: it
// opens on one obvious action, with the rest under Advanced.

type Frame = ReturnType<typeof toolFrame>;

const sandboxFrame = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run"))!;

/** Open a template in the workshop, where the tests can reach the tool's own script. */
async function openTemplate(page: Page, file: string, title: string) {
  await page.goto(`/templates/${file}/edit`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(status(page)).toHaveText("running");
  return toolFrame(page);
}

/** Open the Advanced section (retrying, in case the tool was still starting when first clicked). */
async function openAdvanced(frame: Frame) {
  const details = frame.locator("#advanced");
  await expect(async () => {
    if ((await details.getAttribute("open")) === null)
      await details.locator("summary").click();
    await expect(details).toHaveAttribute("open", "", { timeout: 1_000 });
  }).toPass();
}

test("the chord randomizer opens on Play with four settings and the rest under Advanced, shows Lock on each chord, keeps a locked chord when rolling, and Play becomes Stop", async ({
  page,
}) => {
  const frame = await openTemplate(
    page,
    "practice-randomizer",
    "Random Chord Progression and Rhythm",
  );
  const sandbox = sandboxFrame(page);
  // The first screen (Play in view and one main button are checked by usability.spec.ts).
  await expect(frame.locator("#play")).toHaveText("Play");
  await expect(frame.locator("#status")).toHaveText(/^Roll \d+$/);
  for (const id of ["#key", "#mode", "#level", "#bpm"])
    await expect(frame.locator(id)).toBeVisible();
  await expect(frame.locator("#advanced")).not.toHaveAttribute("open", "");
  for (const id of ["#bars", "#subdivision", "#density", "#passage", "#mute"])
    await expect(frame.locator(id)).toBeHidden();
  // The Lock the instructions talk about is on every chord.
  await expect(frame.locator("#chords .lock")).toHaveText([
    "Lock",
    "Lock",
    "Lock",
    "Lock",
  ]);

  await expect(frame.locator("#chords button")).toHaveCount(4);
  const first = frame.locator("#chords button").first();
  await first.click();
  await expect(first).toHaveAttribute("aria-pressed", "true");
  await expect(first.locator(".lock")).toHaveText("Locked");
  const numeral = (await sandbox.evaluate(
    "current.progression.chords[0].numeral",
  )) as string;
  await frame.locator("#roll").click();
  // With a chord kept, no roll number alone gives this one.
  await expect(frame.locator("#status")).toHaveText("Your own mix");
  await expect(frame.locator("#passage")).toHaveValue("2");
  expect(await sandbox.evaluate("current.progression.chords[0].numeral")).toBe(
    numeral,
  );
  await expect(
    frame.locator("#chords button").first().locator(".lock"),
  ).toHaveText("Locked");
  // New chords and New rhythm sit by what they change.
  await frame.locator("#roll-rhythm").click();
  await expect(frame.locator("#passage")).toHaveValue("3");
  await frame.locator("#play").click();
  await expect(frame.locator("#play")).toHaveText("Stop");
  await frame.locator("#play").click();
  await expect(frame.locator("#play")).toHaveText("Play");
  // The rest of the settings are under Advanced, and still roll.
  await openAdvanced(frame);
  await frame.locator("#bars").selectOption("2");
  await expect(frame.locator("#chords button")).toHaveCount(2);
});
