import { expect, test, type Locator, type Page } from "@playwright/test";
import { runTool, toolFile, fromMenu } from "./helpers";

// Deleting a tool from anywhere you see it asks first, moves it to Recently deleted for 30 days,
// takes it out of the community if it was published, and can be undone from the library.

// The community is kept on this device here, so tests never touch the shared Firestore catalog.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("practice-lab:community", "device"),
  );
});

const DAY = 86_400_000;
const dialog = (page: Page) => page.getByTestId("confirm-dialog");
const deletedRow = (page: Page, title: string) =>
  page.getByTestId("deleted-tool").filter({ hasText: title });
// DELETE_SHOTS=<folder> saves screenshots of the dialog and Recently deleted; DELETE_SHOTS_PHONE=1 on a phone.
const shots = process.env.DELETE_SHOTS;
const shotName = process.env.DELETE_SHOTS_PHONE ? "phone" : "desktop";
if (process.env.DELETE_SHOTS_PHONE)
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

/** A screenshot once the dialog's open animation has finished. */
async function shot(
  page: Page,
  name: string,
  target?: ReturnType<Page["getByTestId"]>,
) {
  if (!shots) return;
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document.getAnimations().filter((a) => a.playState === "running")
            .length,
      ),
    )
    .toBe(0);
  const path = `${shots}/${name}-${shotName}.png`;
  await (target ?? page).screenshot({ path });
}

async function makeTool(page: Page, id: string, title: string) {
  await runTool(
    page,
    toolFile(id, `<p id="ok">${title}</p>`, { title, category: "Rhythm" }),
  );
}

/**
 * Open the delete dialog on a Community page. Under a loaded test machine the page can still be
 * settling right after it opens and the first click is lost, so click again until the dialog shows.
 */
async function openDelete(page: Page, button?: Locator) {
  await expect(async () => {
    if ((await dialog(page).count()) === 0) {
      // On a tool page, Delete is in ⋯ (U2).
      if (button) await button.click();
      else if (!(await page.getByTestId("tool-menu-list").isVisible()))
        await fromMenu(page, "delete-tool");
      else
        await page
          .getByTestId("tool-menu-list")
          .getByTestId("delete-tool")
          .click();
    }
    await expect(page.getByTestId("confirm-ok")).toBeVisible({
      timeout: 2_000,
    });
  }).toPass({ timeout: 20_000 });
}

async function publish(page: Page, id: string) {
  await page.goto(`/t/${id}`);
  await page.getByTestId("publish").click();
  await page.getByTestId("confirm-publish").click();
  await expect(page.getByTestId("publish-panel")).toContainText("Published");
}

