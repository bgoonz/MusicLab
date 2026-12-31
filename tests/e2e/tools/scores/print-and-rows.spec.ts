import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { status, toolFrame } from "../../helpers";

async function open(page: Page, id: string, title: string) {
  await page.goto(`/templates/${id}/edit`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(status(page)).toHaveText("running");
  return toolFrame(page);
}

/** Press a tool's save button, accept the app's "Save …?" question, and return the file. */
async function saveFile(page: Page, press: () => Promise<void>) {
  await press();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("PDF");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    dialog.getByRole("button", { name: "Save", exact: true }).click(),
  ]);
  return readFileSync((await download.path())!);
}

test("staff paper previews the page and saves it as a PDF", async ({
  page,
}) => {
  const frame = await open(page, "staff-paper", "Print Blank Staff Paper");
  await expect(frame.locator("#sheet svg line").first()).toBeAttached();
  await frame.locator("#paper").selectOption("grand");
  await frame.locator("#staves").selectOption("3");
  await frame.locator("#pages").fill("2");
  await frame.locator("#pages").dispatchEvent("change");
  await expect(frame.locator("#summary")).toHaveText(
    /^3 grand staves a page · 2 pages/,
  );
  // The grand staff has its brace, and its clefs once they're drawn.
  await expect(frame.locator("#sheet svg path[transform]")).toHaveCount(3);
  await expect(frame.locator("#save")).toHaveText("Save PDF (2 pages)");

  // Press, not click: the page scrolls to the button, and a click can land on the frame's old picture.
  const pdf = await saveFile(page, () => frame.locator("#save").press("Enter"));
  expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
  expect(pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)).toHaveLength(2);
  await expect(frame.locator("#status")).toHaveText(
    /^Saved .*\.pdf\. Print it at actual size/,
  );
});

test("staff paper offers tab staves with a TAB clef", async ({ page }) => {
  const frame = await open(page, "staff-paper", "Print Blank Staff Paper");
  await frame.locator("#paper").selectOption("guitar");
  await expect(frame.locator("#clef-field")).toBeHidden();
  await expect(frame.locator("#summary")).toHaveText(/staves with tab a page/);
  await expect(
    frame.locator("#sheet svg text", { hasText: /^T$/ }).first(),
  ).toBeAttached();
});
