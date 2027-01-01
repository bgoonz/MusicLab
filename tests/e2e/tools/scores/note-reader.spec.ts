import { expect, test, type Page } from "@playwright/test";
import { consolePanel, openCode, status, toolFrame } from "../../helpers";

// The Staff Reader (note-reader): Notes with the old Note-Reading Race folded in as a Race mode, and
// Intervals, Scales (Scale Reader until 11 December 2026) and Chords.
const sandboxFrame = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run"))!;

async function openReader(page: Page, path = "/templates/note-reader/edit") {
  await page.goto(path);
  if (path.endsWith("/edit"))
    await expect(status(page)).toHaveText("running", { timeout: 20_000 });
  const frame = toolFrame(page);
  await expect(frame.locator("lab-staff svg")).toBeVisible({ timeout: 15_000 });
  // The tool has loaded its saved data and settled on a first note.
  await expect
    .poll(
      async () => {
        const first = await sandboxFrame(page)
          ?.evaluate("typeof target === 'string' ? target : null")
          .catch(() => null);
        await page.waitForTimeout(300);
        const second = await sandboxFrame(page)
          ?.evaluate("typeof target === 'string' ? target : null")
          .catch(() => null);
        return first !== null && first === second;
      },
      { timeout: 15_000 },
    )
    .toBe(true);
  return frame;
}

/** Feeds the tool steady pitch readings, as the app's microphone would. */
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

test("the note reader's first screen shows the staff and the answer keys, with Advanced closed", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const frame = await openReader(page, "/practice/note-reading-practice");
  await expect(frame.locator("#advanced")).not.toHaveAttribute("open");
  await expect(frame.locator("#advanced select#input")).toBeHidden();
  await expect(frame.getByRole("button", { name: "Race" })).toBeVisible();
  await expect(frame.locator("#feedback")).toHaveText(
    "Find this note on the keyboard.",
  );
  // The answer keyboard is on the first screen, without scrolling (not counting site-wide
  // banners, which come and go with the live site's data).
  const whiteKey = frame.locator("lab-keyboard .lab-key.white").first();
  await expect
    .poll(async () => {
      const box = (await whiteKey.boundingBox())!;
      const banners = await page
        .locator("[data-site-banner]")
        .evaluateAll((els) =>
          els.reduce((sum, el) => sum + el.getBoundingClientRect().height, 0),
        );
      return box.y + box.height - banners;
    })
    .toBeLessThanOrEqual(800);
});

test("untimed practice grades answers and says what a wrong key was; the reader offers a MIDI keyboard and explains if it can\'t connect", async ({
  page,
}) => {
  const frame = await openReader(page);
  const sandbox = sandboxFrame(page);
  const midi = (await sandbox.evaluate(
    "lab.theory.Note.midi(target)",
  )) as number;
  const wrong = midi % 12 === 0 ? midi + 2 : midi - 1;
  const inRange = (m: number) => (m < 48 ? m + 12 : m > 83 ? m - 12 : m);
  await frame
    .locator(`lab-keyboard .lab-key[data-midi="${inRange(wrong)}"]`)
    .dispatchEvent("pointerdown");
  await expect(frame.locator("#feedback")).toHaveText(
    /^That's [A-G]♯? — try again$/,
  );
  await expect(frame.locator("#streak")).toHaveText("0");
  await frame
    .locator(`lab-keyboard .lab-key[data-midi="${inRange(midi)}"]`)
    .dispatchEvent("pointerdown");
  await expect(frame.locator("#feedback")).toHaveText(
    /^Correct: [A-G][♯♭]?\.$/,
  );
  await expect(frame.locator("#streak")).toHaveText("1");
  await expect(frame.locator("#best")).toHaveText("1");
  await expect(frame.locator("#avg")).toHaveText(/\d\.\ds/);

  // A MIDI keyboard.
  await expect(page.getByTestId("permissions")).toContainText(
    "Uses MIDI keyboards",
  );
  // One press; the keys on screen stay. With a key: the button is far down, and a click right after the scroll to it
  // can miss the tool's frame (docs/gotchas/testing.md).
  await frame.locator("#listen").press("Enter");
  await expect(frame.locator("#input")).toHaveValue("midi");
  await expect(frame.locator("lab-keyboard")).toBeVisible();
  // Headless Chromium has no MIDI devices; either way the tool must say what happened.
  await expect(async () => {
    const connect = (await frame.locator("#listen").textContent()) ?? "";
    const feedback = (await frame.locator("#feedback").textContent()) ?? "";
    expect(/^MIDI/.test(connect) || /MIDI/.test(feedback)).toBe(true);
  }).toPass({ timeout: 8_000 });
});

