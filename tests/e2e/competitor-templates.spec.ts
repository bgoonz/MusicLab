import { expect, test, type Page } from "@playwright/test";
import type {} from "../../packages/sdk/src/index"; // window.lab typing
import { status, toolFrame } from "./helpers";

// Competitor research pass (docs/plans/template-competitor-research.md): per-item accuracy with
// lab.tally and <lab-accuracy> in the ear trainers, chord inversions, melodic functional questions,
// Fretboard Finder's Find it mode, pure-tuned drones, metronome accents and the groove library.

// Several reloads and microphone runs per test: allow for a slow machine running the suite in parallel.
test.describe.configure({ timeout: 60_000 });

/** Opens a template in the workshop; "file:mode" then presses that mode of a merged tool. */
async function openTemplate(page: Page, entry: string) {
  const [file, mode] = entry.split(":");
  await page.goto(`/templates/${file}/edit`);
  await expect(status(page)).toHaveText("running", { timeout: 20_000 });
  const frame = toolFrame(page);
  if (mode) {
    const button = frame.locator(`[data-switch="${mode}"]`);
    await button.press("Enter");
    await expect(button).toHaveAttribute("aria-pressed", "true");
  }
  return frame;
}

const sandboxFrame = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run"))!;

test("interval ear: accuracy per interval fills in, survives a reload, and compound intervals are offered", async ({
  page,
}) => {
  const frame = await openTemplate(page, "interval-ear");
  const sandbox = sandboxFrame(page);
  await expect(frame.locator("details#progress")).not.toHaveAttribute("open");
  await frame.locator("details#progress > summary").press("Enter");
  // Before any answer, every interval in the set shows "–".
  await expect(frame.locator("#accuracy [role=listitem]")).toHaveCount(3);
  await expect(
    frame.locator("#accuracy .lab-accuracy-figure").first(),
  ).toHaveText("–");
  await frame.locator("#start").click();
  const name = (await sandbox.evaluate("current.interval.name")) as string;
  await frame
    .locator(`#choices button:not([hidden])`, {
      hasText: new RegExp(`^${name}$`),
    })
    .click();
  await expect(frame.locator("#feedback")).toHaveText("Correct");
  await expect(
    frame.locator(`#accuracy [aria-label="${name}: 1 of 1 right"]`),
  ).toBeVisible();
  await expect
    .poll(() => sandbox.evaluate("tally.toJSON()"))
    .toEqual({ [name]: "1" });

  // Saved with the tool's data: back after a reload.
  await page.waitForTimeout(600);
  await page.reload();
  await expect(status(page)).toHaveText("running", { timeout: 20_000 });
  await toolFrame(page).locator("details#progress > summary").press("Enter");
  await expect(
    toolFrame(page).locator(`#accuracy [aria-label="${name}: 1 of 1 right"]`),
  ).toBeVisible();

  // Past the octave, with the names musicians use.
  const again = toolFrame(page);
  await again.locator("#focus").selectOption("compound");
  await expect(again.locator("#choices button:not([hidden])")).toHaveCount(9);
  await expect(
    again.locator("#choices button:not([hidden])").first(),
  ).toHaveText("minor 9th");
  await again.locator("#direction").selectOption("mixed");
  await again.locator("#start").click();
  await expect(again.locator("#feedback")).toHaveText(
    /^Which interval was that \((ascending|descending)\)\?$/,
  );
});

test("chord quality ear: inversions, the extra chord colours and accuracy per chord", async ({
  page,
}) => {
  // The Ear Trainer's Chords (Chord Quality Ear Trainer until 11 December 2026).
  const frame = await openTemplate(page, "interval-ear:chords");
  const sandbox = sandboxFrame(page);
  // Let the saved settings finish loading, or they replace the set chosen here.
  await page.waitForTimeout(500);
  await frame.locator("#set").selectOption("colors");
  await expect(frame.locator("#choices button")).toHaveCount(7);
  await expect(frame.locator("#choices")).toContainText("Diminished 7th");
  await frame.locator("#voicing").selectOption("inversions");
  // Over a few questions, some come out inverted, and the answer names the inversion.
  let inverted = false;
  for (let i = 0; i < 12 && !inverted; i += 1) {
    // Start asks the first question; Next the rest.
    await frame.locator(i === 0 ? "#start" : "#next").click();
    const quality = (await sandbox.evaluate("current.quality.name")) as string;
    inverted = ((await sandbox.evaluate("current.inversion")) as number) > 0;
    await frame
      .locator("#choices button", { hasText: new RegExp(`^${quality}$`) })
      .click();
    await expect(frame.locator("#feedback")).toHaveText(/^Correct: /);
    if (inverted)
      await expect(frame.locator("#feedback")).toHaveText(/inversion\.$/);
  }
  expect(inverted).toBe(true);
  await frame.locator("details#progress > summary").press("Enter");
  await expect(frame.locator("#accuracy [role=listitem]")).toHaveCount(7);
  await expect(frame.locator("#accuracy .good").first()).toBeVisible();
});

