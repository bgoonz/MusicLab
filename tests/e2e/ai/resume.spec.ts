import { expect, test, type Page } from "@playwright/test";
import { runTool, toolFile, toolFrame } from "../helpers";

declare global {
  interface Window {
    __skewMs: number;
  }
}

// Phase 20 "Find and resume" and "Before you start a tool": the Library finds tools and says where each
// came from; tool pages say what a tool uses before it runs.

test("a first visit offers templates, and the Templates page says when each was last opened", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByTestId("browse-templates")).toBeVisible();
  await expect(
    page.getByPlaceholder(
      "e.g. Practice switching between G, C and D chords with a countdown",
    ),
  ).toBeVisible();
  await expect(page.getByText("Try an example")).toHaveCount(0);
  // Home's way to every template is "All tools", beside the daily five (U4).
  await expect(page.getByTestId("browse-templates")).toHaveText(/All tools/);

  await page.goto("/practice/interval-ear-training");
  await page.locator("main h1").first().waitFor();
  await page.goto("/");
  await page.getByTestId("browse-templates").click();
  await expect(page).toHaveURL(/\/templates$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Templates");
  await expect(
    page
      .getByRole("link", { name: /^Ear Trainer/ })
      // Only opened, not played: "Opened", never "Practiced" (U1; "Practiced says practice" below has the played case).
      .filter({ hasText: "Opened just now" }),
  ).toHaveCount(1);
  await page.getByTestId("template-search").fill("chord");
  await expect(page).toHaveURL(/\/templates\?q=chord$/);
  // Chord ear training is the Ear Trainer's Chords now (11 December 2026).
  await expect(page.getByTestId("all-templates")).not.toContainText(
    "Chromatic Tuner",
  );
  await expect(page.getByTestId("all-templates")).toContainText("Ear Trainer");
});

test("Your tools lists every tool, newest first, one press from the Library", async ({
  page,
}) => {
  test.setTimeout(180_000);
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]) {
    await runTool(
      page,
      toolFile(`shelf-drill-${n}abc123`, `<p>${n}</p>`, {
        title: `Shelf Drill ${n}`,
        category: "Rhythm",
      }),
    );
  }
  // Opening a tool counts as using it. Drill 1 twice, drill 2 once, so they lead even though they're the oldest.
  const opens = (id: string) =>
    page.evaluate((toolId) => {
      const key = Object.keys(localStorage).find((name) =>
        name.startsWith("practice-lab:opens:"),
      );
      if (!key) return 0;
      const counts = JSON.parse(localStorage.getItem(key) ?? "{}") as Record<
        string,
        number
      >;
      return counts[`/t/${toolId}`] ?? 0;
    }, id);
  await page.goto("/t/shelf-drill-1abc123");
  await expect(page.getByTestId("tool-title")).toHaveText("Shelf Drill 1");
  await expect
    .poll(() => opens("shelf-drill-1abc123"))
    .toBeGreaterThanOrEqual(1);
  await page.goto("/");
  await page.goto("/t/shelf-drill-1abc123");
  await expect(page.getByTestId("tool-title")).toHaveText("Shelf Drill 1");
  await expect
    .poll(() => opens("shelf-drill-1abc123"))
    .toBeGreaterThanOrEqual(2);
  await page.goto("/t/shelf-drill-2abc123");
  await expect(page.getByTestId("tool-title")).toHaveText("Shelf Drill 2");
  await expect
    .poll(() => opens("shelf-drill-2abc123"))
    .toBeGreaterThanOrEqual(1);
  await page.goto("/");

  // Home is the builder and Start practicing; the lists are on Your tools.
  await expect(page.getByTestId("daily-five")).toBeVisible();
  await expect(page.getByTestId("tool-card")).toHaveCount(0);
  // Your tools is a link on the Library, not in the sidebar (Bryan, 20 December).
  const sidebar = page.getByRole("navigation", { name: "Main" });
  await expect(sidebar.getByRole("link", { name: "Your tools" })).toHaveCount(
    0,
  );
  await page
    .getByRole("main")
    .getByRole("link", { name: "Your tools" })
    .click();
  await expect(page).toHaveURL(/\/tools$/);
  // The sidebar keeps Library marked there.
  await expect(sidebar.getByRole("link", { name: "Library" })).toHaveClass(
    /active/,
  );
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Your tools",
  );
  const all = page.getByTestId("all-tools");
  await expect(all.getByTestId("tool-card")).toHaveCount(11);
  await expect(
    all.locator("[data-testid=tool-card] strong").first(),
  ).toHaveText("Shelf Drill 11");
  await expect(all).toContainText("Shelf Drill 3");
});

