import { expect, test, type Page } from "@playwright/test";
import { status, toolFrame } from "../../helpers";

// Template quality (16 December 2026), Tuner and Drone: pass 3 T-1 (flats, real signs), T-5 (a hold
// survives one stray reading; a best is a held note) and the A4 presets.

test.use({ viewport: { width: 1280, height: 800 } });

const sandboxFrame = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run"))!;

async function openTuner(page: Page) {
  await page.goto("/templates/chromatic-tuner/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  const details = frame.locator("#advanced");
  await expect(async () => {
    if ((await details.getAttribute("open")) === null)
      await details.locator("summary").click();
    await expect(details).toHaveAttribute("open", "", { timeout: 1_000 });
  }).toPass();
  // lab.load() writes the saved Hold a note and A4 after the first paint. Checking either before
  // that lands lets the load undo the choice (the hold then never starts, or the preset is lost).
  await sandboxFrame(page).evaluate(() => window.lab.load());
  return frame;
}

/** A reading from the tuner element, as the microphone would give it. */
const reading = (page: Page, inTune: boolean) =>
  sandboxFrame(page).evaluate((ok) => {
    document.getElementById("tuner")!.dispatchEvent(
      new CustomEvent("pitch", {
        detail: { inTune: ok, cents: ok ? 0 : 30, written: 69 },
      }),
    );
  }, inTune);

test("the tuner names black keys the way musicians do, and Advanced can choose", async ({
  page,
}) => {
  const frame = await openTuner(page);
  await frame.locator("#hold").check();
  const target = frame.locator("#target");
  await expect(target.locator('option[value="A#3"]')).toHaveText("B♭3");
  await expect(target.locator('option[value="C#4"]')).toHaveText("C♯4");
  await frame.locator("#accidentals").selectOption("sharp");
  await expect(target.locator('option[value="A#3"]')).toHaveText("A♯3");
  await frame.locator("#accidentals").selectOption("flat");
  await expect(target.locator('option[value="C#4"]')).toHaveText("D♭4");
  await target.selectOption("A#3");
  await expect(frame.locator("#tuning")).toHaveText("Hold B♭3 in tune");
  await expect(frame.locator("#play")).toHaveText("Play B♭3");
  await expect(frame.locator("lab-tuner .lab-tuner-note strong")).toHaveText(
    "B♭3",
  );
});

test("an A4 preset sets the reference and shows as chosen", async ({
  page,
}) => {
  const frame = await openTuner(page);
  await frame.locator('[data-a4="442"]').click();
  await expect(frame.locator('[data-a4="442"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(frame.locator('[data-a4="440"]')).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await expect(frame.locator("lab-tuner")).toHaveAttribute("reference", "442");
});

test("one stray reading does not end a hold, and a blip is not a best", async ({
  page,
}) => {
  const frame = await openTuner(page);
  await frame.locator("#hold").check();
  // The hold is timed on the test's own clock: on a busy Mac two readings meant 200 ms apart can come 309 ms
  // apart, and the tuner forgives 300.
  const sandbox = sandboxFrame(page);
  await sandbox.evaluate(() => {
    const w = window as unknown as { testNow: number };
    w.testNow = performance.now();
    performance.now = () => w.testNow;
  });
  const pass = (ms: number) =>
    sandbox.evaluate((by) => {
      (window as unknown as { testNow: number }).testNow += by;
    }, ms);
  const held = frame.locator("#held");
  // A blip: in tune for a moment, then gone. No best.
  await reading(page, true);
  await pass(100);
  await reading(page, true);
  await expect(held).toHaveText("0.1 s");
  await pass(700);
  await expect(held).toHaveText("0.0 s");
  await expect(frame.locator("#best")).toHaveText("Best: –");
  // A held note with one bad frame in the middle: the hold goes on through it.
  for (let i = 0; i < 6; i++) {
    await reading(page, true);
    await pass(100);
  }
  await reading(page, false);
  await pass(100);
  for (let i = 0; i < 8; i++) {
    await reading(page, true);
    if (i < 7) await pass(100);
  }
  await expect(held).toHaveText("1.4 s");
  await pass(700);
  await expect(frame.locator("#best")).toHaveText("Best: 1.4 s");
});
