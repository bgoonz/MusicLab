import { expect, test } from "@playwright/test";

// The website in the visitor's language (docs/plans/i18n.md): a Spanish and a Japanese browser get the
// translated pages without choosing anything. In-tool button names stay English on purpose.

test.describe("Spanish browser", () => {
  test.use({ locale: "es-ES" });

  test("How to practice is in Spanish", async ({ page }) => {
    await page.goto("/practice/online-metronome");
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    const help = page.getByTestId("how-to");
    await help.locator("summary").press("Enter");
    await expect(help.locator("p")).toContainText("Fija el tempo con");
    await expect(help.locator("p")).toContainText("«Tap tempo»");
  });
});

test.describe("Japanese browser", () => {
  test.use({ locale: "ja-JP" });

  test("How to practice is in Japanese", async ({ page }) => {
    await page.goto("/practice/online-metronome");
    await expect(page.locator("html")).toHaveAttribute("lang", "ja");
    const help = page.getByTestId("how-to");
    await help.locator("summary").press("Enter");
    await expect(help.locator("p")).toContainText("「Tap tempo」で設定し");
  });
});
