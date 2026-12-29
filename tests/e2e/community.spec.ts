import { expect, test, type Page } from "@playwright/test";
import { runTool, toolFile, toolFrame, fromMenu } from "./helpers";

// The community is kept on this device here, so tests never touch the shared Firestore catalog.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("practice-lab:community", "device"),
  );
});

/** Become a different person on this device (a new guest id), as if someone else opened the app. */
async function switchPerson(page: Page) {
  await page.evaluate(() =>
    localStorage.setItem(
      "practice-lab:guest-id",
      `guest-${crypto.randomUUID()}`,
    ),
  );
  await page.reload();
}

async function rate(page: Page, stars: number, text: string) {
  await page.getByRole("radio", { name: `${stars} out of 10` }).click();
  await page.getByTestId("review-text").fill(text);
  await page.getByTestId("save-review").click();
}

test("publish a tool, find it in the community, and others can rate and copy it", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile("swing-drill-abc123", `<p id="ok">Swing drill</p>`, {
      title: "Swing Eighths Drill",
      description: "Practice swung eighths against a ride pattern.",
      category: "Rhythm",
    }),
  );
  await page.goto("/t/swing-drill-abc123");

  await page.getByTestId("publish").click();
  await page.getByTestId("publish-name").fill("Sam");
  await page.getByTestId("confirm-publish").click();
  await expect(page.getByTestId("publish-panel")).toContainText(
    "Published (version 1) as Sam",
  );

  // It's listed in the community and opens for everyone.
  await page.goto("/community");
  await expect(page.getByTestId("community-list")).toContainText(
    "Swing Eighths Drill",
  );
  await page.getByTestId("community-search").fill("bass clef");
  await expect(page.getByText("No tools match.")).toBeVisible();
  await page.getByTestId("community-search").fill("swung");
  await page.getByTestId("community-list").getByRole("link").first().click();
  await expect(page.getByTestId("community-title")).toHaveText(
    "Swing Eighths Drill",
  );
  await expect(toolFrame(page).locator("#ok")).toHaveText("Swing drill", {
    timeout: 15_000,
  });
  // The publisher can't rate their own tool.
  await expect(page.getByTestId("ratings")).toContainText(
    "You published this tool",
  );

  // Someone else rates it 9 out of 10 and adds it to their library.
  await switchPerson(page);
  await rate(page, 9, "Great for swing feel.");
  await expect(page.getByTestId("rating-summary")).toContainText("9.0/10");
  await expect(page.getByTestId("rating-summary")).toContainText("1 rating");
  await expect(page.getByTestId("reviews")).toContainText(
    "Great for swing feel.",
  );
  await fromMenu(page, "add-to-library");
  await expect(page).toHaveURL(/\/t\/swing-eighths-drill-[0-9a-f]{6}$/);
  await expect(page.getByTestId("tool-title")).toHaveText(
    "Swing Eighths Drill",
  );

  // The community card shows the average.
  await page.goto("/community");
  await expect(page.getByTestId("community-list")).toContainText("9.0/10");
});

test("built-in tools can be rated out of 10, and a review can be changed or deleted", async ({
  page,
}) => {
  await page.goto("/practice/interval-ear-training");
  await expect(page.getByTestId("rating-summary")).toContainText(
    "No ratings yet",
  );
  await rate(page, 7, "Good warm-up.");
  await expect(page.getByTestId("rating-summary")).toContainText("7.0/10");

  await page.reload();
  await expect(
    page.getByRole("radio", { name: "7 out of 10" }),
  ).toHaveAttribute("aria-checked", "true");
  await page.getByRole("radio", { name: "10 out of 10" }).click();
  await page.getByTestId("save-review").click();
  await expect(page.getByTestId("rating-summary")).toContainText("10.0/10");

  await switchPerson(page);
  await rate(page, 6, "");
  await expect(page.getByTestId("rating-summary")).toContainText("8.0/10");
  await expect(page.getByTestId("rating-summary")).toContainText("2 ratings");

  await page.getByRole("button", { name: "Delete my review" }).click();
  await expect(page.getByTestId("rating-summary")).toContainText("10.0/10");
});

