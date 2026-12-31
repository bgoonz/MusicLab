import { expect, test } from "@playwright/test";
import { toolFrame } from "../helpers";

test("the starting action is visible with the full instructions folded", async ({
  page,
}) => {
  await page.goto("/practice/online-metronome");
  const help = page.getByTestId("how-to");
  await expect(help.locator("summary")).toContainText(
    "Press Play and count one beat per click.",
  );
  // What the tool is, then how to use it: both stay folded.
  for (const line of await help.locator("p").all())
    await expect(line).toBeHidden();
  // Once the tool is ready: the page closes a fold opened while it is still loading.
  await expect(
    toolFrame(page).getByRole("button", { name: "Play", exact: true }),
  ).toBeVisible({ timeout: 15_000 });
  await help.locator("summary").press("Enter");
  await expect(help.locator("p").last()).toContainText("Tap tempo");
  await expect(help.locator("p").last()).toBeVisible();
  // What it trains, with an exercise to try, is folded too.
  const exercise = page.getByText(/Set 4\/4 at 70 BPM/);
  await expect(exercise).toBeHidden();
  await page.getByText("What it trains").click();
  await expect(exercise).toBeVisible();
});

test("guitar and bass examples switch instruments and leave imported music intact", async ({
  page,
}) => {
  await page.goto("/templates/tab-riff-trainer");
  const frame = toolFrame(page);
  const menu = page.getByTestId("excerpt-select");
  await page.getByTestId("excerpt-paste").click();
  await page.getByRole("button", { name: "Use example tab" }).click();
  await expect(
    page.getByRole("button", { name: "Use example tab" }),
  ).toHaveCount(0);
  await page.getByTestId("excerpt-paste-read").click();
  await page.getByTestId("excerpt-title").fill("My arrangement");
  await page.getByTestId("excerpt-save").click();
  await expect(menu.locator("option:checked")).toHaveText("My arrangement");
  await menu.selectOption({ label: "Low E" });
  await expect(frame.locator("#riff option:checked")).toContainText("Low E");
  await expect(frame.locator("lab-tab .lab-tab-note text")).toHaveText([
    "0",
    "3",
    "5",
    "3",
    "0",
    "0",
    "3",
    "0",
  ]);
  await expect(page.getByTestId("excerpt-summary")).toBeHidden();
  await menu.selectOption({ label: "Bass walk" });
  await expect(frame.locator("#riff option:checked")).toContainText(
    "Bass walk",
  );
  await expect(frame.locator("lab-tab .lab-tab-note text")).toHaveCount(9);
  await menu.selectOption({ label: "My arrangement" });
  await expect(frame.locator("#riff option:checked")).toContainText(
    "My arrangement",
  );
  await expect(
    menu.locator('optgroup[label="Your passages"] option'),
  ).toHaveCount(1);
});

test("the selected tune follows the player between the template and practice pages", async ({
  page,
}) => {
  await page.goto("/practice/sight-reading-practice");
  const frame = toolFrame(page);
  const menu = page.getByTestId("excerpt-select");
  await menu.selectOption({ label: "C steps" });
  await expect(frame.locator("#tune option:checked")).toContainText("C steps");
  await page.goto("/templates/sight-reading-listen");
  await expect(menu.locator("option:checked")).toHaveText("C steps");
  await expect(frame.locator("#tune option:checked")).toContainText("C steps");
  await menu.selectOption({ label: "Thirds" });
  await expect(frame.locator("#tune option:checked")).toContainText("Thirds");
  await menu.selectOption("");
  await expect(frame.locator("#tune")).toHaveValue("ode-to-joy");
});

test("phone users can start a four-bar example and return to generated rhythms", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/practice/rhythm-reading-practice");
  const frame = toolFrame(page);
  const menu = page.getByTestId("excerpt-select");
  await menu.selectOption({ label: "Eighths" });
  await expect(frame.locator("#excerpt-name")).toHaveText(
    "Eighths (Rhythm, 4 bars)",
  );
  await expect(page.getByTestId("how-to").locator("summary")).toContainText(
    "Press Start, read ahead",
  );
  await frame.locator("#take").click();
  await expect(frame.locator("#phase")).toContainText("Read it:");
  await frame.locator("#take").click();
  await menu.selectOption({ label: "Offbeats" });
  await expect(frame.locator("#excerpt-name")).toHaveText(
    "Offbeats (Rhythm, 4 bars)",
  );
  await menu.selectOption("");
  await expect(frame.locator("#mode")).toHaveValue("practice");
  const help = page.getByTestId("how-to");
  await expect(help.locator("summary")).toContainText("tap along");
  // On phones the passage picker follows the tool (ExcerptPicker.module.css), then Previous and Next.
  await expect
    .poll(async () => {
      const tool = await page.getByTestId("tool-iframe").boundingBox();
      const picker = await page.getByTestId("excerpt-picker").boundingBox();
      const previous = await page.getByTestId("previous-tool").boundingBox();
      const next = await page.getByTestId("next-tool").boundingBox();
      const hint = await help.boundingBox();
      return !!(
        tool &&
        picker &&
        previous &&
        next &&
        hint &&
        previous.y === next.y &&
        previous.x + previous.width <= next.x &&
        picker.y >= tool.y + tool.height &&
        picker.y < tool.y + tool.height + 24 &&
        next.y >= picker.y + picker.height &&
        next.y < picker.y + picker.height + 24 &&
        hint.y >= next.y + next.height &&
        hint.y < next.y + next.height + 60
      );
    })
    .toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    375,
  );
});
