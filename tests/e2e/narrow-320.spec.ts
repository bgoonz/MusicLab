import { expect, test, type Page } from "@playwright/test";
import { MUTE_SCRIPT } from "../mute";
import { toolFrame } from "./helpers";

/**
 * Template quality, 16 December: at 320 px, Practice Randomizer and Theory Calculator overflowed
 * sideways and Tab Riff Trainer by a few pixels (its tap-tempo button). Staff Paper and Staff Writer
 * logged a ResizeObserver loop error in WebKit. Each tool must fit its frame with no sideways scroll, in
 * Chromium and in WebKit (iPhone Safari). Staff Writer's note buttons sit in their own sideways scroller
 * by design, so the check is the page's scroll width, not every box. The Looper's 1 px is left to that
 * tool's own session.
 */
const TOOLS = [
  "practice-randomizer",
  "theory-calculator",
  "tab-riff-trainer",
  "staff-paper",
  "staff-writer",
];

async function measure(page: Page, id: string) {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(MUTE_SCRIPT);
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto(`/templates/${id}`);
  const body = toolFrame(page).locator("body");
  await expect
    .poll(() => body.evaluate((b) => (b as HTMLElement).innerText.length), {
      timeout: 15_000,
    })
    .toBeGreaterThan(10);
  // Let late layout (fonts, ResizeObservers, drawings) settle.
  await body.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() =>
          requestAnimationFrame(() => setTimeout(resolve, 300)),
        );
      }),
  );
  const report = await body.evaluate(() => {
    const root = document.documentElement;
    const edge = root.clientWidth;
    // The boxes that run past the edge, outside any element that scrolls sideways itself.
    const scrolls = (el: Element | null) => {
      for (
        let p = el?.parentElement;
        p && p !== document.body;
        p = p.parentElement
      ) {
        const x = getComputedStyle(p).overflowX;
        if (x === "auto" || x === "scroll" || x === "hidden" || x === "clip")
          return true;
      }
      return false;
    };
    const wide: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>("body *")) {
      const box = el.getBoundingClientRect();
      if (
        box.width < 2 ||
        box.height < 2 ||
        box.right <= edge + 1 ||
        scrolls(el)
      )
        continue;
      const cls =
        typeof el.className === "string"
          ? el.className.trim().split(/\s+/).slice(0, 2).join(".")
          : "";
      wide.push(
        `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}${cls ? `.${cls}` : ""} → ${Math.round(box.right)}`,
      );
    }
    return { client: edge, scroll: root.scrollWidth, wide: wide.slice(0, 8) };
  });
  return {
    ...report,
    resizeObserver: errors.filter((e) => /ResizeObserver/i.test(e)),
  };
}

const fits = (client: number) => ({
  client,
  scroll: client,
  wide: [],
  resizeObserver: [],
});

test.describe("Chromium", () => {
  for (const id of TOOLS) {
    test(`${id} fits a 320 px frame`, async ({ page }) => {
      const report = await measure(page, id);
      expect(report, `${id} runs past its ${report.client} px frame`).toEqual(
        fits(report.client),
      );
    });
  }
});

test.describe("WebKit", () => {
  // A worker can't switch browsers inside one file, so WebKit is launched here. The config's
  // Chromium flags (fake microphone) mean nothing to it.
  for (const id of TOOLS) {
    test(`${id} fits a 320 px frame`, async ({ playwright, baseURL }) => {
      const browser = await playwright.webkit.launch();
      try {
        const page = await (await browser.newContext({ baseURL })).newPage();
        const report = await measure(page, id);
        expect(report, `${id} runs past its ${report.client} px frame`).toEqual(
          fits(report.client),
        );
      } finally {
        await browser.close();
      }
    });
  }
});
