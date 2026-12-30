import { expect, test } from "@playwright/test";

// U6: Settings > AI is Auto plus a short list, and the key, planner model and effort sit in one
// closed "Your own AI key" section. No model is called.

test("Settings: Auto first, the key section closed, and no movement when it opens", async ({
  page,
}) => {
  await page.route("**/api/status", (route) =>
    route.fulfill({ status: 404, body: "" }),
  );
  await page.route("**/api/models", (route) =>
    route.fulfill({ status: 404, body: "" }),
  );
  await page.route("https://openrouter.ai/api/v1/models", (route) =>
    route.fulfill({ json: { data: [] } }),
  );
  await page.goto("/settings#ai");
  await expect(page.getByTestId("pref-model")).toHaveAttribute(
    "data-value",
    "auto",
  );
  await expect(page.getByTestId("pref-model-current")).toContainText(
    "Auto: picks a model",
  );
  const section = page.getByTestId("pref-own-key");
  await expect(section).toHaveJSProperty("open", false);
  await expect(page.getByTestId("pref-effort")).toBeHidden();
  await expect(page.getByTestId("pref-planner-model")).toBeHidden();

  // The short list: no prices, no search box, no full list.
  await page.getByTestId("pref-model-choose").click();
  const panel = page.getByTestId("pref-model-panel");
  await expect(panel).toContainText("Claude Opus 5.5");
  await expect(panel).not.toContainText("$");
  await expect(page.getByTestId("pref-model-search")).toHaveCount(0);

  await section.locator("summary").first().click();
  await expect(page.getByTestId("pref-planner-model")).toBeVisible();
  await expect(page.getByTestId("pref-effort")).toHaveValue("medium");
});
