import { expect, test, type Page } from "@playwright/test";
import { toolFrame, openFromSidebar } from "./helpers";

// Lesson cleanup and tool generation are mocked at /api/*, like generate.spec.ts. No model is called.

const DIGEST = {
  title: "Guitar: Am–F–C–G changes",
  summary: "We worked on clean changes between Am, F, C and G.",
  topics: ["chord changes", "strumming"],
  notes:
    "## Chord changes\n- Keep the **index finger** anchored between Am and F\n- Start at 70 BPM\n\n## Strumming\n1. Down, down-up\n2. Accent beat 2",
  plan: [
    {
      title: "Am–F–C–G at 70 BPM",
      details: "Two minutes without stopping, then 80 BPM.",
      minutes: 10,
      toolIdea:
        "A metronome that shows the next chord, Am F C G, one bar each at 70 BPM",
      template: null,
    },
    {
      title: "Name intervals by ear",
      details: "Ten a day.",
      minutes: 5,
      toolIdea: "",
      template: "interval-ear",
    },
  ],
};

async function mockApi(page: Page) {
  const requests: {
    lesson: Record<string, unknown>[];
    generate: Record<string, unknown>[];
  } = { lesson: [], generate: [] };
  await page.route("**/api/status", (route) =>
    route.fulfill({
      json: {
        configured: true,
        defaultModel: "anthropic/claude-opus-5.5",
        defaultEffort: "high",
      },
    }),
  );
  await page.route("**/api/models", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/lesson", async (route) => {
    requests.lesson.push(
      route.request().postDataJSON() as Record<string, unknown>,
    );
    const lines = [
      { type: "status", message: "Reading your lesson…" },
      { type: "progress", chars: 900 },
      {
        type: "lesson",
        digest: DIGEST,
        usage: {
          model: "anthropic/claude-opus-5.5",
          promptTokens: 4000,
          completionTokens: 800,
          cachedTokens: 0,
          cost: 0.03,
        },
      },
    ];
    await route.fulfill({
      contentType: "application/x-ndjson",
      body: lines.map((l) => JSON.stringify(l)).join("\n") + "\n",
    });
  });
  await page.route("**/api/generate", async (route) => {
    requests.generate.push(
      route.request().postDataJSON() as Record<string, unknown>,
    );
    const tool = {
      manifest: {
        id: "chord-changes-abc123",
        version: 1,
        sdkVersion: "0",
        title: "Chord Changes",
        description: "Next chord on every bar.",
        category: "Play-along",
        instructions: "Play along.",
        permissions: [],
      },
      html: `<p id="ok">Chord Changes works</p>`,
    };
    await route.fulfill({
      contentType: "application/x-ndjson",
      body: `${JSON.stringify({ type: "tool", tool, summary: "Built Chord Changes." })}\n`,
    });
  });
  return requests;
}

