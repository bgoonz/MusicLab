import { expect, test, type Page } from "@playwright/test";
import { toolFrame } from "./helpers";

/**
 * U1, quick fixes (docs/plans/intuitive-app.md): a quiet Customize, a "?" that covers nothing, an honest
 * "Practiced / Opened", and Settings in a sensible order. (The negative price is a unit test in
 * workshop/model-choices.test.ts.) `U1_SHOTS=<folder>` also saves the screenshots for the log.
 */

declare global {
  interface Window {
    __skewMs: number;
  }
}

const SHOTS = process.env.U1_SHOTS;
async function shot(page: Page, name: string) {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

const SIZES = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "laptop", width: 1100, height: 800 },
  { name: "narrow-desktop", width: 961, height: 800 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "phone", width: 375, height: 812 },
];

const box = async (page: Page, testId: string) => {
  const locator = page.getByTestId(testId);
  await expect(locator).toBeVisible();
  const b = await locator.boundingBox();
  expect(b).not.toBeNull();
  return b!;
};
const overlap = (
  a: { x: number; y: number; width: number; height: number },
  b: typeof a,
) =>
  a.x < b.x + b.width &&
  b.x < a.x + a.width &&
  a.y < b.y + b.height &&
  b.y < a.y + a.height;

// Customize with AI is its own button in the bar on the website (Bryan, 19 December), still never the bright
// primary. Phones have no room for it in the bar's one row: it sits under the tool and first in ⋯.
test.describe("Customize with AI has its own button", () => {
  for (const path of [
    "/templates/fretboard-shapes",
    "/practice/online-looper-pedal",
  ]) {
    test(`${path}: in the bar, not a bright button`, async ({ page }) => {
      await page.goto(path);
      // Checked once the bar is there: "main .primary" counted at once passed only before the page drew,
      // and the page's one bright button is the rating form's Post review (18 December).
      const bar = page.getByTestId("tool-bar");
      await expect(bar).toBeVisible();
      await expect(bar.locator(".primary")).toHaveCount(0);
      const customize = bar.getByTestId("edit-tool");
      await expect(customize).toHaveText("Customize with AI");
      await expect(customize).not.toHaveClass(/primary/);
      await expect(page.getByTestId("customize-below")).toBeHidden();
      await page.getByTestId("tool-menu").click();
      await expect(
        page.getByTestId("tool-menu-list").getByTestId("menu-customize"),
      ).toBeHidden();
      await page.keyboard.press("Escape");
      await customize.click();
      await expect(page).toHaveURL(/\/edit$/);
    });
  }

  test("a phone has it under the tool and in ⋯", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/templates/fretboard-shapes");
    await expect(page.getByTestId("tool-bar")).toBeVisible();
    await expect(page.getByTestId("edit-tool")).toBeHidden();
    await expect(page.getByTestId("customize-below")).toHaveText(
      "Customize with AI",
    );
    await page.getByTestId("tool-menu").click();
    const item = page
      .getByTestId("tool-menu-list")
      .getByTestId("menu-customize");
    await expect(item).toBeVisible();
    await item.click();
    await expect(page).toHaveURL(/\/templates\/fretboard-shapes\/edit$/);
  });
});

// The bar's buttons (U2) sit where Customize and Export were: the "?" covers none of them.
const BAR_BUTTONS = [
  "tool-reset",
  "tool-full-screen",
  "tool-share",
  "tool-menu",
];

test.describe('The "?" covers nothing', () => {
  for (const size of SIZES) {
    test(`tool page at ${size.width}px`, async ({ page }) => {
      await page.setViewportSize({ width: size.width, height: size.height });
      await page.goto("/templates/fretboard-shapes");
      const toggle = page.getByTestId("page-tip-toggle");
      await expect(toggle).toBeVisible();
      const tip = (await toggle.boundingBox())!;
      for (const id of BAR_BUTTONS) {
        expect(
          overlap(tip, await box(page, id)),
          `"?" over ${id} at ${size.width}px`,
        ).toBe(false);
      }
      await shot(page, `question-mark-${size.name}`);
    });
  }

  test("the practice page keeps clear of the ?", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/practice/online-looper-pedal");
    const tip = (await page.getByTestId("page-tip-toggle").boundingBox())!;
    for (const id of BAR_BUTTONS)
      expect(overlap(tip, await box(page, id)), id).toBe(false);
  });
});

