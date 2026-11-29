import { expect, type Page } from "@playwright/test";

export function toolFile(id: string, html: string, extra: Record<string, unknown> = {}) {
  const manifest = { id, version: 1, sdkVersion: "0", title: id, description: "", category: "Theory", ...extra };
  return `<script type="application/lab-manifest">${JSON.stringify(manifest)}</script>\n${html}`;
}

export const status = (page: Page) => page.getByTestId("status");
export const consolePanel = (page: Page) => page.getByTestId("console");
export const toolFrame = (page: Page) => page.frameLocator("iframe.tool-iframe");

/** Paste a tool file into the playground and run it. */
export async function runTool(page: Page, source: string, expectedStatus = "running") {
  if (!page.url().startsWith("http://localhost:5173")) await page.goto("/");
  await page.getByTestId("source").fill(source);
  await page.getByTestId("run").click();
  await expect(status(page)).toHaveText(expectedStatus);
}
