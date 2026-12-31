import { expect, test } from "@playwright/test";
import { mockYouTubePlayer, openFromSidebar } from "../../helpers";

test.use({ actionTimeout: 8_000 });

test("save and categorize YouTube videos, then attach them to a lesson", async ({
  page,
}) => {
  await mockYouTubePlayer(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/api/status", (route) =>
    route.fulfill({ json: { configured: false } }),
  );
  await page.route("**/api/models", (route) => route.fulfill({ json: [] }));
  await page.goto("/");
  await page.getByRole("button", { name: "Open menu" }).click();
  await openFromSidebar(page, "YouTube library");
  await expect(
    page.getByRole("heading", { name: "YouTube library" }),
  ).toBeVisible();
  const add = page.getByRole("region", { name: "Save a video" });
  const saved = page.getByRole("region", { name: "Saved videos" });

  await add
    .getByLabel("YouTube link")
    .fill("https://tiktok.com/video/123456789");
  await add.getByLabel("Title").fill("Barre chords");
  await expect(add.locator("img")).toHaveCount(0);
  await add.getByRole("button", { name: "Save video" }).click();
  await expect(add.getByRole("alert")).toHaveText(
    "Paste a valid YouTube video link.",
  );
  await add
    .getByLabel("YouTube link")
    .fill("https://youtu.be/M7lc1UVf-VE?t=10");
  await expect(add.locator("img")).toHaveAttribute(
    "src",
    "https://i.ytimg.com/vi/M7lc1UVf-VE/mqdefault.jpg",
  );
  await add.getByLabel("Category (optional)").fill("Guitar");
  await add.getByRole("button", { name: "Save video" }).click();
  const guitar = saved
    .getByRole("listitem")
    .filter({ hasText: "Barre chords" });
  const watchUrl = "https://www.youtube.com/watch?v=M7lc1UVf-VE";
  const still = "https://i.ytimg.com/vi/M7lc1UVf-VE/mqdefault.jpg";
  await expect(
    guitar.getByRole("button", { name: "Barre chords" }),
  ).toBeVisible();
  await expect(guitar.locator("img")).toHaveAttribute("src", still);
  await guitar.getByRole("button", { name: "Barre chords" }).click();
  await expect(
    page
      .getByRole("dialog", { name: "Barre chords" })
      .getByRole("link", { name: "Watch on YouTube" }),
  ).toHaveAttribute("href", watchUrl);
  await page.mouse.click(1, 1);
  await expect(page.getByRole("dialog", { name: "Barre chords" })).toHaveCount(
    0,
  );

  await add.getByLabel("YouTube link").fill(watchUrl);
  await add.getByLabel("Title").fill("A duplicate");
  await add.getByRole("button", { name: "Save video" }).click();
  await expect(add.getByRole("alert")).toHaveText(
    "This video is already in your library.",
  );

  await add
    .getByLabel("YouTube link")
    .fill("https://www.youtube.com/shorts/dQw4w9WgXcQ");
  await add.getByLabel("Title").fill("Warm-up");
  await add.getByLabel("Category (optional)").fill("Voice");
  await add.getByRole("button", { name: "Save video" }).click();
  // A new video clears the filter and search once it's saved, so wait for it before filtering.
  await expect(saved.getByRole("button", { name: "Warm-up" })).toBeVisible();
  await saved
    .getByLabel("Filter by category")
    .selectOption({ label: "Guitar" });
  await expect(saved.getByRole("listitem")).toHaveCount(1);
  await saved
    .getByRole("searchbox", { name: "Find a saved video" })
    .fill("wrong title");
  await expect(saved.getByText("No saved videos match.")).toBeVisible();
  await saved.getByRole("searchbox", { name: "Find a saved video" }).fill("");

  await guitar.getByRole("button", { name: "Edit" }).click();
  await saved.getByLabel("Category (optional)").fill("Technique");
  await saved.getByRole("button", { name: "Save changes" }).click();
  await expect(guitar).toContainText("Technique");
  await page.reload();
  await expect(guitar).toContainText("Technique");
  expect(
    await page.locator("body").evaluate((body) => body.scrollWidth),
  ).toBeLessThanOrEqual(390);

  await page.goto("/lessons/new");
  await page.getByTestId("lesson-title").fill("Guitar practice");
  await page
    .getByTestId("lesson-transcript")
    .fill("Practice the changes slowly.");
  await page.getByTestId("lesson-save-raw").click();
  await expect(
    page.getByRole("heading", { name: "Guitar practice" }),
  ).toBeVisible();
  const lessonUrl = page.url();
  const section = page.getByRole("region", { name: "YouTube videos" });
  await section.getByRole("link", { name: "YouTube library" }).click();
  await guitar
    .getByRole("button", { name: "Add to lesson or routine" })
    .click();
  await guitar
    .getByLabel("Lesson", { exact: true })
    .selectOption({ label: "Guitar practice" });
  await guitar.getByRole("button", { name: "Add video", exact: true }).click();
  await expect(guitar.getByRole("status")).toHaveText(
    "Video added to the lesson.",
  );
  await page.goto(lessonUrl);
  await expect(
    section.locator('iframe[title="YouTube practice video"]'),
  ).toBeVisible();

  await section.getByRole("link", { name: "YouTube library" }).click();
  await guitar.getByRole("button", { name: "Remove" }).click();
  await page.getByRole("button", { name: "Remove video" }).click();
  await expect(guitar).toHaveCount(0);

  await page.goto(lessonUrl);
  await expect(
    section.getByRole("heading", { name: "Barre chords" }),
  ).toBeVisible();
  await expect(
    section.locator('iframe[title="YouTube practice video"]'),
  ).toBeVisible();
  await section.getByRole("button", { name: "Remove from lesson" }).click();
  await expect(section.getByText("No videos attached.")).toBeVisible();
  await expect(
    section.getByRole("button", { name: "Remove from lesson" }),
  ).toHaveCount(0);
  await page.reload();
  await expect(section.getByText("No videos attached.")).toBeVisible();
});

