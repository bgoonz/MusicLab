import { expect, test } from "@playwright/test";
import { runTool, toolFile, toolFrame } from "./helpers";

// Small usability fixes from the UX research of 7 December 2026 (ux-research/RANKED.md, section E).

test("<lab-tempo>: type a tempo, hold + to repeat, and tap tempo counts on press", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "tempo-quick",
      `<lab-tempo id="t" value="100" min="40" max="240"></lab-tempo>`,
    ),
  );
  const frame = toolFrame(page);
  const number = frame.locator("#t .lab-tempo-number");
  await expect(number).toHaveValue("100");
  // Typed: takes effect on Enter, clamped to the range; Escape puts the value back.
  await number.fill("132");
  await number.press("Enter");
  await expect(number).toHaveValue("132");
  await number.fill("999");
  await number.press("Enter");
  await expect(number).toHaveValue("240");
  await number.fill("55");
  await number.press("Escape");
  await expect(number).toHaveValue("240");
  // A click on − steps once; a held + keeps going.
  await frame.getByRole("button", { name: "Slower" }).click();
  await expect(number).toHaveValue("239");
  await number.fill("100");
  await number.press("Enter");
  const faster = frame.getByRole("button", { name: "Faster" });
  await faster.hover();
  await page.mouse.down();
  await page.waitForTimeout(1200);
  await page.mouse.up();
  expect(Number(await number.inputValue())).toBeGreaterThan(105);
  // Tap tempo: presses 500 ms apart read as 120 from the third.
  const tap = frame.getByRole("button", { name: "Tap tempo" });
  await number.fill("80");
  await number.press("Enter");
  await tap.hover();
  for (let i = 0; i < 4; i++) {
    await page.mouse.down();
    await page.mouse.up();
    if (i < 3) await page.waitForTimeout(500);
  }
  expect(Math.abs(Number(await number.inputValue()) - 120)).toBeLessThanOrEqual(
    10,
  );
});

test("<lab-play-button> says Play or Stop without a pressed state; pads keep focus and name accents", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "play-pads",
      `<lab-play-button id="p"></lab-play-button><lab-pads id="pads" rows="Snare" steps="4"></lab-pads>`,
    ),
  );
  const frame = toolFrame(page);
  const play = frame.locator("#p button");
  await expect(play).toHaveAttribute("aria-label", "Play");
  await expect(play).not.toHaveAttribute("aria-pressed", /.*/);
  const pad = frame.getByRole("button", { name: "Snare step 1" });
  await pad.focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("Space");
  const accent = frame.getByRole("button", { name: "Snare step 1, accent" });
  await expect(accent).toBeFocused();
  await expect(accent).toHaveAttribute("aria-pressed", "true");
});

test("<lab-pads> moves the playhead across uneven rows and clears it on demand", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile("pad-playhead", '<lab-pads id="pads" rows="Kick,Snare"></lab-pads>'),
  );
  const pads = toolFrame(page).locator("#pads");
  const lit = pads.locator(".lab-pad.now");
  await pads.evaluate((element) => {
    const grid = element as HTMLElement & {
      value: number[][];
      highlight(step: number): void;
    };
    grid.value = [[0, 0], [0]];
    grid.highlight(0);
  });
  await expect(lit).toHaveCount(2);
  await pads.evaluate((element) =>
    (element as HTMLElement & { highlight(step: number): void }).highlight(1),
  );
  await expect(lit).toHaveCount(1);
  await expect(lit).toHaveAttribute("data-step", "1");
  await pads.evaluate((element) =>
    (element as HTMLElement & { clear(): void }).clear(),
  );
  await expect(lit).toHaveCount(0);
});

test("a skip link takes the keyboard straight to the tool, and full screen exits as Exit full screen", async ({
  page,
}) => {
  await page.goto("/practice/interval-ear-training");
  await expect(toolFrame(page).locator("body")).not.toBeEmpty();
  await page.keyboard.press("Tab");
  const skip = page.getByTestId("skip-link");
  await expect(skip).toBeFocused();
  await expect(skip).toHaveText("Skip to the tool");
  await page.keyboard.press("Enter");
  await expect(page.locator('iframe[data-testid="tool-iframe"]')).toBeFocused();
  await page.getByTestId("tool-full-screen").click();
  await expect(page.getByTestId("full-page-exit")).toHaveText(
    "Exit full screen",
  );
});

test("<lab-tab> and <lab-fretboard> act on a finger's tap, not on a swipe across them", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "tap-not-swipe",
      `
    <lab-tab id="t" notes="0@6 3@6 5@6 3@6 | 0@5 2@5 3@5 2@5"></lab-tab>
    <lab-fretboard id="f" frets="5"></lab-fretboard>
    <output id="log"></output>
    <script>
      const log = [];
      document.getElementById("t").addEventListener("pick", (e) => { log.push("pick " + e.detail.bar); document.getElementById("log").textContent = log.join(","); });
      document.getElementById("f").addEventListener("note", (e) => { log.push("note"); document.getElementById("log").textContent = log.join(","); });
    </script>`,
    ),
  );
  const sandbox = page.frames().find((f) => f.url().includes("/run"))!;
  await expect(toolFrame(page).locator("#t svg")).toBeVisible();
  // A finger that moves 40 px is a scroll; one that lifts where it landed is a tap.
  const touch = (selector: string, dx: number) =>
    sandbox.evaluate(
      ([selector, dx]) => {
        const el = document.querySelector(selector as string)!;
        const target = (el.querySelector(".lab-fret") ??
          el.querySelector("svg")) as Element;
        const box = target.getBoundingClientRect();
        const at = (x: number) => ({
          pointerId: 7,
          pointerType: "touch",
          isPrimary: true,
          bubbles: true,
          clientX: x,
          clientY: box.top + box.height / 2,
        });
        target.dispatchEvent(
          new PointerEvent("pointerdown", at(box.left + 10)),
        );
        target.dispatchEvent(
          new PointerEvent("pointerup", at(box.left + 10 + (dx as number))),
        );
      },
      [selector, dx] as const,
    );
  await touch("#t", 40);
  await touch("#f", 40);
  await expect(toolFrame(page).locator("#log")).toHaveText("");
  await touch("#t", 2);
  await touch("#f", 2);
  await expect(toolFrame(page).locator("#log")).toHaveText("pick 0,note");
});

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