test("unpublishing takes a tool out of the community", async ({ page }) => {
  await runTool(
    page,
    toolFile("drone-drill-def456", `<p>drone</p>`, {
      title: "Drone Drill",
      category: "Technique",
    }),
  );
  await page.goto("/t/drone-drill-def456");
  await page.getByTestId("publish").click();
  await page.getByTestId("confirm-publish").click();
  await page.getByTestId("view-published").click();
  await expect(page.getByTestId("community-title")).toHaveText("Drone Drill");
  await page.goto("/t/drone-drill-def456");
  await page.getByRole("button", { name: "Unpublish" }).click();
  await page.getByTestId("confirm-ok").click();
  await expect(page.getByTestId("publish")).toBeVisible();
  await page.goto("/community");
  await expect(page.getByText("Nobody has published a tool yet")).toBeVisible();
});

test("deleting a published tool takes it off Community, its page says it's gone, and copies stay", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile("gone-drill-bb2222", `<p>gone</p>`, {
      title: "Gone Drill",
      category: "Technique",
    }),
  );
  await page.goto("/t/gone-drill-bb2222");
  await page.getByTestId("publish").click();
  await page.getByTestId("confirm-publish").click();
  await page.getByTestId("view-published").click();
  await expect(page.getByTestId("community-title")).toHaveText("Gone Drill");
  const entryUrl = page.url();

  // Someone else adds a copy before it's deleted.
  const owner = await page.evaluate(() =>
    localStorage.getItem("practice-lab:guest-id"),
  );
  await switchPerson(page);
  await fromMenu(page, "add-to-library");
  await expect(page.getByTestId("tool-title")).toHaveText("Gone Drill");
  const copyUrl = page.url();
  const copier = await page.evaluate(() =>
    localStorage.getItem("practice-lab:guest-id"),
  );

  // The publisher deletes it; the dialog says it's unpublished too.
  await page.evaluate(
    (id) => localStorage.setItem("practice-lab:guest-id", id!),
    owner,
  );
  await page.goto("/t/gone-drill-bb2222");
  await fromMenu(page, "delete-tool");
  await expect(page.getByTestId("delete-published-note")).toContainText(
    "takes it out of the community",
  );
  await expect(page.getByTestId("confirm-ok")).toHaveText(
    "Delete and unpublish",
  );
  await page.getByTestId("confirm-ok").click();
  // It waits in Recently deleted on Your tools (delete-restore.spec.ts).
  await expect(page).toHaveURL(/\/tools$/);

  await page.goto("/community");
  await expect(page.getByText("Nobody has published a tool yet")).toBeVisible();
  await page.goto(entryUrl);
  await expect(page.getByRole("heading", { name: "Not found" })).toBeVisible();
  await expect(
    page.getByText("This tool isn't published any more"),
  ).toBeVisible();

  // The other person's copy is still theirs.
  await page.evaluate(
    (id) => localStorage.setItem("practice-lab:guest-id", id!),
    copier,
  );
  await page.goto(copyUrl);
  await expect(page.getByTestId("tool-title")).toHaveText("Gone Drill");
});

/** Publish a tool, then delete it the way the app did before deleting unpublished: tool gone, entry kept. Returns the entry's URL. */
async function publishThenLoseOriginal(page: Page, id: string, title: string) {
  // Another tool stays in the library beside it.
  await runTool(
    page,
    toolFile("kept-drill-dd4444", `<p>kept</p>`, {
      title: "Kept Drill",
      category: "Technique",
    }),
  );
  await runTool(
    page,
    toolFile(id, `<p>stale</p>`, { title, category: "Technique" }),
  );
  await page.goto(`/t/${id}`);
  await page.getByTestId("publish").click();
  await page.getByTestId("confirm-publish").click();
  await page.getByTestId("view-published").click();
  await expect(page.getByTestId("community-title")).toHaveText(title);
  const url = page.url();
  await page.evaluate(
    (toolId) =>
      new Promise<void>((done, fail) => {
        const open = indexedDB.open("practice-lab", 1);
        open.onerror = () => fail(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction(["tools"], "readwrite");
          tx.objectStore("tools").delete(toolId);
          tx.oncomplete = () => {
            open.result.close();
            done();
          };
          tx.onerror = () => fail(tx.error);
        };
      }),
    id,
  );
  return url;
}

