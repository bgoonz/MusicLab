import { fileURLToPath } from "node:url";
import {
  expect,
  test,
  type Frame,
  type Locator,
  type Page,
} from "@playwright/test";
import type {} from "../../../../packages/sdk/src/index"; // window.lab typing
import { status, toolFrame } from "../../helpers";

/**
 * One stave on its own (Bryan, 10 December: "If there are multiple staves I should be able to click one that I want
 * to isolate."), since 31 December by its clef: "if you click the actual staff symbol, so like the G clef or the F
 * clef symbol, then it isolates that clef. But if you click somewhere on the staff, it just drags the notes that
 * are being currently played to that measure." Every part's notes are still sent to the sound. The clef again,
 * Show all staves, or the Show list in Settings brings the rest back. Every stave has its name on every line.
 */

const library = (file: string) =>
  fileURLToPath(
    new URL(
      `../../../../apps/sandbox/public/scores/musicxml/${file}`,
      import.meta.url,
    ),
  );

const toolPage = (page: Page): Frame =>
  page
    .frames()
    .find((f) => f !== page.mainFrame() && f.url().includes("/run"))!;

/** Open the Score Player with a file, recording every note it sends to the sound (played silently). */
async function openScore(
  page: Page,
  file: string | { name: string; mimeType: string; buffer: Buffer },
) {
  await page.goto("/templates/score-player/edit");
  await expect(status(page)).toHaveText("running");
  const view = toolFrame(page);
  const sheet = view.locator("lab-sheet");
  await toolPage(page).evaluate(() => {
    const notes: number[] = [];
    Object.assign(window, { sentNotes: notes });
    const note = window.lab.sound.note;
    window.lab.sound.note = (midi, seconds, time, options) => {
      notes.push(typeof midi === "number" ? midi : 0);
      return note(midi, seconds, time, options);
    };
  });
  await view.locator("#file").setInputFiles(file);
  await expect(sheet.locator("svg").first()).toBeVisible({ timeout: 20_000 });
  return {
    view,
    sheet,
    notes: () => toolPage(page).evaluate<number[]>("window.sentNotes"),
    staves: async () => Number(await sheet.getAttribute("data-staves")),
  };
}

/** How long a finger is down, in milliseconds: a scripted press otherwise comes up at once. */
const PRESS = 80;

/**
 * The page stands still: the glide to the line being played is over. In the few milliseconds between a frame being
 * moved and being drawn there, Chrome gives a press to the page around it (seen on GitHub's machines and with the
 * processor slowed 20 times). A press while the page moves has a test of its own below.
 */
async function glideOver(page: Page) {
  await page.evaluate(async () => {
    for (let still = 0, at = scrollY; still < 15; ) {
      await new Promise(requestAnimationFrame);
      still = scrollY === at ? still + 1 : 0;
      at = scrollY;
    }
  });
}

/** Press the clef of the `index`th stave (top to bottom) of the score's first line, where it is drawn. */
async function pressClef(score: Locator, index: number) {
  await score
    .locator(".lab-sheet-clefs button:not([aria-hidden])")
    .nth(index)
    .click({ delay: PRESS });
}

/** Press bar `bar` (from 1) of the `index`th stave of the first line, in its middle: never its clef. */
async function pressBar(score: Locator, index: number, bar: number) {
  await score
    .locator("svg")
    .first()
    .evaluate(
      (element, { index, bar }) => {
        const boxes = [...element.querySelectorAll("g.vf-stave")].map((g) =>
          g.getBoundingClientRect(),
        );
        const top = Math.min(...boxes.map((box) => box.top));
        const rows = [...new Set(boxes.map((box) => Math.round(box.top)))].sort(
          (a, b) => a - b,
        );
        const row = rows[index] ?? top;
        const box = boxes
          .filter((one) => Math.abs(one.top - row) < 2)
          .sort((a, b) => a.left - b.left)[bar - 1]!;
        element.dispatchEvent(
          new MouseEvent("click", {
            bubbles: true,
            clientX: box.left + box.width * 0.6,
            clientY: box.top + box.height / 2,
          }),
        );
      },
      { index, bar },
    );
}

/** How often a name is drawn on the page (its short form after the first line). */
const drawnTimes = (score: Locator, name: string) =>
  score
    .locator("svg text")
    .evaluateAll(
      (texts, name) =>
        texts.filter((text) => text.textContent?.trim() === name).length,
      name,
    );

