import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import type {} from "../../../../packages/sdk/src/index"; // window.lab typing
import { status, toolFrame } from "../../helpers";

// Groove Pads (templates/groove-pads.html). Gathered from friction-rhythm.spec.ts on 20 December 2026 (the
// friction pass on the rhythm tools: one primary action on the first screen and the flows that changed).

async function openTemplate(page: Page, file: string, title: string) {
  await page.goto(`/templates/${file}/edit`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(status(page)).toHaveText("running");
  return toolFrame(page);
}
const sandboxFrame = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run"))!;

/** The tool's first screen at 1280×800: Advanced closed and every select labelled (Start in view: usability.spec.ts). */
async function firstScreen(page: Page, file: string, title: string) {
  await page.setViewportSize({ width: 1280, height: 800 });
  const frame = await openTemplate(page, file, title);
  // Settings closed, where the tool has any (the rhythm tools show them all).
  if (await frame.locator("details#advanced").count()) {
    await expect(frame.locator("details#advanced")).not.toHaveAttribute("open");
    await expect(frame.locator("details#advanced > summary")).toHaveText(
      "Settings",
    );
  }
  // Every select has a label.
  const unlabelled = await sandboxFrame(page).evaluate(() =>
    [...document.querySelectorAll("select")]
      .filter((s) => !s.labels?.length && !s.getAttribute("aria-label"))
      .map((s) => s.id),
  );
  expect(unlabelled).toEqual([]);
  return frame;
}

// Retried like the other specs' openAdvanced: a click that lands while the tool is still settling can leave it closed.
const openAdvanced = async (frame: ReturnType<typeof toolFrame>) => {
  const details = frame.locator("details#advanced");
  await expect(async () => {
    if ((await details.getAttribute("open")) === null)
      await details.locator("summary").click();
    await expect(details).toHaveAttribute("open", "", { timeout: 1_000 });
  }).toPass();
};

test("groove pads first screen: Play up top, Tap tempo named, no drop-out pad until a drop-out is chosen; an edited pattern comes back after loading a preset", async ({
  page,
}) => {
  const frame = await firstScreen(page, "groove-pads", "Groove Pads");
  await expect(frame.locator("lab-tempo .lab-tempo-tap")).toHaveText(
    "Tap tempo",
  );
  await expect(frame.locator("#save-midi")).toBeHidden();
  await expect(frame.locator("#dropout")).toHaveValue("off");
  await expect(frame.locator("#tap")).toBeHidden();
  await expect(frame.locator("#drift")).toBeHidden();
  await frame.locator("#dropout").selectOption("2-2");
  await expect(frame.locator("#tap")).toHaveText("Tap the beat (Space)");
  await expect(frame.locator("#drift")).toBeVisible();
  await frame.locator("#dropout").selectOption("off");
  await expect(frame.locator("#tap")).toBeHidden();

  // Restores an edited pattern after loading a preset.
  const kick = frame.locator('.lab-pad[data-row="0"][data-step="1"]');
  const picker = frame.locator("#preset");
  const undo = frame.getByRole("button", { name: "Undo groove load" });

  await expect(undo).toBeHidden();
  // Press, not click: under load a click can reach the frame before the app page's scroll does.
  await kick.press("Enter");
  await expect(kick).toHaveAttribute("aria-pressed", "true");
  await picker.selectOption("funk");
  await expect(frame.locator("#groove-status")).toHaveText("Funk loaded.");
  await expect(kick).toHaveAttribute("aria-pressed", "false");
  await expect(picker).toHaveValue("");

  await undo.press("Enter");
  await expect(kick).toHaveAttribute("aria-pressed", "true");
  await expect(frame.locator("#groove-status")).toHaveText(
    "Previous pattern restored.",
  );
  await expect(picker).toBeFocused();
  await expect
    .poll(() =>
      sandboxFrame(page).evaluate(async () => {
        const saved = await window.lab.load<{ pattern: number[][] }>();
        return saved?.pattern[0]?.[1];
      }),
    )
    .toBe(1);

  await picker.selectOption("funk");
  // Press, not click: the drop-out pad above came and went, and a click can land on the frame's old picture.
  await kick.press("Enter");
  await expect(undo).toBeHidden();
  await expect(frame.locator("#groove-status")).toBeEmpty();
});

test("groove pads: a pattern of 1, 2 or 4 bars, each shown and changed on its own; the pads follow the playing bar until a bar is picked", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const frame = await openTemplate(page, "groove-pads", "Groove Pads");
  const tool = sandboxFrame(page);
  const bars = frame.locator("#bars");
  const bar = (n: number) =>
    frame.getByRole("button", { name: `Bar ${n}`, exact: true });
  const kick2 = frame.locator('.lab-pad[data-row="0"][data-step="1"]');
  const kicks = () =>
    tool.evaluate("pattern.map((rows) => rows[0][1])") as Promise<number[]>;
  await expect(bars).toHaveValue("1");
  await expect(frame.locator("#pager")).toBeHidden();

  // Longer: the new bars repeat what is there, and each is then its own.
  await kick2.press("Enter");
  await bars.selectOption("4");
  expect(await kicks()).toEqual([1, 1, 1, 1]);
  await bar(3).press("Enter");
  await expect(bar(3)).toHaveAttribute("aria-pressed", "true");
  await expect(frame.locator("#follow")).not.toBeChecked();
  await kick2.press("Enter"); // on to accent
  expect(await kicks()).toEqual([1, 1, 2, 1]);
  await bar(1).press("Enter");
  await expect(kick2).toHaveClass(/v1/);

  // Shorter keeps the first bars; longer again brings the changed one back.
  await bars.selectOption("2");
  await expect(bar(3)).toBeHidden();
  await bars.selectOption("4");
  expect(await kicks()).toEqual([1, 1, 2, 1]);

  // It is saved with all its bars, and opens with them.
  await expect
    .poll(() =>
      tool.evaluate(async () => {
        const saved = await window.lab.load<{
          pattern: number[][];
          moreBars: number[][][];
          bars: string;
        }>();
        return [
          saved?.bars,
          saved?.pattern[0]?.[1],
          saved?.moreBars.map((rows) => rows[0]?.[1]),
        ];
      }),
    )
    .toEqual(["4", 1, [1, 2, 1]]);
  await page.reload();
  await expect(status(page)).toHaveText("running");
  await expect(bars).toHaveValue("4");
  await bar(3).press("Enter");
  await expect(kick2).toHaveClass(/v2/);

  // Copy puts this bar in every bar; a groove load fills them all; both can be undone.
  await openAdvanced(frame);
  await frame
    .getByRole("button", { name: "Copy Bar 3 to all bars" })
    .press("Enter");
  const after = sandboxFrame(page);
  const now = () =>
    after.evaluate("pattern.map((rows) => rows[0][1])") as Promise<number[]>;
  expect(await now()).toEqual([2, 2, 2, 2]);
  await frame.getByRole("button", { name: "Undo copy" }).press("Enter");
  expect(await now()).toEqual([1, 1, 2, 1]);
  await frame.locator("#preset").selectOption("funk");
  expect(await after.evaluate("pattern.length")).toBe(4);
  expect(await now()).toEqual([0, 0, 0, 0]);

  // The pads follow the playing bar until a bar is picked. Bar 3 was picked above, so following is
  // turned back on first.
  await frame.locator("#follow").check();
  await frame.locator("#bars").selectOption("2");
  await frame.locator("lab-tempo input[type=range]").fill("200");
  const play = frame.locator("lab-play-button button");
  await play.press("Enter");
  await expect(bar(2)).toHaveClass(/playing/, { timeout: 10_000 });
  await expect(bar(2)).toHaveAttribute("aria-pressed", "true");
  await expect(bar(1)).toHaveClass(/playing/, { timeout: 5_000 });
  await expect(bar(1)).toHaveAttribute("aria-pressed", "true");
  await bar(1).press("Enter");
  await expect(bar(2)).toHaveClass(/playing/, { timeout: 5_000 });
  await expect(bar(1)).toHaveAttribute("aria-pressed", "true");
  await frame.locator("#follow").check();
  await expect(bar(2)).toHaveAttribute("aria-pressed", "true", {
    timeout: 5_000,
  });
  await play.press("Enter");
  await expect(frame.locator("#bar-pick .playing")).toHaveCount(0);
});

