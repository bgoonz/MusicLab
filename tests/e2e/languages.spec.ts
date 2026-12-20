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
    await expect(help.locator("p").last()).toContainText("Fija el tempo con");
    await expect(help.locator("p").last()).toContainText("«Tap tempo»");
  });

  test("Guides are in Spanish", async ({ page }) => {
    await page.goto("/guides");
    await expect(page.getByTestId("glossary")).toContainText("Plantilla");
    await page.goto("/guides/practice-with-a-gap-click");
    await expect(page.getByTestId("guide")).toContainText(
      "¿Cómo configuro un clic con silencios?",
    );
    await expect(
      page.getByRole("link", { name: "Metrónomo con compases en silencio" }),
    ).toHaveAttribute("href", "/practice/metronome-with-silent-bars");
  });

  test("Saved videos are in Spanish", async ({ page }) => {
    await page.goto("/videos");
    await expect(
      page.getByRole("heading", { name: "Guarda un video para empezar" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Listas de reproducción" }),
    ).toBeVisible();
  });

  test("Community is in Spanish", async ({ page }) => {
    await page.addInitScript(() =>
      localStorage.setItem("practice-lab:community", "device"),
    );
    await page.goto("/community");
    await expect(
      page.getByLabel("Buscar herramientas de la comunidad"),
    ).toBeVisible();
    await page.getByText("Más filtros").click();
    await expect(page.getByLabel("Nivel", { exact: true })).toContainText(
      "intermedio",
    );
  });
});

test.describe("Japanese browser", () => {
  test.use({ locale: "ja-JP" });

  test("How to practice is in Japanese", async ({ page }) => {
    await page.goto("/practice/online-metronome");
    await expect(page.locator("html")).toHaveAttribute("lang", "ja");
    const help = page.getByTestId("how-to");
    await help.locator("summary").press("Enter");
    await expect(help.locator("p").last()).toContainText("「Tap tempo」で設定し");
  });

  test("Guides are in Japanese", async ({ page }) => {
    await page.goto("/guides/your-data");
    await expect(page.getByTestId("guide")).toContainText("データの行き先");
    await expect(page.getByTestId("guide")).toContainText("この端末");
  });

  test("Community is in Japanese", async ({ page }) => {
    await page.addInitScript(() =>
      localStorage.setItem("practice-lab:community", "device"),
    );
    await page.goto("/community");
    await expect(page.getByLabel("コミュニティのツールを検索")).toBeVisible();
  });
});
