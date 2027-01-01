import { expect, test, type Page } from "@playwright/test";
import { toolFrame } from "../../helpers";

/**
 * The microphone's unhappy paths on a phone-sized screen (375 px), with getUserMedia mocked in the app
 * page, where the app opens the microphone for tools (apps/web/src/sandbox/input.ts):
 *
 * - refused: the tool says why, and the app shows where to turn it back on (MicBlocked.tsx);
 * - revoked or unplugged mid-session: listening stops and the sign goes away;
 * - stopped, or the tool closed: every track is stopped, so the phone's microphone light goes out.
 *
 * Chromium's fake microphone (playwright.config.ts) supplies the real stream when it is allowed.
 */

test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });

const TUNER = "/practice/chromatic-tuner";

/**
 * Wraps the app page's getUserMedia: `refuse` makes it throw that DOMException name. Every stream it
 * hands out is kept on `window.__micStreams`, so a test can end or inspect its tracks.
 */
async function mockMicrophone(page: Page, refuse?: string) {
  await page.addInitScript((refusal) => {
    if (window.top !== window) return; // only the app page opens the microphone
    const devices = navigator.mediaDevices;
    const real = devices.getUserMedia.bind(devices);
    const streams: MediaStream[] = [];
    (window as unknown as { __micStreams: MediaStream[] }).__micStreams =
      streams;
    devices.getUserMedia = async (constraints) => {
      if (refusal)
        throw new DOMException("Permission denied by the user", refusal);
      const stream = await real(constraints);
      streams.push(stream);
      return stream;
    };
  }, refuse ?? null);
}

/** Whether any microphone track the app opened is still live (the phone's mic light would be on). */
const micLive = (page: Page) =>
  page.evaluate(() =>
    (
      (window as unknown as { __micStreams?: MediaStream[] }).__micStreams ?? []
    ).some((stream) =>
      stream.getAudioTracks().some((track) => track.readyState === "live"),
    ),
  );

async function openTuner(page: Page) {
  await page.goto(TUNER);
  const start = toolFrame(page).getByRole("button", {
    name: "Start listening",
  });
  await expect(start).toBeVisible({ timeout: 15_000 });
  return start;
}

test("a refused microphone says where to turn it back on, and never fails silently", async ({
  page,
}) => {
  await mockMicrophone(page, "NotAllowedError");
  const start = await openTuner(page);
  await start.click();

  const notice = page.getByTestId("mic-blocked");
  await expect(notice).toBeVisible();
  await expect(notice).toContainText("site settings");
  // The website has no Settings app to open; that button is the app's only.
  await expect(page.getByTestId("mic-open-settings")).toHaveCount(0);
  await expect(page.getByTestId("listening")).toHaveCount(0);
  expect(await micLive(page)).toBe(false);
  // Said once (T-16): the tool doesn't repeat the app's sentence, nor add "· 0.0 s in tune" to it.
  const status = toolFrame(page).locator(".status");
  await expect(status).toHaveText("Microphone off.", { useInnerText: true });
  await expect(toolFrame(page).getByText("site settings")).toHaveCount(0);

  // It fits the phone's screen, and leaves the tool's Start button free to press again.
  const box = (await notice.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(375);
  expect(box.y + box.height).toBeLessThanOrEqual(812);
  const button = (await start.boundingBox())!;
  const overlaps =
    button.y < box.y + box.height && box.y < button.y + button.height;
  expect(overlaps).toBe(false);

  await notice.getByRole("button", { name: "Close" }).click();
  await expect(notice).toHaveCount(0);
});

test("a microphone that's busy (a call) is not reported as refused", async ({
  page,
}) => {
  await mockMicrophone(page, "NotReadableError");
  const start = await openTuner(page);
  await start.click();
  await page.waitForTimeout(500);
  await expect(page.getByTestId("mic-blocked")).toHaveCount(0);
  await expect(page.getByTestId("listening")).toHaveCount(0);
  // The app shows nothing for this one, so the tool says it, without the time in tune (T-16).
  const status = toolFrame(page).locator(".status");
  await expect(status).toContainText("in use");
  await expect(status).not.toContainText("s in tune", { useInnerText: true });
});

test("a microphone revoked or unplugged mid-session stops listening and takes the sign away", async ({
  page,
}) => {
  await mockMicrophone(page);
  const start = await openTuner(page);
  await start.click();
  await expect(page.getByTestId("listening")).toBeVisible();
  expect(await micLive(page)).toBe(true);

  // What the system does when the microphone goes away: the track ends.
  await page.evaluate(() => {
    for (const stream of (window as unknown as { __micStreams: MediaStream[] })
      .__micStreams)
      for (const track of stream.getAudioTracks()) {
        track.stop();
        track.dispatchEvent(new Event("ended"));
      }
  });
  await expect(page.getByTestId("listening")).toHaveCount(0);
  await expect(page.getByTestId("mic-blocked")).toHaveCount(0);
});

test("Stop mic releases the microphone, so the phone's mic light goes out", async ({
  page,
}) => {
  await mockMicrophone(page);
  const start = await openTuner(page);
  await start.click();
  await expect(page.getByTestId("listening")).toBeVisible();
  expect(await micLive(page)).toBe(true);

  await page.getByRole("button", { name: "Stop mic" }).click();
  await expect(page.getByTestId("listening")).toHaveCount(0);
  await expect.poll(() => micLive(page)).toBe(false);
});

test("leaving the tool releases the microphone", async ({ page }) => {
  await mockMicrophone(page);
  const start = await openTuner(page);
  await start.click();
  await expect(page.getByTestId("listening")).toBeVisible();

  // Back to the templates, inside the app (no page load), as the tab bar or back swipe does.
  await page.evaluate(() => {
    history.pushState(null, "", "/templates");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  await expect(page.getByTestId("tool-iframe")).toHaveCount(0);
  await expect.poll(() => micLive(page)).toBe(false);
});

test("allowing the microphone after a refusal works without reloading", async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (window.top !== window) return;
    const devices = navigator.mediaDevices;
    const real = devices.getUserMedia.bind(devices);
    let refusals = 1;
    devices.getUserMedia = async (constraints) => {
      if (refusals-- > 0)
        throw new DOMException("Permission denied", "NotAllowedError");
      return real(constraints);
    };
  });
  const start = await openTuner(page);
  await start.click();
  await expect(page.getByTestId("mic-blocked")).toBeVisible();

  // The musician turned it on in Settings and presses the tool's own button again: the notice must
  // not be in the way.
  const again = toolFrame(page).getByRole("button", {
    name: /Start listening/,
  });
  await again.click();
  await expect(page.getByTestId("listening")).toBeVisible();
  await expect(page.getByTestId("mic-blocked")).toHaveCount(0);
  // The tuner's own line is back: what it's set to, and the time in tune.
  await expect(toolFrame(page).locator(".status")).toHaveText(
    /^Chromatic: the nearest note\s+·\s+\d+\.\d s in tune$/,
    { useInnerText: true },
  );
});