test("a race takes keys on screen, can be stopped, and keeps a best", async ({
  page,
}) => {
  const frame = await openReader(page);
  const sandbox = sandboxFrame(page);
  const race = frame.locator("#race-button");

  // Stop works during the count-down and puts practice back.
  await race.click();
  await expect(race).toHaveText("Stop race");
  await race.click();
  await expect(race).toHaveText("Race");
  await expect(frame.locator("#feedback")).toHaveText(
    "Race stopped. Back to practice.",
  );

  // So does a new clef, whose notes wouldn't be the same race (batch 9: nothing half-applies).
  await race.click();
  await expect(race).toHaveText("Stop race");
  await frame.locator("#clef").selectOption("bass");
  await expect(race).toHaveText("Race");
  await expect(frame.locator("#staff")).toHaveAttribute("clef", "bass");
  await frame.locator("#clef").selectOption("treble");

  await race.press("Enter");
  await expect(frame.locator("#feedback")).toHaveText("Play each note.", {
    timeout: 4_000,
  });
  const midi = (await sandbox.evaluate(
    "lab.theory.Note.midi(target)",
  )) as number;
  // Any octave counts by default: a wrong key first, then the right one in another octave.
  const wrong = midi % 12 === 0 ? midi + 2 : midi - 1;
  await frame
    .locator(
      `lab-keyboard .lab-key[data-midi="${wrong >= 48 ? wrong : wrong + 12}"]`,
    )
    .dispatchEvent("pointerdown");
  await expect(frame.locator("#mistakes")).toHaveText("1");
  await expect(frame.locator("#feedback")).toHaveText(
    /^That's [A-G]♯? — try again$/,
  );
  await frame
    .locator(
      `lab-keyboard .lab-key[data-midi="${midi + 12 <= 83 ? midi + 12 : midi - 12}"]`,
    )
    .dispatchEvent("pointerdown");
  await expect(frame.locator("#count")).toHaveText("1 / 20");
  await sandbox.evaluate("finish()");
  await expect(frame.locator("#feedback")).toHaveText(
    /^1 note in \d+\.\d s with 1 mistake: \d+\.\d\d s a note, [0-3] stars?\./,
  );
  await expect(frame.locator("#race-best")).not.toHaveText("–");
  await expect(frame.locator("#stars")).toHaveText(/^[★☆]{3}$/);
  await expect(race).toHaveText("Race");
  // Bests per clef and race are kept with the old saved data, in the Notes mode's own slot.
  const saved = (await sandbox.evaluate("lab.load().then((s) => s.notes)")) as {
    bests: Record<string, { stars: number }>;
    best: number;
  };
  expect(Object.keys(saved.bests)).toEqual(["treble-one-20"]);
});

test("the microphone answers from Advanced, in practice and in a race", async ({
  page,
}) => {
  const frame = await openReader(page);
  const sandbox = sandboxFrame(page);
  // The app's microphone itself stays off in this test.
  await sandbox.evaluate("lab.mic.start = async () => {}");
  await frame.locator("#advanced summary").press("Enter");
  await frame.locator("#input").selectOption("mic");
  await expect(frame.locator("lab-keyboard")).toBeHidden();
  // Presses by keyboard: the frame can move under a mouse click while the tool resizes.
  await frame.getByRole("button", { name: "Start listening" }).press("Enter");
  await expect(frame.locator("#feedback")).toHaveText(
    "Play or sing each note, one clear note at a time.",
  );
  let sung = (await sandbox.evaluate("lab.theory.Note.midi(target)")) as number;
  await sing(page, [[440 * 2 ** ((sung - 69) / 12), 0.4]]);
  await expect(frame.locator("#streak")).toHaveText("1");

  await frame.locator("#race-button").press("Enter");
  await expect(frame.locator("#race-button")).toHaveText("Stop race");
  await expect(frame.locator("#feedback")).toHaveText(
    "Play each note, one clear note at a time.",
    { timeout: 4_000 },
  );
  sung = (await sandbox.evaluate("lab.theory.Note.midi(target)")) as number;
  await sing(page, [[440 * 2 ** ((sung - 69) / 12), 0.4]]);
  await expect(frame.locator("#count")).toHaveText("1 / 20");
  await expect(frame.locator("#mistakes")).toHaveText("0");
});

