import {
  expect,
  test,
  type Locator,
  type CDPSession,
  type Page,
} from "@playwright/test";
import { runTool, toolFile, toolFrame } from "../helpers";
import { practiceSlug } from "../../../apps/web/src/library/practice-pages/practice-routes";
import { COMMAND_ORDER } from "../../../apps/web/src/tool/commands";

test("template buttons follow the visible catalog, wrap and stay on the same kind of page", async ({
  page,
}) => {
  await page.goto("/templates");
  const cards = page
    .getByTestId("all-templates")
    .locator('a[href^="/practice/"]');
  await expect(cards.first()).toBeVisible();
  const paths = await cards.evaluateAll((links) =>
    links.map((link) => link.getAttribute("href")!),
  );
  await cards.first().click();
  const previous = page.getByTestId("previous-tool");
  const next = page.getByTestId("next-tool");
  await expect(previous).toHaveAttribute("href", paths.at(-1)!);
  await expect(next).toHaveAttribute("href", paths[1]!);
  await next.click();
  await expect(page).toHaveURL(paths[1]!);
  await previous.click();
  await expect(page).toHaveURL(paths[0]!);
  await page.goto("/templates/standard-metronome");
  await expect(next).toHaveAttribute("href", /^\/templates\//);
  await next.click();
  await expect(previous).toHaveAttribute(
    "href",
    "/templates/standard-metronome",
  );
});

test("saved tools and Community tools stay in their own lists", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("practice-lab:community", "device"),
  );
  const published: string[] = [];
  for (const id of ["nav-first", "nav-second"]) {
    await runTool(
      page,
      toolFile(id, "<p>Practice</p>", { description: "Navigation check" }),
    );
    await page.goto("/t/" + id);
    await page.getByTestId("tool-menu").click();
    await page.getByTestId("menu-publish").click();
    await page.getByTestId("publish-name").fill("Sam");
    await page.getByTestId("confirm-publish").click();
    published.push(
      (await page.getByTestId("view-published").getAttribute("href"))!,
    );
  }
  await page.getByTestId("next-tool").click();
  await expect(page).toHaveURL("/t/nav-first");
  await page.goto(published[0]!);
  await page.getByTestId("previous-tool").click();
  await expect(page).toHaveURL(published[1]!);
  await expect(page.getByTestId("community-title")).toHaveText("nav-second");
});

// Trusted touches reach the cross-origin frame through Chromium's normal input routing.
async function swipe(
  session: CDPSession,
  target: Locator,
  dx: number,
  dy = 0,
  hold = 0,
) {
  // Give Chromium time to route the next gesture back into the cross-origin frame after a fling.
  await new Promise((resolve) => setTimeout(resolve, 650));
  await target.scrollIntoViewIfNeeded();
  const box = (await target.boundingBox())!;
  const x = dx < 0 ? 300 : 90;
  const y = Math.round(box.y + box.height / 2);

  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y }],
  });
  if (hold) await new Promise((resolve) => setTimeout(resolve, hold));
  for (let n = 1; n <= 4; n++)
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: x + (dx * n) / 4, y: y + (dy * n) / 4 }],
    });
  await session.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
}

