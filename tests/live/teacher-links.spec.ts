import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

/**
 * What a teacher shares and what comes back (TE1), against the Auth and Firestore emulators and the real
 * firestore.rules: one drill and the whole routine each keep their own link, and a student whose recap
 * doesn't arrive is told, keeps the note, and sends it with one press.
 */
const run = Date.now().toString(36);

test.beforeEach(({ browserName }) => {
  test.skip(
    browserName !== "chromium",
    "one engine is enough: no browser-specific code here",
  );
});

const RULES = readFileSync(
  new URL("../../firestore.rules", import.meta.url),
  "utf8",
);
/** Gives the emulator other rules, so the database itself refuses a write. */
async function useRules(content: string) {
  const answer = await fetch(
    "http://127.0.0.1:8080/emulator/v1/projects/demo-practice-lab:securityRules",
    {
      method: "PUT",
      body: JSON.stringify({
        rules: { files: [{ name: "firestore.rules", content }] },
      }),
    },
  );
  expect(answer.ok, await answer.text()).toBe(true);
}
test.afterEach(() => useRules(RULES));

async function signIn(page: Page, name: string) {
  await page.goto("/calendar");
  await page.waitForFunction(() => "__testSignIn" in window);
  await page.evaluate(
    (address) =>
      (
        window as unknown as { __testSignIn: (e: string) => Promise<void> }
      ).__testSignIn(address),
    `${name}-${run}@example.com`,
  );
  await expect(page.getByTestId("starter-routine")).toBeVisible();
}

/** The starter routine, open in the editor with the share panel open. */
async function openShare(page: Page) {
  await page.getByTestId("starter-routine").click();
  await expect(page.getByTestId("drill-title")).toBeVisible();
  await page.goto(page.url().replace(/\/play$/, ""));
  await page.getByTestId("share-routine").click();
}

const link = (page: Page) => page.getByTestId("share-link");
const drills = (page: Page) => page.getByTestId("shared-drills").locator("li");

test("one drill's link and the whole routine's link each keep opening what was shared", async ({
  page,
  context,
}) => {
  await signIn(page, "teacher");
  await openShare(page);

  await page.getByTestId("share-only").selectOption({ index: 1 });
  await page.getByTestId("create-share").click();
  await expect(link(page)).toHaveValue(/\/shared\/\w+$/);
  const drillLink = await link(page).inputValue();

  // Choosing something with no link yet hides this one, and nothing moves.
  const panel = page.getByTestId("share-panel");
  const height = (await panel.boundingBox())!.height;
  await page.getByTestId("share-only").selectOption("");
  await expect(link(page)).toBeHidden();
  expect((await panel.boundingBox())!.height).toBe(height);
  await page.getByTestId("create-share").click();
  await expect(link(page)).toBeVisible();
  await expect(link(page)).not.toHaveValue(drillLink);
  const routineLink = await link(page).inputValue();

  const opened = await context.newPage();
  await opened.goto(new URL(drillLink).pathname);
  await expect(drills(opened)).toHaveCount(1);
  await opened.goto(new URL(routineLink).pathname);
  await expect(drills(opened)).toHaveCount(3);

  // After leaving the page both links are found again, and updating the drill keeps its link.
  await page.reload();
  await page.getByTestId("share-routine").click();
  await expect(link(page)).toHaveValue(routineLink);
  await page.getByTestId("share-only").selectOption({ index: 1 });
  await expect(link(page)).toHaveValue(drillLink);
  await page.getByRole("textbox", { name: /Note/ }).fill("Slowly");
  await page.getByTestId("create-share").click();
  await expect(page.getByTestId("create-share")).toBeEnabled();
  await expect(link(page)).toHaveValue(drillLink);
  await opened.goto(new URL(drillLink).pathname);
  await expect(opened.getByText("Slowly")).toBeVisible();
  await expect(drills(opened)).toHaveCount(1);

  // Stopping the drill's link leaves the routine's working.
  await page.getByTestId("stop-sharing").click();
  await page.getByTestId("confirm-ok").click();
  await expect(link(page)).toBeHidden();
  await page.getByTestId("share-only").selectOption("");
  await expect(link(page)).toHaveValue(routineLink);
});

test("a recap that doesn't arrive says so, keeps the note, and one press sends it", async ({
  page,
  browser,
}) => {
  await signIn(page, "teacher2");
  await openShare(page);
  await page.getByTestId("create-share").click();
  await expect(link(page)).toHaveValue(/\/shared\/\w+$/);
  const shared = new URL(await link(page).inputValue()).pathname;

  const context = await browser.newContext();
  const student = await context.newPage();
  await signIn(student, "student");
  await student.goto(shared);
  await student.getByTestId("add-shared").click();
  await student.getByTestId("play-routine").click();
  await student.getByRole("button", { name: "End the session now" }).click();
  await student.getByTestId("pick-up-note").fill("Thirds are still shaky");
  await student.getByTestId("send-recap").check();

  const refusing = RULES.replace(
    "match /recaps/{recapId} {",
    "match /recapsRefused/{recapId} {",
  );
  expect(refusing).not.toBe(RULES);
  await useRules(refusing);
  const save = student.getByTestId("save-session");
  const placeOf = async () => (await save.boundingBox())!.y;
  await save.scrollIntoViewIfNeeded();
  const before = await placeOf();
  await save.click();
  const unsent = student.getByTestId("recap-unsent");
  await expect(unsent).toContainText(
    "Your practice is saved, but the recap didn't reach teacher2",
  );
  // The buttons stay where they were.
  expect(await placeOf()).toBe(before);
  await expect(student.getByTestId("pick-up-note")).toHaveValue(
    "Thirds are still shaky",
  );

  // Nor do the drills and back.
  await student.getByRole("button", { name: "Back to the drills" }).click();
  await student.getByRole("button", { name: "End the session now" }).click();
  await expect(student.getByTestId("pick-up-note")).toHaveValue(
    "Thirds are still shaky",
  );

  // A reload loses nothing: the note, the choice to send, and that it's still to be sent.
  await student.reload();
  await expect(unsent).toContainText("didn't reach teacher2");
  await expect(student.getByTestId("pick-up-note")).toHaveValue(
    "Thirds are still shaky",
  );
  await expect(student.getByTestId("send-recap")).toBeChecked();

  await useRules(RULES);
  await student.getByTestId("resend-recap").click();
  await expect(student).toHaveURL(/\/calendar$/);

  await page.goto(shared);
  const recaps = page.getByTestId("shared-recaps");
  await expect(recaps.locator("> li")).toHaveCount(1);
  await expect(recaps).toContainText("Thirds are still shaky");
  await context.close();
});
