import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { MUTE_SCRIPT } from "../../tests/mute";
const OUT = process.env.OUT ?? ".cache/shots/phoneui";
mkdirSync(OUT, { recursive: true });
const TOOLS = [
  "rhythm-reading",
  "polyrhythm-trainer",
  "gap-click-ramp",
  "groove-pads",
  "key-signature-reader",
];
for (const width of [360, 390, 430])
  for (const scheme of ["light", "dark"] as const)
    test(`phoneui-${width}-${scheme}-phone`, async ({ browser }) => {
      const context = await browser.newContext({
        viewport: { width, height: width === 360 ? 740 : 844 },
        colorScheme: scheme,
        deviceScaleFactor: 2,
        hasTouch: true,
        isMobile: true,
      });
      const page = await context.newPage();
      await page.addInitScript(MUTE_SCRIPT);
      const shot = (name: string) =>
        page.screenshot({ path: `${OUT}/${name}-${width}-${scheme}.png` });
      for (const id of TOOLS) {
        await page.goto(`/templates/${id}`);
        const tool = page.frameLocator('iframe[data-testid="tool-iframe"]');
        await expect(tool.locator("body")).toBeVisible();
        await page.waitForTimeout(1500);
        if (id === "key-signature-reader") {
          await tool.locator('[data-task="write"]').first().click();
          await page.waitForTimeout(600);
        }
        await shot(id);
      }
      await page.goto("/templates");
      await page.waitForTimeout(1500);
      await shot("templates");
      await page.goto("/community");
      await page.waitForTimeout(2000);
      await shot("community");
      await page.goto("/templates/groove-pads/edit");
      await page.waitForTimeout(2500);
      await shot("workshop");
      await page.goto("/new");
      await page.waitForTimeout(1500);
      await shot("workshop-empty");
      await context.close();
    });
