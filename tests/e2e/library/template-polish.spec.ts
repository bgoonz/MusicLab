import { expect, test, type Page } from "@playwright/test";
import { status, toolFrame } from "../helpers";

// Template polish, 15 December 2026 (docs/plans/template-polish.md).

const sandboxFrame = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run"))!;

/** Opens a template's own page and waits for its frame. */
async function openPage(page: Page, file: string) {
  await page.goto(`/templates/${file}`);
  const frame = toolFrame(page);
  await expect(page.getByTestId("tool-iframe")).toBeVisible({
    timeout: 20_000,
  });
  return frame;
}

test("Staff Paper draws its page without an error in its frame", async ({
  page,
}) => {
  // Each frame keeps its own errors: Chromium doesn't report a cross-site frame's errors to the page, and
  // the app counts every one as a tool error (ToolFrame's "tool_error").
  await page.addInitScript(() => {
    addEventListener("error", (event) => {
      const w = window as unknown as { errors?: string[] };
      (w.errors ??= []).push(event.message);
    });
  });
  const frame = await openPage(page, "staff-paper");
  await expect(frame.locator("#sheet svg line").first()).toBeAttached();
  // Change the preview's width, then allow the observer and its deferred draw to run.
  const sheet = frame.locator("#sheet");
  const initialWidth = await sheet.evaluate((el) => el.clientWidth);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() => sheet.evaluate((el) => el.clientWidth))
    .not.toBe(initialWidth);
  await sheet.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }),
  );
  expect(await sandboxFrame(page).evaluate("window.errors ?? []")).toEqual([]);
});

test("Random Chord Progression remembers I'll play it (click only)", async ({
  page,
}) => {
  let frame = await openPage(page, "practice-randomizer");
  await frame.locator("#advanced > summary").press("Enter");
  // Pressed, not clicked: the frame grows as Advanced opens, and a click can miss.
  await frame.locator("#mute").press("Space");
  await expect(frame.locator("#mute")).toBeChecked();
  // Wait for the host to store the setting before leaving the page.
  await expect
    .poll(() =>
      sandboxFrame(page).evaluate("lab.load().then(saved => saved?.mute)"),
    )
    .toBe(true);
  await page.reload();
  frame = toolFrame(page);
  await expect(frame.locator("#status")).toHaveText(/Roll \d+/, {
    timeout: 15_000,
  });
  await expect(frame.locator("#mute")).toBeChecked();
});

test("Staff Writer: after an answer, Next is the tool's main button", async ({
  page,
}) => {
  await page.goto("/templates/staff-writer/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await frame.getByRole("button", { name: "Show me" }).press("Enter");
  const next = frame.locator("#next");
  await expect(next).toBeVisible();
  await expect(next).toHaveClass(/\blab-primary\b/);
  await expect(frame.locator("#check")).toBeHidden();
  // The one main button on screen is the one Space and K press (packages/sdk/src/ui/keys/keys.ts).
  expect(
    await sandboxFrame(page).evaluate(
      "[...document.querySelectorAll('button.lab-primary')].filter((b) => b.offsetParent).map((b) => b.id)",
    ),
  ).toEqual(["next"]);
  await next.press("k");
  await expect(frame.locator("#check")).toBeVisible();
  await expect(next).toBeHidden();
});

test("Ear Trainer: progressions print flat numerals with ♭", async ({
  page,
}) => {
  await page.goto("/templates/interval-ear/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  const progressions = frame.locator('[data-switch="progressions"]');
  await progressions.press("Enter");
  await expect(progressions).toHaveAttribute("aria-pressed", "true");
  // Jazz, the default, lists the Backdoor progression before you play.
  await expect(
    frame.locator('#choices button[data-name="Backdoor"] small'),
  ).toHaveText("iv7–♭VII7–Imaj7");
  await expect(
    frame.locator("#choices small", { hasText: /b[IV]/ }),
  ).toHaveCount(0);
});

test("a shared riff stays selected until the musician switches to the chosen example", async ({
  page,
}) => {
  const settings = Buffer.from(JSON.stringify({ riff: "chromatic" })).toString(
    "base64url",
  );
  const frame = await openPage(page, `tab-riff-trainer?settings=${settings}`);
  const riff = frame.locator("#riff");
  await expect(riff).toHaveValue("chromatic");
  await page.getByTestId("excerpt-select").selectOption({ label: "Low E" });
  const useExample = frame.getByRole("button", { name: "Use Low E" });
  await expect(useExample).toBeVisible();
  await expect(riff).toHaveValue("chromatic");
  await useExample.click();
  await expect(riff.locator("option:checked")).toContainText("Low E");
  await expect(useExample).toBeHidden();
  await expect(page.getByTestId("shared-settings-notice")).toBeVisible();
  await page.getByTestId("use-own-settings").click();
  await expect(page.getByTestId("shared-settings-notice")).toBeHidden();
  await expect(riff.locator("option:checked")).toContainText("Low E");
});
