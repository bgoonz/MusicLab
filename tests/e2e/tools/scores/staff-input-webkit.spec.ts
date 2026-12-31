import { devices, expect, test } from "@playwright/test";
import { MUTE_SCRIPT } from "../../../mute";
import { toolFrame } from "../../helpers";

const { defaultBrowserType: _, ...iPhone } = devices["iPhone 15 Pro"];
test.use({ ...iPhone, browserName: "webkit", launchOptions: {} });

test("Staff Writer draws the staff without a resize loop on a phone", async ({
  page,
}) => {
  await page.addInitScript(MUTE_SCRIPT);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/templates/staff-writer");
  const drawing = toolFrame(page).locator(".lab-staff-input-staff svg").first();
  await expect(drawing).toBeVisible();
  // Let WebKit deliver the size changes caused by the new drawing.
  await drawing.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }),
  );
  expect(errors).toEqual([]);
});