test("a published tool whose original is gone leaves Community when its owner opens it", async ({
  page,
}) => {
  await publishThenLoseOriginal(page, "stale-drill-cc3333", "Stale Drill");

  // Someone else opening Community changes nothing (only the owner can tell the tool is gone).
  const owner = await page.evaluate(() =>
    localStorage.getItem("practice-lab:guest-id"),
  );
  await switchPerson(page);
  await page.goto("/community");
  await expect(page.getByTestId("community-list")).toContainText("Stale Drill");

  // The owner opens Community: the entry is taken off without asking. The clean-up runs at most once a
  // day per person (pass 3, docs/plans/community-a1.md), and the owner's ran when their library opened:
  // as if a day had passed.
  await page.evaluate((id) => {
    localStorage.setItem("practice-lab:guest-id", id!);
    for (const key of Object.keys(localStorage))
      if (key.startsWith("practice-lab:orphan-sweep:"))
        localStorage.removeItem(key);
  }, owner);
  await page.goto("/community");
  await expect(page.getByText("Nobody has published a tool yet")).toBeVisible();
  await switchPerson(page);
  await page.goto("/community");
  await expect(page.getByText("Nobody has published a tool yet")).toBeVisible();
});

test("the owner's entry page never offers Edit original for a deleted original, and takes the entry off", async ({
  page,
}) => {
  const url = await publishThenLoseOriginal(
    page,
    "stale-page-ee5555",
    "Stale Page Drill",
  );
  await page.goto(url);
  // It ends on "not published any more"; the Edit button never leads to "Tool not found".
  await expect(
    page.getByText("This tool isn't published any more"),
  ).toBeVisible();
  await expect(page.getByTestId("edit-original")).toHaveCount(0);
  await page.goto("/community");
  await expect(page.getByText("Nobody has published a tool yet")).toBeVisible();
});

test("tools in the library can be published straight from their card", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile("card-drill-abc123", `<p>card</p>`, {
      title: "Card Drill",
      category: "Rhythm",
    }),
  );
  await page.goto("/tools");
  const card = page
    .getByTestId("all-tools")
    .getByTestId("tool-card")
    .filter({ hasText: "Card Drill" });
  await card.getByTestId("card-menu").click();
  await card.getByTestId("card-publish").click();
  // The card opens the tool page's one Publish form (U2).
  await expect(page).toHaveURL(/\/t\/card-drill-abc123#publish$/);
  // The same form as ⋯ › Publish: name, category, instrument and level.
  await expect(page.getByTestId("publish-name")).toBeVisible();
  await expect(page.getByTestId("publish-category")).toBeVisible();
  await expect(page.getByTestId("publish-instrument")).toBeVisible();
  await expect(page.getByTestId("publish-level")).toBeVisible();
  await page.getByTestId("confirm-publish").click();
  await expect(page.getByTestId("publish-panel")).toContainText("Published");
  await page.goto("/tools");
  await expect(card.getByRole("link", { name: /Published/ })).toBeVisible();
  await card.getByRole("link", { name: /Published/ }).click();
  await expect(page.getByTestId("community-title")).toHaveText("Card Drill");
});

