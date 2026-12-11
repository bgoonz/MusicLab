import { expect, test, type Page } from "@playwright/test";
import { consolePanel, openCode, status, toolFrame } from "./helpers";

// Template reduction round 2 (docs/plans/template-reduction-2.md): tools merged into one, each old tool a
// mode behind a switch at the top. For each merge: every mode is one press away, switching leaves no
// errors and no sound running, an old tool's saved progress comes into its mode, and the old public
// address (and an old routine's settings) open the right mode.

/** Opens a template in the workshop and waits for it to run. */
async function open(page: Page, file: string) {
  await page.goto(`/templates/${file}/edit`);
  await expect(status(page)).toHaveText("running", { timeout: 20_000 });
  return toolFrame(page);
}

/** The mode switch's button for `mode`. */
const modeButton = (page: Page, mode: string) =>
  toolFrame(page).locator(`[data-switch="${mode}"]`);

async function choose(page: Page, mode: string) {
  await modeButton(page, mode).press("Enter");
  await expect(modeButton(page, mode)).toHaveAttribute("aria-pressed", "true");
}

/** Settings as a shared link carries them (tool/settings-link.ts), the way the old addresses redirect. */
const settingsParam = (values: Record<string, unknown>) =>
  Buffer.from(JSON.stringify(values))
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

async function noErrors(page: Page) {
  await openCode(page);
  await expect(consolePanel(page).locator("li.error")).toHaveCount(0);
}