test("a quartet: press a clef to show its stave alone while all four parts play on, a bar to go there, then show them all again", async ({
  page,
}) => {
  const { view, sheet, notes, staves } = await openScore(
    page,
    library("mozart-eine-kleine-nachtmusik-quartet.musicxml"),
  );
  await expect(sheet).toHaveAttribute("data-staves", "4");
  await expect(
    sheet.getByRole("button", { name: "Show all staves" }),
  ).toBeHidden();

  // Play two bars round and round, quickly.
  await view.locator("#advanced summary").press("Enter");
  await view.getByLabel("Count-in").selectOption("0");
  await view.getByRole("button", { name: "Loop bars" }).press("Enter");
  await view.getByLabel("Last bar").fill("2");
  await view.getByLabel("Last bar").press("Enter");
  await view.locator("#play button").press("Enter");
  await expect(sheet).toHaveAttribute("playing", "");
  await expect(sheet).toHaveAttribute("data-bar", /\d/);

  // One stave shown from Settings while it loops: only it is drawn, and it keeps playing.
  const firstStaves = await sheet.locator("svg g.vf-stave").count();
  await view.locator("#show").selectOption({ label: "Violin I" });
  await expect(sheet).toHaveAttribute("isolated", "");
  await expect.poll(staves).toBe(1);
  expect(await sheet.locator("svg g.vf-stave").count()).toBeLessThan(
    firstStaves,
  );
  await expect(
    sheet.getByRole("button", { name: "Show all staves" }),
  ).toBeVisible();
  await expect(view.locator("#show")).toHaveValue("0.0");
  await expect(sheet).toHaveAttribute("playing", "");

  // Every part still sounds: the cello's D3 (the lowest note of each chord) and the first violin's high notes
  // are both sent after the change, and the cursor carries on round the loop.
  const before = (await notes()).length;
  await expect(view.locator("#now")).toContainText("pass", {
    timeout: 15_000,
  });
  await expect
    .poll(async () => (await notes()).slice(before), { timeout: 10_000 })
    .toEqual(expect.arrayContaining([50]));
  const after = (await notes()).slice(before);
  expect(after.some((midi) => midi >= 67)).toBe(true);
  await expect(view.locator("#rate")).toHaveValue("100");

  // Playing straight on, a clef shows its stave alone; the same clef again, all four, still playing.
  await view.getByRole("button", { name: "Show all staves" }).press("Enter");
  await view.getByRole("button", { name: "Loop bars" }).press("Enter");
  await expect(sheet).toHaveAttribute("playing", "");
  const clef = sheet.getByRole("button", {
    name: "Show only Violin I",
    exact: true,
  });
  await expect(clef).toHaveAttribute("aria-pressed", "false");
  await pressClef(sheet, 0);
  await expect(sheet).toHaveAttribute("isolated", "");
  await expect(sheet).toHaveAttribute("playing", "");
  await expect(clef).toHaveAttribute("aria-pressed", "true");
  // With a key too, and the key stays on the clef.
  await clef.press("Enter");
  await expect(sheet).not.toHaveAttribute("isolated", "");
  await expect(clef).toBeFocused();
  await expect.poll(staves).toBe(4);
  await expect(sheet).toHaveAttribute("playing", "");

  // A bar pressed on a staff: the playing goes there, and no stave is shown alone.
  await pressBar(sheet, 2, 1);
  await expect(sheet).toHaveAttribute("data-bar", /^[12]$/);
  await expect(sheet).toHaveAttribute("playing", "");
  await expect(sheet).not.toHaveAttribute("isolated", "");

  // Every stave is named on every line of the page.
  const lines = await sheet
    .locator(".lab-sheet-clefs button")
    .count()
    .then((buttons) => buttons / 4);
  expect(lines).toBeGreaterThan(1);
  await expect.poll(() => drawnTimes(sheet, "Viola")).toBeGreaterThan(0);

  // From the Show list, then the Show all staves button.
  await view.locator("#show").selectOption({ label: "Viola" });
  await expect(sheet).toHaveAttribute("isolated", "");
  await expect.poll(staves).toBe(1);
  await sheet.getByRole("button", { name: "Show all staves" }).press("Enter");
  await expect(sheet).not.toHaveAttribute("isolated", "");
  await expect.poll(staves).toBe(4);
  await expect(view.locator("#show")).toHaveValue("");

  // Kept with the score: shown alone again next time.
  await view.locator("#show").selectOption({ label: "Cello" });
  await view.locator("#play button").press("Enter");
  await page.waitForTimeout(600); // the score's settings are kept after a short pause
  await page.reload();
  await expect(status(page)).toHaveText("running");
  const again = toolFrame(page).locator("lab-sheet");
  await toolFrame(page).locator("#scores .lab-shelf-open").press("Enter");
  await expect(again).toHaveAttribute("isolated", "");
  await expect(again).toHaveAttribute("data-staves", "1");
  await expect(toolFrame(page).locator("#show")).toHaveValue("3.0");
});

