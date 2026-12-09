import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { openCode, runTool, status, toolFile, toolFrame } from "./helpers";

// The generation API is mocked; these tests are about what gets saved and where it shows up.
async function mockGeneration(page: Page) {
  let calls = 0;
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
  await page.route("**/api/generate", async (route) => {
    calls += 1;
    const body = route.request().postDataJSON() as {
      mode: string;
      base?: { manifest: { id: string } };
    };
    const id = body.base?.manifest.id ?? "beat-keeper-1a2b3c";
    const title = calls === 1 ? "Beat Keeper" : "Beat Keeper Plus";
    const tool = {
      manifest: {
        id,
        version: 1,
        sdkVersion: "0",
        title,
        description: "Keeps the beat.",
        category: "Metronome",
        instructions: "Play along.",
        permissions: [],
      },
      html: `<p id="ok">${title}</p><script>lab.clock.bpm = 90;</script>`,
    };
    await route.fulfill({
      contentType: "application/x-ndjson",
      body: `${JSON.stringify({ type: "tool", tool, summary: "Done." })}\n`,
    });
  });
}

const ONE_PIXEL_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

test("a picture of a tool is sent with the build", async ({ page }) => {
  let images: unknown;
  await mockGeneration(page);
  await page.route("**/api/generate", async (route) => {
    const body = route.request().postDataJSON() as {
      images?: unknown;
      prompt?: string;
    };
    images = body.images;
    expect(body.prompt).toBe(
      "Build a practice tool like the attached picture.",
    );
    const tool = {
      manifest: {
        id: "from-picture-1a2b3c",
        version: 1,
        sdkVersion: "0",
        title: "From a picture",
        description: "Built from a picture.",
        category: "Metronome",
        instructions: "Play.",
        permissions: [],
      },
      html: `<p id="ok">From a picture</p><script>lab.clock.bpm = 90;</script>`,
    };
    await route.fulfill({
      contentType: "application/x-ndjson",
      body: `${JSON.stringify({ type: "tool", tool, summary: "Done." })}\n`,
    });
  });
  await page.goto("/");
  await expect(page.getByTestId("add-picture")).toBeVisible();
  await page
    .getByTestId("picture-file")
    .setInputFiles({
      name: "tool.png",
      mimeType: "image/png",
      buffer: ONE_PIXEL_PNG,
    });
  await expect(
    page.getByRole("img", { name: "Picture 1 for the AI" }),
  ).toBeVisible();
  await page.getByTestId("hero-build").click();
  await expect(page).toHaveURL(/\/t\/from-picture-1a2b3c\/edit$/);
  expect(images).toEqual([expect.stringMatching(/^data:image\/jpeg;base64,/)]);
});

test("a tool built from the library is saved across reloads, and an AI change is kept or undone", async ({
  page,
}) => {
  await mockGeneration(page);
  await page.goto("/");
  await page.getByTestId("hero-prompt").fill("a simple beat keeper");
  await page.getByTestId("hero-build").click();

  // Building starts on its own and lands on the new tool's workshop.
  await expect(page).toHaveURL(/\/t\/beat-keeper-1a2b3c\/edit$/);
  await expect(toolFrame(page).locator("#ok")).toHaveText("Beat Keeper");

  await page.getByTestId("ai-prompt").fill("make it better");
  await page.getByTestId("ai-refine").click();
  await expect(toolFrame(page).locator("#ok")).toHaveText("Beat Keeper Plus");
  const review = page.getByTestId("revision-review");
  await expect(review).toContainText("Keep this change?");

  // The question is still there after a reload, until it's answered.
  await page.reload();
  await expect(toolFrame(page).locator("#ok")).toHaveText("Beat Keeper Plus");
  await expect(review).toBeVisible();

  // Undo goes back to how it was, and that sticks; the change is gone.
  await page.getByTestId("undo-change").click();
  await expect(toolFrame(page).locator("#ok")).toHaveText("Beat Keeper");
  await expect(review).toHaveCount(0);
  await page.reload();
  await expect(toolFrame(page).locator("#ok")).toHaveText("Beat Keeper");
  await expect(review).toHaveCount(0);

  // Another change, kept this time: the earlier version goes.
  await page.getByTestId("ai-prompt").fill("make it better");
  await page.getByTestId("ai-refine").click();
  await expect(toolFrame(page).locator("#ok")).toHaveText("Beat Keeper Plus");
  await page.getByTestId("keep-change").click();
  await expect(review).toHaveCount(0);
  await page.reload();
  await expect(toolFrame(page).locator("#ok")).toHaveText("Beat Keeper Plus");
  await expect(review).toHaveCount(0);

  // The library lists it, and its page runs it.
  await page.goto("/");
  const card = page
    .getByTestId("my-tools")
    .getByRole("link", { name: /Beat Keeper/ });
  await card.click();
  await expect(page).toHaveURL(/\/t\/beat-keeper-1a2b3c$/);
  await expect(page.getByTestId("tool-title")).toHaveText("Beat Keeper Plus");
  await expect(toolFrame(page).locator("#ok")).toHaveText("Beat Keeper Plus");
});