test.describe("phone", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });
  test("only a firm horizontal swipe changes tools, in the frame and on the page", async ({
    page,
  }) => {
    for (const id of ["nav-a", "nav-b", "nav-c"])
      await runTool(
        page,
        toolFile(
          id,
          '<div id="space" style="height:140px">Swipe here</div><input type="range" style="width:100%">',
        ),
      );
    await page.goto("/t/nav-b");
    const space = toolFrame(page).locator("#space");
    await expect(space).toBeVisible();
    await expect(page.getByTestId("next-tool")).toHaveAttribute(
      "href",
      "/t/nav-a",
    );
    await expect(page.getByTestId("previous-tool")).toHaveAttribute(
      "href",
      "/t/nav-c",
    );
    const session = await page.context().newCDPSession(page);
    await expect(page.getByTestId("next-tool")).toBeVisible();

    await swipe(session, space, -55);
    await swipe(session, space, -195, 0, 510);
    await swipe(session, toolFrame(page).locator("input"), -195);
    await expect(toolFrame(page).locator("input")).not.toHaveValue("50");
    await swipe(session, space, -120, -110);
    await expect(page).toHaveURL("/t/nav-b");
    await swipe(session, space, -200);
    await expect(page).toHaveURL("/t/nav-a");
    await expect(page.getByTestId("tool-title")).toHaveText("nav-a");
    await swipe(
      session,
      page.getByTestId("tool-about-section").locator("h2").first(),
      200,
    );
    await expect(page).toHaveURL("/t/nav-b");
    await session.detach();
    await expect(page.getByTestId("tool-title")).toHaveText("nav-b");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
  });
});

/**
 * One tool page (U2, docs/plans/intuitive-app.md): the same bar at all four addresses (back, name, Settings,
 * Reset, Full screen, Share, ⋯), the ⋯ menu in its fixed order, one Share panel, and the tool high on a laptop
 * screen with no scrollbar inside it.
 */
const DAILY_FIVE = [
  "standard-metronome",
  "chromatic-tuner",
  "chord-play-along",
  "interval-ear",
  "looper",
];