test("deleting from the tool page asks first, then the tool waits in Recently deleted and can be restored", async ({
  page,
}) => {
  await makeTool(page, "keeper-drill-abc123", "Keeper Drill");
  await page.goto("/t/keeper-drill-abc123");

  // Cancel keeps it.
  await fromMenu(page, "delete-tool");
  await expect(dialog(page)).toContainText('Delete "Keeper Drill"?');
  await expect(dialog(page)).toContainText("Recently deleted");
  await expect(dialog(page)).toContainText("30 days");
  await expect(page.getByTestId("delete-published-note")).toHaveCount(0);
  await expect(page.getByTestId("confirm-cancel")).toBeFocused();
  await shot(page, "modal");
  await page.getByTestId("confirm-cancel").click();
  await expect(page).toHaveURL(/\/t\/keeper-drill-abc123$/);

  await fromMenu(page, "delete-tool");
  await expect(page.getByTestId("confirm-ok")).toHaveText("Delete tool");
  await page.getByTestId("confirm-ok").click();

  // Out of the list, into Recently deleted with its days left.
  await expect(page).toHaveURL(/\/tools$/);
  await expect(page.getByTestId("recently-deleted")).toBeVisible();
  await expect(
    deletedRow(page, "Keeper Drill").getByTestId("days-left"),
  ).toHaveText("30 days left");
  await expect(
    page.getByTestId("tool-card").filter({ hasText: "Keeper Drill" }),
  ).toHaveCount(0);
  await expect(page.getByTestId("recently-deleted")).toContainText(
    "doesn't publish it to the community again",
  );

  // Out of the home page too, which links to Recently deleted.
  await page.goto("/");
  await expect(page.getByTestId("my-tools")).toHaveCount(0);
  await page.getByTestId("recently-deleted-link").click();
  await expect(page).toHaveURL(/\/tools#recently-deleted$/);

  // Its own address says where it went, and restores it there.
  await page.goto("/t/keeper-drill-abc123");
  await expect(
    page.getByRole("heading", {
      name: '"Keeper Drill" is in Recently deleted',
    }),
  ).toBeVisible();
  await page.getByTestId("restore-here").click();
  await expect(page.getByTestId("tool-title")).toHaveText("Keeper Drill");

  // Delete again from the page, then restore from the library.
  await fromMenu(page, "delete-tool");
  await page.getByTestId("confirm-ok").click();
  await deletedRow(page, "Keeper Drill").getByTestId("restore-tool").click();
  await expect(page.getByTestId("restored-note")).toContainText(
    "Restored Keeper Drill",
  );
  await expect(page.getByTestId("deleted-tool")).toHaveCount(0);
  await expect(
    page
      .getByTestId("all-tools")
      .getByTestId("tool-card")
      .filter({ hasText: "Keeper Drill" }),
  ).toBeVisible();
  await page.goto("/t/keeper-drill-abc123");
  await expect(page.getByTestId("tool-title")).toHaveText("Keeper Drill");
});

test("deleting from a library card and from the Workshop, and Delete now asks again", async ({
  page,
}) => {
  await makeTool(page, "card-gone-abc123", "Card Gone");
  await makeTool(page, "workshop-gone-abc123", "Workshop Gone");

  // A card's ⋯ menu.
  await page.goto("/tools");
  const card = page
    .getByTestId("all-tools")
    .getByTestId("tool-card")
    .filter({ hasText: "Card Gone" });
  await card.getByTestId("card-menu").click();
  await card.getByTestId("card-delete").click();
  await expect(dialog(page)).toContainText('Delete "Card Gone"?');
  await page.getByTestId("confirm-ok").click();
  await expect(card).toHaveCount(0);
  await expect(deletedRow(page, "Card Gone")).toBeVisible();

  // The home page's cards too.
  await page.goto("/");
  await expect(page.getByTestId("recently-deleted-link")).toContainText("(1)");

  // The Workshop.
  await page.goto("/t/workshop-gone-abc123/edit");
  await page.getByTestId("delete-tool").click();
  await expect(dialog(page)).toContainText('Delete "Workshop Gone"?');
  await page.getByTestId("confirm-ok").click();
  await expect(page).toHaveURL(/\/tools$/);
  await expect(page.getByTestId("deleted-tool")).toHaveCount(2);
  await shot(page, "recently-deleted", page.getByTestId("recently-deleted"));

  // Delete now asks once more; Cancel keeps it.
  await deletedRow(page, "Card Gone").getByTestId("delete-now").click();
  await expect(dialog(page)).toContainText('Delete "Card Gone" for good?');
  await expect(dialog(page)).toContainText("can't be undone");
  await page.getByTestId("confirm-cancel").click();
  await expect(deletedRow(page, "Card Gone")).toBeVisible();
  await deletedRow(page, "Card Gone").getByTestId("delete-now").click();
  await page.getByTestId("confirm-ok").click();
  await expect(deletedRow(page, "Card Gone")).toHaveCount(0);
  await page.goto("/t/card-gone-abc123");
  await expect(page.getByRole("heading", { name: "Not found" })).toBeVisible();
});

test("deleting a published tool from its Community page takes it out of the community; restoring doesn't republish", async ({
  page,
}) => {
  await makeTool(page, "shared-gone-abc123", "Shared Gone");
  await publish(page, "shared-gone-abc123");
  await page.getByTestId("view-published").click();
  await openDelete(page);
  await expect(page.getByTestId("delete-published-note")).toContainText(
    "published to the community",
  );
  await expect(page.getByTestId("confirm-ok")).toHaveText(
    "Delete and unpublish",
  );
  await shot(page, "modal-published");
  await page.getByTestId("confirm-ok").click();
  await expect(page).toHaveURL(/\/tools$/);

  await page.goto("/community");
  await expect(page.getByText("Nobody has published a tool yet")).toBeVisible();

  await page.goto("/tools");
  await deletedRow(page, "Shared Gone").getByTestId("restore-tool").click();
  await expect(page.getByTestId("restored-note")).toBeVisible();
  await page.goto("/t/shared-gone-abc123");
  await expect(page.getByTestId("publish")).toBeVisible();
});

test("a published tool's card on the Community page can be deleted, and the tool page dialog says it's published", async ({
  page,
}) => {
  await makeTool(page, "grid-gone-abc123", "Grid Gone");
  await publish(page, "grid-gone-abc123");

  // The tool page's dialog mentions the community too (Cancel here).
  await fromMenu(page, "delete-tool");
  await expect(page.getByTestId("delete-published-note")).toBeVisible();
  await page.getByTestId("confirm-cancel").click();

  await page.goto("/community");
  const card = page
    .getByTestId("community-list")
    .getByTestId("community-card")
    .filter({ hasText: "Grid Gone" });
  await openDelete(page, card.getByTestId("card-delete"));
  await expect(page.getByTestId("confirm-ok")).toHaveText(
    "Delete and unpublish",
  );
  await page.getByTestId("confirm-ok").click();
  await expect(card).toHaveCount(0);
  await page.goto("/tools");
  await expect(deletedRow(page, "Grid Gone")).toBeVisible();
});

test("tools deleted 30 days ago are purged when the library loads", async ({
  page,
}) => {
  const start = Date.now();
  await page.clock.install({ time: start });
  await makeTool(page, "old-gone-abc123", "Old Gone");
  await page.goto("/t/old-gone-abc123");
  await fromMenu(page, "delete-tool");
  await page.getByTestId("confirm-ok").click();
  await expect(
    deletedRow(page, "Old Gone").getByTestId("days-left"),
  ).toHaveText("30 days left");

  // 29 and a half days later: its last day.
  await page.clock.setSystemTime(start + 29.5 * DAY);
  await page.goto("/tools");
  await expect(
    deletedRow(page, "Old Gone").getByTestId("days-left"),
  ).toHaveText("Last day");

  // 30 days later: the library purges it.
  await page.clock.setSystemTime(start + 30 * DAY + 60_000);
  await page.goto("/");
  // No tools left: the library shows its empty state, not "Go to the rest of your tools".
  await expect(
    page.getByRole("link", { name: "Open a template" }),
  ).toBeVisible();
  await expect(page.getByTestId("show-more-tools")).toHaveCount(0);
  await expect(page.getByTestId("recently-deleted-link")).toHaveCount(0);
  await page.goto("/tools");
  await expect(page.getByTestId("recently-deleted")).toHaveCount(0);
  await page.goto("/t/old-gone-abc123");
  await expect(page.getByRole("heading", { name: "Not found" })).toBeVisible();
});