test("scale ear: accuracy per scale", async ({ page }) => {
  // The Ear Trainer's Scales (Scale & Mode Ear Trainer until 11 December 2026).
  const frame = await openTemplate(page, "interval-ear:scales");
  const sandbox = sandboxFrame(page);
  await frame.locator("#start").click();
  const name = (await sandbox.evaluate("current.scale.name")) as string;
  const wrong = frame
    .locator("#choices button")
    .filter({ hasNotText: new RegExp(`^${name}$`) })
    .first();
  await wrong.click();
  await frame.locator("details#progress > summary").press("Enter");
  await expect(
    frame.locator(`#accuracy [aria-label="${name}: 0 of 1 right"]`),
  ).toHaveClass(/weak/);
});

test("fretboard finder: Find it by tapping or playing, strings to practise, bass and ukulele", async ({
  page,
}) => {
  // Fretboard Shapes' Find notes (Fretboard Finder until 11 December 2026).
  const frame = await openTemplate(page, "fretboard-shapes");
  await frame.locator('[data-switch="finder"]').press("Enter");
  const sandbox = sandboxFrame(page);
  await expect(frame.locator("#names")).toBeVisible();
  await frame.locator("#mode-find").click();
  await expect(frame.locator("#mode-find")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(frame.locator("#names")).toBeHidden();
  await expect(frame.locator("#listen")).toBeVisible();
  await expect(frame.locator("#feedback")).toHaveText(
    /^Find [A-G]#? on the .+ string\.$/,
  );

  // A tap on another string only says which string it was.
  const { string, fret } = (await sandbox.evaluate(
    "({ string: current.string, fret: current.fret })",
  )) as { string: number; fret: number };
  const other = string === 0 ? 1 : 0;
  await sandbox.evaluate(
    ([s]) =>
      (document.querySelector("#neck") as HTMLElement).dispatchEvent(
        new CustomEvent("note", { detail: { string: s, fret: 3, midi: 0 } }),
      ),
    [other],
  );
  await expect(frame.locator("#feedback")).toHaveText(
    /^That's the .+ string\. Find /,
  );
  await expect(frame.locator("#next")).toBeHidden();
  // The right fret on the right string.
  await sandbox.evaluate(
    `document.querySelector("#neck").dispatchEvent(new CustomEvent("note", { detail: { string: ${string}, fret: ${fret}, midi: tuning[${string}] + ${fret} } }))`,
  );
  await expect(frame.locator("#feedback")).toHaveText(/^Correct: /);
  await expect(frame.locator("#next")).toBeVisible();

  // Playing it: the test microphone plays A4, so ask for A on the high E string.
  await frame.locator("#next").click();
  await sandbox.evaluate("current = { string: 5, fret: 5, midi: 69 }");
  await frame.locator("#listen").click();
  await expect(frame.locator("#listen")).toHaveText("Stop listening");
  await expect(frame.locator("#feedback")).toHaveText(
    /^Correct: A, fret 5 on the high E string\./,
    { timeout: 10_000 },
  );
  await frame.locator("#listen").click();

  // Strings to practise, and the per-string accuracy.
  await frame.locator("details#advanced > summary").press("Enter");
  await expect(frame.locator("#strings label")).toHaveCount(6);
  await expect(frame.locator("#strings label").first()).toHaveText(/high E/);
  await frame.locator("details#progress > summary").press("Enter");
  await expect(frame.locator("#accuracy [role=listitem]")).toHaveCount(6);
  // Pressed, not clicked: the frame resizes as the accuracy list shrinks, and a click can miss.
  for (const name of ["high E", "B", "G", "D", "A"]) {
    const box = frame
      .locator("#strings label", { hasText: new RegExp(`^ ${name}$`) })
      .locator("input");
    await box.press("Space");
    await expect(box).not.toBeChecked();
  }
  await expect(frame.locator("#accuracy [role=listitem]")).toHaveCount(1);
  // The last string can't be turned off.
  await frame
    .locator("#strings label", { hasText: "low E" })
    .locator("input")
    .press("Space");
  await expect(
    frame.locator("#strings label", { hasText: "low E" }).locator("input"),
  ).toBeChecked();
  for (let i = 0; i < 5; i += 1) {
    await frame.locator("#reveal").click();
    expect(await sandbox.evaluate("current.string")).toBe(0);
    await frame.locator("#next").click();
  }

  await frame.locator("#instrument").selectOption("bass");
  await expect(frame.locator("#strings label")).toHaveCount(4);
  expect(await sandbox.evaluate("tuning")).toEqual([28, 33, 38, 43]);
  await frame.locator("#instrument").selectOption("ukulele");
  expect(await sandbox.evaluate("tuning")).toEqual([67, 60, 64, 69]);
  // By keyboard: the new neck has just changed the frame's height, and a click can land where Name it was a moment ago.
  await frame.locator("#mode-name").press("Enter");
  await expect(frame.locator("#names")).toBeVisible();
  await expect(frame.locator("#feedback")).toHaveText("What note is this?");
});

test("intonation drone: pure added notes, a reference pitch, and stepping through the keys", async ({
  page,
}) => {
  const frame = await openTemplate(page, "chromatic-tuner:drone");
  const sandbox = sandboxFrame(page);
  await frame.locator("#add").selectOption("major");
  await expect(frame.locator("#extra")).toHaveText("+ pure major chord");
  // Pure: the third is exactly 5/4 of the root; equal-tempered it's 14 cents wider.
  const ratio = async () =>
    sandbox.evaluate(
      "parseFloat(pitches()[1]) / parseFloat(pitches()[0])",
    ) as Promise<number>;
  expect(await ratio()).toBeCloseTo(1.25, 5);
  // By keyboard: the drone's mode has just changed the frame's height, and a click on Advanced can miss.
  await frame.locator("details#advanced > summary").press("Enter");
  await expect(frame.locator("details#advanced")).toHaveAttribute("open", "");
  await frame.locator("#tuning").selectOption("equal");
  expect(await ratio()).toBeCloseTo(2 ** (4 / 12), 5);
  await expect(frame.locator("#extra")).toHaveText("+ major chord");
  await sandbox.evaluate(() => {
    const reference = document.querySelector("#reference") as HTMLElement & {
      value: number;
    };
    reference.value = 442;
    reference.dispatchEvent(new Event("change"));
  });
  await expect(frame.locator("#pitch")).toHaveText("A3 · 221.0 Hz");

  await frame.locator("#step").selectOption("fifths");
  await frame.getByRole("button", { name: "Start drone" }).press("Enter");
  // Sounding first: starting sets the time of the last step, which would undo the pretence below.
  await expect.poll(() => sandbox.evaluate("drones.length")).toBeGreaterThan(0);
  // Pretend the 30 seconds have passed: the next frame moves up a fifth.
  await sandbox.evaluate("lastStep = -1e9");
  await expect(frame.locator("#name")).toHaveText("E");
  await frame.getByRole("button", { name: "Stop drone" }).press("Enter");
});

test("gap click ramp: tap a beat to accent or silence it, beats in a bar and subdivisions", async ({
  page,
}) => {
  const frame = await openTemplate(page, "gap-click-ramp");
  const sandbox = sandboxFrame(page);
  const dots = frame.locator("#beats button.lab-beat");
  await expect(dots).toHaveCount(4);
  await expect(dots.nth(0)).toHaveAttribute("aria-label", "Beat 1, accent");
  await expect(dots.nth(1)).toHaveAttribute("aria-label", "Beat 2, normal");
  await dots.nth(1).click();
  await expect(dots.nth(1)).toHaveAttribute("aria-label", "Beat 2, accent");
  await dots.nth(1).click();
  await expect(dots.nth(1)).toHaveAttribute("aria-label", "Beat 2, silent");
  await expect(dots.nth(1)).toHaveClass(/mute/);
  expect(await sandbox.evaluate("beats.levels")).toEqual([2, 0, 1, 1]);

  await frame.locator("details#advanced > summary").click();
  await frame.locator("#meter").selectOption("3");
  await expect(dots).toHaveCount(3);
  expect(await sandbox.evaluate("lab.clock.meter.beats")).toBe(3);
  await frame.locator("#subdivide").selectOption("3");

  // Kept for next time.
  await page.waitForTimeout(600);
  await page.reload();
  await expect(status(page)).toHaveText("running", { timeout: 20_000 });
  const again = toolFrame(page);
  await expect(again.locator("#beats button.lab-beat")).toHaveCount(3);
  await expect(again.locator("#beats button.lab-beat").nth(1)).toHaveAttribute(
    "aria-label",
    "Beat 2, silent",
  );
  await expect(again.locator("#subdivide")).toHaveValue("3");
});

test("groove pads: the groove library loads onto the pads, and an older five-row pattern still opens", async ({
  page,
}) => {
  const frame = await openTemplate(page, "groove-pads");
  const sandbox = sandboxFrame(page);
  // Ten drums since version 5: toms and a crash for fills, after the first seven so saved rows keep their places.
  await expect(frame.locator("#pads .lab-pads-row")).toHaveCount(10);
  await expect(frame.locator("lab-tempo input[type=range]")).toHaveAttribute(
    "min",
    "40",
  );
  await expect(frame.locator("lab-tempo input[type=range]")).toHaveAttribute(
    "max",
    "220",
  );
  await frame.locator("#preset").selectOption("reggae");
  const rows = (await sandbox.evaluate("pads.value")) as number[][];
  expect(rows).toHaveLength(10);
  // One drop: the kick and the rim land together on beat 3, nothing on beat 1.
  expect(rows[0]![0]).toBe(0);
  expect(rows[0]![8]).toBeGreaterThan(0);
  expect(rows[4]!.some((v) => v > 0)).toBe(true);
  await frame.locator("#preset").selectOption("samba");
  expect(
    ((await sandbox.evaluate("pads.value")) as number[][])[6]!.some(
      (v) => v > 0,
    ),
  ).toBe(true);
  expect(await sandbox.evaluate("fill([[1, 0], [0]]).length")).toBe(10);
  // A seven-row pattern saved before version 5 keeps its rows and gains three empty ones.
  const seven = Array.from({ length: 7 }, (_, r) =>
    Array.from({ length: 16 }, (_, i) => (i === r ? 1 : 0)),
  );
  const filled = (await sandbox.evaluate(
    `fill(${JSON.stringify(seven)})`,
  )) as number[][];
  expect(filled.slice(0, 7)).toEqual(seven);
  expect(filled.slice(7).flat().some(Boolean)).toBe(false);
  expect(await sandbox.evaluate("DRUMS.slice(7)")).toEqual([
    "tom-high",
    "tom-low",
    "crash",
  ]);
});

for (const [file, rootOf, nameOf, fixedRoot] of [
  ["interval-ear", "current.root", "current.interval.name", 60],
  ["interval-ear:chords", "current.root", "current.quality.name", "C"],
] as const) {
  test(`${file}: a fixed root, and going on by itself after a right answer only`, async ({
    page,
  }) => {
    const frame = await openTemplate(page, file);
    const sandbox = sandboxFrame(page);
    await page.waitForTimeout(500); // the saved settings finish loading
    await frame.locator("details#advanced > summary").click();
    // Opening Advanced makes the tool taller and the app resizes its frame: wait until the frame
    // and the page around it stop moving, or a click lands where the checkbox was.
    const iframe = page.locator('iframe[data-testid="tool-iframe"]');
    const where = async () =>
      JSON.stringify([
        await iframe.boundingBox(),
        await frame.locator("#fixed").boundingBox(),
      ]);
    let last = "";
    await expect
      .poll(
        async () => {
          const now = await where();
          const same = now === last;
          last = now;
          return same;
        },
        { intervals: [250] },
      )
      .toBe(true);
    await frame.locator("#fixed").check();
    await frame.locator("#auto").check();
    await frame.locator("#start").click();
    for (let i = 0; i < 3; i += 1) {
      expect(await sandbox.evaluate(rootOf)).toBe(fixedRoot);
      const name = (await sandbox.evaluate(nameOf)) as string;
      await frame
        .locator("#choices button:not([hidden])", {
          hasText: new RegExp(`^${name}$`),
        })
        .click();
      await expect(frame.locator("#feedback")).toHaveText(/^Correct/);
      // The next question comes by itself.
      await expect(frame.locator("#feedback")).not.toHaveText(/^Correct/, {
        timeout: 4_000,
      });
      // Next waits, hidden, for the answer.
      await expect(frame.locator("#next")).toBeHidden();
    }
    // A wrong answer waits for Next.
    const name = (await sandbox.evaluate(nameOf)) as string;
    await frame
      .locator("#choices button:not([hidden])")
      .filter({ hasNotText: new RegExp(`^${name}$`) })
      .first()
      .click();
    await expect(frame.locator("#feedback")).toHaveText(/^Not quite/);
    await page.waitForTimeout(2_500);
    await expect(frame.locator("#feedback")).toHaveText(/^Not quite/);
    // Kept for next time.
    await page.waitForTimeout(600);
    await page.reload();
    await expect(status(page)).toHaveText("running", { timeout: 20_000 });
    await expect(toolFrame(page).locator("#fixed")).toBeChecked();
    await expect(toolFrame(page).locator("#auto")).toBeChecked();
  });
}
