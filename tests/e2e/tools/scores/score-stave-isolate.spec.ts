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
 * One stave on its own (Bryan, 10 December: "If there are multiple staves I should be able to click one
 * that I want to isolate. Then it should hide the rest while still playing their audio."). Tapping a stave
 * draws only it; every part's notes are still sent to the sound, and the cursor and loop carry on. A tap
 * on it again, Show all staves, or the Show list in Settings brings the rest back.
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

/**
 * Tap the `index`th stave (top to bottom) of the score's first line, on its first bar. OpenSheetMusicDisplay
 * doesn't draw staves in that order, so it's found by where it is. The tap is sent at that point on the
 * screen (the score works out the stave from it), wherever its box is scrolled to.
 */
async function tapStave(score: Locator, index: number) {
  await score
    .locator("svg")
    .first()
    .evaluate((element, index) => {
      const staves = [...element.querySelectorAll("g.vf-stave")].map((g) => ({
        g,
        box: g.getBoundingClientRect(),
      }));
      const left = Math.min(...staves.map(({ box }) => box.left));
      const first = staves
        .filter(({ box }) => box.left - left < 4)
        .sort((a, b) => a.box.top - b.box.top);
      const { g, box } = first[index]!;
      g.dispatchEvent(
        new MouseEvent("click", {
          bubbles: true,
          clientX: box.left + Math.min(40, box.width / 3),
          clientY: box.top + box.height / 2,
        }),
      );
    }, index);
}

test("a quartet: tap a stave to show it alone while all four parts play on, then show them all again", async ({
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

  // While it loops a tap is for the loop's bars, so one stave is shown from Settings: only it is drawn,
  // and it keeps playing.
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

  // Playing straight on, a tap on a stave shows it alone; the same stave again, all four, still playing.
  await view.getByRole("button", { name: "Show all staves" }).press("Enter");
  await view.getByRole("button", { name: "Loop bars" }).press("Enter");
  await expect(sheet).toHaveAttribute("playing", "");
  await tapStave(sheet, 0);
  await expect(sheet).toHaveAttribute("isolated", "");
  await expect(sheet).toHaveAttribute("playing", "");
  await tapStave(sheet, 0);
  await expect(sheet).not.toHaveAttribute("isolated", "");
  await expect.poll(staves).toBe(4);
  await expect(sheet).toHaveAttribute("playing", "");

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

test("a piano grand staff: tap one hand's stave to show it alone, again to show both", async ({
  page,
}) => {
  const { view, sheet, staves } = await openScore(
    page,
    library("bach-invention-4-piano.musicxml"),
  );
  await expect(sheet).toHaveAttribute("data-staves", "2");
  // The left hand (the second stave of the first line).
  await tapStave(sheet, 1);
  await expect(sheet).toHaveAttribute("isolated", "");
  await expect.poll(staves).toBe(1);
  await expect(view.locator("#show")).toHaveValue("0.1");
  await expect(view.locator("#show option")).toHaveText([
    "All staves",
    /upper staff/,
    /lower staff/,
  ]);
  await tapStave(sheet, 0);
  await expect(sheet).not.toHaveAttribute("isolated", "");
  await expect.poll(staves).toBe(2);
});

test("one-stave scores have nothing to isolate", async ({ page }) => {
  const { view, sheet } = await openScore(
    page,
    library("soldiers-joy-fiddle.musicxml"),
  );
  await expect(sheet).toHaveAttribute("data-staves", "1");
  await tapStave(sheet, 0);
  await expect(sheet).not.toHaveAttribute("isolated", "");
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
  await tapStave(sheet, 1);
  await expect(sheet).toHaveAttribute("isolated", "");
  await expect.poll(staves).toBe(1);
  await expect(view.locator("#show")).toHaveValue("0.1");
  // Notation and tab are the same notes twice, not two hands to switch off.
  await expect(view.locator("#parts")).toBeHidden();
  await sheet.getByRole("button", { name: "Show all staves" }).press("Enter");
  await expect.poll(staves).toBe(2);
});

test("a lesson's score page: tap a stave to show it alone, Show all staves to bring the rest back", async ({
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
  await tapStave(score.locator("body"), 2);
  await expect(body).toHaveAttribute("data-isolated", "2");
  await expect(body).toHaveAttribute("data-staves", "1");
  await expect(body).toHaveAttribute("data-playing", "true");
  await expect(score.locator("#show-all")).toBeVisible();
  await expect(body).toHaveAttribute("data-bar", /^[2-9]/, {
    timeout: 15_000,
  });
  await score.locator("#show-all").click();
  await expect(body).toHaveAttribute("data-isolated", "all");
  await expect(body).toHaveAttribute("data-staves", "4");
  await score.locator("#play").press("Enter");
});
