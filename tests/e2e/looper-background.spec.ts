import { expect, test, type Page } from "@playwright/test";
import { status, toolFrame } from "./helpers";

// Bryan, 10 December, Chrome on iPhone, the live site: Record worked, he switched apps, came back,
// and Record did nothing, with no sentence. After another app, WebKit can leave the tool's sound
// context paused ("interrupted"), with resume() never answering: the clock never beat, the template
// waited for its first beat forever, and the pedal stayed busy, ignoring every press. Here the
// tool's context is paused like that after a trip away; Record must say so, and work again once the
// sound can start.

const toolRealm = (page: Page) =>
  page.frames().find((f) => f.url().includes("/run.html"))!;

/** In the tool's frame: remember its AudioContexts, and let the test make resume() hang. */
const STUCK_RESUME = `
  if (location.pathname.endsWith("/run.html")) {
    const resume = AudioContext.prototype.resume;
    window.__contexts = new Set();
    window.__stuck = false;
    AudioContext.prototype.resume = function () {
      window.__contexts.add(this);
      return window.__stuck ? new Promise(() => {}) : resume.call(this);
    };
  }
`;

/** The page goes to another app and back; meanwhile the tool's sound is paused and won't resume. */
async function leaveAndComeBack(page: Page) {
  const visibility = (state: "hidden" | "visible") =>
    Promise.all(
      page.frames().map((frame) =>
        frame
          .evaluate((value) => {
            Object.defineProperty(document, "visibilityState", {
              configurable: true,
              get: () => value,
            });
            Object.defineProperty(document, "hidden", {
              configurable: true,
              get: () => value === "hidden",
            });
            document.dispatchEvent(new Event("visibilitychange"));
          }, state)
          .catch(() => undefined),
      ),
    );
  await visibility("hidden");
  await toolRealm(page).evaluate(async () => {
    const w = window as unknown as {
      __contexts: Set<AudioContext>;
      __stuck: boolean;
    };
    w.__stuck = true;
    for (const context of w.__contexts) await context.suspend();
  });
  await visibility("visible");
}

test("after another app paused the sound, Record says so instead of doing nothing, then records again", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.addInitScript(STUCK_RESUME);
  await page.setViewportSize({ width: 1280, height: 2000 });
  await page.goto("/templates/looper/edit");
  await expect(status(page)).toHaveText("running");
  const frame = toolFrame(page);
  await expect(frame.locator("#hint")).not.toBeEmpty();
  await frame.locator('input[name="length"][value="1"]').check({ force: true });
  await frame.locator("#bpm").fill("180");
  await frame.locator("#bpm").press("Tab");

  // Record works the first time.
  await frame.locator("#pedal").click();
  await expect(frame.locator("#status")).toHaveText("Playing", {
    timeout: 10_000,
  });
  await frame.locator("#clear").click();
  await expect(frame.locator("#status")).toHaveText("Ready to record");

  await leaveAndComeBack(page);

  // Record: a sentence, not silence; and the pedal isn't left busy (a second press answers too).
  await frame.locator("#pedal").click();
  await expect(frame.locator("#message")).toContainText(
    "The sound didn't start",
    { timeout: 8_000 },
  );
  await expect(frame.locator("#status")).toHaveText("Ready to record");
  await frame.locator("#message").evaluate((el) => (el.textContent = ""));
  await frame.locator("#pedal").click();
  await expect(frame.locator("#message")).toContainText(
    "The sound didn't start",
    { timeout: 8_000 },
  );

  // The phone lets the sound go again: the next press records.
  await toolRealm(page).evaluate(() => {
    (window as unknown as { __stuck: boolean }).__stuck = false;
  });
  await frame.locator("#pedal").click();
  await expect(frame.locator("#status")).toHaveText("Playing", {
    timeout: 10_000,
  });
  await expect(frame.locator("#message")).toHaveText("");
});
