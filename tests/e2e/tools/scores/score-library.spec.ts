import { expect, test, type Page } from "@playwright/test";
import { status, toolFrame } from "../../helpers";

// The score library (apps/sandbox/public/scores, served with the sandbox): the passage picker's
// Library…, Score Player's samples and Play It as Written's Library tunes.
// Buttons inside the tool frame are pressed by keyboard: the frame resizes as tools redraw.

/** Open a library piece in the passage picker and save its first bars. */
async function openFromLibrary(page: Page, id: string) {
  await page.getByTestId("excerpt-library").press("Enter");
  const select = page.getByTestId("excerpt-library-select");
  await expect(select).toBeVisible({ timeout: 10_000 });
  await select.selectOption(id);
  await expect(page.getByTestId("excerpt-library-credit")).toContainText("(");
  await page.getByTestId("excerpt-library-open").press("Enter");
  await expect(page.getByTestId("excerpt-form")).toBeVisible({
    timeout: 10_000,
  });
  await page.getByTestId("excerpt-save").press("Enter");
  await expect(page.getByTestId("excerpt-form")).toHaveCount(0);
}

test("the passage picker opens a library song (MusicXML) and a library tab in Rhythm Reading", async ({
  page,
}) => {
  await page.goto("/templates/rhythm-reading");
  await expect(page.getByTestId("excerpt-picker")).toBeVisible();

  await openFromLibrary(page, "schubert-wandrers-nachtlied");
  // The picker starts at the first bar with notes: the song's piano introduction is skipped.
  await expect(page.getByTestId("excerpt-summary")).toContainText(
    /Voice · bars \d+–\d+/,
  );
  await expect(
    page.getByTestId("excerpt-select").locator("option:checked"),
  ).toContainText("Wandrers Nachtlied");
  await expect(toolFrame(page).locator("#excerpt-name")).toContainText(
    "Wandrers Nachtlied",
    { timeout: 10_000 },
  );

  await openFromLibrary(page, "carulli-waltz-op241-1-guitar-tab");
  await expect(
    page.getByTestId("excerpt-select").locator("option:checked"),
  ).toContainText("Waltz");
  await expect(toolFrame(page).locator("#excerpt-name")).toContainText(
    "Waltz",
    { timeout: 10_000 },
  );
});

test("Score Player's samples open a song and show its credit", async ({
  page,
}) => {
  await page.goto("/templates/score-player/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Try a sample" }).press("Enter");
  await frame.getByRole("button", { name: "Songs" }).press("Enter");
  await frame
    .locator("#sampleList button", { hasText: "Du bist die Ruh" })
    .press("Enter");
  await expect(frame.locator("lab-sheet svg").first()).toBeVisible({
    timeout: 20_000,
  });
  await expect(frame.locator("#creditText")).toContainText("Fanny Hensel");
  await expect(frame.locator("#creditText")).toContainText("OpenScore");
  await expect(frame.locator("#creditText")).toContainText("CC0");
});

test("Play It as Written lists library melodies and opens one", async ({
  page,
}) => {
  await page.goto("/templates/sight-reading-listen/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  const tune = frame.locator("#tune");
  await expect(
    tune.locator(
      'optgroup[label="Library"] option[value="lib:soldiers-joy-fiddle-xml"]',
    ),
  ).toHaveCount(1, {
    timeout: 10_000,
  });
  // The built-in tunes' own ABC copies aren't listed twice.
  await expect(tune.locator('option[value^="lib:pl-"]')).toHaveCount(0);
  await tune.selectOption("lib:bach-cello-suite-1-menuet-2-abc");
  await expect(frame.locator("#tune option:checked")).toContainText("Bach");
  await expect(frame.locator("#about")).toHaveText(/^Bars 1–16 of \d+\./, {
    timeout: 10_000,
  });
  await expect(frame.locator("#score svg").first()).toBeVisible();
  await expect(frame.locator("#credits")).toContainText("Mutopia");
});

test("every library melody in Play It as Written draws one score note per written note", async ({
  page,
}) => {
  await page.goto("/templates/sight-reading-listen/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  const sandbox = page.frames().find((f) => f.url().includes("/run"))!;
  const options = frame.locator('#tune optgroup[label="Library"] option');
  await expect(options.first()).toBeAttached({ timeout: 10_000 });
  const ids = await options.evaluateAll((list) =>
    list.map((o) => (o as HTMLOptionElement).value),
  );
  expect(ids.length).toBeGreaterThanOrEqual(20);
  for (const id of ids) {
    await frame.locator("#tune").selectOption(id);
    await expect(frame.locator("#feedback"), id).toHaveText(
      "Read it through, then press Start.",
      { timeout: 10_000 },
    );
    const [drawn, notes] = (await sandbox.evaluate(
      "[score.notes.length, written.length]",
    )) as [number, number];
    expect(notes, id).toBeGreaterThan(4);
    expect(drawn, id).toBe(notes);
  }
});

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 375, height: 812 },
    hasTouch: true,
    isMobile: true,
  });

  test("the library opens from the Music menu (one row of buttons), and its list fits the screen", async ({
    page,
  }) => {
    await page.goto("/templates/rhythm-reading");
    // The button is hidden on phones so Music, Import and Paste tab keep one row.
    await expect(page.getByTestId("excerpt-library")).toBeHidden();
    await page.getByTestId("excerpt-select").selectOption("__library");
    await expect(page.getByTestId("excerpt-select")).toHaveValue("");
    const select = page.getByTestId("excerpt-library-select");
    await expect(select).toBeVisible({ timeout: 10_000 });
    const box = await select.boundingBox();
    expect(box!.x + box!.width).toBeLessThanOrEqual(375);
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