test.describe("Fretboard Shapes with Find notes (Fretboard Finder until 11 December 2026)", () => {
  test("both modes are one press away, and switching back and forth leaves no errors", async ({
    page,
  }) => {
    const frame = await open(page, "fretboard-shapes");
    await expect(modeButton(page, "shapes")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(frame.locator("lab-fretboard .lab-fret.active")).toHaveCount(
      2,
    );
    await choose(page, "finder");
    await expect(frame.locator("#feedback")).toHaveText("What note is this?");
    await expect(frame.locator("#names button")).toHaveCount(12);
    await expect(frame.locator("#mode-find")).toBeVisible();
    await choose(page, "shapes");
    await expect(frame.locator("#qualities")).toBeVisible();
    await expect(frame.locator("#mode-find")).toHaveCount(0);
    await choose(page, "finder");
    await expect(frame.locator("#names button")).toHaveCount(12);
    await noErrors(page);
  });

  test("Fretboard Finder's saved progress comes into Find notes", async ({
    page,
  }) => {
    await page.goto("/");
    await page.evaluate(() =>
      localStorage.setItem(
        "practice-lab:progress:fretboard-finder",
        JSON.stringify({ best: 11 }),
      ),
    );
    const frame = await open(page, "fretboard-shapes");
    await choose(page, "finder");
    await expect(frame.locator("#best")).toHaveText("11");
  });

  test("the old address opens Find notes", async ({ page }) => {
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
  });
});

test.describe("Staff Reader with Scales (Scale Reader until 11 December 2026)", () => {
  const read = (page: Page, mode: string) =>
    toolFrame(page).locator(`#read-switch [data-read="${mode}"]`);

  test("Scale Reader's saved progress comes into Scales, and switching leaves no errors", async ({
    page,
  }) => {
    await page.goto("/");
    await page.evaluate(() =>
      localStorage.setItem(
        "practice-lab:progress:scale-reader",
        JSON.stringify({ best: 7, types: "modes" }),
      ),
    );
    const frame = await open(page, "note-reader");
    await read(page, "scales").press("Enter");
    await expect(read(page, "scales")).toHaveAttribute("aria-pressed", "true");
    await expect(frame.locator("#best")).toHaveText("7");
    await expect(frame.locator("#types")).toHaveValue("modes");
    for (const mode of ["chords", "notes", "scales"]) {
      await read(page, mode).press("Enter");
      await expect(read(page, mode)).toHaveAttribute("aria-pressed", "true");
    }
    await expect(frame.locator("#rowType button").first()).toBeVisible();
    await noErrors(page);
  });

  test("the old address opens Scales, with the old tool's settings", async ({
    page,
  }) => {
    await page.goto(
      `/practice/note-reading-practice?settings=${settingsParam({ read: "scales", race: "60s", scaleTypes: "pentatonic" })}`,
    );
    const frame = toolFrame(page);
    await expect(read(page, "scales")).toHaveAttribute("aria-pressed", "true", {
      timeout: 20_000,
    });
    await expect(frame.locator("#types")).toHaveValue("pentatonic");
    await expect(frame.locator("#challengeKind")).toHaveValue("60s");
  });
});

test.describe("Ear Trainer (Chord Quality, Scale & Mode and Chord Progression Ear Trainers until 11 December 2026)", () => {
  const sandbox = (page: Page) =>
    page.frames().find((f) => f.url().includes("/run"))!;

  test("all four modes are on the first screen, on a laptop and a phone, without opening Settings", async ({
    page,
  }) => {
    for (const size of [
      { width: 1280, height: 800 },
      { width: 393, height: 852 },
    ]) {
      await page.setViewportSize(size);
      await page.goto("/templates/interval-ear");
      for (const mode of ["intervals", "chords", "scales", "progressions"])
        await expect(modeButton(page, mode)).toBeInViewport({
          timeout: 20_000,
        });
    }
  });

  test("each mode asks its own question, and switching leaves no errors", async ({
    page,
  }) => {
    const frame = await open(page, "interval-ear");
    await expect(modeButton(page, "intervals")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    // What each mode is asking: an interval, a chord quality, a scale, a progression.
    const asks = {
      intervals: "current.interval.name",
      chords: "current.quality.name",
      scales: "current.scale.name",
      progressions: "current.schema.name",
    };
    for (const [mode, question] of Object.entries(asks)) {
      await choose(page, mode);
      const go = mode === "progressions" ? "#next" : "#start";
      await frame.locator(go).press("Enter");
      await expect
        .poll(() => sandbox(page).evaluate(`typeof (${question})`))
        .toBe("string");
      expect(
        await frame.locator("#choices button").count(),
        mode,
      ).toBeGreaterThan(1);
    }
    await choose(page, "intervals");
    await noErrors(page);
  });

  test("leaving a mode while its question plays stops the sound", async ({
    page,
  }) => {
    const frame = await open(page, "interval-ear");
    await choose(page, "progressions");
    await frame.locator("#next").press("Enter");
    await expect
      .poll(() => sandbox(page).evaluate("lab.clock.running"))
      .toBe(true);
    await choose(page, "chords");
    await expect
      .poll(() => sandbox(page).evaluate("lab.clock.running"))
      .toBe(false);
    await expect(frame.locator("#stop")).toHaveCount(0);
  });

  test("the old tools' saved progress comes into their modes", async ({
    page,
  }) => {
    await page.goto("/");
    await page.evaluate(() => {
      const save = (id: string, data: unknown) =>
        localStorage.setItem(
          `practice-lab:progress:${id}`,
          JSON.stringify(data),
        );
      save("chord-quality-ear", { best: 9, mode: "block" });
      save("scale-ear", { best: 6 });
      save("pop-schema-ear", { best: 4 });
    });
    const frame = await open(page, "interval-ear");
    await choose(page, "chords");
    await expect(frame.locator("#best")).toHaveText("9");
    await expect(frame.locator("#mode")).toHaveValue("block");
    await choose(page, "scales");
    await expect(frame.locator("#best")).toHaveText("6");
    await choose(page, "progressions");
    await expect(frame.locator("#best")).toHaveText("4");
  });

  test("an old address opens its mode", async ({ page }) => {
    // Where /practice/chord-ear-training now redirects (firebase.json), with an old routine's chord types.
    await page.goto(
      `/practice/interval-ear-training?settings=${settingsParam({ hear: "chords", types: "sevenths" })}`,
    );
    await expect(modeButton(page, "chords")).toHaveAttribute(
      "aria-pressed",
      "true",
      { timeout: 20_000 },
    );
    await expect(toolFrame(page).locator("#start")).toBeVisible();
    await page.goto(
      `/practice/interval-ear-training?settings=${settingsParam({ hear: "progressions" })}`,
    );
    await expect(modeButton(page, "progressions")).toHaveAttribute(
      "aria-pressed",
      "true",
      { timeout: 20_000 },
    );
    await expect(toolFrame(page).locator("#next")).toBeVisible();
  });
});

// Task 9: the two stay apart, and each opens the other on the same subject and clef.
test.describe("Staff Reader and Staff Writer open each other", () => {
  test("from the Reader's page, Write scales opens the Writer on scales in bass clef", async ({
    page,
  }) => {
    await page.goto("/practice/note-reading-practice");
    const frame = toolFrame(page);
    const scales = frame.locator('#read-switch [data-read="scales"]');
    // Enter, not a click: the frame grows as the staff redraws, and a click can land where a button was.
    await scales.press("Enter", { timeout: 20_000 });
    await expect(scales).toHaveAttribute("aria-pressed", "true");
    await frame.locator("#clef").selectOption("bass");
    const write = frame.getByRole("button", { name: "Write scales instead" });
    await expect(write).toBeVisible();
    await write.press("Enter");
    await expect(page).toHaveURL(
      /\/practice\/write-notes-intervals-chords-on-staff\?settings=/,
    );
    await expect(page.getByTestId("shared-settings-notice")).toBeVisible();
    await expect(frame.locator('#modes [data-mode="scale"]')).toHaveAttribute(
      "aria-pressed",
      "true",
      { timeout: 20_000 },
    );
    await expect(frame.locator("#clef")).toHaveValue("bass");
  });

  test("from the Writer's template page, Read chords opens the Reader on chords", async ({
    page,
  }) => {
    await page.goto("/templates/staff-writer");
    const frame = toolFrame(page);
    const chord = frame.locator('#modes [data-mode="chord"]');
    await chord.press("Enter", { timeout: 20_000 });
    await expect(chord).toHaveAttribute("aria-pressed", "true");
    await frame
      .getByRole("button", { name: "Read chords instead" })
      .press("Enter");
    await expect(page).toHaveURL(/\/templates\/note-reader\?settings=/);
    await expect(
      frame.locator('#read-switch [data-read="chords"]'),
    ).toHaveAttribute("aria-pressed", "true", { timeout: 20_000 });
  });

  test("in the workshop the button isn't there: the tool can't leave the page", async ({
    page,
  }) => {
    const frame = await open(page, "note-reader");
    await expect(frame.locator("#feedback")).not.toHaveText("");
    await expect(frame.locator("#pair")).toBeHidden();
    await noErrors(page);
  });
});
