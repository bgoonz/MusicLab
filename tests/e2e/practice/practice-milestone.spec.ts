import { expect, test } from "@playwright/test";
import { toolFrame } from "../helpers";

// Investigations 01/05 (apps/web/src/services/analytics/practice-milestone.ts). Analytics is off on the dev
// server, so these check the two things the milestone relies on in a real browser: the shipped
// tool's result messages, and React Router's history index for direct versus internal arrival.

/** Record every result message the practice page's tool frame sends, on the page's <html>. */
async function recordResults(page: import("@playwright/test").Page) {
  await page.addInitScript(() => {
    const seen: unknown[] = [];
    window.addEventListener("message", ({ source, data }) => {
      const frame = document.querySelector<HTMLIFrameElement>(
        'iframe[data-testid="tool-iframe"]',
      );
      if (source !== frame?.contentWindow || data?.type !== "result") return;
      seen.push(data.result);
      document.documentElement.dataset.results = JSON.stringify(seen);
    });
  });
}
const results = (page: import("@playwright/test").Page) =>
  page
    .locator("html")
    .getAttribute("data-results")
    .then((s) => (s ? (JSON.parse(s) as { attempts?: number }[]) : []));
/** React Router's index of this history entry, once the practice page has rendered. */
const historyIdx = async (page: import("@playwright/test").Page) => {
  await expect(page.getByTestId("practice-title")).toBeVisible();
  return page.evaluate(() => (history.state as { idx?: number } | null)?.idx);
};

test("Interval Ear reports each answer, reaching the five-answer bar, on a direct landing", async ({
  page,
}) => {
  await recordResults(page);
  await page.goto("/practice/interval-ear-training");
  expect(await historyIdx(page)).toBe(0);
  const frame = toolFrame(page);
  for (let n = 1; n <= 5; n++) {
    // Start asks the first question (and becomes Stop); Next the rest.
    await frame.locator(n === 1 ? "#start" : "#next").click();
    await frame.locator("#choices button:not([hidden])").first().click();
    await expect(frame.locator("#feedback")).toHaveText(/^(Correct|Not quite)/);
    await expect
      .poll(async () =>
        Math.max(0, ...(await results(page)).map((r) => r.attempts ?? 0)),
      )
      .toBe(n);
  }
  // A reload keeps the history entry, so the attempt still reads as the direct landing.
  await page.reload();
  expect(await historyIdx(page)).toBe(0);
});

test("a related-practice link is an internal arrival; back returns to the landing entry", async ({
  page,
}) => {
  await page.goto("/practice/metronome-with-silent-bars");
  expect(await historyIdx(page)).toBe(0);
  // The innermost section with that heading (the page's "About this tool" section holds it too).
  const related = page
    .getByRole("heading", { name: "Related practice" })
    .locator("xpath=..")
    .getByRole("link")
    .first();
  await related.click();
  await expect(page).toHaveURL(/\/practice\/(?!metronome-with-silent-bars)/);
  expect(await historyIdx(page)).toBeGreaterThan(0);
  await page.reload();
  expect(await historyIdx(page)).toBeGreaterThan(0);
  await page.goBack();
  await expect(page).toHaveURL(/metronome-with-silent-bars$/);
  expect(await historyIdx(page)).toBe(0);
});