test("reporting uses a form, copies and originals are different actions, and list filters survive going back", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile("walk-drill-abc123", `<p id="ok">walk</p>`, {
      title: "Walking Bass Drill",
      category: "Rhythm",
    }),
  );
  await page.goto("/t/walk-drill-abc123");
  await page.getByTestId("publish").click();
  await page.getByTestId("confirm-publish").click();
  await expect(page.getByTestId("publish-panel")).toContainText("Published");

  // The publisher edits their original.
  await page.goto("/community?q=walking");
  await page.getByTestId("community-list").getByRole("link").first().click();
  const menu = page.getByTestId("tool-menu-list");
  await page.getByTestId("tool-menu").click();
  await expect(menu.getByTestId("add-to-library")).toHaveCount(0);
  await page.keyboard.press("Escape");
  // Customize with AI is in the bar (Bryan, 19 December).
  await expect(page.getByTestId("edit-original")).toHaveText(
    "Customize with AI",
  );
  await page.getByTestId("edit-original").click();
  await expect(page).toHaveURL(/\/t\/walk-drill-abc123\/edit$/);
  await page.goBack();

  // Wait for the route to mount before reloading as a new visitor.
  await expect(page.getByTestId("community-entry")).toBeVisible();
  // Someone else adds a copy; next time the page opens their copy instead.
  await switchPerson(page);
  await expect(page.getByTestId("community-entry")).toContainText(
    "A copy is yours to change",
  );
  await fromMenu(page, "add-to-library");
  await expect(page).toHaveURL(/\/t\/walking-bass-drill-[0-9a-f]{6}$/);
  // URL changes before React has mounted the saved copy. The menu is shared
  // by both routes, so check each page before interacting with it.
  const savedPath = new URL(page.url()).pathname;
  await expect(page.getByTestId("community-entry")).toHaveCount(0);
  await expect(page.getByTestId("tool-menu")).toBeVisible();
  await page.goBack();
  await expect(page.getByTestId("community-entry")).toBeVisible();
  await page.getByTestId("tool-menu").click();
  await expect(menu.getByTestId("open-copy")).toBeVisible();
  await expect(menu.getByTestId("add-to-library")).toHaveText(
    "Add another copy",
  );
  await menu.getByTestId("open-copy").click();
  await expect(page).toHaveURL(savedPath);
  await expect(page.getByTestId("community-entry")).toHaveCount(0);
  await expect(page.getByTestId("tool-menu")).toBeVisible();
  await page.goBack();
  await expect(page.getByTestId("community-entry")).toBeVisible();

  // Reporting: a reason is required, Cancel closes the form, and sending says what happens next.
  await fromMenu(page, "report");
  const form = page.getByTestId("report-form");
  await expect(page.getByTestId("report-send")).toBeDisabled();
  await form.getByRole("button", { name: "Cancel" }).click();
  await expect(form).toHaveCount(0);
  await fromMenu(page, "report");
  await form.getByRole("radio", { name: "Spam or misleading" }).check();
  await page.getByTestId("report-details").fill("Same as another tool.");
  await page.getByTestId("report-send").click();
  await expect(
    page.getByRole("status").filter({ hasText: "they'll review the tool" }),
  ).toBeVisible();

  // Back to the list: search, category and sort are kept.
  await page.goto("/community");
  await page.getByTestId("community-search").fill("walking");
  await page.getByLabel("Category").selectOption("Rhythm");
  await page.getByText("More filters").click();
  await page.getByTestId("community-sort").selectOption("top");
  await page.getByTestId("community-list").getByRole("link").first().click();
  await page.goBack();
  await expect(page.getByTestId("community-search")).toHaveValue("walking");
  await expect(page.getByLabel("Category")).toHaveValue("Rhythm");
  await expect(page.getByTestId("community-sort")).toHaveValue("top");
});

test("a community preview keeps its own progress, apart from a tool of yours with the same id", async ({
  page,
}) => {
  const counter = toolFile(
    "counter-abc123",
    `
    <output id="n"></output>
    <script>
      lab.load().then(async (saved) => {
        const n = (saved?.n ?? 0) + 1;
        await lab.save({ n });
        document.getElementById("n").textContent = String(n);
      });
    </script>`,
    { title: "Counter", category: "Rhythm" },
  );
  await runTool(page, counter);
  await page.goto("/t/counter-abc123");
  await expect(toolFrame(page).locator("#n")).toHaveText("2");
  await page.getByTestId("publish").click();
  await page.getByTestId("publish-name").fill("Sam");
  await page.getByTestId("confirm-publish").click();
  await expect(page.getByTestId("publish-panel")).toContainText(
    "Published (version 1)",
  );

  // The published copy starts fresh: it can't read (or overwrite) the library tool's count.
  await page.goto("/community");
  await page
    .getByTestId("community-list")
    .getByRole("link", { name: /Counter/ })
    .first()
    .click();
  await expect(toolFrame(page).locator("#n")).toHaveText("1", {
    timeout: 15_000,
  });
  await page.goto("/t/counter-abc123");
  await expect(toolFrame(page).locator("#n")).toHaveText("3");
});

test("your own tools have an Unpublish button on their community card", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile("mine-abc123", `<p>mine</p>`, {
      title: "My Shuffle Drill",
      category: "Rhythm",
    }),
  );
  await page.goto("/t/mine-abc123");
  await page.getByTestId("publish").click();
  await page.getByTestId("publish-name").fill("Sam");
  await page.getByTestId("confirm-publish").click();
  await expect(page.getByTestId("publish-panel")).toContainText(
    "Published (version 1)",
  );

  await page.goto("/community");
  const card = page
    .getByTestId("community-card")
    .filter({ hasText: "My Shuffle Drill" });
  await expect(card).toContainText("by you");
  await card.getByTestId("card-manage").click();
  await expect(card.getByTestId("card-unpublish")).toBeVisible();

  // Someone else sees the card without the button.
  const owner = await page.evaluate(() =>
    localStorage.getItem("practice-lab:guest-id"),
  );
  await switchPerson(page);
  await expect(card).toBeVisible();
  await expect(card.getByTestId("card-unpublish")).toHaveCount(0);

  // Back as the publisher: unpublish from the card (after confirming), and it leaves the list.
  await page.evaluate(
    (id) => localStorage.setItem("practice-lab:guest-id", id!),
    owner,
  );
  await page.reload();
  await card.getByTestId("card-manage").click();
  await card.getByTestId("card-unpublish").click();
  await page.getByTestId("confirm-ok").click();
  await expect(card).toHaveCount(0);
});

