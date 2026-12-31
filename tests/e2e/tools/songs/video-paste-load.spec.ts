import { expect, test, type Page } from "@playwright/test";
import { mockYouTubePlayer, status, toolFrame } from "../../helpers";

/**
 * A pasted video link loads straight away, with no Load button (Bryan, 10 December 2026, from his iPhone:
 * a YouTube Shorts link in the YouTube Riff & Solo Looper). The tool asks `lab.video.show(link, { load:
 * true })` and the app loads the player only right after typing or a press in the tool, so a tool can't
 * connect to a video site by itself.
 */

// Bryan's kind of link: Share › Copy link in the YouTube app, a Short with si=.
const SHORTS = "https://youtube.com/shorts/M7lc1UVf-VE?si=AbCdEfGhIjKlMnOp";

async function openVideoLoop(page: Page) {
  await page.goto("/templates/video-loop-practice/edit");
  await expect(status(page)).toHaveText("running");
  return toolFrame(page);
}

const toolRealm = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run.html"))!;
const player = (page: Page) =>
  page.locator('iframe[title="YouTube practice video"]');
const loadButton = (page: Page) =>
  page.getByRole("button", { name: "Load YouTube video" });

test("a pasted Shorts link loads the video at once, with no Load button", async ({
  page,
  context,
}) => {
  const requests = await mockYouTubePlayer(page);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const frame = await openVideoLoop(page);
  await page.bringToFront();
  await page.evaluate((text) => navigator.clipboard.writeText(text), SHORTS);
  const link = frame.getByLabel("Video link");
  await link.click();
  await page.keyboard.press("ControlOrMeta+V");
  await expect(link).toHaveValue(SHORTS);

  await expect(player(page)).toBeVisible();
  await expect(loadButton(page)).toHaveCount(0);
  await expect.poll(() => requests.length).toBeGreaterThan(0);
  await expect(
    frame.getByRole("button", { name: "Clean rep (+1)" }),
  ).toBeEnabled();
  await expect(frame.locator("#why")).toBeHidden();
  expect(await toolRealm(page).evaluate("lab.video.state.loaded")).toBe(true);
});

test("a typed link loads once typing stops", async ({ page }) => {
  await mockYouTubePlayer(page);
  const frame = await openVideoLoop(page);
  await frame.getByLabel("Video link").click();
  await page.keyboard.type("https://youtu.be/M7lc1UVf-VE?t=42");
  await expect(player(page)).toBeVisible();
  await expect(loadButton(page)).toHaveCount(0);
  await expect(
    frame.getByRole("button", { name: "Clean rep (+1)" }),
  ).toBeEnabled();
  // Pasting the same video again doesn't reload it.
  const frames = await page.locator("iframe").count();
  await frame.getByLabel("Video link").press("End");
  await page.keyboard.type(" ");
  await page.waitForTimeout(600);
  await expect(page.locator("iframe")).toHaveCount(frames);
});

test("without typing or a press in the tool, the app still asks before connecting to the site", async ({
  page,
}) => {
  const requests = await mockYouTubePlayer(page);
  await openVideoLoop(page);
  const loading = await toolRealm(page).evaluate(
    `lab.video.show(${JSON.stringify(SHORTS)}, { load: true }).then((info) => info.loading)`,
  );
  expect(loading).toBe(false);
  await expect(loadButton(page)).toBeVisible();
  await expect(player(page)).toHaveCount(0);
  expect(requests).toEqual([]);
});
