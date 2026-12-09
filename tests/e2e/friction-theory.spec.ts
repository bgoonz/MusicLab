import { expect, test, type Page } from "@playwright/test";
import type {} from "../../packages/sdk/src/index"; // window.lab typing
import { status, toolFrame } from "./helpers";

type Frame = ReturnType<typeof toolFrame>;

const sandboxFrame = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run"))!;

async function openTemplate(page: Page, file: string) {
  await page.goto(`/templates/${file}/edit`);
  await expect(status(page)).toHaveText("running");
  return toolFrame(page);
}

/** The first screen of each tool: what must be visible without scrolling, and what must not be primary. */
const FIRST_SCREENS: { file: string; primary: string }[] = [
  { file: "key-signature-writer", primary: "#check" },
  { file: "accidental-helper", primary: "#answers button >> nth=0" },
  { file: "roman-numeral-decoder", primary: "#answers button >> nth=0" },
  { file: "keyboard-note-finder", primary: "lab-keyboard" },
];

for (const { file, primary } of FIRST_SCREENS) {
  test(`${file}: the first screen shows its main action without scrolling, and fits a phone`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`/templates/${file}`);
    const frame = toolFrame(page);
    const target = frame.locator(primary);
    await expect(target).toBeVisible({ timeout: 15_000 });
    const box = (await target.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(800);
    // No Advanced section open by default (these tools keep their few settings in view).
    await expect(frame.locator("details#advanced[open]")).toHaveCount(0);
    // Only one filled button on arrival.
    await expect(frame.locator("button.lab-primary:visible")).toHaveCount(
      file === "key-signature-writer" ? 1 : 0,
    );

    await page.setViewportSize({ width: 390, height: 844 });
    await expect
      .poll(() =>
        sandboxFrame(page).evaluate(
          "document.documentElement.scrollWidth - document.documentElement.clientWidth",
        ),
      )
      .toBeLessThanOrEqual(0);
  });
}

test("the key signature writer asks for signs when Check is pressed on an empty staff", async ({
  page,
}) => {
  const frame = await openTemplate(page, "key-signature-writer");
  await expect(frame.locator("#prompt")).not.toHaveText("…");
  const prompt = await frame.locator("#prompt").textContent();
  await frame.getByRole("button", { name: "Check" }).press("Enter");
  await expect(frame.locator("#feedback")).toHaveText(
    "Add sharps or flats first.",
  );
  // Not graded, answer not shown: same key, streak untouched, Check still there.
  await expect(frame.locator("#prompt")).toHaveText(prompt!);
  await expect(frame.locator("#streak")).toHaveText("0");
  await expect(frame.getByRole("button", { name: "Next key" })).toBeHidden();
  await expect(frame.getByRole("button", { name: "Check" })).toBeEnabled();
  expect(
    await sandboxFrame(page).evaluate(`document.getElementById("entry").value`),
  ).toBe("");
  // The settings sit below the question and its buttons; the shortcut text isn't shown.
  const checkBox = (await frame.locator("#check").boundingBox())!;
  const clefBox = (await frame.locator("#clef").boundingBox())!;
  expect(clefBox.y).toBeGreaterThan(checkBox.y);
  expect(
    (await frame.locator("#entry .lab-staff-input-help").boundingBox())
      ?.height ?? 0,
  ).toBeLessThanOrEqual(1);
});

test("the key signature writer counts an empty staff right for a key with no sharps or flats", async ({
  page,
}) => {
  const frame = await openTemplate(page, "key-signature-writer");
  await expect(frame.locator("#prompt")).not.toHaveText("…");
  await sandboxFrame(page).evaluate(
    `current = { tonic: "C", minor: false, kind: "sharps", count: 0 }`,
  );
  await frame.getByRole("button", { name: "Check" }).press("Enter");
  await expect(frame.locator("#feedback")).toHaveText(
    "Right: C major has no sharps or flats.",
  );
  await expect(frame.locator("#streak")).toHaveText("1");
});