test("the workshop publishes a tool from under Build a new tool", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await runTool(
    page,
    toolFile("key-sig-abc123", `<p id="ok">C</p>`, {
      title: "Key Signature Builder",
      description: "Name the key.",
      category: "Theory",
    }),
  );
  const bar = page.locator("[data-ai-bar]");
  await expect(bar.getByTestId("ai-create")).toHaveText(
    "Build a new tool instead",
  );
  const publish = bar.getByTestId("publish");
  await expect(publish).toHaveText("Publish to community");
  const buildBox = await bar.getByTestId("ai-create").boundingBox();
  const publishBox = await publish.boundingBox();
  expect(publishBox!.y).toBeGreaterThan(buildBox!.y);
  expect(Math.abs(publishBox!.x - buildBox!.x)).toBeLessThan(8);

  await publish.click();
  await bar.getByTestId("publish-name").fill("Sam");
  await bar.getByTestId("confirm-publish").click();
  await expect(bar.getByTestId("publish-panel")).toContainText(
    "Published (version 1) as Sam",
  );
});

test("the Community page publishes one of your tools, lists it under yours, and others add it from its card", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile("pick-drill-abc123", `<p id="ok">pick</p>`, {
      title: "Alternate Picking Drill",
      category: "Technique",
    }),
  );
  await page.goto("/community");
  const yours = page.getByTestId("your-published");
  await page
    .getByTestId("publish-pick")
    .selectOption({ label: "Alternate Picking Drill" });
  await yours.getByTestId("publish").click();
  await yours.getByTestId("publish-instrument").selectOption("guitar");
  await yours.getByTestId("confirm-publish").click();

  // It's in the list with your badge, and in your published tools.
  const card = page
    .getByTestId("community-card")
    .filter({ hasText: "Alternate Picking Drill" });
  await expect(card).toContainText("Yours");
  await expect(card).toContainText("Guitar");
  await expect(card.getByTestId("card-manage")).toBeVisible();
  await expect(
    yours.getByRole("link", { name: "View in community" }),
  ).toBeVisible();
  await expect(yours).toContainText("Every tool of yours is published.");

  // Someone else adds a copy straight from the card.
  await switchPerson(page);
  await page
    .getByTestId("community-card")
    .filter({ hasText: "Alternate Picking Drill" })
    .getByTestId("card-add")
    .click();
  await expect(page).toHaveURL(/\/t\/alternate-picking-drill-[0-9a-f]{6}$/);
});

test("one broken entry from another account doesn't take down the Community page (bug hunt AG)", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile("tidy-drill-aa1111", `<p>tidy</p>`, {
      title: "Tidy Drill",
      category: "Technique",
    }),
  );
  await page.goto("/t/tidy-drill-aa1111");
  await page.getByTestId("publish").click();
  await page.getByTestId("confirm-publish").click();
  await page.getByTestId("view-published").click();
  await expect(page.getByTestId("community-title")).toHaveText("Tidy Drill");

  // Someone writes an entry the app would never write: a number where the instrument goes.
  await page.evaluate(
    () =>
      new Promise<void>((done, fail) => {
        const open = indexedDB.open("practice-lab-community", 1);
        open.onerror = () => fail(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction("community", "readwrite");
          const store = tx.objectStore("community");
          const all = store.getAll();
          all.onsuccess = () =>
            store.put({
              ...all.result[0],
              id: "broken-entry",
              title: "Broken Entry",
              instrument: 7,
            });
          tx.oncomplete = () => {
            open.result.close();
            done();
          };
          tx.onerror = () => fail(tx.error);
        };
      }),
  );

  await page.goto("/community");
  await expect(page.getByTestId("community-list")).toContainText("Tidy Drill");
  await expect(page.getByTestId("community-list")).not.toContainText(
    "Broken Entry",
  );
  await expect(page.getByTestId("page-error")).toHaveCount(0);
});

