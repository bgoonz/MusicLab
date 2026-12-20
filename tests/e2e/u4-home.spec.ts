import { expect, test, type Locator, type Page } from "@playwright/test";
import { toolFrame } from "./helpers";

/**
 * U4 of docs/plans/intuitive-app.md: a home that starts practice. Each journey counts its presses
 * (clicks and ticks) from the home page, against the plan's targets: the metronome's Start in one,
 * yesterday's tool in one, a three-tool routine in seven or fewer.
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

/** A returning guest: tools opened on this device (newest first), as services/recent.ts keeps them. */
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
          list.map((r) => ({ path: r.path, title: r.title, at: now - r.daysAgo * day })),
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
    await expect(cards.first()).toHaveAttribute("data-file", "standard-metronome");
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
    { path: "/practice/chord-progression-play-along", title: "Chord Play-Along", daysAgo: 1 },
    { path: "/practice/chromatic-tuner", title: "Tuner and Drone", daysAgo: 2 },
    { path: "/practice/online-metronome", title: "Standard Metronome", daysAgo: 3 },
    { path: "/practice/online-looper-pedal", title: "Looper Pedal", daysAgo: 4 },
    { path: "/practice/interval-ear-training", title: "Ear Trainer", daysAgo: 5 },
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
  await expect(toolFrame(page).getByRole("button", { name: "Play" })).toBeVisible({
    timeout: 15_000,
  });
  expect(presses.count).toBe(2);
});

test("a three-tool routine from home takes seven presses, Start included", async ({
  page,
}) => {
  await page.goto("/");
  const presses = counter();
  await presses.press(toYourTools(page));
  await presses.press(page.getByTestId("home-new-routine"));
  const picker = page.getByTestId("step-picker");
  for (const name of ["Standard Metronome", "Tuner and Drone", "Looper Pedal"])
    await presses.press(picker.getByRole("checkbox", { name, exact: true }), "check");
  await expect(picker.getByRole("status")).toHaveText("3 tools ticked");
  await presses.press(page.getByTestId("step-picker-add"));

  await expect(page).toHaveURL(/\/routines\/routine-[\w-]+$/);
  await expect(page.getByTestId("drill")).toHaveCount(3);
  await expect(page.getByTestId("drill").first()).toContainText("Standard Metronome");
  await expect(page.getByTestId("drill").last()).toContainText("Looper Pedal");
  await presses.press(page.getByTestId("play-routine"));
  await expect(page).toHaveURL(/\/play$/);
  await expect(page.getByTestId("drill-timer")).toBeVisible();
  expect(presses.count).toBe(7);

  // Back on Your tools, the routine is listed with its Start.
  await page.goto("/tools");
  const routines = page.getByTestId("home-routine-list");
  await expect(routines).toContainText("Standard Metronome + Tuner and Drone + Looper Pedal");
  await expect(routines).toContainText("15 min · 3 steps");
  await expect(routines.getByRole("link", { name: /^Start / })).toBeVisible();
});

test("the routine page adds several steps at once, in the order ticked", async ({
  page,
}) => {
  await page.goto("/tools");
  await page.getByTestId("home-new-routine").click();
  const picker = page.getByTestId("step-picker");
  await picker.getByRole("checkbox", { name: "Standard Metronome", exact: true }).check();
  await page.getByTestId("step-picker-add").click();
  await expect(page.getByTestId("drill")).toHaveCount(1);

  await page.getByTestId("add-steps").click();
  await picker.getByRole("searchbox").fill("ear");
  await picker.getByRole("checkbox", { name: "Ear Trainer", exact: true }).check();
  await picker.getByRole("searchbox").fill("");
  await picker.getByRole("checkbox", { name: "Chord Play-Along", exact: true }).check();
  await page.getByTestId("step-picker-add").click();
  await expect(picker).toHaveCount(0);
  await expect(page.getByTestId("drill")).toHaveCount(3);
  await expect(page.getByTestId("drill").nth(1)).toContainText("Ear Trainer");
  await expect(page.getByTestId("drill").nth(2)).toContainText("Chord Play-Along");
  await expect(page.getByTestId("save-state")).toHaveText("Saved");
});

test("Build: first on home, a label, the box and its camera; lesson notes only where Lessons is on", async ({
  page,
}) => {
  await page.goto("/");
  // The builder is what sets the site apart: the first section on the website's home (Bryan, 18 December).
  await expect(page.locator("main h2").first()).toHaveText("Build");
  const prompt = page.getByTestId("hero-prompt");
  await expect(prompt).toBeInViewport();
  await expect(prompt).toHaveAccessibleName("Build your own music tool");
  await expect(page.getByRole("button", { name: "Add a picture" })).toBeVisible();
  await expect(page.getByTestId("hero-lesson-notes")).toHaveCount(0);
  // The lesson story moved to its guide.
  await expect(page.getByText("From lesson notes to a daily routine")).toHaveCount(0);
  await expect(page).toHaveTitle("Practice Lab Music · Metronome, Tuner and Practice Tools");

  await page.evaluate(() =>
    localStorage.setItem(
      "practice-lab:settings",
      JSON.stringify({ betaFeatures: ["lessons"] }),
    ),
  );
  await page.reload();
  await expect(page.getByTestId("hero-lesson-notes")).toHaveAttribute("href", "/lessons/new");

  await page.goto("/guides/lessons-to-routines");
  await expect(page.locator("main")).toContainText("From lesson notes to a daily routine");
});

test("an empty /new goes to the Library's box; Paste code opens the Workshop", async ({ page }) => {
  await page.goto("/new");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByTestId("hero-prompt")).toBeVisible();
  await toYourTools(page).click();
  await page.getByTestId("write-code").click();
  await expect(page).toHaveURL(/\/new\?code$/);
  await expect(page.getByTestId("source")).toBeVisible();
});