test("a piano grand staff: press one hand's clef to show its stave alone, again to show both", async ({
  page,
}) => {
  const { view, sheet, staves } = await openScore(
    page,
    library("bach-invention-4-piano.musicxml"),
  );
  await expect(sheet).toHaveAttribute("data-staves", "2");
  // The left hand (the second stave of the first line).
  await pressClef(sheet, 1);
  await expect(sheet).toHaveAttribute("isolated", "");
  await expect.poll(staves).toBe(1);
  await expect(view.locator("#show")).toHaveValue("0.1");
  await expect(view.locator("#show option")).toHaveText([
    "All staves",
    /upper staff/,
    /lower staff/,
  ]);
  await pressClef(sheet, 0);
  await expect(sheet).not.toHaveAttribute("isolated", "");
  await expect.poll(staves).toBe(2);
});

test("one-stave scores have nothing to isolate", async ({ page }) => {
  const { view, sheet } = await openScore(
    page,
    library("soldiers-joy-fiddle.musicxml"),
  );
  await expect(sheet).toHaveAttribute("data-staves", "1");
  await expect(sheet.locator(".lab-sheet-clefs button")).toHaveCount(0);
  await pressBar(sheet, 0, 2);
  await expect(view.locator("#hint")).toHaveText("Play starts from bar 2.");
  await view.locator("#advanced summary").press("Enter");
  await expect(view.getByLabel("Count-in")).toBeVisible();
  await expect(view.locator("#show")).toBeHidden();
});

/** A guitar part written twice, as notation over tab: one part, two staves. */
function guitarWithTab() {
  const notes = [
    ["E", 4, 1, 0],
    ["G", 4, 1, 3],
    ["B", 3, 2, 0],
    ["D", 4, 2, 3],
  ];
  const bar = (staff: number) =>
    notes
      .map(
        ([step, octave, string, fret]) =>
          `<note><pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>1</duration><voice>${staff}</voice><type>quarter</type><staff>${staff}</staff>${staff === 2 ? `<notations><technical><string>${string}</string><fret>${fret}</fret></technical></notations>` : ""}</note>`,
      )
      .join("");
  const measure = (n: number) =>
    `<measure number="${n}">${n === 1 ? `<attributes><divisions>1</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign><line>2</line><clef-octave-change>-1</clef-octave-change></clef><clef number="2"><sign>TAB</sign><line>5</line></clef><staff-details number="2"><staff-lines>6</staff-lines></staff-details></attributes>` : ""}${bar(1)}<backup><duration>4</duration></backup>${bar(2)}</measure>`;
  return `<?xml version="1.0" encoding="UTF-8"?><score-partwise version="3.1"><work><work-title>Guitar and tab</work-title></work><part-list><score-part id="P1"><part-name>Guitar</part-name></score-part></part-list><part id="P1">${[1, 2, 3, 4].map(measure).join("")}</part></score-partwise>`;
}

test("a guitar part with notation and tab: either stave shows alone", async ({
  page,
}) => {
  const { view, sheet, staves } = await openScore(page, {
    name: "guitar-and-tab.musicxml",
    mimeType: "application/vnd.recordare.musicxml+xml",
    buffer: Buffer.from(guitarWithTab()),
  });
  await expect(sheet).toHaveAttribute("data-staves", "2");
  await pressClef(sheet, 1);
  await expect(sheet).toHaveAttribute("isolated", "");
  await expect.poll(staves).toBe(1);
  await expect(view.locator("#show")).toHaveValue("0.1");
  // Notation and tab are the same notes twice, not two hands to switch off.
  await expect(view.locator("#parts")).toBeHidden();
  await sheet.getByRole("button", { name: "Show all staves" }).press("Enter");
  await expect.poll(staves).toBe(2);
});