test("a community tool page links related free tools and is offered to search engines", async ({
  page,
}) => {
  const instructions =
    "Set a slow tempo and press Start. Play each interval as the drill names it, then check it against the guide tone before moving on to the next one.";
  await runTool(
    page,
    toolFile("interval-steps-abc123", `<p id="ok">Intervals</p>`, {
      title: "Interval Steps",
      description:
        "Hear and sing each interval above a drone, one step at a time.",
      category: "Ear training",
      instructions,
    }),
  );
  await page.goto("/t/interval-steps-abc123");
  await page.getByTestId("publish").click();
  await page.getByTestId("publish-name").fill("Sam");
  await page.getByTestId("confirm-publish").click();
  await expect(page.getByTestId("publish-panel")).toContainText(
    "Published (version 1)",
  );

  await page.goto("/community");
  await page
    .getByTestId("community-list")
    .getByRole("link", { name: /Interval Steps/ })
    .first()
    .click();
  const entry = page.getByTestId("community-entry");
  await expect(entry).toHaveAttribute("data-indexable", "true");
  await expect(entry).toHaveAttribute("data-category", "Ear training");
  await expect(entry).toHaveAttribute("data-updated", /^\d{4}-\d{2}-\d{2}$/);
  // The publisher's name, as the page shows it, for the structured data's author.
  await expect(entry).toHaveAttribute("data-owner", /\S/);
  await expect(entry.locator("time")).toHaveAttribute(
    "datetime",
    /^\d{4}-\d{2}-\d{2}$/,
  );
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    "max-image-preview:large",
  );
  // Related built-in tools are plain links to their practice pages.
  const related = page.getByTestId("related-practice-links").getByRole("link");
  await expect(related.first()).toHaveAttribute("href", /^\/practice\//);
  expect(await related.count()).toBeGreaterThan(0);
  await related.first().click();
  await expect(page).toHaveURL(/\/practice\//);
});

test("a community tool with almost nothing written about it stays public but is marked noindex", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile("bare-drill-abc123", `<p id="ok">Bare</p>`, {
      title: "Bare",
      description: "A drill.",
      category: "Rhythm",
    }),
  );
  await page.goto("/t/bare-drill-abc123");
  await page.getByTestId("publish").click();
  await page.getByTestId("publish-name").fill("Sam");
  await page.getByTestId("confirm-publish").click();
  await expect(page.getByTestId("publish-panel")).toContainText(
    "Published (version 1)",
  );
  await page.goto("/community");
  await page
    .getByTestId("community-list")
    .getByRole("link", { name: /Bare/ })
    .first()
    .click();
  await expect(page.getByTestId("community-entry")).toHaveAttribute(
    "data-indexable",
    "false",
  );
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );
});

test("a reported community tool stays public but leaves search until it has been reviewed", async ({
  page,
}) => {
  const instructions =
    "Set a slow tempo and press Start. Play the chord tones in order as the drill names them, then check each one against the drone before moving on to the next.";
  await runTool(
    page,
    toolFile("chord-tones-abc123", `<p id="ok">Chord tones</p>`, {
      title: "Chord Tone Steps",
      description:
        "Find and play the root, third and fifth of each chord over a drone.",
      category: "Theory",
      instructions,
    }),
  );
  await page.goto("/t/chord-tones-abc123");
  await page.getByTestId("publish").click();
  await page.getByTestId("publish-name").fill("Sam");
  await page.getByTestId("confirm-publish").click();
  await expect(page.getByTestId("publish-panel")).toContainText(
    "Published (version 1)",
  );

  await page.goto("/community");
  await switchPerson(page);
  await page
    .getByTestId("community-list")
    .getByRole("link", { name: /Chord Tone Steps/ })
    .first()
    .click();
  const entry = page.getByTestId("community-entry");
  await expect(entry).toHaveAttribute("data-indexable", "true");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    "max-image-preview:large",
  );

  await fromMenu(page, "report");
  await page
    .getByTestId("report-form")
    .getByRole("radio", { name: "Spam or misleading" })
    .check();
  await page.getByTestId("report-details").fill("Copied from another tool.");
  await page.getByTestId("report-send").click();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );

  // Still there for people after a reload, and still out of search: what the build's pre-render reads.
  await page.reload();
  await expect(entry).toHaveAttribute("data-under-review", "true");
  await expect(entry).toHaveAttribute("data-indexable", "false");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );
  await page.getByTestId("tool-menu").click();
  await expect(page.getByTestId("report")).toBeVisible();
});

