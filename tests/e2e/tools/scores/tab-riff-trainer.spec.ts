import { ENABLE_TAB_RIFF_TRAINER } from "../../../../templates/feature-flags";
import { expect, test, type Page } from "@playwright/test";
import type {} from "../../../../packages/sdk/src/index"; // window.lab typing
import { status, toolFrame } from "../../helpers";

// Tab Riff Trainer: a riff from tab, looped, with Speed up.

const sandboxFrame = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run"))!;

async function openTool(page: Page, file: string, title: string) {
  await page.goto(`/templates/${file}/edit`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(status(page)).toHaveText("running");
  return toolFrame(page);
}

test("the tab riff trainer has no Advanced section, its Start becomes Stop and back, and Speed up and its settings change from the next loop, playing on (bug hunt batch 9)", async ({
  page,
}) => {
  test.skip(
    !ENABLE_TAB_RIFF_TRAINER,
    "Tab Riff Trainer is off in the default build",
  );
  test.setTimeout(60_000);
  const frame = await openTool(page, "tab-riff-trainer", "Tab Riff Trainer");
  await expect(frame.locator("#advanced")).toHaveCount(0);
  await expect(page.getByTestId("excerpt-picker")).toBeVisible();
  const start = frame.locator("#start");
  await frame.locator("#tone").selectOption("off");
  await start.press("Enter");
  await expect(start).toHaveText("Stop");
  await expect(start).toHaveAttribute("aria-pressed", "true");
  await expect(frame.locator("#status")).toContainText("Loop 1 at 70 BPM", {
    timeout: 6_000,
  });
  await start.click();
  await expect(start).toHaveText("Start");
  await expect(start).toHaveAttribute("aria-pressed", "false");
  expect(await sandboxFrame(page).evaluate("lab.clock.running")).toBe(false);
  await expect(frame.locator("lab-tab .lab-tab-active")).toHaveCount(0);

  // Speed up and its settings, changed while it plays.
  const sandbox = sandboxFrame(page);
  await frame.locator("#tone").selectOption("off");
  // One bar, looped fast, so loops come quickly.
  await sandbox.evaluate(
    `(() => { loop = { from: 0, to: 0 }; const t = document.getElementById("tempo"); t.value = 160; t.dispatchEvent(new Event("change")); })()`,
  );
  await start.press("Enter");
  await expect(frame.locator("#status")).toContainText("Loop 2 at 160 BPM", {
    timeout: 10_000,
  });
  // Speed up, turned on while it plays: 2 BPM every loop.
  await frame.locator("#speedup").selectOption("2x1");
  await expect(frame.locator("#status")).toContainText(/at 166 BPM/, {
    timeout: 15_000,
  });
  const loopNumber = async () =>
    Number(
      /Loop (\d+)/.exec(
        (await frame.locator("#status").textContent()) ?? "",
      )![1],
    );
  const before = await loopNumber();
  expect(before).toBeGreaterThanOrEqual(4); // it never started again from Loop 1
  // Another pace, picked while it plays, is followed from the next loops.
  await frame.locator("#speedup").selectOption("5x2");
  await expect
    .poll(loopNumber, { timeout: 15_000 })
    .toBeGreaterThan(before + 4);
  expect(await loopNumber()).toBeGreaterThan(before);
  expect(await sandbox.evaluate("lab.clock.running")).toBe(true);
  // Off again: the tempo stays where it got to.
  await frame.locator("#speedup").selectOption("");
  const reached = await loopNumber();
  const bpm = () =>
    sandbox.evaluate('document.getElementById("tempo").value * 1');
  const tempo = await bpm();
  expect(tempo).toBeGreaterThan(170);
  await expect
    .poll(loopNumber, { timeout: 10_000 })
    .toBeGreaterThan(reached + 1);
  expect(await bpm()).toBe(tempo);
  await start.click();
  await expect(start).toHaveText("Start");
});

// Small usability fixes from the UX research of 7 December 2026 (ux-research/RANKED.md, section E).
test("the import form starts at the first bars with notes and says when the chosen bars are empty", async ({
  page,
}) => {
  await page.goto("/templates/tab-riff-trainer");
  await page.getByTestId("excerpt-paste").click();
  await page
    .getByTestId("excerpt-paste-text")
    .fill(
      [
        "e|-------|-------|--3----|",
        "B|-------|-------|-------|",
        "G|-------|-------|-------|",
        "D|-------|-------|-------|",
        "A|-------|-------|-------|",
        "E|-------|-------|-------|",
      ].join("\n"),
    );
  await page.getByTestId("excerpt-paste-read").click();
  // Bars 1 and 2 are empty: it starts at bar 3.
  await expect(
    page.getByTestId("excerpt-from").locator("option:checked"),
  ).toHaveText("3");
  await expect(page.getByTestId("excerpt-empty")).toHaveCount(0);
  await page.getByTestId("excerpt-to").selectOption({ label: "1" });
  await expect(page.getByTestId("excerpt-save")).toBeDisabled();
  await expect(page.getByTestId("excerpt-empty")).toHaveText(
    "Bars 1–1 have no notes in this part: choose other bars.",
  );
});
