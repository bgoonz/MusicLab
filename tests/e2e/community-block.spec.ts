import { expect, test, type Page } from "@playwright/test";
import { runTool, toolFile } from "./helpers";

// Blocking a person in the Community (App Review 1.2): their tools and reviews disappear for whoever
// blocked them, and Settings lists them with Unblock. The community is kept on this device here, so
// tests never touch the shared Firestore catalog.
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

test("blocking a creator hides their tools and reviews, and Settings unblocks them", async ({
  page,
}) => {
  // Someone publishes a tool and reviews a template.
  await runTool(
    page,
    toolFile("rude-drill-bb2222", `<p>rude</p>`, {
      title: "Rude Drill",
      category: "Technique",
    }),
  );
  await page.goto("/t/rude-drill-bb2222");
  await page.getByTestId("publish").click();
  await page.getByTestId("confirm-publish").click();
  await page.getByTestId("view-published").click();
  await expect(page.getByTestId("community-title")).toHaveText("Rude Drill");
  // Their own tool offers no Block.
  await expect(page.getByTestId("block-owner")).toHaveCount(0);
  await page.goto("/practice/interval-ear-training");
  await page.getByRole("radio", { name: "2 out of 10" }).click();
  await page.getByTestId("review-text").fill("Mean words here.");
  await page.getByTestId("save-review").click();
  await expect(page.getByTestId("reviews")).toContainText("Mean words here.");
  // Your own review has no Block link.
  await expect(page.getByTestId("block-reviewer")).toHaveCount(0);

  // Someone else sees both, and blocks the writer from their review.
  await switchPerson(page);
  await expect(page.getByTestId("reviews")).toContainText("Mean words here.");
  await page.getByTestId("block-reviewer").click();
  await expect(page.getByTestId("confirm-dialog")).toContainText("Block");
  await page.getByTestId("confirm-ok").click();
  await expect(page.getByTestId("reviews")).toHaveCount(0);
  // The average still counts the rating; only the review text is hidden.
  await expect(page.getByTestId("rating-summary")).toContainText("2.0/10");

  // Their tool is gone from the Community list, and its page says it's hidden.
  await page.goto("/community");
  // It was the only tool here, so the list is empty.
  await expect(page.getByText("No tools match.")).toBeVisible();
  await expect(page.locator("main")).not.toContainText("Rude Drill");
  const entryUrl = await page.evaluate(
    () =>
      new Promise<string>((done, fail) => {
        const open = indexedDB.open("practice-lab-community", 1);
        open.onerror = () => fail(open.error);
        open.onsuccess = () => {
          const all = open.result
            .transaction("community")
            .objectStore("community")
            .getAll();
          all.onsuccess = () => {
            const entry = (all.result as { id: string; title: string }[]).find(
              (e) => e.title === "Rude Drill",
            );
            open.result.close();
            done(`/community/${entry?.id ?? ""}`);
          };
        };
      }),
  );
  await page.goto(entryUrl);
  await expect(page.getByTestId("community-blocked")).toBeVisible();
  await expect(page.getByTestId("community-title")).toHaveCount(0);

  // Settings lists them; Unblock brings everything back.
  await page.goto("/settings");
  const blocked = page.getByTestId("blocked-people");
  await expect(blocked).toBeVisible();
  await blocked.getByRole("button", { name: "Unblock" }).click();
  await expect(page.getByTestId("blocked-people")).toHaveCount(0);
  await page.goto("/community");
  await expect(page.getByTestId("community-list")).toContainText("Rude Drill");
  await page.goto("/practice/interval-ear-training");
  await expect(page.getByTestId("reviews")).toContainText("Mean words here.");
});

test("Block on a creator's tool page asks first, then hides the tool", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile("loud-drill-cc3333", `<p>loud</p>`, {
      title: "Loud Drill",
      category: "Technique",
    }),
  );
  await page.goto("/t/loud-drill-cc3333");
  await page.getByTestId("publish").click();
  await page.getByTestId("confirm-publish").click();
  await page.getByTestId("view-published").click();
  const url = page.url();

  await switchPerson(page);
  await page.goto(url);
  await expect(page.getByTestId("community-title")).toHaveText("Loud Drill");
  // Every Community tool says it fits the app's 13+ rating (App Review 4.7.5).
  await expect(page.getByTestId("age-label")).toHaveText(
    "Rated 13+, checked before publishing",
  );
  await page.getByTestId("block-owner").click();
  // Cancel keeps it.
  await page.getByTestId("confirm-cancel").click();
  await expect(page.getByTestId("community-title")).toHaveText("Loud Drill");
  await page.getByTestId("block-owner").click();
  await page.getByTestId("confirm-ok").click();
  await expect(page.getByTestId("community-blocked")).toBeVisible();
  // Unblock from the page itself.
  await page.getByTestId("unblock").click();
  await expect(page.getByTestId("community-title")).toHaveText("Loud Drill");
});
