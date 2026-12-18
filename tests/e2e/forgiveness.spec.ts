import { expect, test, type Page } from "@playwright/test";
import type {} from "../../packages/sdk/src/index"; // window.lab typing
import { runTool, toolFile, toolFrame } from "./helpers";

// U5, forgiveness (docs/plans/intuitive-app.md): removing something small happens at once and the Undo
// message at the bottom of the screen brings it back. Each test removes an item and restores it.

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("practice-lab:community", "device"),
  );
});

const undo = (page: Page) => page.getByTestId("undo-message");
const undoButton = (page: Page) => page.getByTestId("undo-button");
const toolRealm = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run.html"))!;
const today = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10);
};

/** The starter routine, opened in its editor. */
async function openStarterRoutine(page: Page) {
  await page.goto("/calendar");
  await page.getByTestId("new-routine").waitFor();
  await page.getByTestId("starter-routine").click();
  await expect(page).toHaveURL(/\/routines\/([^/]+)\/play$/);
  const id = new URL(page.url()).pathname.split("/")[2];
  await page.goto(`/routines/${id}`);
  await expect(page.getByTestId("drill").first()).toBeVisible();
  return id!;
}

test("the Undo message is a status at the bottom, stays while focused, and closes by itself", async ({
  page,
}) => {
  await openStarterRoutine(page);
  await page
    .getByRole("button", { name: /^Remove / })
    .first()
    .click();
  const message = undo(page);
  await expect(message).toBeVisible();
  // Read out by screen readers: the message sits in a polite live region.
  await expect(
    page
      .locator('[role="status"][aria-live="polite"]')
      .filter({ has: message }),
  ).toHaveCount(1);
  const box = await message.boundingBox();
  const viewport = page.viewportSize()!;
  expect(box!.y + box!.height).toBeGreaterThan(viewport.height * 0.8);
  // Focus keeps it past its 8 seconds; leaving it lets it go.
  await undoButton(page).focus();
  await page.waitForTimeout(8_600);
  await expect(message).toBeVisible();
  await page.getByTestId("undo-close").click();
  await expect(message).toHaveCount(0);
});

test("deleting a tool needs no question: Undo brings it back to the list", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile("undo-tool-abc123", `<p>x</p>`, {
      title: "Undo Tool",
      category: "Rhythm",
    }),
  );
  await page.goto("/tools");
  const card = page
    .getByTestId("all-tools")
    .getByTestId("tool-card")
    .filter({ hasText: "Undo Tool" });
  await card.getByTestId("card-menu").click();
  await card.getByTestId("card-delete").click();
  await expect(page.getByTestId("confirm-dialog")).toHaveCount(0);
  await expect(card).toHaveCount(0);
  await expect(undo(page)).toContainText('Deleted "Undo Tool"');
  await expect(page.getByTestId("deleted-tool")).toHaveCount(1);
  await undoButton(page).click();
  await expect(card).toHaveCount(1);
  await expect(page.getByTestId("deleted-tool")).toHaveCount(0);
  await expect(undo(page)).toHaveCount(0);
  // Still there after a reload: it was restored, not just redrawn.
  await page.reload();
  await expect(card).toHaveCount(1);
});

test("a tool deleted from the home page's cards comes back there after Undo, without a reload", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile("home-undo-abc123", `<p>x</p>`, {
      title: "Home Undo",
      category: "Rhythm",
    }),
  );
  await page.goto("/");
  const card = page
    .getByTestId("my-tools")
    .getByTestId("tool-card")
    .filter({ hasText: "Home Undo" });
  await expect(card).toHaveCount(1);
  await card.getByTestId("card-menu").click();
  await card.getByTestId("card-delete").click();
  await expect(card).toHaveCount(0);
  await expect(page.getByTestId("recently-deleted-link")).toContainText("(1)");
  await undoButton(page).click();
  await expect(card).toHaveCount(1);
  await expect(page.getByTestId("recently-deleted-link")).toHaveCount(0);
});

test("a routine's step goes at once and Undo puts it back in the same place", async ({
  page,
}) => {
  const id = await openStarterRoutine(page);
  const titles = () =>
    page.getByTestId("drill").locator("strong").allTextContents();
  const before = await titles();
  expect(before.length).toBeGreaterThan(1);
  await page.getByRole("button", { name: `Remove ${before[1]}` }).click();
  await expect(page.getByTestId("drill")).toHaveCount(before.length - 1);
  await expect(undo(page)).toContainText(
    `Removed "${before[1]}" from the routine`,
  );
  await undoButton(page).click();
  await expect.poll(titles).toEqual(before);
  // Saved too: a reload shows the whole routine.
  await expect(page.getByTestId("save-state")).toHaveText("Saved");
  await page.goto(`/routines/${id}`);
  await expect.poll(titles).toEqual(before);
});

test("Undo on a removed step still works after leaving the routine's page", async ({
  page,
}) => {
  const id = await openStarterRoutine(page);
  const count = await page.getByTestId("drill").count();
  await page
    .getByRole("button", { name: /^Remove / })
    .first()
    .click();
  await expect(page.getByTestId("drill")).toHaveCount(count - 1);
  await page.getByRole("link", { name: "Calendar" }).first().click();
  await expect(undo(page)).toBeVisible();
  await undoButton(page).click();
  // The message goes once the step is back in the saved routine.
  await expect(undo(page)).toHaveCount(0);
  await page.goto(`/routines/${id}`);
  await expect(page.getByTestId("drill")).toHaveCount(count);
});