test("the full list supports search, and cards show source, practice and a ⋯ menu", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile("my-drill-abc123", `<p>a</p>`, {
      title: "Quokka Drill",
      category: "Rhythm",
    }),
  );
  await page.goto("/tools");
  const card = page
    .getByTestId("tool-card")
    .filter({ hasText: "Quokka Drill" });
  await expect(card.getByTestId("card-practiced")).toHaveText(
    "Not practiced on this device yet",
  );
  await expect(card.getByTestId("card-source")).toHaveCount(0);

  await page.getByTestId("tools-search").fill("quokka");
  await expect(card).toBeVisible();
  await page.getByTestId("tools-search").fill("interval");
  await expect(
    page.getByText("None of your tools match “interval”."),
  ).toBeVisible();
  await page.getByTestId("tools-search").fill("");

  await card.getByTestId("card-menu").click();
  await expect(card.getByRole("menuitem")).toHaveText([
    "Customize",
    "Publish to the community…",
    "Export tool file",
    "Delete…",
  ]);
  await card.getByRole("menuitem", { name: "Customize" }).click();
  await expect(page).toHaveURL(/\/t\/my-drill-abc123\/edit$/);

  await page.goto("/t/my-drill-abc123");
  await page.getByTestId("tool-title").waitFor();
  await page.goto("/tools");
  await expect(
    page
      .getByTestId("tool-card")
      .filter({ hasText: "Quokka Drill" })
      .getByTestId("card-practiced"),
  ).toHaveText("Opened just now");
});

test("a template copy is labelled, and tools with the same title show when each was made", async ({
  page,
}) => {
  // Customizing by hand saves a copy based on the template.
  await page.goto("/templates/gap-click-ramp/edit");
  await page.getByTestId("show-code").click();
  const source = page.getByTestId("source");
  await source.fill(
    (await source.inputValue()).replace(
      '"description": "',
      '"description": "Mine. ',
    ),
  );
  await page.getByTestId("run").click();
  await expect(page).toHaveURL(/\/t\/[^/]+\/edit$/);
  await runTool(
    page,
    toolFile("other-click-abc123", `<p>b</p>`, {
      title: "Timing Trainer",
      category: "Rhythm",
    }),
  );
  await page.goto("/tools");
  const cards = page
    .getByTestId("tool-card")
    .filter({ hasText: "Timing Trainer" });
  await expect(cards).toHaveCount(2);
  await expect(cards.getByTestId("card-source")).toHaveText(["Template copy"]);
  await expect(cards.first()).toContainText("Made ");
});

test("tool pages badge what a tool uses, and fold the instructions and the details into one line", async ({
  page,
}) => {
  await page.goto("/practice/sing-back-intervals-melodies");
  await expect(page.getByTestId("permissions")).toContainText(
    "Uses the microphone",
  );
  const howTo = page.getByTestId("how-to");
  await expect(howTo).not.toHaveAttribute("open");
  await expect(page.getByTestId("permission-notes")).toBeHidden();
  await howTo.locator("summary").click();
  await expect(howTo.locator("p").first()).toBeVisible();
  await expect(page.getByTestId("permission-notes")).toContainText(
    "never audio",
  );
});

test("the Workshop's main action is Build when empty and Change when there is a tool", async ({
  page,
}) => {
  await page.route("**/api/status", (route) =>
    route.fulfill({
      json: {
        configured: false,
        defaultModel: "anthropic/claude-opus-5.5",
        defaultEffort: "high",
      },
    }),
  );
  await page.goto("/new?code");
  await expect(page.getByTestId("ai-create")).toHaveText("Build tool");
  await expect(page.getByTestId("ai-refine")).toHaveCount(0);
  await expect(page.getByTestId("publish")).toHaveCount(0);
  await expect(page.getByTestId("ai-options")).toBeVisible();
  await expect(page.getByTestId("ai-model")).toHaveCount(0);

  await page.goto("/templates/gap-click-ramp/edit");
  await expect(page.getByTestId("ai-refine")).toHaveText("Change this tool");
  await expect(page.getByTestId("ai-refine")).toHaveClass(/primary/);
  await expect(page.getByTestId("ai-create")).toHaveText(
    "Build a new tool instead",
  );
  await expect(page.getByTestId("publish")).toHaveCount(0);
});

// An honest "Practiced / Opened" (U1, docs/plans/intuitive-app.md).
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
    // Let the session record reach the store (the guest's IndexedDB). The app makes the database when it first saves:
    // opening it here before that would leave it an empty one.
    await expect
      .poll(() =>
        page.evaluate(async () => {
          const known = await indexedDB.databases();
          if (!known.some((db) => db.name === "practice-lab-sessions"))
            return 0;
          return new Promise<number>((resolve) => {
            const open = indexedDB.open("practice-lab-sessions");
            open.onerror = () => resolve(0);
            open.onsuccess = () => {
              const db = open.result;
              const all = db
                .transaction("sessions")
                .objectStore("sessions")
                .count();
              all.onsuccess = () => {
                db.close();
                resolve(all.result);
              };
            };
          });
        }),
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
  });
});
