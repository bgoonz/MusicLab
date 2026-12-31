import { join } from "node:path";
import { ENABLE_TAB_RIFF_TRAINER } from "../../../../templates/feature-flags";
import { expect, test, type FrameLocator, type Page } from "@playwright/test";
import type {} from "../../../../packages/sdk/src/index"; // window.lab typing
import { toolFrame } from "../../helpers";

// Tab Riff Trainer's own tabs (Bryan, 19 December 2026): press the neck and the tab grows, a note at a time,
// as long as you like; press a note to set its length; open a file with one button.

test.skip(
  !ENABLE_TAB_RIFF_TRAINER,
  "Tab Riff Trainer is off in the default build",
);

type LabTab = HTMLElement & {
  notes: unknown[];
  bars: number;
  text(notes: unknown[], options: { bar: number }): string;
};
const text = (frame: FrameLocator) =>
  frame
    .locator("#tab")
    .evaluate((tab) => (tab as LabTab).text((tab as LabTab).notes, { bar: 4 }));

async function open(page: Page) {
  await page.goto("/templates/tab-riff-trainer");
  const frame = toolFrame(page);
  await expect(frame.locator("lab-tab .lab-tab-note").first()).toBeVisible({
    timeout: 15_000,
  });
  return frame;
}
const write = (frame: FrameLocator) =>
  frame.getByRole("button", { name: "Write my own" }).press("Enter");
/** Press the neck: string 0 is the lowest. */
const fret = (frame: FrameLocator, string: number, number: number) =>
  frame
    .locator(
      `lab-fretboard .lab-fret[data-string="${string}"][data-fret="${number}"]`,
    )
    .press("Enter");
const length = (frame: FrameLocator, name: string) =>
  frame.locator("#lengths").getByRole("button", { name }).press("Enter");
/** Press a note in the tab where a finger would. */
async function pick(frame: FrameLocator, index: number) {
  const number = frame.locator("lab-tab .lab-tab-note text").nth(index);
  await number.scrollIntoViewIfNeeded();
  const { x, y, width, height } = (await number.boundingBox())!;
  await number.page().mouse.click(x + width / 2, y + height / 2);
}

test("pressing the neck writes the tab, bar after bar, and plays nothing", async ({
  page,
}) => {
  const frame = await open(page);
  await write(frame);
  await expect(frame.locator("lab-tab .lab-tab-note")).toHaveCount(0);
  await expect(frame.locator("#status")).toContainText("press the neck");
  await fret(frame, 1, 0);
  await fret(frame, 1, 3);
  await length(frame, "Quarter");
  await fret(frame, 2, 2);
  await frame.locator("#rest").press("Enter");
  await expect.poll(() => text(frame)).toBe("0@5:1/2 3@5:1/2 2@4 z");
  // On and on: 40 more quarters make ten more bars, and the place to write stays in view.
  for (let i = 0; i < 40; i++) await fret(frame, 3, i % 5);
  const tab = frame.locator("#tab");
  expect(await tab.evaluate((el) => (el as LabTab).notes.length)).toBe(44);
  expect(await tab.evaluate((el) => (el as LabTab).bars)).toBeGreaterThan(10);
  await expect
    .poll(() =>
      tab.evaluate((el) => {
        const box = el.getBoundingClientRect();
        const at = el.querySelector(".lab-tab-column")!.getBoundingClientRect();
        return at.top >= box.top - 12 && at.bottom <= box.bottom + 12;
      }),
    )
    .toBe(true);
  await expect(frame.locator("#start")).toHaveText("Start");
  expect(await tab.evaluate(() => window.lab.clock.running)).toBe(false);
});