test("a pasted transcript becomes saved notes and a plan, and a plan item becomes a linked tool", async ({
  page,
}) => {
  const requests = await mockApi(page);
  await page.goto("/");
  await openFromSidebar(page, "Lessons");
  await page.getByTestId("new-lesson").click();

  await page
    .getByTestId("lesson-transcript")
    .fill(
      "teacher: ok so um a minor to f keep the uh index finger down\nstudent: like this?",
    );
  await page.getByTestId("lesson-cleanup").click();

  await expect(page.getByTestId("lesson-heading")).toHaveText(DIGEST.title);
  expect(requests.lesson[0]).toMatchObject({
    transcript: expect.stringContaining("index finger"),
    effort: "medium",
  });
  await expect(page.getByTestId("lesson-summary")).toContainText(
    "clean changes",
  );
  await expect(page.getByTestId("lesson-notes").locator("strong")).toHaveText(
    "index finger",
  );
  await expect(page.getByTestId("open-plan-template")).toHaveText(
    "Use Interval Ear Trainer",
  );

  // It's saved: it survives a reload and shows in the list.
  await page.reload();
  await expect(page.getByTestId("lesson-heading")).toHaveText(DIGEST.title);
  await page.getByLabel("Practiced: Name intervals by ear").check();
  await page
    .getByRole("link", { name: "Lessons", exact: true })
    .first()
    .click();
  await expect(page.getByTestId("lesson-list")).toContainText(
    "1 of 2 practiced",
  );
  await page.getByTestId("lesson-list").getByRole("link").first().click();

  // Build a tool for the first item: the Workshop starts building with the lesson as context.
  await page.getByTestId("build-plan-tool").first().click();
  await expect(page.getByTestId("lesson-banner")).toContainText(DIGEST.title);
  await expect(toolFrame(page).locator("#ok")).toHaveText(
    "Chord Changes works",
    { timeout: 15_000 },
  );
  expect(requests.generate[0]).toMatchObject({
    mode: "create",
    prompt: DIGEST.plan[0]!.toolIdea,
    lesson: expect.stringContaining("Keep the **index finger**"),
  });
  await expect(page.getByTestId("ai-status")).toContainText(
    "linked to your lesson plan",
  );

  // Back on the lesson, the item opens the tool instead.
  await page.getByTestId("lesson-banner").getByRole("link").click();
  await expect(page.getByTestId("open-plan-tool")).toHaveText(
    "Practice with Chord Changes",
  );
  await page.getByTestId("open-plan-tool").click();
  await expect(page).toHaveURL(/\/t\/chord-changes-abc123$/);
});

test("lessons can be saved without AI, edited and deleted", async ({
  page,
}) => {
  await mockApi(page);
  await page.goto("/lessons/new");
  await page.getByTestId("lesson-title").fill("Drum lesson");
  await page.getByTestId("lesson-transcript").fill("Paradiddles at 60.");
  await page.getByTestId("lesson-save-raw").click();
  await expect(page.getByTestId("lesson-heading")).toHaveText("Drum lesson");
  await expect(page.getByTestId("redo-lesson")).toHaveText("Clean up with AI");

  await page.getByTestId("edit-lesson").click();
  await page.getByRole("button", { name: "Add item" }).click();
  await page.getByLabel("What to practice").fill("Paradiddles");
  await page
    .getByTestId("edit-notes")
    .fill("## Rudiments\n- Paradiddles at 60");
  await page.getByTestId("save-lesson").click();
  await expect(page.getByTestId("plan")).toContainText("Paradiddles");
  await expect(page.getByTestId("lesson-notes").locator("h3")).toHaveText(
    "Rudiments",
  );

  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByTestId("confirm-ok").click();
  await expect(page).toHaveURL(/\/lessons$/);
  await expect(page.getByText("Add your first lesson")).toBeVisible();
});

test("caption files are opened without their timestamps", async ({ page }) => {
  await mockApi(page);
  await page.goto("/lessons/new");
  await page.getByTestId("lesson-file").setInputFiles({
    name: "piano_lesson.vtt",
    mimeType: "text/vtt",
    buffer: Buffer.from(
      "WEBVTT\n\n1\n00:00:01.000 --> 00:00:03.000\n<v Teacher>Curve your fingers.</v>\n",
    ),
  });
  await expect(page.getByTestId("lesson-transcript")).toHaveValue(
    "Teacher: Curve your fingers.",
  );
  await expect(page.getByTestId("lesson-title")).toHaveValue("piano lesson");
});

test("the key dialog explains how to get an OpenRouter key", async ({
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
  await page.route("**/api/models", (route) => route.fulfill({ json: [] }));
  await page.goto("/new");
  await page.getByTestId("ai-options").click();
  await page.getByTestId("ai-key").click();
  const guide = page.getByTestId("key-guide");
  await expect(guide).toHaveAttribute("open", "");
  await expect(guide.getByRole("link", { name: "Keys page" })).toHaveAttribute(
    "href",
    "https://openrouter.ai/keys",
  );
  await page.getByLabel("Your key").fill("not-a-key");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByTestId("key-message")).toContainText(
    "start with sk-or-v1-",
  );
});
