import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { runTool, toolFile } from "../../helpers";

test("a default tempo can be typed a digit at a time", async ({ page }) => {
  await page.goto("/settings");
  await page.getByTestId("pref-tempo-mode").selectOption("custom");
  const tempo = page.getByTestId("pref-tempo");
  await tempo.focus();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("120");
  await expect(tempo).toHaveValue("120");
  await tempo.blur();
  await expect(tempo).toHaveValue("120");
  await page.waitForTimeout(500);
  await page.reload();
  await expect(page.getByTestId("pref-tempo")).toHaveValue("120");
});

test("practice preferences become tools' starting values, but a tool's own settings win", async ({
  page,
}) => {
  await page.goto("/settings");
  await page.getByTestId("pref-tempo-mode").selectOption("custom");
  await page.getByTestId("pref-tempo").fill("104");
  await page.getByTestId("pref-clef").selectOption("bass");
  await page.waitForTimeout(500); // the tempo box saves shortly after typing stops

  await page.goto("/templates/gap-click-ramp");
  const sandbox = () => page.frames().find((f) => f.url().includes("/run"))!;
  await expect
    .poll(async () =>
      sandbox()?.evaluate(
        () =>
          // Undefined until the tool has loaded; the poll then asks again.
          (window as unknown as { lab?: { clock: { bpm: number } } }).lab?.clock
            .bpm,
      ),
    )
    .toBe(104);

  await page.goto("/templates/note-reader");
  await expect(
    page.frameLocator('iframe[data-testid="tool-iframe"]').locator("#clef"),
  ).toHaveValue("bass", { timeout: 15_000 });

  // Settings survive a reload.
  await page.goto("/settings");
  await expect(page.getByTestId("pref-tempo")).toHaveValue("104");
});

test("what you tell the AI about yourself goes with every generation", async ({
  page,
}) => {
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
  const bodies: Record<string, unknown>[] = [];
  await page.route("**/api/generate", async (route) => {
    bodies.push(route.request().postDataJSON() as Record<string, unknown>);
    const tool = {
      manifest: {
        id: "cello-drill-abc123",
        version: 1,
        sdkVersion: "0",
        title: "Cello Drill",
        description: "x",
        category: "Technique",
        permissions: [],
      },
      html: "<p>ok</p>",
    };
    await route.fulfill({
      contentType: "application/x-ndjson",
      body: `${JSON.stringify({ type: "tool", tool, summary: "Done." })}\n`,
    });
  });

  await page.goto("/settings");
  await page.getByTestId("pref-instrument").fill("cello");
  await page
    .getByTestId("pref-instructions")
    .fill("Intermediate; I read bass and tenor clef.");
  await page.waitForTimeout(500);
  await page.goto("/new?code");
  await page.getByTestId("ai-prompt").fill("shifting drill");
  await page.getByTestId("ai-create").click();
  await expect.poll(() => bodies.length).toBe(1);
  expect(bodies[0]!.about).toBe(
    "Instrument: cello.\nIntermediate; I read bass and tenor clef.",
  );
});

test("theme follows your choice, and the templates list can be compact", async ({
  page,
}) => {
  await page.goto("/settings");
  await page.getByLabel("Dark").check();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByTestId("pref-compact").check();
  await page.waitForTimeout(500);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.goto("/templates");
  await expect(page.locator(".cards.compact").first()).toBeVisible();
  // The header shortcut cycles light → dark → system.
  await page.getByRole("button", { name: /theme/i }).click();
  await expect(page.getByRole("button", { name: /theme/i })).toHaveText(
    "Theme: Auto",
  );
});

test("export everything, delete it, and import it back", async ({ page }) => {
  await runTool(
    page,
    toolFile("export-me-abc123", `<p>keep me</p>`, { title: "Export Me" }),
  );
  await page.goto("/settings");
  const download = page.waitForEvent("download");
  await page.getByTestId("export-all").click();
  const file = await (await download).path();
  const data = JSON.parse(readFileSync(file, "utf8")) as {
    format: string;
    tools: { record: { title: string } }[];
  };
  expect(data.format).toBe("practice-lab-export");
  expect(data.tools.map((t) => t.record.title)).toContain("Export Me");

  await page.getByTestId("delete-tools").click();
  await expect(page.getByTestId("confirm-dialog")).toBeVisible();
  await expect(page.getByTestId("confirm-cancel")).toBeFocused();
  await page.getByTestId("confirm-ok").click();
  await expect(page.getByTestId("settings-status")).toContainText(
    "Deleted all your tools",
  );
  await page.goto("/tools");
  await expect(page.getByTestId("tool-card")).toHaveCount(0);

  await page.goto("/settings");
  await page.getByTestId("import-all").setInputFiles(file);
  await expect(page.getByTestId("settings-status")).toContainText(
    "Imported 1 tool,",
  );
  await page.goto("/tools");
  await expect(page.getByTestId("all-tools")).toContainText("Export Me");
});

