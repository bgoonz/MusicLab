import { expect, test } from "@playwright/test";
import { hasAccounts, toolFrame } from "../helpers";

test("each built-in tool has a public practice page that plays without an account", async ({
  page,
}) => {
  await page.goto("/templates");
  await expect(page).toHaveTitle(
    "Free Music Practice Templates · Practice Lab Music",
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    /\/templates$/,
  );
  await page.getByRole("link", { name: /^Ear Trainer/ }).click();
  await expect(page).toHaveURL(/\/practice\/interval-ear-training$/);
  await expect(page).toHaveTitle(
    "Interval and Chord Ear Training · Practice Lab Music",
  );
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    /name intervals/,
  );
  await expect(
    toolFrame(page).getByRole("button", { name: "perfect 5th" }),
  ).toBeVisible({ timeout: 15_000 });
  await expect(
    page.getByRole("heading", { name: "What it trains" }),
  ).toBeVisible();

  // A related page (sharing the most skills) is one click away.
  await page.getByRole("link", { name: /^Vocal Warm-Ups/ }).click();
  // One short tool name on the page; the longer search phrase stays in the page title.
  await expect(page.getByTestId("practice-title")).toHaveText(
    /^Vocal Warm-Ups/,
  );
  await page.getByTestId("edit-tool").click(); // in the bar
  await expect(page).toHaveURL(/\/templates\/vocal-warm-ups\/edit$/);
  await expect(page).toHaveTitle("Build a tool | Practice Lab"); // the next page sets its own title
});

test("the polyrhythm card shows its own drawing", async ({ page }) => {
  await page.goto("/templates?q=polyrhythm");
  const preview = page.getByRole("link", { name: /Polyrhythm Trainer/ });
  await expect(preview.locator("svg.art")).toBeVisible();

  await preview.click();
  await expect(page).toHaveURL(/\/practice\/polyrhythm-trainer$/);
  await expect(page.getByTestId("practice-title")).toHaveText(
    /Polyrhythm Trainer/,
  );
  await expect(
    page.getByRole("main").locator('img[src^="/social/"]'),
  ).toHaveCount(0);
  await expect(
    toolFrame(page).locator("lab-play-button button"),
  ).toBeInViewport({ ratio: 1 });
});

test("an unknown practice page says so", async ({ page }) => {
  await page.goto("/practice/nope");
  await expect(page.getByRole("heading", { name: "Not found" })).toBeVisible();
});

test("signed out, you can still pick a rating out of 10, and posting asks you to sign in", async ({
  page,
}) => {
  await page.goto("/practice/interval-ear-training");
  const eight = page.getByRole("radio", { name: "8 out of 10" });
  await expect(eight).toBeVisible();
  // Big enough to tap comfortably.
  const box = await eight.boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(36);
  await eight.click();
  await expect(eight).toHaveAttribute("aria-checked", "true");
  // Without Firebase (a worktree with no apps/web/.env.local) there are no accounts: reviews stay on
  // this device and anyone can post them.
  await expect(page.getByTestId("save-review")).toHaveText(
    (await hasAccounts(page)) ? "Sign in to post" : "Post review",
  );
});

test("moving between pages in the app updates the canonical link and share tags", async ({
  page,
}) => {
  await page.goto("/practice/interval-ear-training");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    /\/practice\/interval-ear-training$/,
  );
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    "content",
    /Interval and Chord Ear Training/,
  );
  // Public pages let search show a large thumbnail of the page's picture.
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    "max-image-preview:large",
  );
  await page.getByRole("link", { name: /^Vocal Warm-Ups/ }).click();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    /\/practice\/vocal-warm-ups-in-your-range$/,
  );
  await page
    .getByRole("link", { name: "Practice Lab", exact: true })
    .first()
    .click();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    /\/$/,
  );
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    "content",
    "Practice Lab Music · Metronome, Tuner and Practice Tools",
  );
  await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute(
    "content",
    "Practice Lab Music",
  );
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    "max-image-preview:large",
  );
});

test("a practice page taken off the list stays out of search once the app has loaded", async ({
  page,
}) => {
  const robots = page.locator('meta[name="robots"]');
  await page.goto("/practice/metronome-with-silent-bars");
  await expect(page).toHaveTitle(/Metronome with Silent Bars/);
  await expect(robots).toHaveAttribute("content", "noindex");
  await page.goto("/practice/online-metronome");
  await expect(robots).toHaveAttribute("content", "max-image-preview:large");
});

test("a personal page says noindex, and leaving it puts the large-preview rule back", async ({
  page,
}) => {
  await page.goto("/settings");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    "noindex",
  );
  await page.goto("/about");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    "max-image-preview:large",
  );
  await expect(page.locator('meta[name="robots"]')).toHaveCount(1);
});

test("the admin page is only for admins", async ({ page }) => {
  await page.goto("/admin");
  await expect(
    page.getByRole("heading", { name: "Admins only" }),
  ).toBeVisible();
});

test("a tool taken off the templates list is gone from it, but its page still opens", async ({
  page,
}) => {
  await page.goto("/templates");
  await expect(page.getByRole("link", { name: /^Ear Trainer/ })).toBeVisible();
  for (const name of [
    /^Timing Trainer/,
    /^Chord-Change Minute/,
    /^Keyboard Shapes/,
    /^Random Chord Progression/,
    /^Staff Writer/,
    /^Loop a Passage/,
    /^Sing-Back/,
  ])
    await expect(page.getByRole("link", { name })).toHaveCount(0);

  await page.goto("/practice/write-notes-intervals-chords-on-staff");
  await expect(page.getByTestId("practice-title")).toHaveText("Staff Writer");
  // The staff you write on (the answer staff stays hidden until you check).
  await expect(toolFrame(page).locator("lab-staff-input#entry")).toBeVisible({
    timeout: 15_000,
  });
});
