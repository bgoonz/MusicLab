import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { status, toolFrame } from "./helpers";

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
  const [download] = await Promise.all([page.waitForEvent("download"), dialog.getByRole("button", { name: "Save", exact: true }).click()]);
  return readFileSync((await download.path())!);
}

test("staff paper previews the page and saves it as a PDF", async ({ page }) => {
  const frame = await open(page, "staff-paper", "Staff Paper");
  await expect(frame.locator("#sheet svg line").first()).toBeAttached();
  await frame.locator("#paper").selectOption("grand");
  await frame.locator("#staves").selectOption("3");
  await frame.locator("#pages").fill("2");
  await frame.locator("#pages").dispatchEvent("change");
  await expect(frame.locator("#summary")).toHaveText(/^3 grand staves a page · 2 pages/);
  // The grand staff has its brace, and its clefs once they're drawn.
  await expect(frame.locator("#sheet svg path[transform]")).toHaveCount(3);
  await expect(frame.locator("#save")).toHaveText("Save PDF (2 pages)");

  const pdf = await saveFile(page, () => frame.locator("#save").click());
  expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
  expect(pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)).toHaveLength(2);
  await expect(frame.locator("#status")).toHaveText(/^Saved .*\.pdf\. Print it at actual size/);
});

test("staff paper offers tab staves with a TAB clef", async ({ page }) => {
  const frame = await open(page, "staff-paper", "Staff Paper");
  await frame.locator("#paper").selectOption("guitar");
  await expect(frame.locator("#clef-field")).toBeHidden();
  await expect(frame.locator("#summary")).toHaveText(/staves with tab a page/);
  await expect(frame.locator("#sheet svg text", { hasText: /^T$/ }).first()).toBeAttached();
});

test("the tone row matrix reads a row, labels its forms and saves a PDF", async ({ page }) => {
  const frame = await open(page, "tone-row-matrix", "Tone Row Matrix");
  // Schoenberg's Suite op. 25, typed as numbers.
  await frame.locator("#row").fill("4 5 7 1 6 3 8 2 e 0 9 t");
  await expect(frame.locator("#row-status")).toHaveText(/Row complete/);
  const firstRow = frame.locator("#matrix tbody tr").first().locator("td");
  await expect(firstRow).toHaveText(["E", "F", "G", "C♯", "F♯", "D♯", "G♯", "D", "B", "C", "A", "A♯"]);
  // Its inversion runs down the first column.
  await expect(frame.locator("#matrix tbody tr td:first-of-type")).toHaveText(["E", "D♯", "C♯", "G", "D", "F", "C", "F♯", "A", "G♯", "B", "A♯"]);

  // Numbers count from the row's first note; flats respell the forms.
  await frame.locator("#show button[data-value=numbers]").click();
  await frame.locator("#accidentals button[data-value=flats]").click();
  await expect(firstRow).toHaveText(["0", "1", "3", "9", "2", "e", "4", "t", "7", "8", "5", "6"]);
  // The labels are buttons, so the keyboard picks a form too (and the frame still resizing to its content can't move one from under the mouse).
  await frame.locator("#matrix tfoot button", { hasText: /^RI3$/ }).press("Enter");
  await expect(frame.locator("#form-name")).toHaveText("RI3: column 3, bottom to top");
  await expect(frame.locator("#form-notes")).toHaveText(/^D♭ D B C A E♭ A♭ F B♭ E G♭ G/);
  await expect(frame.locator("#matrix td.on")).toHaveCount(12);
  await expect(frame.locator("#play")).toHaveText("Play RI3");

  // Mistakes are named, and the last complete row stays up.
  await frame.locator("#row").fill("C D E E");
  await expect(frame.locator("#row-status")).toHaveText(/E is in the row twice/);
  await expect(firstRow).toHaveText(["0", "1", "3", "9", "2", "e", "4", "t", "7", "8", "5", "6"]);
  await frame.locator("#row").fill("4 5 7 1 6 3 8 2 e 0 9 t");

  const pdf = await saveFile(page, () => frame.locator("#save").click());
  expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
  await expect(frame.locator("#save-status")).toHaveText(/^Saved .*\.pdf\.$/);
});