test("Unpublish and Delete are in the card's ⋯, Delete last; Delete is last and apart in the tool page's ⋯", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile("edges-abc123", `<p>mine</p>`, {
      title: "Edge Check Drill",
      category: "Rhythm",
    }),
  );
  await page.goto("/t/edges-abc123");
  await page.getByTestId("publish").click();
  await page.getByTestId("publish-name").fill("Sam");
  await page.getByTestId("confirm-publish").click();
  await expect(page.getByTestId("publish-panel")).toContainText(
    "Published (version 1)",
  );

  for (const width of [1280, 390, 360]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/community");
    const card = page
      .getByTestId("community-card")
      .filter({ hasText: "Edge Check Drill" });
    await card.getByTestId("card-manage").click();
    const unpublish = (await card.getByTestId("card-unpublish").boundingBox())!;
    const del = (await card.getByTestId("card-delete").boundingBox())!;
    expect(del.y).toBeGreaterThanOrEqual(unpublish.y + unpublish.height);
    // The whole menu is on the screen, also on a phone.
    expect(del.x).toBeGreaterThanOrEqual(0);
    const menu = (await card.locator("[class*=owner-links]").boundingBox())!;
    expect(menu.x).toBeGreaterThanOrEqual(0);
    expect(del.x + del.width).toBeLessThanOrEqual(width);
    if (process.env.SHOT_DIR)
      await card.screenshot({
        path: `${process.env.SHOT_DIR}/card-${width}.png`,
      });
    await card.locator("h3 a").click();
    await expect(page.getByTestId("community-title")).toHaveText(
      "Edge Check Drill",
    );
    // The tool page: both in ⋯, Unpublish where Publish goes and Delete last, after a rule (U2).
    await page.getByTestId("tool-menu").click();
    const slots = await page
      .getByTestId("tool-menu-list")
      .locator("[role=menuitem]")
      .evaluateAll((items) => items.map((i) => i.getAttribute("data-testid")));
    expect(slots.indexOf("unpublish-tool")).toBeGreaterThan(-1);
    expect(slots.at(-1)).toBe("delete-tool");
    await expect(page.getByTestId("tool-menu-list").locator("hr")).toHaveCount(
      1,
    );
    if (process.env.SHOT_DIR)
      await page
        .locator("main")
        .screenshot({ path: `${process.env.SHOT_DIR}/page-${width}.png` });
  }
});

/** Entries put straight into this device's community catalog (DeviceCommunity), as if published. */
async function seedCommunity(
  page: Page,
  entries: { id: string; title: string; drawing?: string }[],
) {
  // Any page opens the catalog, so its object stores exist.
  await page.goto("/community");
  await expect(
    page.getByRole("heading", { name: /tools other musicians built/ }),
  ).toBeVisible();
  await page.evaluate(
    (rows) =>
      new Promise<void>((done, fail) => {
        const open = indexedDB.open("practice-lab-community", 1);
        open.onerror = () => fail(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction(["community"], "readwrite");
          const store = tx.objectStore("community");
          rows.forEach((row, i) => {
            const toolId = row.id.split("-").slice(1).join("-");
            store.put({
              id: row.id,
              ownerId: "someone",
              ownerName: "Sam",
              toolId,
              version: 1,
              title: row.title,
              description: `${row.title}, for practice.`,
              category: "Rhythm",
              tool: {
                manifest: {
                  id: toolId,
                  version: 1,
                  sdkVersion: "0",
                  title: row.title,
                  description: `${row.title}, for practice.`,
                  category: "Rhythm",
                  permissions: [],
                },
                html: `<p id="ok">${row.title}</p>`,
              },
              ...(row.drawing === undefined ? {} : { drawing: row.drawing }),
              publishedAt: 1_700_000_000_000 + i,
              // Newest first: the first row is the newest.
              updatedAt: 1_700_000_000_000 + rows.length - i,
            });
          });
          tx.oncomplete = () => {
            open.result.close();
            done();
          };
          tx.onerror = () => fail(tx.error);
        };
      }),
    entries,
  );
}

// A JPEG data: URL as the app stores card pictures (the bytes needn't draw).
const PICTURE = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2Q==";