test.describe("one tool page", () => {
  // The community is kept on this device here, so tests never touch the shared Firestore catalog.
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() =>
      localStorage.setItem("practice-lab:community", "device"),
    );
  });

  test("all four addresses draw the same bar, and ⋯ keeps one order", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    // Your tool (/t/:id), published so it has a Community page (/community/:id) too.
    await runTool(
      page,
      toolFile("u2-bar-abc123", `<p id="ok">Bar check</p>`, {
        title: "Bar Check",
        description: "A tool to check the bar.",
        category: "Rhythm",
      }),
    );
    await page.goto("/t/u2-bar-abc123");
    await page.getByTestId("tool-menu").click();
    await page.getByTestId("menu-publish").click();
    await page.getByTestId("publish-name").fill("Sam");
    await page.getByTestId("confirm-publish").click();
    await expect(page.getByTestId("publish-panel")).toContainText(
      "Published (version 1) as Sam",
    );
    const communityPath = await page
      .getByTestId("view-published")
      .getAttribute("href");
    expect(communityPath).toMatch(/^\/community\//);

    const addresses = [
      { path: "/t/u2-bar-abc123", title: "tool-title" },
      { path: communityPath!, title: "community-title" },
      { path: "/templates/standard-metronome", title: "tool-title" },
      {
        path: `/practice/${practiceSlug("standard-metronome")}`,
        title: "practice-title",
      },
    ];
    const expected = [
      "tool-back",
      "name",
      "tool-reset",
      "tool-full-screen",
      "customize",
      "tool-share",
      "tool-menu",
    ];
    for (const { path, title } of addresses) {
      await page.goto(path);
      await expect(page.getByTestId(title)).toBeVisible();
      // The h1 is in the bar, and it is the page's only one.
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(
        page.getByTestId("tool-bar").getByTestId(title),
      ).toBeVisible();
      expect(await barParts(page), path).toEqual(expected);
      const slots = await menuSlots(page);
      expect(inOrder(slots), `${path}: ${slots.join(", ")}`).toBe(true);
      expect(slots, path).toContain("about");
      expect(slots, path).toContain("export");
      // Delete, where there is one, is last.
      if (slots.includes("delete")) expect(slots.at(-1)).toBe("delete");
      // No second Share or ← from the page around it.
      await expect(page.locator(".page-share")).toBeHidden();
      await expect(page.getByTestId("page-back")).toBeHidden();
    }
  });

  test("phones keep the icon bar: the name, then the icons, no ←", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/templates/standard-metronome");
    const parts = await barParts(page);
    expect(parts[0]).toBe("name");
    expect(parts).not.toContain("tool-back");
    expect(parts.slice(-4)).toEqual([
      "tool-reset",
      "tool-full-screen",
      "tool-share",
      "tool-menu",
    ]);
    // Icons only: each a 44px square, on one row.
    for (const id of [
      "tool-reset",
      "tool-full-screen",
      "tool-share",
      "tool-menu",
    ]) {
      const box = await page.getByTestId(id).boundingBox();
      expect(box?.width, id).toBe(44);
      expect(box?.height, id).toBe(44);
    }
    const bar = await page.getByTestId("tool-bar").boundingBox();
    expect(bar!.height).toBeLessThan(70);
  });

  for (const file of DAILY_FIVE) {
    test(`${file}: at 1280x800 the tool starts by y = 200, with no scrollbar inside`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      const paths = [`/templates/${file}`];
      const slug = practiceSlug(file);
      if (slug) paths.push(`/practice/${slug}`);
      for (const path of paths) {
        await page.goto(path);
        const frame = page.locator('iframe[data-testid="tool-iframe"]');
        await expect(frame).toBeVisible();
        const top = (await page.getByTestId("tool-bar").boundingBox())!.y;
        expect(top, `${path}: the tool's bar`).toBeLessThanOrEqual(200);
        const box = (await frame.boundingBox())!;
        expect(box.y, `${path}: the tool itself`).toBeLessThanOrEqual(200);
        // The frame grows to the tool's height (ToolFrame), so nothing scrolls inside it.
        await expect
          .poll(
            () =>
              toolFrame(page)
                .locator("html")
                .evaluate(
                  (html) =>
                    html.scrollHeight - window.innerHeight <= 1 &&
                    html.scrollWidth - window.innerWidth <= 1,
                ),
            {
              message: `${path}: no scrollbar inside the tool`,
              timeout: 10_000,
            },
          )
          .toBe(true);
      }
    });
  }

  // Copying the link and "Link copied" are in settings-link.spec.ts; here, the link without settings, the switch,
  // Escape handing focus back to Share, and the link opening with the shared-settings notice.
  test("About this tool sits under it and ⋯, About scrolls to it; Share shows the link, a switch adds my settings", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/templates/standard-metronome");
    const about = page.getByTestId("tool-about-section");
    // Shown once the tool's height is known (so it doesn't jump), then under the tool, not above it.
    await expect(about).toBeVisible();
    const tool = (await page.getByTestId("tool-bar").boundingBox())!;
    const aboutBox = (await about.boundingBox())!;
    expect(aboutBox.y).toBeGreaterThan(tool.y);
    await expect(about.getByTestId("how-to")).toBeAttached();
    await page.getByTestId("tool-menu").click();
    await page.getByTestId("menu-about").click();
    await expect(about).toBeInViewport();

    await page.getByTestId("tool-share").click();
    const panel = page.getByTestId("share-panel");
    await expect(panel).toBeVisible();
    const link = page.getByTestId("share-link");
    await expect(link).toHaveValue(/\/templates\/standard-metronome$/);
    await page.getByTestId("share-with-settings").check();
    await expect(link).toHaveValue(
      /\/templates\/standard-metronome\?settings=/,
    );
    const shared = new URL(await link.inputValue());
    // Escape closes it, and focus goes back to Share.
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await expect(page.getByTestId("tool-share")).toBeFocused();
    // The link opens the tool with those settings.
    await page.goto(shared.pathname + shared.search);
    await expect(page.getByTestId("shared-settings-notice")).toBeVisible();
  });
});