/** Answer the current question wrongly, then check the explanation stays until Next. */
async function wrongStaysUntilNext(
  page: Page,
  frame: Frame,
  rightLabel: string,
) {
  const wrong = frame
    .locator("#answers button")
    .filter({
      hasNotText: new RegExp(
        `^${rightLabel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
      ),
    })
    .first();
  // By keyboard: the frame can move under a mouse click while the tool resizes.
  await wrong.press("Enter");
  await expect(frame.locator("#feedback")).toHaveText(/^✗/);
  const explanation = await frame.locator("#feedback").textContent();
  await expect(
    frame.getByRole("button", { name: "Next", exact: true }),
  ).toBeVisible();
  await page.waitForTimeout(3_000);
  await expect(frame.locator("#feedback")).toHaveText(explanation!);
  await expect(frame.locator("#answers .lab-wrong")).toHaveCount(1);
  // Next has focus, so Enter moves on.
  await expect(
    frame.getByRole("button", { name: "Next", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(frame.locator("#feedback")).toHaveText("");
  await expect(frame.locator("#answers .lab-wrong")).toHaveCount(0);
  await expect(
    frame.getByRole("button", { name: "Next", exact: true }),
  ).toBeHidden();
}

test("the accidental helper keeps the explanation after a wrong answer until Next, and moves on after a right one", async ({
  page,
}) => {
  const frame = await openTemplate(page, "accidental-helper");
  await expect(frame.locator("#answers button")).toHaveCount(4);
  const label = () =>
    sandboxFrame(page).evaluate<string>(
      "CHOICES.find(([value]) => value === current.answer)[1]",
    );
  await wrongStaysUntilNext(page, frame, await label());

  await frame
    .locator("#answers")
    .getByRole("button", { name: await label(), exact: true })
    .press("Enter");
  await expect(frame.locator("#feedback")).toHaveText(/^✓/);
  await expect(
    frame.getByRole("button", { name: "Next", exact: true }),
  ).toBeHidden();
  await expect(frame.locator("#feedback")).toHaveText("", { timeout: 3_000 });
});

test("the roman numeral decoder keeps the explanation after a wrong answer until Next, and moves on after a right one", async ({
  page,
}) => {
  const frame = await openTemplate(page, "roman-numeral-decoder");
  await expect(frame.locator("#answers button")).toHaveCount(7);
  const label = () =>
    sandboxFrame(page).evaluate<string>(
      `options.direction === "numeral" ? pretty(current.chord) : current.numeral`,
    );
  await wrongStaysUntilNext(page, frame, await label());

  await frame
    .locator("#answers")
    .getByRole("button", { name: await label(), exact: true })
    .press("Enter");
  await expect(frame.locator("#feedback")).toHaveText(/^✓/);
  await expect(
    frame.getByRole("button", { name: "Next", exact: true }),
  ).toBeHidden();
  await expect(frame.locator("#feedback")).toHaveText("", { timeout: 3_000 });
});

test("the keyboard note finder's sprint is secondary and can be stopped", async ({
  page,
}) => {
  const frame = await openTemplate(page, "keyboard-note-finder");
  const sprint = frame.locator("#sprint");
  await expect(sprint).toHaveText("60-second sprint");
  await expect(sprint).not.toHaveClass(/lab-primary/);
  const best = await frame.locator("#best").textContent();
  await sprint.click();
  await expect(sprint).toHaveText("Stop");
  await expect(sprint).toBeEnabled();
  await expect(frame.locator("#clock")).toHaveText(/^\d+s$/);
  await expect(frame.locator("#mode")).toHaveText(/^Sprint/);
  await sprint.click();
  await expect(sprint).toHaveText("60-second sprint");
  await expect(frame.locator("#feedback")).toHaveText(
    /^Sprint stopped: \d+ notes?\.$/,
  );
  await expect(frame.locator("#clock")).toHaveText("");
  await expect(frame.locator("#mode")).toHaveText("Find");
  // A stopped sprint isn't a best.
  await expect(frame.locator("#best")).toHaveText(best!);
});

test("the keyboard note finder waits for Next after a wrong name when untimed", async ({
  page,
}) => {
  const frame = await openTemplate(page, "keyboard-note-finder");
  await frame.locator("#direction").selectOption("name");
  await expect(frame.locator("#note")).toHaveText("?");
  // The keyboard is rebuilt when the direction changes: wait for its one lit key before reading it.
  const lit = frame.locator("lab-keyboard .lab-key.active");
  await expect(lit).toHaveCount(1);
  const midi = Number(await lit.getAttribute("data-midi"));
  expect(midi).toBeGreaterThan(0);
  await frame
    .locator(`#names button:not([data-chroma="${midi % 12}"])`)
    .first()
    .press("Enter");
  await expect(frame.locator("#feedback")).toHaveText(/^It's /);
  const explanation = await frame.locator("#feedback").textContent();
  await page.waitForTimeout(1_500);
  await expect(frame.locator("#feedback")).toHaveText(explanation!);
  await expect(frame.locator("#names .lab-correct")).toHaveCount(1);
  await frame.getByRole("button", { name: "Next", exact: true }).click();
  await expect(frame.locator("#feedback")).toHaveText("Name the lit key.");
  await expect(
    frame.getByRole("button", { name: "Next", exact: true }),
  ).toBeHidden();
});