test.describe("Practiced says practice, Opened says opened", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.__skewMs = 0;
      const real = Date.now.bind(Date);
      Date.now = () => real() + window.__skewMs;
    });
  });

  const card = (page: Page, href: string) =>
    page.locator(`a.card[href="${href}"]`);

  test("a tool you only opened is 'Opened'; one you practiced is 'Practiced'", async ({
    page,
  }) => {
    // Opened, not played.
    await page.goto("/practice/online-looper-pedal");
    await expect(toolFrame(page).locator("body")).toBeVisible();
    // Played for five minutes (time is skewed forward; nothing is heard).
    await page.goto("/practice/online-metronome");
    const view = toolFrame(page);
    await view.getByRole("button", { name: "Play" }).press("Enter");
    await expect(view.getByRole("button", { name: "Stop" })).toBeVisible();
    await page.evaluate(() => {
      window.__skewMs += 5 * 60_000;
    });
    await view.getByRole("button", { name: "Stop" }).press("Enter");
    await expect(view.getByRole("button", { name: "Play" })).toBeVisible();
    // Let the session record reach the store (the guest's IndexedDB).
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            new Promise<number>((resolve) => {
              const open = indexedDB.open("practice-lab-sessions");
              open.onerror = () => resolve(0);
              open.onsuccess = () => {
                const db = open.result;
                if (!db.objectStoreNames.contains("sessions")) {
                  db.close();
                  resolve(0);
                  return;
                }
                const all = db
                  .transaction("sessions")
                  .objectStore("sessions")
                  .count();
                all.onsuccess = () => {
                  db.close();
                  resolve(all.result);
                };
              };
            }),
        ),
      )
      .toBe(1);

    await page.goto("/templates");
    await expect(
      card(page, "/practice/online-metronome").locator("[class*=card-meta]"),
    ).toHaveText(/^Practiced /);
    await expect(
      card(page, "/practice/online-looper-pedal").locator("[class*=card-meta]"),
    ).toHaveText(/^Opened /);
    await expect(card(page, "/practice/online-looper-pedal")).not.toContainText(
      "Practiced",
    );
    await shot(page, "cards-practiced-opened");
  });

  test("a tool that failed to load was not opened", async ({ page }) => {
    // Every read fails as if offline (app/load-state.ts); a link inside the app skips the preloaded tool.
    await page.addInitScript(() =>
      localStorage.setItem("test:fail-loads", "1"),
    );
    await page.goto("/about");
    await expect(page.locator("main")).toBeVisible();
    await page.evaluate(() => {
      history.pushState({}, "", "/practice/online-looper-pedal");
      dispatchEvent(new PopStateEvent("popstate"));
    });
    await expect(page.getByTestId("practice-title")).toBeVisible();
    await page.waitForTimeout(500);
    const recent = await page.evaluate(() =>
      Object.entries(localStorage)
        .filter(([key]) => key.startsWith("practice-lab:recent:"))
        .map(([, value]) => value)
        .join(""),
    );
    expect(recent).not.toContain("online-looper-pedal");
  });
});

test.describe("Settings order", () => {
  const ORDER = [
    "account",
    "practice",
    "appearance",
    "ai",
    "timing",
    "data",
    "beta",
    "danger",
  ];

  test("sections run Account, Practice, Appearance, AI, Timing, Your data, Beta features, Delete", async ({
    page,
  }) => {
    await page.goto("/settings");
    await expect(page.getByTestId("beta-features")).toBeAttached();
    const ids = await page
      .locator("main section[id]")
      .evaluateAll((nodes) => nodes.map((n) => n.id));
    expect(ids).toEqual(ORDER);
    const nav = await page
      .locator("nav[aria-label='Settings sections'] a[href^='#']")
      .allInnerTexts();
    expect(nav).toEqual([
      "Account",
      "Practice",
      "Appearance",
      "AI",
      "Timing",
      "Your data",
      "Beta features",
      "Delete",
    ]);
    await shot(page, "settings-desktop");
  });

  test("the side list's Timing link lands on the timing section", async ({
    page,
  }) => {
    await page.goto("/settings");
    await page
      .locator("nav[aria-label='Settings sections']")
      .getByRole("link", { name: "Timing" })
      .click();
    await expect(page.getByTestId("settings-timing")).toBeInViewport();
  });

  test("/settings#beta still lands on Beta features", async ({ page }) => {
    await page.goto("/settings#beta");
    await expect(page.getByTestId("beta-features")).toBeInViewport();
  });

  test("on a phone", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/settings");
    await expect(page.getByTestId("settings-timing")).toBeAttached();
    await shot(page, "settings-phone");
  });
});