test("the Community list shows 24 cards at a time, with the pictures of those on screen (pass 3, C2)", async ({
  page,
}) => {
  await seedCommunity(
    page,
    Array.from({ length: 30 }, (_, i) => ({
      id: `someone-paged-drill-${String(i).padStart(2, "0")}`,
      title: `Paged Drill ${String(i).padStart(2, "0")}`,
      ...(i === 0 || i === 27 ? { drawing: PICTURE } : {}),
    })),
  );
  await page.goto("/community");
  const cards = page.getByTestId("community-card");
  await expect(cards).toHaveCount(24);
  await expect(page.getByText("30 tools · newest first")).toBeVisible();
  await expect(cards.first()).toContainText("Paged Drill 00");
  // The first page's picture came with it; the one on the second page isn't read yet.
  await expect(page.getByTestId("community-picture")).toHaveCount(1);
  await page.getByTestId("community-more").click();
  await expect(cards).toHaveCount(30);
  await expect(page.getByTestId("community-more")).toHaveCount(0);
  await expect(page.getByTestId("community-picture")).toHaveCount(2);
  // A search looks through every card, not only those on screen, and starts again at the first page.
  await page.getByTestId("community-search").fill("Drill 29");
  await expect(cards).toHaveCount(1);
  // A card has no tool: adding one to your library reads the whole entry then.
  await cards.first().getByTestId("card-add").click();
  await expect(page.getByTestId("tool-title")).toHaveText("Paged Drill 29");
});

test("a card shows its tool's engraving, and a phone doesn't fetch it until it is turned", async ({
  page,
}) => {
  await seedCommunity(page, [
    {
      id: "someone-engraved-drill",
      title: "Engraved Drill",
      drawing:
        "engraving1;640 328;iM8 8L632 8L632 320Z;gM200 100L400 100L400 200Z",
    },
    {
      id: "someone-bare-drill",
      title: "Bare Drill",
      // Its owner took the picture off: the category's drawing shows.
      drawing: "",
    },
  ]);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/community");
  await expect(page.getByTestId("community-card")).toHaveCount(2);
  await expect(page.getByTestId("community-picture")).toHaveCount(0);
  await page.setViewportSize({ width: 1000, height: 800 });
  const picture = page.getByTestId("community-picture");
  await expect(picture).toBeVisible();
  await expect(picture.locator("path")).toHaveCount(2);
  await expect(
    page
      .getByTestId("community-card")
      .filter({ hasText: "Bare Drill" })
      .locator("svg.art"),
  ).toBeVisible();
});

/**
 * Community entries read from this device's catalog never answer (`hang`) or fail (`fail`) while the
 * flag is set: a stand-in for a Firestore read stuck behind other work on a phone.
 */
async function holdCommunityReads(page: Page) {
  await page.addInitScript(() => {
    const realGet = IDBObjectStore.prototype.get;
    IDBObjectStore.prototype.get = function (
      this: IDBObjectStore,
      ...args: Parameters<IDBObjectStore["get"]>
    ) {
      const mode = localStorage.getItem("test:community-reads");
      const request = realGet.apply(this, args);
      if (this.name !== "community" || !mode) return request;
      // Registered before idb's own listener, so idb never hears the answer: the read hangs, or fails.
      request.addEventListener("success", (event) => {
        event.stopImmediatePropagation();
        if (mode === "fail") request.dispatchEvent(new Event("error"));
      });
      return request;
    };
  });
}

test("a Community tool page that can't load shows the tool layout, then Retry after 10 seconds (pass 3, C5)", async ({
  page,
}) => {
  await holdCommunityReads(page);
  await page.clock.install();
  await seedCommunity(page, [
    { id: "someone-held-drill", title: "Held Drill" },
  ]);
  await page.evaluate(() =>
    localStorage.setItem("test:community-reads", "hang"),
  );
  await page.goto("/community/someone-held-drill");
  // Never an empty page: the way back, a sketch and a loading line, and no Retry yet.
  const loading = page.getByTestId("community-tool-loading");
  await expect(loading).toBeVisible();
  await expect(
    loading.getByRole("link", { name: "Back to the community" }),
  ).toBeVisible();
  await expect(loading.getByText("Loading the tool…")).toBeVisible();
  await expect(page.getByTestId("community-load-failed")).toHaveCount(0);
  // Ten seconds on, it says so and offers Retry.
  await page.clock.fastForward(10_000);
  await expect(page.getByTestId("community-load-failed")).toContainText(
    "taking longer than it should",
  );
  await page.evaluate(() => localStorage.removeItem("test:community-reads"));
  await page.getByTestId("community-load-retry").click();
  await expect(page.getByTestId("community-title")).toHaveText("Held Drill");
});
