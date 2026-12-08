import { expect, test, type Page } from "@playwright/test";
import { consolePanel, openCode, status, toolFrame } from "./helpers";

/** Opens a template, waits for its first question, and gives the tool frame and the sandbox frame (for its state). */
async function open(page: Page, id: string) {
  await page.goto(`/templates/${id}/edit`);
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await expect(frame.locator("#feedback, #prompt").first()).not.toHaveText("");
  // The frame behind the tool's iframe (the page may hold other sandbox frames).
  const sandbox = (await (await page.locator('iframe[data-testid="tool-iframe"]').elementHandle())!.contentFrame())!;
  await expect.poll(() => sandbox.evaluate("Boolean(current)")).toBe(true);
  return { frame, sandbox };
}

async function noConsoleErrors(page: Page) {
  await openCode(page);
  await expect(consolePanel(page).locator("li.error, li.warn")).toHaveCount(0);
}

test("interval reader: the right interval is marked right and counted", async ({ page }) => {
  const { frame, sandbox } = await open(page, "interval-reader");
  const id = (await sandbox.evaluate("current.interval.id")) as string;
  await frame.locator(`#rowSingle button[data-value="${id}"]`).click();
  await expect(frame.locator("#feedback")).toHaveText(/^Right: .+ is an? .+\.$/);
  await expect(frame.locator("#score")).toHaveText("1 / 1");
  await frame.locator("#next").click();
  await expect(frame.locator("#score")).toHaveText("1 / 1");
  await noConsoleErrors(page);
});

test("chord reader: root and quality; a wrong root says how to find it", async ({ page }) => {
  const { frame, sandbox } = await open(page, "chord-reader");
  const [root, symbol] = (await sandbox.evaluate("[current.root, current.type.symbol]")) as [string, string];
  await frame.locator(`#rowRoot button[data-value="${root}"]`).click();
  await frame.locator(`#rowQuality button[data-value="${symbol}"]`).click();
  await expect(frame.locator("#feedback")).toHaveText(/^Right: /);
  await frame.locator("#next").click();
  const wrong = (await sandbox.evaluate("current.root === 'C' ? 'D' : 'C'")) as string;
  await frame.locator(`#rowRoot button[data-value="${wrong}"]`).click();
  await frame.locator("#rowQuality button").first().click();
  await expect(frame.locator("#feedback")).toHaveText(/^It's /);
  await expect(frame.locator("#rowRoot button.lab-correct")).toHaveCount(1);
  await noConsoleErrors(page);
});

test("scale reader: tonic by letter keys, type by number key", async ({ page }) => {
  const { frame, sandbox } = await open(page, "scale-reader");
  const [tonic, scale] = (await sandbox.evaluate("[current.tonic, current.type.scale]")) as [string, string];
  const index = await frame.locator("#rowType button").evaluateAll((buttons, scale) => buttons.findIndex((b) => (b as HTMLElement).dataset.value === scale), scale);
  await frame.locator("#staff").click();
  await page.keyboard.press(tonic[0]!.toLowerCase());
  if (tonic[1] === "#") await page.keyboard.press("#");
  if (tonic[1] === "b") await page.keyboard.press("-");
  await page.keyboard.press(String(index + 1));
  await expect(frame.locator("#feedback")).toHaveText(/^Right: /);
  await noConsoleErrors(page);
});

test("key signature reader: names the key, and explains a miss", async ({ page }) => {
  const { frame, sandbox } = await open(page, "key-signature-reader");
  await frame.locator("#modes").selectOption("pair");
  await expect(frame.locator("#prompt")).toHaveText("Which major and minor keys?");
  // The minor row makes the tool taller and the app resizes its frame: let it settle before clicking.
  const height = () => page.locator('iframe[data-testid="tool-iframe"]').evaluate((el) => el.getBoundingClientRect().height);
  let last = -1;
  await expect.poll(async () => { const now = await height(); const steady = now === last; last = now; return steady; }, { intervals: [200] }).toBe(true);
  const [major, minor] = (await sandbox.evaluate("[current.signature.major, current.signature.minor]")) as [string, string];
  await frame.locator(`#rowMajor button[data-value="${major}"]`).click();
  await frame.locator(`#rowMinor button[data-value="${minor}"]`).click();
  await expect(frame.locator("#feedback")).toHaveText(/^Right: .+ major and .+ minor\.$/);
  await frame.locator("#next").click();
  await frame.locator("#modes").selectOption("major");
  await expect(frame.locator("#rowMinor")).toBeHidden();
  const wrong = (await sandbox.evaluate("current.signature.major === 'B' ? 'C' : 'B'")) as string;
  await frame.locator(`#rowMajor button[data-value="${wrong}"]`).click();
  await expect(frame.locator("#feedback")).toHaveText(/^It's .+ major\. /);
  await expect(frame.locator("#hear")).toBeVisible();
  await noConsoleErrors(page);
});