test("the files kept in this browser download as one zip (bug hunt B)", async ({
  page,
}) => {
  await page.goto("/settings");
  await expect(page.getByTestId("export-all")).toBeVisible();
  // Nothing kept yet: no button.
  await expect(page.getByTestId("download-files")).toHaveCount(0);

  // A take a tool recorded, put where lab.takes keeps them.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("practice-lab-tool-takes", 1);
        open.onupgradeneeded = () =>
          open.result
            .createObjectStore("takes", { keyPath: "id" })
            .createIndex("byOwner", "owner");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction("takes", "readwrite");
          tx.objectStore("takes").put({
            id: "take-e2e",
            owner: "metronome",
            tool: "Metronome",
            name: "Warm-up",
            note: "",
            createdAt: Date.UTC(2026, 11, 10),
            duration: 1,
            startBar: null,
            bpm: null,
            rate: 1,
            refStart: null,
            offset: 0,
            mime: "audio/webm",
            bytes: 13,
            blob: new Blob(["take-contents"], { type: "audio/webm" }),
            peaks: [],
            data: null,
          });
          tx.oncomplete = () => {
            open.result.close();
            resolve();
          };
        };
      }),
  );
  await page.reload();
  const button = page.getByTestId("download-files");
  await expect(button).toBeVisible();
  await expect(page.locator("#data")).toContainText(
    "The file Practice Lab keeps",
  );
  const download = page.waitForEvent("download");
  await button.click();
  const saved = await download;
  expect(saved.suggestedFilename()).toMatch(/^Practice Lab files .*\.zip$/);
  const zip = readFileSync(await saved.path());
  expect(zip.subarray(0, 2).toString()).toBe("PK");
  expect(zip.toString("latin1")).toContain("Takes/Metronome/Warm-up.webm");
  expect(zip.toString("latin1")).toContain("take-contents");
  await expect(page.getByTestId("settings-status")).toContainText(
    "Your files are downloading",
  );
});

test("bulk delete asks in a dialog, and Cancel keeps everything", async ({
  page,
}) => {
  await page.goto("/settings");
  await page.getByTestId("delete-tools").click();
  await page.getByTestId("confirm-cancel").click();
  await expect(page.getByTestId("confirm-dialog")).toHaveCount(0);
  await expect(page.getByTestId("settings-status")).toHaveCount(0);
  await expect(page.locator("#danger")).toContainText("can't be undone");
});

test("No AI hides every AI feature and keeps practice working", async ({
  page,
}) => {
  await page.goto("/settings");
  await page.getByTestId("pref-ai-off").check();
  await expect(page.getByTestId("pref-model")).toHaveCount(0);

  await page.goto("/");
  await expect(page.getByTestId("daily-five")).toBeVisible();
  await expect(page.getByTestId("hero-prompt")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "New tool" })).toHaveCount(0);

  await page.goto("/calendar");
  await expect(page.getByTestId("planner")).toHaveCount(0);

  await page.goto("/lessons/new");
  await expect(page.getByTestId("lesson-cleanup")).toHaveCount(0);
  await expect(page.getByTestId("lesson-save-raw")).toHaveText("Save lesson");

  await page.goto("/new?code");
  await expect(page.getByTestId("ai-off-note")).toBeVisible();

  // And back.
  await page.goto("/settings");
  await page.getByTestId("pref-ai-off").uncheck();
  await page.goto("/");
  await expect(page.getByTestId("hero-prompt")).toBeVisible();
});

test("More is always in the sidebar and leads to Beta features while they're off", async ({
  page,
}) => {
  await page.goto("/");
  const more = page.getByTestId("all-pages-button");
  await expect(more).toBeVisible();
  await more.click();
  const toBeta = page.getByTestId("more-beta-link");
  await expect(toBeta).toHaveText("Turn on Calendar, Lessons and more");
  await toBeta.click();
  await expect(page).toHaveURL(/\/settings#beta$/);
  await expect(page.getByTestId("beta-features")).toBeInViewport();

  await page.getByTestId("beta-calendar").check();
  await expect(
    page.getByRole("link", { name: "Calendar", exact: true }),
  ).toBeVisible();
  await expect(toBeta).toHaveText("More beta features");
});

// Settings in a sensible order (U1, docs/plans/intuitive-app.md).
test("sections run Account, Practice, Appearance, AI, Instrument sounds, Timing, Your data, Beta features, Delete, and the side list's Timing link lands on Timing", async ({
  page,
}) => {
  await page.goto("/settings");
  await expect(page.getByTestId("beta-features")).toBeAttached();
  const ids = await page
    .locator("main section[id]")
    .evaluateAll((nodes) => nodes.map((n) => n.id));
  expect(ids).toEqual([
    "account",
    "practice",
    "appearance",
    "ai",
    "sounds",
    "timing",
    "data",
    "beta",
    "danger",
  ]);
  const nav = await page
    .locator("nav[aria-label='Settings sections'] a[href^='#']")
    .allInnerTexts();
  expect(nav).toEqual([
    "Account",
    "Practice",
    "Appearance",
    "AI",
    "Instrument sounds",
    "Timing",
    "Your data",
    "Beta features",
    "Delete",
  ]);

  await page
    .locator("nav[aria-label='Settings sections']")
    .getByRole("link", { name: "Timing" })
    .click();
  await expect(page.getByTestId("settings-timing")).toBeInViewport();
});

test("/settings#beta still lands on Beta features", async ({ page }) => {
  await page.goto("/settings#beta");
  await expect(page.getByTestId("beta-features")).toBeInViewport();
});
