import { expect, test, type Page } from "@playwright/test";

// Pass 3, B1: one way to load, fail and act. Each page's read is forced to fail (the dev-only
// `test:fail-loads` switch in app/load-state.ts fails every page read as if the network were down):
// the page says why and offers Try again, never an empty page or "not found"; Try again with the network back
// reads again. Signed out with no Firebase (the e2e setup), the Firestore pages then end on the one
// Not-found page, which is the point: the same page everywhere.

const FAIL = "test:fail-loads";

/** The page's read fails from the first visit on. */
async function failReads(page: Page, mode = "1") {
  await page.addInitScript(
    ([key, value]) => {
      // Only until the test lets the reads through (Try again happens in the same document).
      if (!sessionStorage.getItem("test:reads-back"))
        localStorage.setItem(key!, value!);
    },
    [FAIL, mode],
  );
}

/** The network is back: the next read goes through. */
async function readsBack(page: Page) {
  await page.evaluate((key) => {
    sessionStorage.setItem("test:reads-back", "1");
    localStorage.removeItem(key);
  }, FAIL);
}

/** The failed page: a heading, why in plain words, Try again, and a way back. Never an empty <main>. */
async function expectFailedPage(page: Page, back = "Back to the library") {
  const failed = page.getByTestId("page-load-failed");
  await expect(failed).toBeVisible();
  await expect(
    failed.getByRole("heading", { name: "This page didn't load" }),
  ).toBeVisible();
  await expect(failed).toContainText("Practice Lab couldn't be reached");
  await expect(failed).not.toContainText("Failed to fetch");
  await expect(failed.getByRole("link", { name: back })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Not found" })).toHaveCount(0);
  return failed.getByTestId("load-retry");
}

/** The one Not-found page: its heading, one sentence, and a way back. */
async function expectNotFound(page: Page, detail: string, back: string) {
  const missing = page.getByTestId("not-found");
  await expect(
    missing.getByRole("heading", { name: "Not found" }),
  ).toBeVisible();
  await expect(missing).toContainText(detail);
  await expect(missing.getByRole("link", { name: back })).toBeVisible();
}

/** Opens a page by a link inside the app, so nothing was preloaded with the visit. */
async function openInApp(page: Page, path: string) {
  await page.goto("/about");
  await expect(page.locator("main")).toBeVisible();
  await page.evaluate((to) => {
    history.pushState({}, "", to);
    dispatchEvent(new PopStateEvent("popstate"));
  }, path);
}

/** Profiles, Discover and posts are an unfinished feature: preview it on this device (app/features.ts). */
async function previewProfiles(page: Page) {
  await page.addInitScript(() =>
    localStorage.setItem("practice-lab:features", "profiles"),
  );
}

const PAGES: {
  name: string;
  path: string;
  back?: string;
  profiles?: boolean;
  /** After Try again, with nothing saved under that address. */
  missing: { detail: string; back: string };
}[] = [
  {
    name: "a saved tool",
    path: "/t/no-such-tool",
    missing: {
      detail: "This tool may have been deleted.",
      back: "Back to the library",
    },
  },
  {
    name: "the workshop for a saved tool",
    path: "/t/no-such-tool/edit",
    missing: {
      detail: "This tool may have been deleted.",
      back: "Back to the library",
    },
  },
  {
    name: "a lesson",
    path: "/lessons/no-such-lesson",
    back: "Back to your lessons",
    missing: {
      detail: "This lesson may have been deleted.",
      back: "Back to your lessons",
    },
  },
  {
    name: "a routine",
    path: "/routines/no-such-routine",
    back: "Back to the calendar",
    missing: {
      detail: "This routine may have been deleted.",
      back: "Back to the calendar",
    },
  },
  {
    name: "playing a routine",
    path: "/routines/no-such-routine/play",
    back: "Back to the calendar",
    missing: {
      detail: "This routine may have been deleted.",
      back: "Back to the calendar",
    },
  },
  {
    name: "a shared routine",
    path: "/shared/no-such-share",
    back: "Back to the calendar",
    missing: {
      detail: "This link doesn't lead to a shared routine.",
      back: "Back to the calendar",
    },
  },
  {
    name: "a musician's profile",
    path: "/u/nobody-here",
    back: "Discover musicians",
    profiles: true,
    missing: {
      detail: "No one has the name @nobody-here.",
      back: "Discover musicians",
    },
  },
  {
    name: "a post",
    path: "/posts/no-such-post",
    back: "Discover musicians",
    profiles: true,
    missing: {
      detail: "This post may have been deleted, or it isn't public.",
      back: "Discover musicians",
    },
  },
];

for (const { name, path, back, missing, profiles } of PAGES) {
  test(`${name} whose read fails says why and retries (pass 3, B1)`, async ({
    page,
  }) => {
    if (profiles) await previewProfiles(page);
    await failReads(page);
    await page.goto(path);
    const retry = await expectFailedPage(page, back);
    await readsBack(page);
    await retry.click();
    await expectNotFound(page, missing.detail, missing.back);
  });
}

test("a template's page whose tool fails to download says why, never 'not found' (pass 3, E-3)", async ({
  page,
}) => {
  await failReads(page);
  await openInApp(page, "/templates/groove-pads");
  const retry = await expectFailedPage(page);
  await readsBack(page);
  await retry.click();
  await expect(page.getByTestId("tool-iframe")).toBeVisible();
});

test("a template in the workshop whose tool fails to download says why and retries (pass 3, E-3)", async ({
  page,
}) => {
  await failReads(page);
  await openInApp(page, "/templates/groove-pads/edit");
  const retry = await expectFailedPage(page);
  await readsBack(page);
  await retry.click();
  await expect(page.getByTestId("page-load-failed")).toHaveCount(0);
  await expect(page.getByTestId("tool-iframe")).toBeVisible();
});

test("a practice page keeps its words when only the tool fails to download, and retries it (pass 3, E-3)", async ({
  page,
}) => {
  await failReads(page);
  await openInApp(page, "/practice/online-drum-machine");
  const failed = page.getByTestId("load-failed");
  await expect(failed).toContainText("The tool didn't load.");
  await expect(failed).toContainText("Practice Lab couldn't be reached");
  await expect(page.locator("main h1")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Not found" })).toHaveCount(0);
  await readsBack(page);
  await failed.getByTestId("load-retry").click();
  await expect(page.getByTestId("tool-iframe")).toBeVisible();
});

test("Your tools says when the list didn't load, with Try again (pass 3, E-4)", async ({
  page,
}) => {
  await failReads(page);
  await page.goto("/tools");
  const failed = page.getByTestId("load-failed");
  await expect(failed).toContainText("Your tools didn't load.");
  await readsBack(page);
  await failed.getByTestId("load-retry").click();
  await expect(failed).toHaveCount(0);
  await expect(page.getByText("Loading your tools…")).toHaveCount(0);
});

test("the notice floats over the page, moves nothing, and closed it stays as a line (docs/retries.md)", async ({
  page,
}) => {
  await failReads(page);
  await page.goto("/tools");
  const failed = page.getByTestId("load-failed");
  await expect(failed).toBeVisible();
  const box = await failed.boundingBox();
  const size = page.viewportSize()!;
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(size.width);
  expect(box!.y + box!.height).toBeLessThanOrEqual(size.height);
  await expect(page.locator("main").getByTestId("load-failed")).toHaveCount(0);
  await page.getByTestId("retry-close").click();
  const line = page.locator("main").getByTestId("load-failed");
  await expect(line).toContainText("Your tools didn't load.");
  await readsBack(page);
  await line.getByTestId("load-retry").click();
  await expect(failed).toHaveCount(0);
});

test("the community list says why it didn't load, with Try again (pass 3, B1)", async ({
  page,
}) => {
  await failReads(page);
  await page.goto("/community");
  const failed = page.getByTestId("load-failed");
  await expect(failed).toContainText("The community didn't load.");
  await expect(failed).toContainText("Practice Lab couldn't be reached");
  await readsBack(page);
  await failed.getByTestId("load-retry").click();
  await expect(failed).toHaveCount(0);
});

test("a community tool whose read fails says why, never 'not published' (pass 3, E-2)", async ({
  page,
}) => {
  await failReads(page);
  await page.goto("/community/someone-gone-drill");
  const failed = page.getByTestId("community-load-failed");
  await expect(failed).toContainText("This tool didn't load.");
  await expect(failed).toContainText("Practice Lab couldn't be reached");
  await expect(page.getByText("isn't published any more")).toHaveCount(0);
  await readsBack(page);
  await page.getByTestId("load-retry").click();
  await expectNotFound(
    page,
    "This tool isn't published any more.",
    "Back to the community",
  );
});

test("Discover says when the musicians didn't load, not 'no musicians' (pass 3, B1)", async ({
  page,
}) => {
  await previewProfiles(page);
  await failReads(page);
  await page.goto("/discover");
  const failed = page.getByTestId("load-failed");
  await expect(failed).toContainText("The musicians didn't load.");
  await expect(page.getByText("No musicians match yet.")).toHaveCount(0);
  await readsBack(page);
  await failed.getByTestId("load-retry").click();
  await expect(page.getByText("No musicians match yet.")).toBeVisible();
});

test("a read that never answers shows the page's sketch, then Try again after 10 seconds (pass 3, B1)", async ({
  page,
}) => {
  await page.clock.install();
  await failReads(page, "hang");
  await page.goto("/t/slow-tool");
  // Never an empty page: the sketch and a loading line, and no Try again yet.
  const sketch = page.getByTestId("page-placeholder");
  await expect(sketch).toBeVisible();
  await expect(sketch.getByRole("status")).toHaveText("Loading page…");
  await expect(page.getByTestId("load-slow")).toHaveCount(0);
  await page.clock.fastForward(10_000);
  await expect(page.getByTestId("load-slow")).toContainText(
    "taking longer than it should",
  );
  await readsBack(page);
  await page.getByTestId("load-retry").click();
  await expectNotFound(
    page,
    "This tool may have been deleted.",
    "Back to the library",
  );
});

for (const hold of ["sign-in", "account"])
  test(`waiting for ${hold} as the app starts says it is slow, with Try again`, async ({
    page,
  }) => {
    await page.clock.install();
    await page.addInitScript((value) => {
      if (!sessionStorage.getItem("test:let-go"))
        localStorage.setItem("test:hold-start", value);
    }, hold);
    await page.goto("/tools");
    // main.tsx draws the app after 4 seconds even when it doesn't know who is signed in.
    await page.clock.fastForward(4_000);
    await expect(page.getByTestId("page-placeholder")).toBeVisible();
    await expect(page.getByTestId("load-slow")).toHaveCount(0);
    await page.clock.fastForward(10_000);
    const slow = page.getByTestId("load-slow");
    await expect(slow).toContainText("taking longer than it should");
    await expect(slow.getByTestId("load-retry")).toBeVisible();
    if (hold !== "sign-in") return;
    await page.evaluate(() => {
      sessionStorage.setItem("test:let-go", "1");
      localStorage.removeItem("test:hold-start");
    });
    await slow.getByTestId("load-retry").click();
    await expect(page.locator("main h1")).toHaveText("Your tools");
  });

test("an address the app doesn't have is the same Not-found page (pass 3, B1)", async ({
  page,
}) => {
  await page.goto("/no-such-page-anywhere");
  await expectNotFound(page, "That page doesn't exist.", "Back to the library");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );
});

test("a tool that failed to load was not opened (U1)", async ({ page }) => {
  // Every read fails as if offline; a link inside the app skips the preloaded tool.
  await failReads(page);
  await openInApp(page, "/practice/online-looper-pedal");
  await expect(page.getByTestId("practice-title")).toBeVisible();
  await page.waitForTimeout(500);
  const recent = await page.evaluate(() =>
    Object.entries(localStorage)
      .filter(([key]) => key.startsWith("practice-lab:recent:"))
      .map(([, value]) => value)
      .join(""),
  );
  expect(recent).not.toContain("online-looper-pedal");
});