test("a lesson's score page: press a clef to show its stave alone, Show all staves to bring the rest back, and a bar to go there", async ({
  page,
}) => {
  await page.goto("/lessons/new");
  await page.getByTestId("lesson-title").fill("Quartet lesson");
  await page.getByTestId("lesson-transcript").fill("First violin alone.");
  await page.getByTestId("lesson-save-raw").click();
  await expect(page.getByTestId("lesson-heading")).toHaveText("Quartet lesson");
  await page
    .getByTestId("score-file")
    .setInputFiles(library("mozart-eine-kleine-nachtmusik-quartet.musicxml"));
  await expect(page.getByTestId("score-frame")).toHaveAttribute(
    "data-state",
    "shown",
    { timeout: 20_000 },
  );
  const score = page.frameLocator('[data-testid="score-frame"]');
  const body = score.locator("body");
  await expect(body).toHaveAttribute("data-staves", "4");

  await score.locator("#count").uncheck();
  await score.locator("#play").press("Enter");
  await expect(body).toHaveAttribute("data-playing", "true");
  await expect(body).toHaveAttribute("data-bar", /./);
  await glideOver(page);
  await pressClef(score.locator("body"), 2);
  await expect(body).toHaveAttribute("data-isolated", "2");
  await expect(body).toHaveAttribute("data-staves", "1");
  await expect(body).toHaveAttribute("data-playing", "true");
  await expect(score.locator("#show-all")).toBeVisible();
  await expect(body).toHaveAttribute("data-bar", /^[2-9]/, {
    timeout: 15_000,
  });
  await glideOver(page);
  await score.locator("#show-all").click();
  await expect(body).toHaveAttribute("data-isolated", "all");
  await expect(body).toHaveAttribute("data-staves", "4");
  // Back to the first bar, still playing; stopped, Play starts from the bar pressed.
  await pressBar(body, 1, 1);
  await expect(body).toHaveAttribute("data-bar", /^[12]$/);
  await expect(body).toHaveAttribute("data-playing", "true");
  await score.locator("#play").press("Enter");
  await pressBar(body, 1, 2);
  await expect(score.locator("#from")).toHaveValue("2");
});

// While a score plays, the page glides to each new line: a press then goes down on one clef and comes up over another
// (GitHub, 31 December 2026; a finger is down for about a tenth of a second, and the glide is 260 pixels).
test("a press on a lesson's score counts for what was under the finger as it went down, when the page moves meanwhile", async ({
  page,
}) => {
  await page.goto("/lessons/new");
  await page.getByTestId("lesson-title").fill("Quartet lesson");
  await page.getByTestId("lesson-transcript").fill("First violin alone.");
  await page.getByTestId("lesson-save-raw").click();
  await page
    .getByTestId("score-file")
    .setInputFiles(library("mozart-eine-kleine-nachtmusik-quartet.musicxml"));
  await expect(page.getByTestId("score-frame")).toHaveAttribute(
    "data-state",
    "shown",
    { timeout: 20_000 },
  );
  const score = page.frameLocator('[data-testid="score-frame"]');
  const body = score.locator("body");
  const clef = (index: number) =>
    score.locator(".lab-sheet-clefs button:not([aria-hidden])").nth(index);
  /** Press the middle of `box`, and move the page by `by` before letting go. */
  const press = async (
    box: { x: number; y: number; width: number; height: number },
    by: number,
  ) => {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    // Moved, and drawn where it is now: a finger never comes up within the same frame.
    const moved = await page.evaluate(async (top) => {
      const from = scrollY;
      scrollBy({ top, behavior: "instant" });
      for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
      return scrollY - from;
    }, by);
    expect(moved).toBe(by);
    await page.mouse.up();
  };
  // First the frame: what is off the screen in one stands still in Chrome.
  const shown = page.getByTestId("score-frame");
  await shown.evaluate((frame) => frame.scrollIntoView({ block: "start" }));
  const [viola, violin] = [await clef(2).boundingBox(), await clef(1).boundingBox()];
  const apart = Math.round(viola!.y - violin!.y);

  // Down on the second violin's clef, up over the one beside it.
  await press(violin!, apart);
  await expect(body).toHaveAttribute("data-isolated", "1");
  await expect(body).toHaveAttribute("data-staves", "1");
  await score.locator("#show-all").click();
  await expect(body).toHaveAttribute("data-staves", "4");

  // Down on bar 2, up over another line: Play starts from bar 2.
  const bar = () =>
    score.locator("svg").first().evaluate((element) => {
      const staves = [...element.querySelectorAll("g.vf-stave")].map((g) =>
        g.getBoundingClientRect(),
      );
      const { left, top, width, height } = staves
        .filter((one) => Math.abs(one.top - staves[0]!.top) < 2)
        .sort((a, b) => a.left - b.left)[1]!;
      return { x: left, y: top, width, height };
    });
  await shown.evaluate((frame) => frame.scrollIntoView({ block: "start" }));
  const inFrame = await bar();
  const frame = (await shown.boundingBox())!;
  await press(
    { ...inFrame, x: inFrame.x + frame.x + 1, y: inFrame.y + frame.y + 1 },
    2 * apart,
  );
  await expect(score.locator("#from")).toHaveValue("2");
});