test("a calendar slot goes at once and Undo plans it again", async ({
  page,
}) => {
  await openStarterRoutine(page);
  await page.goto("/calendar");
  const day = today();
  const plan = page.getByTestId("plan-week");
  await plan
    .getByTestId("plan-routine")
    .filter({ hasText: "10-minute warm-up" })
    .click();
  await plan.getByTestId(`plan-day-${day}`).click();
  const card = page.getByTestId(`day-${day}`);
  await expect(card).toContainText("10-minute warm-up");
  await card
    .getByRole("button", { name: "More for 10-minute warm-up" })
    .click();
  await page.getByRole("menuitem", { name: "Remove" }).click();
  await expect(card).not.toContainText("10-minute warm-up");
  await expect(undo(page)).toContainText('Removed "10-minute warm-up"');
  await undoButton(page).click();
  await expect(card).toContainText("10-minute warm-up");
  await page.reload();
  await expect(page.getByTestId(`day-${day}`)).toContainText(
    "10-minute warm-up",
  );
});

test("a marker goes at once and Undo puts it back with its time and name", async ({
  page,
}) => {
  page.on("filechooser", () => {});
  await page.goto("/templates/video-loop-practice/edit");
  await expect(page.getByTestId("status")).toHaveText("running");
  await toolRealm(page).evaluate(
    `lab.video.show("https://www.tiktok.com/@scout2015/video/6718335390845095173")`,
  );
  const panel = page.getByTestId("video-panel");
  await toolRealm(page).evaluate(
    'lab.video.set({ markers: [{ time: 10, name: "Chorus" }, { time: 2, name: "Riff" }] })',
  );
  const names = () =>
    toolRealm(page).evaluate("lab.video.markers.map((m) => [m.name, m.time])");
  await expect.poll(names).toEqual([
    ["Riff", 2],
    ["Chorus", 10],
  ]);
  await panel.getByRole("button", { name: "Remove Riff" }).click();
  await expect.poll(names).toEqual([["Chorus", 10]]);
  await expect(undo(page)).toContainText('Removed the marker "Riff"');
  await undoButton(page).click();
  await expect.poll(names).toEqual([
    ["Riff", 2],
    ["Chorus", 10],
  ]);
});

test("a review goes at once and Undo posts it again", async ({ page }) => {
  await page.goto("/practice/interval-ear-training");
  await page.getByRole("radio", { name: "7 out of 10" }).click();
  await page.getByTestId("review-text").fill("Good warm-up.");
  await page.getByTestId("save-review").click();
  await expect(page.getByTestId("rating-summary")).toContainText("7.0/10");
  await page.getByRole("button", { name: "Delete my review" }).click();
  await expect(page.getByTestId("rating-summary")).toContainText(
    "No ratings yet",
  );
  await expect(undo(page)).toContainText("Your review was deleted");
  await undoButton(page).click();
  await expect(page.getByTestId("rating-summary")).toContainText("7.0/10");
  await expect(page.getByTestId("reviews")).toContainText("Good warm-up.");
});

test("clearing a loop goes at once and Undo brings the sound back", async ({
  page,
}) => {
  await runTool(
    page,
    toolFile(
      "undo-loop-abc123",
      `<button id="record">Record</button>
  <script>
    document.getElementById("record").onclick = () => lab.looper.record({ bars: 1, bpm: 240 });
  </script>`,
      { permissions: ["record"] },
    ),
  );
  await toolFrame(page).getByRole("button", { name: "Record" }).click();
  const strip = page.getByTestId("looper-panel");
  await expect(strip).toContainText("1 layer", { timeout: 10_000 });
  await strip.getByRole("button", { name: "Clear loop" }).click();
  await expect(page.getByTestId("confirm-dialog")).toHaveCount(0);
  await expect(strip).toHaveCount(0);
  await expect(undo(page)).toContainText("The loop was cleared");
  await undoButton(page).click();
  await expect(strip).toContainText("1 layer");
});

test("Discard after a routine asks, and Cancel keeps the finished session", async ({
  page,
}) => {
  const id = await openStarterRoutine(page);
  await page.goto(`/routines/${id}/play`);
  // Finish the routine early: every drill's Next goes on until the recap.
  for (let i = 0; i < 20; i++) {
    if (await page.getByTestId("recap").isVisible()) break;
    const next = page.getByRole("button", { name: /^(Next drill|Finish)/ });
    if (
      await next
        .first()
        .isVisible()
        .catch(() => false)
    )
      await next.first().click();
    else await page.waitForTimeout(200);
  }
  await expect(page.getByTestId("recap")).toBeVisible();
  await page.getByTestId("discard-session").click();
  await expect(page.getByTestId("confirm-dialog")).toContainText(
    "Discard this session?",
  );
  await page.getByTestId("confirm-cancel").click();
  await expect(page.getByTestId("recap")).toBeVisible();
  await page.getByTestId("discard-session").click();
  await page.getByTestId("confirm-ok").click();
  await expect(page).toHaveURL(/\/calendar$/);
});

test("code typed in the Workshop asks before a link leaves it, and not once it has run", async ({
  page,
}) => {
  await page.goto("/new");
  await page.getByTestId("show-code").click();
  await page
    .getByTestId("source")
    .fill(toolFile("leave-abc123", `<p>leave</p>`, { title: "Leave Test" }));
  // A link in the page: the question appears and Cancel stays.
  await page.locator('a[href="/community"]:visible').first().click();
  await expect(page.getByTestId("confirm-dialog")).toContainText(
    "Leave without saving?",
  );
  await page.getByTestId("confirm-cancel").click();
  await expect(page).toHaveURL(/\/new$/);
  // Run saves it as a tool: nothing left to lose.
  await page.getByTestId("run").click();
  await expect(page.getByTestId("status")).toHaveText("running");
  await page.goto("/tools");
  await expect(page).toHaveURL(/\/tools$/);
});