test("groove pads: a one-bar pattern saved before version 9 still opens", async ({
  page,
}) => {
  await openTemplate(page, "groove-pads", "Groove Pads");
  await sandboxFrame(page).evaluate(
    "lab.save({ pattern: Array.from({ length: 10 }, (_, r) => Array.from({ length: 16 }, (_, s) => (s === r ? 2 : 0))), swing: 20, bpm: 90, dropout: 'off' })",
  );
  await page.waitForTimeout(1_000);
  await page.reload();
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await expect(frame.locator("#bars")).toHaveValue("1");
  await expect(
    frame.locator('.lab-pad[data-row="3"][data-step="3"]'),
  ).toHaveClass(/v2/);
  await frame.locator("#bars").selectOption("2");
  expect(
    await sandboxFrame(page).evaluate("sameRows(pattern[0], pattern[1])"),
  ).toBe(true);
});

test.describe("groove pads on a touch screen", () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });
  test("every drum's steps can be shown, and nothing names Space", async ({
    page,
  }) => {
    await page.goto("/templates/groove-pads");
    const frame = toolFrame(page);
    for (const id of ["#preset", "#bars", "#swing", "#dropout"])
      await expect(frame.locator(id)).toBeVisible();
    await frame.locator("#dropout").selectOption("3-1");
    await expect(frame.locator("#tap")).toHaveText("Tap the beat");
    await frame.getByRole("button", { name: "Crash", exact: true }).tap();
    await expect(
      frame.locator('.lab-pad[data-row="9"][data-step="0"]'),
    ).toBeVisible();
  });
});

