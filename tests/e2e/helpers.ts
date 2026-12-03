import { expect, type Page } from "@playwright/test";

export function toolFile(id: string, html: string, extra: Record<string, unknown> = {}) {
  const manifest = { id, version: 1, sdkVersion: "0", title: id, description: "", category: "Theory", ...extra };
  return `<script type="application/lab-manifest">${JSON.stringify(manifest)}</script>\n${html}`;
}

export const status = (page: Page) => page.getByTestId("status");
export const consolePanel = (page: Page) => page.getByTestId("console");
export const toolFrame = (page: Page) => page.frameLocator('iframe[data-testid="tool-iframe"]');

/** Paste a tool file into a fresh workshop and run it (this also saves it as one of your tools). */
export async function runTool(page: Page, source: string, expectedStatus = "running") {
  await page.goto("/new");
  await openCode(page);
  await page.getByTestId("source").fill(source);
  await page.getByTestId("run").click();
  await expect(status(page)).toHaveText(expectedStatus);
}

/** The Workshop hides its code editor and console until asked; open them. */
export async function openCode(page: Page) {
  const toggle = page.getByTestId("show-code");
  if ((await toggle.getAttribute("aria-expanded")) !== "true") await toggle.click();
}

/**
 * A drill left within its first second counts as skipped, so wait until the current drill has
 * counted more than a second. The timer shows whole seconds left (rounded down), so two ticks
 * down from any reading is always more than a second in.
 */
export async function practiceOverASecond(page: Page) {
  const timer = page.getByTestId("drill-timer");
  const secondsLeft = async () => {
    const [minutes, seconds] = (await timer.textContent())!.split(":").map(Number);
    return minutes! * 60 + seconds!;
  };
  const first = await secondsLeft();
  await expect.poll(secondsLeft, { timeout: 5_000 }).toBeLessThanOrEqual(first - 2);
}

/** Opens a page from the sidebar, opening More first when the link sits under it (Calendar, Lessons, …). */
export async function openFromSidebar(page: Page, name: string) {
  const more = page.getByTestId("all-pages-button");
  if ((await more.getAttribute("aria-expanded")) !== "true") await more.click();
  await page.getByRole("link", { name, exact: true }).first().click();
}