test("the written octave and two ledger lines widen the keyboard; old saved data still loads", async ({
  page,
}) => {
  await openReader(page);
  const sandbox = sandboxFrame(page);
  // Data saved by the old Note Reader: a best streak, clef and sharps & flats.
  await sandbox.evaluate(
    "lab.save({ best: 7, clef: 'bass', accidentals: true })",
  );
  await page.reload();
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await expect(frame.locator("#best")).toHaveText("7");
  await expect(frame.locator("#clef")).toHaveValue("bass");
  await expect(frame.locator("#range")).toHaveValue("one");
  await expect(frame.locator("#accidentals")).toBeChecked();
  await frame.locator("#advanced summary").press("Enter");
  await frame.locator("#range").selectOption("ledger");
  await frame.locator("#octave").selectOption("exact");
  // Bass clef with two ledger lines reaches C2 to E4.
  await expect(
    frame.locator('lab-keyboard .lab-key[data-midi="36"]'),
  ).toHaveCount(1);
  await expect(
    frame.locator('lab-keyboard .lab-key[data-midi="71"]'),
  ).toHaveCount(1);
});

test("progress saved by the old Interval Reader and Chord Reader comes into their modes once", async ({
  page,
}) => {
  await page.goto("/");
  // As the retired tools left it on this device, and a Reader with Notes progress of its own.
  await page.evaluate(() => {
    localStorage.setItem(
      "practice-lab:progress:interval-reader",
      JSON.stringify({ best: 9 }),
    );
    localStorage.setItem(
      "practice-lab:progress:chord-reader",
      JSON.stringify({ best: 4 }),
    );
    localStorage.setItem(
      "practice-lab:progress:note-reader",
      JSON.stringify({ read: "notes", notes: { best: 3 } }),
    );
  });
  const frame = await openReader(page);
  await expect(frame.locator("#best")).toHaveText("3");
  await frame.locator('#read-switch [data-read="intervals"]').click();
  await expect(frame.locator("#best")).toHaveText("9");
  await frame.locator('#read-switch [data-read="chords"]').click();
  await expect(frame.locator("#best")).toHaveText("4");
  // Copied into the Reader's own data; the old entries stay where they were.
  const saved = await page.evaluate(() => ({
    reader: JSON.parse(
      localStorage.getItem("practice-lab:progress:note-reader") ?? "null",
    ),
    old: localStorage.getItem("practice-lab:progress:interval-reader"),
  }));
  expect(saved.reader.intervals.best).toBe(9);
  expect(saved.reader.chords.best).toBe(4);
  expect(saved.old).not.toBeNull();
});

test("the Reader's own progress wins over a retired tool's", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => {
    localStorage.setItem(
      "practice-lab:progress:interval-reader",
      JSON.stringify({ best: 9 }),
    );
    localStorage.setItem(
      "practice-lab:progress:note-reader",
      JSON.stringify({ read: "intervals", intervals: { best: 2 } }),
    );
  });
  await page.goto("/templates/note-reader/edit");
  await expect(status(page)).toHaveText("running", { timeout: 20_000 });
  const frame = toolFrame(page);
  await expect(
    frame.locator('#read-switch [data-read="intervals"]'),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(frame.locator("#best")).toHaveText("2");
});

/** Opens a template in the workshop and waits for it to run. */
async function open(page: Page, file: string) {
  await page.goto(`/templates/${file}/edit`);
  await expect(status(page)).toHaveText("running", { timeout: 20_000 });
  return toolFrame(page);
}

/** Settings as a shared link carries them (tool/settings/settings-link.ts), the way the old addresses redirect. */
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
    // Its "race": "60s" is a setting the Reader no longer has (19 December 2026): the rest still opens.
    await expect(frame.locator("#types")).toHaveValue("pentatonic");
  });
});

// The Reader's own button went on 19 December 2026, with the Staff Writer leaving the catalog.
test.describe("Staff Writer opens the Staff Reader", () => {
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
});