test("a request a template already covers offers the template first, and building anyway still works", async ({
  page,
}) => {
  await mockGeneration(page);
  await page.goto("/");
  await page
    .getByTestId("hero-prompt")
    .fill(
      "A metronome that drops out every four bars so I can check my timing",
    );
  const card = page.getByTestId("template-suggestion");
  await expect(card).toContainText("Gap Click Ramp already does this");
  await expect(page.getByTestId("template-suggestion-open")).toHaveAttribute(
    "href",
    /gap-click-ramp|\/practice\//,
  );
  await page.getByTestId("template-suggestion-build").click();
  await expect(page).toHaveURL(/\/t\/beat-keeper-1a2b3c\/edit$/);

  // A request no template covers gets no card.
  await page.goto("/");
  await page
    .getByTestId("hero-prompt")
    .fill("Practice switching between G, C and D chords with a countdown");
  await page.waitForTimeout(500);
  await expect(page.getByTestId("template-suggestion")).toHaveCount(0);
});

test("customizing a template by hand saves a copy and leaves the template alone", async ({
  page,
}) => {
  await page.goto("/templates/gap-click-ramp");
  await page.getByTestId("edit-tool").click();
  await expect(page.getByTestId("template-banner")).toBeVisible();
  await openCode(page);
  const source = page.getByTestId("source");
  await source.fill(
    (await source.inputValue()).replace(
      '"title": "Gap Click Ramp"',
      '"title": "My Gap Click"',
    ),
  );
  await page.getByTestId("run").click();
  await expect(page).toHaveURL(/\/t\/my-gap-click-[0-9a-f]{6}\/edit$/);
  await expect(status(page)).toHaveText("running");

  await page.goto("/");
  await expect(page.getByTestId("my-tools").getByRole("link")).toHaveCount(1);
  await expect(page.getByTestId("my-tools")).toContainText("My Gap Click");
  await page.goto("/templates/gap-click-ramp");
  await expect(page.getByTestId("tool-title")).toHaveText("Gap Click Ramp");
});

test("tools export to a file, import back as a new version, and can be deleted", async ({
  page,
}) => {
  await page.goto("/new");
  await openCode(page);
  await page
    .getByTestId("source")
    .fill(
      toolFile("shareable-drill", `<p id="ok">shared</p>`, {
        title: "Shareable Drill",
        category: "Rhythm",
      }),
    );
  await page.getByTestId("run").click();
  await expect(status(page)).toHaveText("running");

  // Export from the tool page.
  await page.goto("/t/shareable-drill");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Export" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("shareable-drill.html");
  const path = await download.path();
  expect(readFileSync(path, "utf8")).toContain('"title": "Shareable Drill"');

  // Importing a file for a tool you already have replaces it: still one version, nothing to review.
  await page.goto("/tools");
  await page.getByTestId("import-file").setInputFiles(path);
  await expect(page).toHaveURL(/\/t\/shareable-drill$/);
  await page.goto("/t/shareable-drill/edit");
  await expect(status(page)).toHaveText("running");
  await expect(page.getByTestId("revision-review")).toHaveCount(0);

  // Importing a template's file makes your own copy instead.
  await page.goto("/tools");
  await page.getByTestId("import-file").setInputFiles({
    name: "gap-click-ramp.html",
    mimeType: "text/html",
    buffer: readFileSync("templates/gap-click-ramp.html"),
  });
  await expect(page).toHaveURL(/\/t\/gap-click-ramp-[0-9a-f]{6}$/);

  // A file that isn't a tool is refused with a reason.
  await page.goto("/tools");
  await page
    .getByTestId("import-file")
    .setInputFiles({
      name: "notes.html",
      mimeType: "text/html",
      buffer: Buffer.from("<p>just notes</p>"),
    });
  await expect(page.getByRole("alert")).toContainText(
    "isn't a valid tool file",
  );

  // Delete asks first in the app's own dialog (Cancel keeps the tool), then takes it out of every list.
  await page.goto("/t/shareable-drill");
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByTestId("confirm-dialog")).toContainText(
    'Delete "Shareable Drill"?',
  );
  await expect(page.getByTestId("confirm-cancel")).toBeFocused();
  await page.getByTestId("confirm-cancel").click();
  await expect(page.getByTestId("confirm-dialog")).toHaveCount(0);
  await expect(page).toHaveURL(/\/t\/shareable-drill$/);
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByTestId("confirm-ok").click();
  // It waits in Recently deleted (delete-restore.spec.ts covers restoring and the 30-day purge).
  await expect(page).toHaveURL(/\/tools$/);
  await expect(page.getByTestId("all-tools")).not.toContainText(
    "Shareable Drill",
  );
  await expect(page.getByTestId("recently-deleted")).toContainText(
    "Shareable Drill",
  );
  await page.goto("/t/shareable-drill");
  await expect(
    page.getByRole("heading", {
      name: '"Shareable Drill" is in Recently deleted',
    }),
  ).toBeVisible();
});