test("a note pressed in the tab gets its length, fret, chord and technique changed, or goes", async ({
  page,
}) => {
  const frame = await open(page);
  await write(frame);
  await fret(frame, 1, 0);
  await fret(frame, 1, 3);
  await fret(frame, 2, 2);

  // The 0 on the A string becomes a dotted quarter.
  await pick(frame, 0);
  await expect(frame.locator("#status")).toHaveText("Change this note.");
  await length(frame, "Quarter");
  await length(frame, "Dotted");
  await expect.poll(() => text(frame)).toBe("0@5:3/2 3@5:1/2 2@4:1/2");
  // Another fret, played another way.
  await fret(frame, 1, 5);
  await frame.locator("#technique").selectOption("hammer");
  await expect.poll(() => text(frame)).toBe("5@5h:3/2 3@5:1/2 2@4:1/2");
  // Chord joins another string to it.
  await frame.locator("#chord").press("Enter");
  await fret(frame, 2, 7);
  await expect.poll(() => text(frame)).toContain("7@4");
  expect((await text(frame)).split(" ")).toHaveLength(3);
  await frame.locator("#undo").press("Enter");
  await expect.poll(() => text(frame)).toBe("5@5h:3/2 3@5:1/2 2@4:1/2");

  await pick(frame, 1);
  await frame.locator("#erase").press("Enter");
  await expect.poll(() => text(frame)).toBe("5@5h:3/2 2@4:1/2");
  await frame.locator("#undo").press("Enter");
  await expect.poll(() => text(frame)).toBe("5@5h:3/2 3@5:1/2 2@4:1/2");
  // Done: the next press writes on at the end again.
  await pick(frame, 0);
  await frame.locator("#done").press("Enter");
  await fret(frame, 5, 1);
  await expect.poll(() => text(frame)).toBe("5@5h:3/2 3@5:1/2 2@4:1/2 1@1:1/2");
});

test("a tab is kept as it's written, and a copy of a riff goes on from its end", async ({
  page,
}) => {
  let frame = await open(page);
  await frame.locator("#copy").press("Enter");
  await expect(frame.locator("#riff option:checked")).toHaveText(
    "A minor pentatonic, box 1 (my copy)",
  );
  await fret(frame, 3, 9);
  await expect
    .poll(() => text(frame))
    .toMatch(/^5@6:1\/2 .* 7@3:1\/2 \| 9@3:1\/2$/);
  // Saving goes through the app; give it a moment, then come back.
  await page.waitForTimeout(1500);
  frame = await open(page);
  await expect(frame.locator("#riff option:checked")).toHaveText(
    "A minor pentatonic, box 1 (my copy)",
  );
  await expect.poll(() => text(frame)).toMatch(/\| 9@3:1\/2$/);
});

const fixture = (name: string) =>
  join(import.meta.dirname, "../../..", "..", "apps/web/src/excerpts/fixtures", name);

test("Open a file uses a short file at once, asks which part of a bigger one, and says why one can't be read", async ({
  page,
}) => {
  const frame = await open(page);
  const choosing = page.waitForEvent("filechooser");
  await frame.getByRole("button", { name: "Open a file" }).click();
  await (await choosing).setFiles(fixture("melody.musicxml"));
  await expect(frame.locator("#riff")).toHaveValue("score", {
    timeout: 15_000,
  });
  await expect(frame.locator("#start")).toBeEnabled();

  await frame.locator("#file").setInputFiles({
    name: "holiday.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Dear diary, no music today."),
  });
  await expect(frame.locator("#status")).not.toContainText(/^Reading|^Tap/);
  await expect(page.getByTestId("excerpt-form")).toBeHidden();

  await frame.locator("#file").setInputFiles(fixture("riff.gp5"));
  await expect(page.getByTestId("excerpt-form")).toBeVisible();
  await expect(page.getByTestId("excerpt-form")).toBeInViewport();
  await page.getByTestId("excerpt-save").click();
  await expect(frame.locator("#riff option:checked")).toContainText("bars 1", {
    timeout: 15_000,
  });
});

test("a file dropped on the tool opens", async ({ page }) => {
  const frame = await open(page);
  await frame.locator("#app").evaluate((app) => {
    const data = new DataTransfer();
    data.items.add(
      new File(
        [
          "e|-----------------|\nB|-----------------|\nG|-----------------|\nD|-----------------|\nA|-----0---2---3---|\nE|-3---------------|\n",
        ],
        "line.txt",
      ),
    );
    for (const type of ["dragover", "drop"])
      app.dispatchEvent(
        new DragEvent(type, { bubbles: true, dataTransfer: data }),
      );
  });
  await expect(frame.locator("#riff")).toHaveValue("score", {
    timeout: 15_000,
  });
  await expect(frame.locator("lab-tab .lab-tab-note")).toHaveCount(4);
});