/** The bar's parts, left to right, by test id (the h1 as "name"). */
async function barParts(page: Page): Promise<string[]> {
  const bar = page.getByTestId("tool-bar");
  await expect(bar).toBeVisible();
  return bar.evaluate((root) => {
    const ids = [
      "tool-back",
      "name",
      "tool-panel",
      "tool-reset",
      "tool-full-screen",
      "customize",
      "tool-share",
      "tool-menu",
    ];
    const found = ids
      .map((id) => {
        // Customize with AI is edit-tool on your tools and templates, edit-original on your Community page.
        const element =
          id === "name"
            ? root.querySelector("h1")
            : id === "customize"
              ? root.querySelector(
                  '[data-testid="edit-tool"], [data-testid="edit-original"]',
                )
              : root.querySelector(`[data-testid="${id}"]`);
        if (!element) return null;
        const box = element.getBoundingClientRect();
        if (box.width === 0 || getComputedStyle(element).display === "none")
          return null;
        return { id, x: box.left };
      })
      .filter((part): part is { id: string; x: number } => part !== null);
    return found.sort((a, b) => a.x - b.x).map((part) => part.id);
  });
}

/** The ⋯ menu's commands, top to bottom, by slot. */
async function menuSlots(page: Page): Promise<string[]> {
  await page.getByTestId("tool-menu").click();
  const list = page.getByTestId("tool-menu-list");
  await expect(list).toBeVisible();
  const slots = await list
    .locator("[role=menuitem]")
    .evaluateAll((items) =>
      items.map((item) => item.getAttribute("data-slot")!),
    );
  await page.keyboard.press("Escape");
  await expect(list).toBeHidden();
  return slots;
}

const inOrder = (slots: string[]) =>
  slots.every(
    (slot, i) =>
      i === 0 ||
      COMMAND_ORDER.indexOf(slot as (typeof COMMAND_ORDER)[number]) >=
        COMMAND_ORDER.indexOf(slots[i - 1] as (typeof COMMAND_ORDER)[number]),
  );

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

// The bar's buttons (U2) sit where Customize and Export were: the "?" covers none of them.
const BAR_BUTTONS = [
  "tool-reset",
  "tool-full-screen",
  "tool-share",
  "tool-menu",
];

async function questionMarkCoversNothing(page: Page, where: string) {
  const toggle = page.getByTestId("page-tip-toggle");
  await expect(toggle).toBeVisible();
  const tip = (await toggle.boundingBox())!;
  for (const id of BAR_BUTTONS)
    expect(overlap(tip, await box(page, id)), `"?" over ${id} ${where}`).toBe(
      false,
    );
}

// Customize with AI is its own button in the bar on the website (Bryan, 19 December), still never the bright
// primary. Phones have no room for it in the bar's one row: it sits under the tool and first in ⋯.
// (U1, docs/plans/intuitive-app.md.)
test.describe('Customize with AI has its own button, and the "?" covers nothing', () => {
  for (const path of [
    "/templates/fretboard-shapes",
    "/practice/online-looper-pedal",
  ]) {
    test(`${path}: in the bar, not a bright button; the "?" covers none of the bar at 1280px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(path);
      // Checked once the bar is there: "main .primary" counted at once passed only before the page drew,
      // and the page's one bright button is the rating form's Post review (18 December).
      const bar = page.getByTestId("tool-bar");
      await expect(bar).toBeVisible();
      await questionMarkCoversNothing(page, `on ${path} at 1280px`);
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

  test('a phone has it under the tool and in ⋯, and the "?" covers none of the bar', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/templates/fretboard-shapes");
    await expect(page.getByTestId("tool-bar")).toBeVisible();
    await questionMarkCoversNothing(page, "at 375px");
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

  // 1280 and 375 px are checked in the two tests above.
  for (const size of [
    { width: 1100, height: 800 },
    { width: 961, height: 800 },
    { width: 768, height: 1024 },
  ]) {
    test(`the "?" covers none of the bar at ${size.width}px`, async ({
      page,
    }) => {
      await page.setViewportSize(size);
      await page.goto("/templates/fretboard-shapes");
      await questionMarkCoversNothing(page, `at ${size.width}px`);
    });
  }
});