test("the Workshop gives the tool the page; code and console open on demand", async ({
  page,
}) => {
  await page.goto("/new");
  await expect(page.getByTestId("source")).toHaveCount(0);
  await page.getByTestId("show-code").click();
  await page
    .getByTestId("source")
    .fill(
      toolFile("broken-drill", `<p>hi</p><script>lab.nope();</script>`, {
        title: "Broken Drill",
      }),
    );
  await page.getByTestId("run").click();
  await expect(status(page)).toHaveText("running");

  // Hidden code: errors still show, with a way to the console.
  await page.getByTestId("show-code").click();
  await expect(page.getByTestId("source")).toHaveCount(0);
  const bar = page.getByRole("alert").filter({ hasText: "The tool reported" });
  await expect(bar).toContainText("lab.nope");
  await bar.getByRole("button", { name: "Show console" }).click();
  await expect(page.getByTestId("console")).toContainText("lab.nope");

  // The choice is remembered.
  await page.reload();
  await expect(page.getByTestId("show-code")).toHaveText("Hide code");
});

test("Your audio is hidden until it's switched on", async ({ page }) => {
  await page.goto("/audio");
  await expect(page.getByRole("heading", { name: "Not found" })).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Your audio" })).toHaveCount(0);
});

test("Your audio opens without a file and offers to open one (previewed on this device)", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("practice-lab:features", "audio"),
  );
  await page.goto("/audio");
  await expect(
    page.getByRole("heading", { name: "Practice with your own audio" }),
  ).toBeVisible();
  await expect(page.getByTestId("audio-file")).toBeAttached();
});

test("guides are listed and each opens", async ({ page }) => {
  await page.goto("/guides");
  const guides = page.getByTestId("guides-musicians");
  await expect(guides.getByRole("link")).toHaveCount(6);
  await page.getByRole("link", { name: "Where your data goes" }).click();
  await expect(page.getByTestId("guide")).toContainText("Removing it");
  await page
    .getByRole("link", {
      name: "How to practice with a metronome that drops out",
    })
    .click();
  await page
    .getByRole("link", { name: "Metronome with Silent Bars", exact: true })
    .click();
  await expect(
    page.getByRole("link", {
      name: "How to practice with a metronome that drops out",
    }),
  ).toHaveAttribute("href", "/guides/practice-with-a-gap-click");
});

test("Your tools lists the most recently edited or created first", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile("order-a-aa0001", `<p>a</p>`, {
      title: "Order Tool A",
      category: "Technique",
    }),
  );
  await page.waitForTimeout(20);
  await runTool(
    page,
    toolFile("order-b-bb0002", `<p>b</p>`, {
      title: "Order Tool B",
      category: "Technique",
    }),
  );
  const titles = () =>
    page
      .getByTestId("all-tools")
      .getByTestId("tool-card")
      .filter({ hasText: /Order Tool [AB]/ })
      .allTextContents();

  // B was created last, so it comes first.
  await page.goto("/tools");
  await expect
    .poll(async () =>
      (await titles()).map((t) => t.match(/Order Tool [AB]/)![0]),
    )
    .toEqual(["Order Tool B", "Order Tool A"]);

  // Editing A (importing a new version of it) puts A first.
  await page
    .getByTestId("import-file")
    .setInputFiles({
      name: "a.html",
      mimeType: "text/html",
      buffer: Buffer.from(
        toolFile("order-a-aa0001", `<p>a2</p>`, {
          title: "Order Tool A",
          category: "Technique",
        }),
      ),
    });
  await expect(page).toHaveURL(/\/t\/order-a-aa0001$/);
  await page.goto("/tools");
  await expect
    .poll(async () =>
      (await titles()).map((t) => t.match(/Order Tool [AB]/)![0]),
    )
    .toEqual(["Order Tool A", "Order Tool B"]);
});
