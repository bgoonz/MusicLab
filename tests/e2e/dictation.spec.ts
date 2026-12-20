import { expect, test, type Page } from "@playwright/test";

/**
 * The mic on AI prompts (ui/Dictation.tsx). Headless browsers have no speech recognizer, so a stand-in
 * takes its place: `window.__speak(phrases, final)` plays what the recognizer would report.
 */
const fakeRecognizer = (page: Page) =>
  page.addInitScript(() => {
    type Handler = ((event: unknown) => void) | null;
    class FakeRecognition {
      continuous = false;
      interimResults = false;
      lang = "";
      onresult: Handler = null;
      onerror: Handler = null;
      onend: (() => void) | null = null;
      start() {
        (
          window as unknown as { __recognition: FakeRecognition }
        ).__recognition = this;
      }
      stop() {
        this.onend?.();
      }
      abort() {
        this.onend?.();
      }
    }
    const w = window as unknown as Record<string, unknown>;
    w.SpeechRecognition = FakeRecognition;
    w.webkitSpeechRecognition = FakeRecognition;
    w.__speak = (phrases: string[], final: boolean) => {
      const results = phrases.map((transcript) => ({
        isFinal: final,
        0: { transcript },
      }));
      (w.__recognition as FakeRecognition).onresult?.({
        resultIndex: 0,
        results,
      });
    };
  });

const speak = (page: Page, phrases: string[], final = true) =>
  page.evaluate(
    ([p, f]) =>
      (
        window as unknown as { __speak: (p: string[], f: boolean) => void }
      ).__speak(p as string[], f as boolean),
    [phrases, final] as const,
  );

test("the home builder's mic adds spoken words after the typed ones", async ({
  page,
}) => {
  await fakeRecognizer(page);
  await page.goto("/");
  const box = page.getByTestId("hero-prompt");
  await box.fill("Practice");
  const mic = page.getByRole("button", { name: "Speak your idea" });
  await mic.click();
  await expect(
    page.getByRole("button", { name: "Stop listening" }),
  ).toHaveAttribute("aria-pressed", "true");

  // Words show while they are being heard, then the finished phrases replace them.
  await speak(page, ["switching G and"], false);
  await expect(box).toHaveValue("Practice switching G and");
  await speak(page, ["switching G and C", " with a countdown"]);
  await expect(box).toHaveValue("Practice switching G and C with a countdown");

  await page.getByRole("button", { name: "Stop listening" }).click();
  await expect(mic).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByTestId("hero-build")).toBeEnabled();
});

test("a refused microphone says how to allow it", async ({ page }) => {
  await fakeRecognizer(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Speak your idea" }).click();
  await page.evaluate(() => {
    const r = (
      window as unknown as {
        __recognition: {
          onerror: (e: { error: string }) => void;
          onend: () => void;
        };
      }
    ).__recognition;
    r.onerror({ error: "not-allowed" });
    r.onend();
  });
  await expect(
    page.getByRole("status").filter({ hasText: "Allow the microphone" }),
  ).toBeVisible();
});

test("the planner chat has a mic too", async ({ page }) => {
  await fakeRecognizer(page);
  await page.route("**/api/status", (route) =>
    route.fulfill({
      json: {
        configured: true,
        defaultModel: "anthropic/claude-opus-5.5",
        defaultEffort: "medium",
      },
    }),
  );
  await page.route("**/api/models", (route) => route.fulfill({ json: [] }));
  await page.goto("/calendar");
  const box = page.getByTestId("planner-input");
  await expect(box).toBeVisible();
  await page.getByRole("button", { name: "Speak to the planner" }).click();
  await speak(page, ["I have a recital in three weeks"]);
  await expect(box).toHaveValue("I have a recital in three weeks");
});

test("no mic where the browser can't recognize speech", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    delete w.webkitSpeechRecognition;
    delete w.SpeechRecognition;
  });
  await page.goto("/");
  await expect(page.getByTestId("hero-prompt")).toBeVisible();
  await expect(page.getByTestId("mic-button")).toHaveCount(0);
});
