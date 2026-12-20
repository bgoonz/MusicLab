import { expect, test, type Page } from "@playwright/test";
import { runTool, toolFile, toolFrame } from "./helpers";
import { practiceSlug } from "../../apps/web/src/library/practice-routes";
import { COMMAND_ORDER } from "../../apps/web/src/tool/commands";

/**
 * U2, one tool page (docs/plans/intuitive-app.md): the same bar at all four addresses (back, name, Settings,
 * Reset, Full screen, Share, ⋯), the ⋯ menu in its fixed order, one Share panel, Add to your tools on a
 * template, one Publish form, and the tool high on a laptop screen with no scrollbar inside it.
 * `U2_SHOTS=<folder>` also saves the screenshots for the log.
 */

const SHOTS = process.env.U2_SHOTS;
async function shot(page: Page, name: string) {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

// The community is kept on this device here, so tests never touch the shared Firestore catalog.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("practice-lab:community", "device"),
  );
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
    await expect(page.getByTestId("tool-bar").getByTestId(title)).toBeVisible();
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
  await shot(page, "phone-bar");
});

const DAILY_FIVE = [
  "standard-metronome",
  "chromatic-tuner",
  "chord-play-along",
  "video-loop-practice",
  "looper",
];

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
          { message: `${path}: no scrollbar inside the tool`, timeout: 10_000 },
        )
        .toBe(true);
      if (path.startsWith("/templates/standard-metronome"))
        await shot(page, "desktop-metronome");
    }
  });
}

test("Share: the link, and a switch that adds my settings", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/templates/standard-metronome");
  await page.getByTestId("tool-share").click();
  const panel = page.getByTestId("share-panel");
  await expect(panel).toBeVisible();
  const link = page.getByTestId("share-link");
  await expect(link).toHaveValue(/\/templates\/standard-metronome$/);
  await page.getByTestId("share-with-settings").check();
  await expect(link).toHaveValue(/\/templates\/standard-metronome\?settings=/);
  await shot(page, "share-panel");
  await page.getByTestId("copy-share-link").click();
  await expect(page.getByTestId("share-status")).toHaveText("Link copied");
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("?settings=");
  // Escape closes it, and focus goes back to Share.
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(page.getByTestId("tool-share")).toBeFocused();
  // The link opens the tool with those settings.
  await page.goto(new URL(copied).pathname + new URL(copied).search);
  await expect(page.getByTestId("shared-settings-notice")).toBeVisible();
});

test("Add to your tools keeps a template as it is", async ({ page }) => {
  await page.goto(`/practice/${practiceSlug("standard-metronome")}`);
  await page.getByTestId("tool-menu").click();
  await page.getByTestId("add-to-tools").click();
  await expect(page).toHaveURL(/\/t\/[\w-]+$/);
  await expect(page.getByTestId("tool-title")).toHaveText("Standard Metronome");
  await page.goto("/tools");
  await expect(page.getByTestId("tool-card").first()).toContainText(
    "Standard Metronome",
  );
});

test("About this tool, under it: description, badges and How to practice, in the page", async ({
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
});

test("a card's Publish opens the tool page's one form", async ({ page }) => {
  await runTool(
    page,
    toolFile("u2-publish-abc123", `<p id="ok">Publish check</p>`, {
      title: "Publish Check",
      description: "A tool to check publishing.",
      category: "Rhythm",
    }),
  );
  await page.goto("/tools");
  const card = page
    .getByTestId("tool-card")
    .filter({ hasText: "Publish Check" });
  await card.getByTestId("card-menu").click();
  await page.getByTestId("card-publish").click();
  await expect(page).toHaveURL(/\/t\/u2-publish-abc123#publish$/);
  // The same form as ⋯ › Publish: name, category, instrument and level.
  await expect(page.getByTestId("publish-name")).toBeVisible();
  await expect(page.getByTestId("publish-category")).toBeVisible();
  await expect(page.getByTestId("publish-instrument")).toBeVisible();
  await expect(page.getByTestId("publish-level")).toBeVisible();
});