test("lessons and routines share a live playlist and play it in the practice player", async ({
  page,
}) => {
  const requests = await mockYouTubePlayer(page);
  await page.route("**/api/status", (route) =>
    route.fulfill({ json: { configured: false } }),
  );
  await page.route("**/api/models", (route) => route.fulfill({ json: [] }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/videos");
  const library = page.getByRole("region", { name: "Playlists", exact: true });
  await library.getByRole("button", { name: "New playlist" }).click();
  await library.getByLabel("Playlist name").fill("Scales to practice");
  await library.getByRole("button", { name: "Create playlist" }).click();
  await library.getByText("Paste a YouTube link", { exact: true }).click();
  await library.getByLabel("YouTube link").fill("https://youtu.be/M7lc1UVf-VE");
  await library.getByLabel("Video title (optional)").fill("Run the scale");
  await library.getByRole("button", { name: "Save video link" }).click();
  await expect(
    library.getByRole("button", { name: "Run the scale", exact: true }),
  ).toBeVisible();
  expect(requests).toEqual([]);

  await page.goto("/lessons/new");
  await page.getByTestId("lesson-title").fill("Scales lesson");
  await page.getByTestId("lesson-transcript").fill("Start slowly.");
  await page.getByTestId("lesson-save-raw").click();
  await expect(
    page.getByRole("heading", { name: "Scales lesson" }),
  ).toBeVisible();
  const lessonUrl = page.url();
  const resources = page.getByRole("region", {
    name: "YouTube videos",
    exact: true,
  });
  await resources.getByRole("button", { name: "Link a playlist" }).click();
  await resources
    .getByRole("combobox", { name: "Playlist", exact: true })
    .selectOption({ label: "Scales to practice" });
  await resources.getByRole("button", { name: "Link to lesson" }).click();
  await expect(
    resources.getByRole("heading", { name: "Scales to practice" }),
  ).toBeVisible();
  await resources.getByRole("button", { name: "Paste a YouTube link" }).click();
  await resources
    .getByLabel("YouTube link")
    .fill("https://youtu.be/dQw4w9WgXcQ");
  await resources.getByLabel("Video title (optional)").fill("String crossing");
  await resources
    .getByLabel("Save to")
    .selectOption({ label: "Scales to practice" });
  await resources.getByRole("button", { name: "Save video link" }).click();
  await expect(
    resources.getByRole("list", { name: "Playlist videos" }),
  ).toContainText("String crossing");
  await resources
    .getByLabel("YouTube link")
    .fill("https://youtu.be/5qap5aO4i9I");
  await resources.getByLabel("Video title (optional)").fill("Lesson recap");
  await resources.getByLabel("Save to").selectOption({ label: "This lesson" });
  await resources.getByRole("button", { name: "Save video link" }).click();
  await expect(
    resources.getByRole("list", { name: "Individual videos" }),
  ).toContainText("Lesson recap");

  await page.goto("/calendar");
  await page.getByTestId("new-routine").click();
  await page.getByTestId("new-routine-name").fill("Scales routine");
  await page.getByTestId("create-routine").click();
  await expect(page.getByRole("textbox", { name: "Routine name" })).toHaveValue(
    "Scales routine",
  );
  const routineUrl = page.url();
  await resources.getByRole("button", { name: "Link a playlist" }).click();
  await resources
    .getByRole("combobox", { name: "Playlist", exact: true })
    .selectOption({ label: "Scales to practice" });
  await resources.getByRole("button", { name: "Link to routine" }).click();
  await expect(
    resources.getByRole("list", { name: "Playlist videos" }),
  ).toContainText("String crossing");
  await resources.getByRole("button", { name: "Paste a YouTube link" }).click();
  await resources
    .getByLabel("YouTube link")
    .fill("https://youtu.be/jfKfPfyJRdk");
  await resources.getByLabel("Video title (optional)").fill("Routine demo");
  await resources.getByRole("button", { name: "Save video link" }).click();
  await expect(
    resources.getByRole("list", { name: "Individual videos" }),
  ).toContainText("Routine demo");
  await resources
    .getByLabel("YouTube link")
    .fill("https://youtu.be/q3TCZBc_BhU");
  await resources.getByLabel("Video title (optional)").fill("Steady hand");
  await resources
    .getByLabel("Save to")
    .selectOption({ label: "Scales to practice" });
  await resources.getByRole("button", { name: "Save video link" }).click();
  await expect(
    resources.getByRole("list", { name: "Playlist videos" }),
  ).toContainText("Steady hand");
  await page.getByTestId("play-routine").click();
  // Navigation is a transition: the edit page (with its own Play playlist) stays until the play page is ready.
  await expect(page.getByRole("link", { name: "Edit routine" })).toBeVisible();

  await resources.getByRole("button", { name: "Play playlist" }).click();
  const player = page.getByRole("dialog", { name: "Run the scale" });
  await expect(
    player.getByRole("link", { name: "Watch on YouTube" }),
  ).toHaveAttribute("href", "https://www.youtube.com/watch?v=M7lc1UVf-VE");
  const practice = player.frameLocator(
    'iframe[title="YouTube practice video"]',
  );
  await expect(practice.getByLabel("Speed")).toBeVisible();
  await practice.getByLabel("Speed").selectOption("0.75");
  await expect(practice.getByLabel("Speed")).toHaveValue("0.75");
  const frame = page
    .frames()
    .find((entry) => entry.url().includes("/youtube.html"))!;
  // A phone folds Start and end under the player (video-layout.ts). Open it once the dialog has
  // finished appearing: a click while it fades in can land beside the moving frame.
  await page
    .getByRole("dialog", { name: "Run the scale" })
    .evaluate((dialog) =>
      Promise.all(
        dialog.getAnimations({ subtree: true }).map((a) => a.finished),
      ),
    );
  const fold = practice.locator("details.practice-more");
  await expect(fold).not.toHaveAttribute("open");
  await practice.getByText("Start and end").click();
  await expect(fold).toHaveAttribute("open");
  await practice.getByRole("spinbutton", { name: "Start (s)" }).fill("12.5");
  await practice.getByRole("spinbutton", { name: "End (s)" }).fill("18");
  await practice.getByLabel("Repeat").press("Space");
  await expect(practice.getByLabel("Repeat")).toBeChecked();
  await frame.evaluate("window.playerCalls.length = 0");
  await practice.getByRole("button", { name: "Play passage" }).press("Enter");
  await frame.evaluate("window.mockPlayer.time = 18");
  await expect
    .poll(() =>
      frame.evaluate(
        "window.playerCalls.filter(([action]) => action === 'seek')",
      ),
    )
    .toEqual([
      ["seek", 12.5],
      ["seek", 12.5],
    ]);
  await player.getByRole("button", { name: "Next video" }).click();
  const next = page.getByRole("dialog", { name: "String crossing" });
  await expect(next).toBeVisible();
  await expect(
    next
      .frameLocator('iframe[title="YouTube practice video"]')
      .getByLabel("Speed"),
  ).toBeVisible();
  const nextFrame = page
    .frames()
    .find((entry) => entry.url().includes("/youtube.html"))!;
  await nextFrame.evaluate(
    `window.mockPlayer.time = 180; window.mockPlayer.events.onStateChange({ data: 0 });`,
  );
  await expect(page.getByRole("dialog", { name: "Steady hand" })).toBeVisible();
  await page.getByRole("button", { name: "Dismiss video" }).click();

  await page.goto("/videos");
  await library.getByRole("button", { name: "Edit playlist" }).click();
  await library.getByRole("button", { name: "Move Steady hand up" }).click();
  await expect(
    library
      .getByRole("list", { name: "Playlist videos" })
      .getByRole("listitem")
      .nth(1),
  ).toContainText("Steady hand");
  await library.getByLabel("Rename playlist").fill("Daily scales");
  await library.getByRole("button", { name: "Save name" }).click();
  await expect(
    library.getByRole("heading", { name: "Daily scales" }),
  ).toBeVisible();

  await page.goto(lessonUrl);
  await expect(
    resources.getByRole("heading", { name: "Daily scales" }),
  ).toBeVisible();
  await resources.getByRole("button", { name: "Unlink playlist" }).click();
  await expect(
    resources.getByRole("heading", { name: "Daily scales" }),
  ).toHaveCount(0);
  await page.goto(routineUrl);
  await expect(
    resources.getByRole("heading", { name: "Daily scales" }),
  ).toBeVisible();
  await page.goto("/videos");
  await library.getByRole("button", { name: "Delete playlist" }).click();
  await page.getByTestId("confirm-ok").click();
  await expect(library.getByText("No playlists yet.")).toBeVisible();
  await page.goto(routineUrl);
  await expect(
    resources.getByRole("heading", { name: "Playlist unavailable" }),
  ).toBeVisible();
  await expect(
    resources.getByRole("button", { name: "Routine demo" }),
  ).toBeVisible();
});
