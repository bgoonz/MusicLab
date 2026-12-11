import { expect, test, type Page } from "@playwright/test";
import type {} from "../../packages/sdk/src/index"; // window.lab typing
import { status, toolFrame } from "./helpers";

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
