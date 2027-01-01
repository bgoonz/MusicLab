import { expect, test, type Page } from "@playwright/test";
import { consolePanel, openCode, status, toolFrame } from "../../helpers";

// Pass 3, C1 (T-4): tools save on every tempo step or slider move. lab.save merges those saves, so
// holding + never hits "Too many requests", and the last value is the one kept, also when the tool
// is closed right after.

async function open(page: Page, template: string) {
  await page.goto(`/templates/${template}/edit`);
  await expect(status(page)).toHaveText("running");
  return toolFrame(page);
}

test("Chord Play-Along: thirty quick tempo steps save the last tempo with no errors", async ({
  page,
}) => {
  const frame = await open(page, "chord-play-along");
  const number = frame.locator("lab-tempo .lab-tempo-number");
  await expect(number).toHaveValue("70");
  const faster = frame.getByRole("button", { name: "Faster" });
  for (let i = 0; i < 30; i++) await faster.click({ delay: 0 });
  const last = await number.inputValue();
  expect(Number(last)).toBeGreaterThan(70);
  await openCode(page);
  await expect(consolePanel(page).locator("li.error")).toHaveCount(0);
  await expect(consolePanel(page)).not.toContainText("Too many requests");
  // A moment for the merged save to land, then a fresh page reads it back.
  await page.waitForTimeout(800);
  await page.reload();
  await expect(status(page)).toHaveText("running");
  await expect(
    toolFrame(page).locator("lab-tempo .lab-tempo-number"),
  ).toHaveValue(last);
});

test("the last of several quick changes is kept when the page is reloaded at once", async ({
  page,
}) => {
  const frame = await open(page, "chord-play-along");
  const number = frame.locator("lab-tempo .lab-tempo-number");
  await expect(number).toHaveValue("70");
  // Quick presses, each saved, until the next has to wait its turn (up to 0.2 s): the reload comes while the last waits.
  await frame
    .getByRole("button", { name: "Faster" })
    .evaluate(async (button) => {
      for (let i = 0; i < 8; i++) {
        (button as HTMLElement).click();
        await new Promise((done) => setTimeout(done, 30));
      }
      (button as HTMLElement).click();
    });
  const last = await number.inputValue();
  expect(Number(last)).toBeGreaterThan(70);
  await page.reload();
  await expect(status(page)).toHaveText("running");
  await expect(
    toolFrame(page).locator("lab-tempo .lab-tempo-number"),
  ).toHaveValue(last);
});

test("Chromatic Tuner: the last reference pitch is kept when the tool is closed soon after the slider moves", async ({
  page,
}) => {
  const frame = await open(page, "chromatic-tuner");
  await frame.locator("#advanced summary").first().press("Enter");
  const slider = frame.locator(
    "#advanced lab-slider#reference input[type=range]",
  );
  await expect(slider).toBeVisible();
  await slider.focus();
  for (let i = 0; i < 20; i++) await slider.press("ArrowRight", { delay: 0 });
  await expect(slider).toHaveValue("460");
  // Leave the page a moment later, as a hand moves from the slider to a link: inside the app, so the
  // tool closes. (Chromium drops what a removed frame sends as it goes; WebKit, the iPhone's, keeps it.)
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    history.pushState({}, "", "/templates");
    dispatchEvent(new PopStateEvent("popstate"));
  });
  await expect(page.getByTestId("tool-iframe")).toHaveCount(0);
  await page.goBack();
  await expect(status(page)).toHaveText("running");
  const again = toolFrame(page);
  await again.locator("#advanced summary").first().press("Enter");
  await expect(
    again.locator("#advanced lab-slider#reference input[type=range]"),
  ).toHaveValue("460");
});

test("a full store is said once, in plain words, and the tool shows no error (D-6)", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key.startsWith("practice-lab:progress:"))
        throw new DOMException(
          "The quota has been exceeded.",
          "QuotaExceededError",
        );
      return setItem.call(this, key, value);
    };
  });
  const frame = await open(page, "chord-play-along");
  const faster = frame.getByRole("button", { name: "Faster" });
  await faster.click();
  const notice = page.getByTestId("tool-storage-save-failed");
  await expect(notice).toContainText("storage is full or blocked");
  await notice.getByRole("button", { name: "Close" }).click();
  await faster.click();
  await page.waitForTimeout(800);
  await expect(notice).toHaveCount(0);
  await openCode(page);
  await expect(consolePanel(page)).not.toContainText(
    "Unhandled promise rejection",
  );
});

test.describe("in Safari, not on the Home Screen (D-5)", () => {
  test.use({
    userAgent:
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Safari/605.1.15",
  });

  test("a refused request to keep data is said once, the first time progress is saved", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator.storage, "persist", {
        value: async () => false,
      });
      Object.defineProperty(navigator.storage, "persisted", {
        value: async () => false,
      });
    });
    const frame = await open(page, "chord-play-along");
    await frame.getByRole("button", { name: "Faster" }).click();
    const notice = page.getByTestId("tool-storage-not-kept");
    await expect(notice).toContainText("seven days");
    await expect(notice).toContainText("Home Screen");
    await notice.getByRole("button", { name: "Close" }).click();
    // Once per device: not again on the next visit.
    await page.reload();
    await expect(status(page)).toHaveText("running");
    await toolFrame(page).getByRole("button", { name: "Faster" }).click();
    await page.waitForTimeout(800);
    await expect(page.getByTestId("tool-storage-not-kept")).toHaveCount(0);
  });
});
