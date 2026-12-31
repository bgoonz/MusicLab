import { expect, test, type Page } from "@playwright/test";
import { fromMenu, runTool, toolFile, toolFrame } from "../../helpers";

/**
 * Named setups (docs/features/tools/setups.md): ⋯ › Save setup keeps what the tool saved under a name; the Library
 * lists each one and opens the tool in it; practice in one setup changes neither the other nor the tool.
 */

const DIAL = toolFile(
  "dial-abc123",
  `
  <output id="v">…</output>
  <button id="add">Add</button>
  <script>
    let v = 0;
    const out = document.getElementById("v");
    lab.load().then((saved) => {
      v = saved?.v ?? 0;
      out.textContent = String(v);
    });
    document.getElementById("add").addEventListener("click", async () => {
      v += 1;
      await lab.save({ v });
      out.textContent = String(v);
    });
  </script>`,
  { title: "Dial", category: "Rhythm" },
);

const value = (page: Page) => toolFrame(page).locator("#v");

/** Press Add (by key: a click into the frame can land on its old picture, testing.md). */
async function add(page: Page, times: number) {
  for (let i = 0; i < times; i++) {
    const before = Number(await value(page).textContent());
    await toolFrame(page).locator("#add").press("Enter");
    await expect(value(page)).toHaveText(String(before + 1));
  }
}

async function saveSetup(page: Page, name: string) {
  await fromMenu(page, "save-setup");
  await expect(page.getByTestId("undo-text")).toHaveText(
    `Saved "${name}" in your Library.`,
  );
  await page.getByTestId("undo-close").click();
  await expect(page.getByTestId("undo-message")).toHaveCount(0);
}

async function openFromLibrary(page: Page, name: string) {
  await page.goto("/tools");
  await page
    .getByTestId("your-setups")
    .getByTestId("setup-card")
    .filter({ hasText: name })
    .click();
  await expect(page.getByTestId("setup-name")).toHaveValue(name);
}

test("two named setups of one tool open from the Library and keep their own state", async ({
  page,
}) => {
  await runTool(page, DIAL);
  // Nothing is saved yet: the Library has no setups section.
  await page.goto("/tools");
  await expect(
    page.getByTestId("all-tools").getByTestId("tool-card"),
  ).toBeVisible();
  await expect(page.getByTestId("your-setups")).toHaveCount(0);

  await page.goto("/t/dial-abc123");
  await expect(value(page)).toHaveText("0");
  await add(page, 3);
  await saveSetup(page, "Dial 1");
  await add(page, 2);
  await saveSetup(page, "Dial 2");

  await page.goto("/tools");
  const cards = page.getByTestId("your-setups").getByTestId("setup-card");
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toHaveAttribute(
    "href",
    /^\/t\/dial-abc123\?setup=setup-[0-9a-f]{32}$/,
  );

  // The first setup: as it was saved, renamed in place, then practised.
  await openFromLibrary(page, "Dial 1");
  await expect(value(page)).toHaveText("3");
  await page.getByTestId("setup-name").fill("Étude 3 · slow");
  await page.getByTestId("setup-name").press("Enter");
  // Escape leaves the name as it was.
  await page.getByTestId("setup-name").fill("Something else");
  await page.getByTestId("setup-name").press("Escape");
  await expect(page.getByTestId("setup-name")).toHaveValue("Étude 3 · slow");
  await add(page, 1);
  await expect(value(page)).toHaveText("4");

  // The share link never names the setup.
  await page.getByTestId("tool-share").click();
  await expect(page.getByTestId("share-link")).not.toHaveValue(/setup/);
  await expect(page.getByTestId("share-link")).toHaveValue(/\/t\/dial-abc123$/);
  await page.keyboard.press("Escape");

  // The second is untouched by that practice, and its own practice stays in it.
  await openFromLibrary(page, "Dial 2");
  await expect(value(page)).toHaveText("5");
  await add(page, 2);

  await openFromLibrary(page, "Étude 3 · slow");
  await expect(value(page)).toHaveText("4");

  // The tool by itself is where it was left before the setups were practised.
  await page.getByTestId("setup-leave").click();
  await expect(page.getByTestId("setup-notice")).toHaveCount(0);
  await expect(value(page)).toHaveText("5");

  // After a reload too (all of it was saved, not held in the page).
  await openFromLibrary(page, "Dial 2");
  await page.reload();
  await expect(value(page)).toHaveText("7");

  // Removing one is at once, with Undo.
  await page.goto("/tools");
  await page
    .getByTestId("setup-card")
    .filter({ hasText: "Dial 2" })
    .locator("xpath=..")
    .getByTestId("setup-remove")
    .click();
  await expect(cards).toHaveCount(1);
  await page.getByTestId("undo-button").click();
  await expect(cards).toHaveCount(2);
  await openFromLibrary(page, "Dial 2");
  await expect(value(page)).toHaveText("7");
});

test("a template's setups open on its practice page, from either of its pages, and a gone one opens the tool by itself", async ({
  page,
}) => {
  await page.goto("/templates/standard-metronome");
  await expect(page.getByTestId("tool-title")).toBeVisible();
  await saveSetup(page, "Standard Metronome 1");
  await page.goto("/tools");
  const card = page.getByTestId("your-setups").getByTestId("setup-card");
  await expect(card).toHaveAttribute(
    "href",
    /^\/practice\/online-metronome\?setup=setup-[0-9a-f]{32}$/,
  );
  await expect(page.getByTestId("your-setups")).toContainText(
    "Standard Metronome · saved",
  );

  // The practice page opens it, and saves another from there.
  await openFromLibrary(page, "Standard Metronome 1");
  await expect(page.getByTestId("practice-title")).toBeVisible();
  await saveSetup(page, "Standard Metronome 2");
  await page.getByTestId("setup-leave").click();
  await expect(page).toHaveURL(/\/practice\/online-metronome$/);
  await expect(page.getByTestId("setup-notice")).toHaveCount(0);

  await page.goto(`/practice/online-metronome?setup=setup-${"0".repeat(32)}`);
  await expect(page.getByTestId("setup-missing")).toBeVisible();
  await expect(toolFrame(page).locator("body")).toBeVisible();
});
