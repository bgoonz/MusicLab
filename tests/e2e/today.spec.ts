import { expect, test } from "@playwright/test";
import { toolFrame } from "./helpers";

test("a routine opens each drill with its settings, collects results and ends with a saved recap", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Today", exact: true }).click();
  await page.getByTestId("starter-routine").click();

  // Drill 1: the interval trainer, opened with the routine's settings.
  await expect(page.getByTestId("drill-title")).toHaveText("Interval Ear Trainer");
  const frame = toolFrame(page);
  await expect(frame.locator("#direction")).toHaveValue("up", { timeout: 15_000 });
  await expect(page.getByTestId("drill-timer")).toHaveText(/^[12]:\d\d$/);

  // Answer one question so the tool reports a result.
  await frame.getByRole("button", { name: "Start" }).click();
  await frame.locator("#choices button:not([hidden])").first().click();
  await expect(frame.locator("#score")).toHaveText(/^[01] \/ 1$/);

  // Drill 2 and 3, then the recap.
  await page.getByTestId("next-drill").click();
  await expect(page.getByTestId("drill-title")).toHaveText("Rhythm Reading");
  await expect(frame.locator("#level")).toHaveValue("1", { timeout: 15_000 });
  await page.getByTestId("next-drill").click();
  await expect(page.getByTestId("drill-title")).toHaveText("Chord Play-Along");
  await expect(frame.locator("#progression")).toHaveValue("C G Am F", { timeout: 15_000 });
  await page.getByTestId("next-drill").click();

  const recap = page.getByTestId("recap");
  await expect(recap).toContainText(/of 1 intervals, best streak/);
  await page.getByTestId("pick-up-note").fill("Try descending next time");
  await page.getByTestId("save-session").click();

  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByTestId("pick-up")).toContainText("Try descending next time");
  await expect(page.getByTestId("history")).toContainText("10-minute warm-up");
  await expect(page.getByTestId("routines")).toContainText("Practiced");
});

test("routine settings reach the tool, and edits are saved", async ({ page }) => {
  await page.goto("/today");
  await page.getByTestId("new-routine").click();
  await page.getByTestId("routine-title").fill("Fifths only");
  await page.getByTestId("add-drill").selectOption({ label: "Interval Ear Trainer" });
  await page.getByLabel("Open with these settings").check();
  await page.getByLabel("Intervals").selectOption("perfect");
  await page.getByLabel("Direction").selectOption("down");
  await page.getByLabel("Minutes for Interval Ear Trainer").fill("3");
  await expect(page.getByTestId("save-state")).toHaveText("Saved");

  await page.reload();
  await expect(page.getByTestId("routine-title")).toHaveValue("Fifths only");
  await expect(page.getByLabel("Intervals")).toHaveValue("perfect");

  await page.getByTestId("play-routine").click();
  const frame = toolFrame(page);
  await expect(frame.locator("#focus")).toHaveValue("perfect", { timeout: 15_000 });
  await expect(frame.locator("#direction")).toHaveValue("down");
  // Only the fourth, fifth and octave are offered.
  await expect(frame.locator("#choices button:not([hidden])")).toHaveCount(3);
  await expect(page.getByTestId("drill-timer")).toHaveText(/^[23]:\d\d$/);
});

test("a lesson's practice plan becomes a routine", async ({ page }) => {
  await page.route("**/api/status", (route) => route.fulfill({ json: { configured: true, defaultModel: "anthropic/claude-opus-5.5", defaultEffort: "high" } }));
  await page.route("**/api/models", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/lesson", (route) => route.fulfill({
    contentType: "application/x-ndjson",
    body: `${JSON.stringify({ type: "lesson", digest: {
      title: "Ear lesson", summary: "", topics: [], notes: "## Fifths",
      plan: [
        { title: "Fifths by ear", details: "Ten a day.", minutes: 4, toolIdea: "", template: "interval-ear" },
        { title: "Listen to Coltrane", details: "", minutes: null, toolIdea: "", template: null },
      ],
    } })}\n`,
  }));
  await page.goto("/lessons/new");
  await page.getByTestId("lesson-transcript").fill("fifths by ear");
  await page.getByTestId("lesson-cleanup").click();
  await page.getByTestId("make-routine").click();

  await expect(page.getByTestId("routine-title")).toHaveValue("Practice: Ear lesson");
  await expect(page.getByTestId("drills")).toContainText("Interval Ear Trainer");
  await expect(page.getByLabel("Minutes for Fifths by ear")).toHaveValue("4");
  await expect(page.getByTestId("drills").locator(".drill")).toHaveCount(1);
});
