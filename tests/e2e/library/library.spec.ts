import { readFileSync } from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  openCode,
  runTool,
  status,
  toolFile,
  toolFrame,
  fromMenu,
} from "../helpers";
import { practiceSlug } from "../../../apps/web/src/library/practice-pages/practice-routes";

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
  await page.getByTestId("picture-file").setInputFiles({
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
  await page.goto("/tools");
  const card = page
    .getByTestId("all-tools")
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
  await expect(card).toContainText("Standard Metronome already does this");
  await expect(page.getByTestId("template-suggestion-open")).toHaveAttribute(
    "href",
    /standard-metronome|\/practice\//,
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
  await page.getByTestId("edit-tool").click(); // in the bar
  await expect(page.getByTestId("template-banner")).toBeVisible();
  await openCode(page);
  const source = page.getByTestId("source");
  await source.fill(
    (await source.inputValue()).replace(
      '"title": "Timing Trainer"',
      '"title": "My Gap Click"',
    ),
  );
  await page.getByTestId("run").click();
  await expect(page).toHaveURL(/\/t\/my-gap-click-[0-9a-f]{6}\/edit$/);
  await expect(status(page)).toHaveText("running");

  await page.goto("/tools");
  await expect(page.getByTestId("all-tools").getByRole("link")).toHaveCount(1);
  await expect(page.getByTestId("all-tools")).toContainText("My Gap Click");
  await page.goto("/templates/gap-click-ramp");
  await expect(page.getByTestId("tool-title")).toHaveText("Timing Trainer");
});

test("typing on while a template's copy is being saved changes that copy at the next Run, and makes no second one", async ({
  page,
}) => {
  await page.goto("/templates/gap-click-ramp/edit");
  await openCode(page);
  const source = page.getByTestId("source");
  await source.fill(
    (await source.inputValue()).replace(
      '"title": "Timing Trainer"',
      '"title": "My Gap Click"',
    ),
  );
  // Run, and a word more before the copy is saved.
  await source.evaluate((box: HTMLTextAreaElement) => {
    document.querySelector<HTMLElement>('[data-testid="run"]')!.click();
    Object.getOwnPropertyDescriptor(
      HTMLTextAreaElement.prototype,
      "value",
    )!.set!.call(box, box.value.replace("My Gap Click", "My Gap Click Two"));
    box.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await expect(page).toHaveURL(/\/t\/my-gap-click-[0-9a-f]{6}\/edit$/);
  const copy = page.url();
  // What was typed meanwhile is still there, to run.
  await expect(source).toHaveValue(/My Gap Click Two/);
  await page.getByTestId("run").click();
  await expect(source).toHaveValue(
    new RegExp(`"id": "${copy.split("/").at(-2)}"`),
  );
  await expect(source).toHaveValue(/My Gap Click Two/);
  expect(page.url()).toBe(copy);
  await page.goto("/tools");
  await expect(page.getByTestId("all-tools").getByRole("link")).toHaveCount(1);
  await expect(page.getByTestId("all-tools")).toContainText("My Gap Click Two");
});

test("tools export to a file, import back as a new version, and can be deleted", async ({
  page,
}) => {
  await page.goto("/new?code");
  await openCode(page);
  await page.getByTestId("source").fill(
    toolFile("shareable-drill", `<p id="ok">shared</p>`, {
      title: "Shareable Drill",
      category: "Rhythm",
    }),
  );
  await page.getByTestId("run").click();
  await expect(status(page)).toHaveText("running");

  // Export from the tool page (in ⋯, U2).
  await page.goto("/t/shareable-drill");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    fromMenu(page, "export-tool"),
  ]);
  expect(download.suggestedFilename()).toBe("shareable-drill.html");
  const path = await download.path();
  expect(readFileSync(path, "utf8")).toContain('"title": "Shareable Drill"');

  // Importing the file of a tool exactly as you have it just opens it: still one version, nothing to review
  // (a different file of it asks first: recovery.spec.ts).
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
  await expect(page).toHaveURL(/\/t\/timing-trainer-[0-9a-f]{6}$/);

  // A file that isn't a tool is refused with a reason.
  await page.goto("/tools");
  await page.getByTestId("import-file").setInputFiles({
    name: "notes.html",
    mimeType: "text/html",
    buffer: Buffer.from("<p>just notes</p>"),
  });
  await expect(page.getByRole("alert")).toContainText(
    "isn't a valid tool file",
  );

  // Delete goes at once (an Undo message offers it back), and takes it out of every list.
  await page.goto("/t/shareable-drill");
  await fromMenu(page, "delete-tool");
  await expect(page.getByTestId("confirm-dialog")).toHaveCount(0);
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
  // "Paste code" on Your tools opens it with the code editor; otherwise it is out of the way.
  await page.goto("/tools");
  await page.getByTestId("write-code").click();
  await expect(page).toHaveURL(/\/new\?code$/);
  await page.getByTestId("source").fill(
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

test("an old Your audio link opens My files", async ({ page }) => {
  await page.goto("/audio");
  await expect(page).toHaveURL(/\/files$/);
  await expect(
    page.getByRole("heading", { name: "My files", level: 1 }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Your audio" })).toHaveCount(0);
});

test("guides are listed and each opens", async ({ page }) => {
  await page.goto("/guides");
  const guides = page.getByTestId("guides-musicians");
  // The lessons guide waits until Lessons, a beta feature, is on.
  await expect(guides.getByRole("link")).toHaveCount(9);
  await page.getByRole("link", { name: "Where your data goes" }).click();
  await expect(page.getByTestId("guide")).toContainText("Removing it");
  await page
    .getByRole("link", {
      name: "How to practice with a metronome that drops out",
    })
    .click();
  await page
    .getByTestId("guide")
    .getByRole("link", { name: "metronome", exact: true })
    .click();
  await expect(page).toHaveURL(/\/practice\/online-metronome$/);
  await page.getByText("What it trains").click();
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

  // Editing A (importing a new version of it, answering Replace) puts A first.
  await page.getByTestId("import-file").setInputFiles({
    name: "a.html",
    mimeType: "text/html",
    buffer: Buffer.from(
      toolFile("order-a-aa0001", `<p>a2</p>`, {
        title: "Order Tool A",
        category: "Technique",
      }),
    ),
  });
  await page.getByTestId("confirm-other").click();
  await expect(page).toHaveURL(/\/t\/order-a-aa0001$/);
  await page.goto("/tools");
  await expect
    .poll(async () =>
      (await titles()).map((t) => t.match(/Order Tool [AB]/)![0]),
    )
    .toEqual(["Order Tool A", "Order Tool B"]);
});

/*
 * A home that starts practice (U4, docs/plans/intuitive-app.md). Each journey counts its presses (clicks and
 * ticks) from the home page, against the plan's targets: the metronome's Start in one, yesterday's tool in one.
 */

const DAY = 86_400_000;

/** Presses made from the home page, counted as the test makes them. */
function counter() {
  let presses = 0;
  return {
    press: async (target: Locator, how: "click" | "check" = "click") => {
      presses += 1;
      await (how === "check" ? target.check() : target.click());
    },
    get count() {
      return presses;
    },
  };
}

/**
 * Your tools, where Continue and the routines are (home is the builder and Start practicing, 19 December).
 * A link at the top of the Library, not in the sidebar (Bryan, 20 December).
 */
const toYourTools = (page: Page) =>
  page.getByRole("main").getByRole("link", { name: "Your tools" });

/** A returning guest: tools opened on this device (newest first), as services/tools/recent.ts keeps them. */
async function seedRecent(
  page: Page,
  list: { path: string; title: string; daysAgo: number }[],
) {
  await page.addInitScript(
    ({ list, day }) => {
      if (sessionStorage.getItem("u4-seeded")) return;
      sessionStorage.setItem("u4-seeded", "1");
      localStorage.setItem("practice-lab:guest-id", "guest-u4");
      const now = Date.now();
      localStorage.setItem(
        "practice-lab:recent:guest-u4",
        JSON.stringify(
          list.map((r) => ({
            path: r.path,
            title: r.title,
            at: now - r.daysAgo * day,
          })),
        ),
      );
    },
    { list, day: DAY },
  );
}

for (const view of [
  { name: "desktop", width: 1280, height: 800 },
  { name: "phone", width: 375, height: 812 },
]) {
  test(`first visit, ${view.name}: the metronome is the bright card, and its Start is one press away`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: view.width, height: view.height });
    await page.goto("/");
    await expect(page.getByTestId("home-continue")).toHaveCount(0);
    const cards = page.getByTestId("daily-card");
    await expect(cards).toHaveCount(5);
    await expect(cards.first()).toHaveAttribute(
      "data-file",
      "standard-metronome",
    );
    await expect(cards.first()).toHaveClass(/bright/);
    await expect(page.locator("[class*=bright]")).toHaveCount(1);
    await expect(cards.first()).toBeInViewport();

    const presses = counter();
    await presses.press(cards.first());
    await expect(page).toHaveURL(/\/practice\/online-metronome$/);
    const play = toolFrame(page).getByRole("button", { name: "Play" });
    await expect(play).toBeVisible({ timeout: 15_000 });
    await expect(play).toBeInViewport();
    expect(presses.count).toBe(1);
  });
}

test("return visit: yesterday's tool is first in Continue on Your tools, two presses away", async ({
  page,
}) => {
  await seedRecent(page, [
    {
      path: "/practice/chord-progression-play-along",
      title: "Chord Play-Along",
      daysAgo: 1,
    },
    { path: "/practice/chromatic-tuner", title: "Tuner and Drone", daysAgo: 2 },
    {
      path: "/practice/online-metronome",
      title: "Standard Metronome",
      daysAgo: 3,
    },
    {
      path: "/practice/online-looper-pedal",
      title: "Looper Pedal",
      daysAgo: 4,
    },
    {
      path: "/practice/interval-ear-training",
      title: "Ear Trainer",
      daysAgo: 5,
    },
  ]);
  await page.goto("/");
  // Home stays the same two parts on every visit.
  await expect(page.locator("main section")).toHaveCount(2);
  await expect(page.getByTestId("continue-card")).toHaveCount(0);

  const presses = counter();
  await presses.press(toYourTools(page));
  const continued = page.getByTestId("continue-card");
  // The last four, newest first, and honest: nothing was practiced, so each says "Opened".
  await expect(continued).toHaveCount(4);
  await expect(continued.first()).toContainText("Chord Play-Along");
  await expect(continued.first()).toContainText("Opened 1 day ago");
  await expect(continued.last()).toContainText("Looper Pedal");
  await presses.press(continued.first());
  await expect(page).toHaveURL(/\/practice\/chord-progression-play-along$/);
  await expect(
    toolFrame(page).getByRole("button", { name: "Play" }),
  ).toBeVisible({
    timeout: 15_000,
  });
  expect(presses.count).toBe(2);
});

// "Paste code" on Your tools opening /new?code is the Workshop test above.
test("an empty /new goes to the Library; Build is first on home, a label, the box and its camera; lesson notes only where Lessons is on", async ({
  page,
}) => {
  await page.goto("/new");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByTestId("hero-prompt")).toBeVisible();
  // The builder is what sets the site apart: the first section on the website's home (Bryan, 18 December).
  await expect(page.locator("main h2").first()).toHaveText("Build");
  const prompt = page.getByTestId("hero-prompt");
  await expect(prompt).toBeInViewport();
  await expect(prompt).toHaveAccessibleName("Build your own music tool");
  await expect(
    page.getByRole("button", { name: "Add a picture" }),
  ).toBeVisible();
  await expect(page.getByTestId("hero-lesson-notes")).toHaveCount(0);
  // The lesson story moved to its guide.
  await expect(
    page.getByText("From lesson notes to a daily routine"),
  ).toHaveCount(0);
  await expect(page).toHaveTitle(
    "Practice Lab Music · Metronome, Tuner and Practice Tools",
  );

  await page.evaluate(() =>
    localStorage.setItem(
      "practice-lab:settings",
      JSON.stringify({ betaFeatures: ["lessons"] }),
    ),
  );
  await page.reload();
  await expect(page.getByTestId("hero-lesson-notes")).toHaveAttribute(
    "href",
    "/lessons/new",
  );

  await page.goto("/guides/lessons-to-routines");
  await expect(page.locator("main")).toContainText(
    "From lesson notes to a daily routine",
  );
});

test("Add to your tools keeps a template as it is (U2)", async ({ page }) => {
  // The community is kept on this device here, so the test never touches the shared Firestore catalog.
  await page.addInitScript(() =>
    localStorage.setItem("practice-lab:community", "device"),
  );
  await page.goto(`/practice/${practiceSlug("standard-metronome")}`);
  await page.getByTestId("tool-menu").click();
  await page.getByTestId("add-to-tools").click();
  await expect(page).toHaveURL(/\/t\/[\w-]+$/);
  await expect(page.getByTestId("tool-title")).toHaveText("Standard Metronome");
  await page.goto("/tools");
  await expect(page.getByTestId("tool-card").first()).toContainText(
    "Standard Metronome",
  );
});