// A tool never changes height while it's used (Bryan, 20 December 2026).
test("what a save says fits in the room kept for it, so the tool keeps its height in a narrow frame", async ({
  page,
}) => {
  await page.goto("/templates/groove-pads");
  const frame = toolFrame(page);
  await openAdvanced(frame);
  const row = frame.locator(".save:has(#save-midi)");
  const said = frame.locator("#save-status");
  const height = () => row.evaluate((el) => el.getBoundingClientRect().height);
  for (const width of [560, 420, 300]) {
    await row.evaluate((el, px) => {
      el.style.maxWidth = `${px}px`;
      el.querySelector("#save-status")!.textContent = "";
    }, width);
    const empty = await height();
    const download = page.waitForEvent("download");
    await frame.locator("#save-midi").press("Enter");
    await download;
    await expect(said).toHaveText("Saved Groove at 70 BPM.mid.");
    expect(await height(), `${width} px wide`).toBe(empty);
  }
});

test("groove pads saves four bars as MIDI and as audio, only after the musician says Save", async ({
  page,
}) => {
  const frame = await openTemplate(page, "groove-pads", "Groove Pads");
  const dialog = page.getByTestId("confirm-dialog");
  await openAdvanced(frame);
  await frame.locator("#save-midi").click();
  await expect(dialog.getByRole("heading")).toHaveText(
    "Save Groove at 70 BPM.mid?",
  );
  await expect(dialog).toContainText("“Groove Pads” wants to save a MIDI file");
  await page.getByTestId("confirm-cancel").click();
  await expect(frame.locator("#save-status")).toHaveText("Not saved.");

  await page.waitForTimeout(2_100);
  await frame.locator("#save-midi").click();
  let download = page.waitForEvent("download");
  await page.getByTestId("confirm-ok").click();
  const midi = await download;
  expect(midi.suggestedFilename()).toBe("Groove at 70 BPM.mid");
  const midiBytes = readFileSync(await midi.path());
  expect(midiBytes.subarray(0, 4).toString("latin1")).toBe("MThd");
  await expect(frame.locator("#save-status")).toHaveText(
    "Saved Groove at 70 BPM.mid.",
  );

  await frame.locator("#save-wav").click();
  await expect(dialog.getByRole("heading")).toHaveText(
    "Save Groove at 70 BPM.wav?",
    { timeout: 20_000 },
  );
  download = page.waitForEvent("download");
  await page.getByTestId("confirm-ok").click();
  const wav = readFileSync(await (await download).path());
  expect(wav.subarray(0, 4).toString("latin1")).toBe("RIFF");
  expect(wav.subarray(8, 12).toString("latin1")).toBe("WAVE");
  // The whole groove is in it, not only its first moment: the fourth bar (from 10.3 s at 70 BPM) has sound.
  const byteRate = wav.readUInt32LE(28);
  expect(
    wav
      .subarray(44 + byteRate * 11, 44 + byteRate * 13)
      .some((byte) => byte !== 0),
  ).toBe(true);
});
